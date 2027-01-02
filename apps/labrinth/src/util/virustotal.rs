use std::time::Duration;

use bytes::Bytes;
use eyre::{Result, WrapErr, eyre};
use reqwest::{StatusCode, multipart};
use serde_json::Value;

use crate::{
	database::{PgPool, advisory_lock::AdvisoryLock},
	env::ENV,
	util::http::HTTP_CLIENT,
};
use chrono::Utc;

const API_URL: &str = "https://www.virustotal.com/api/v3";

#[derive(Debug, thiserror::Error)]
#[error("VirusTotal request deferred for {seconds} seconds")]
pub struct VirusTotalRetryAfter {
	pub seconds: f64,
}

#[derive(Clone)]
pub struct VirusTotalClient {
	api_key: String,
	pool: PgPool,
}

impl VirusTotalClient {
	pub fn new(pool: &PgPool) -> Result<Self> {
		if !ENV.VIRUSTOTAL_ENABLED {
			return Err(eyre!("optional VirusTotal scanning is disabled"));
		}
		if ENV.VIRUSTOTAL_API_KEY.is_empty() {
			return Err(eyre!("VirusTotal API key is not configured"));
		}

		Ok(Self {
			api_key: ENV.VIRUSTOTAL_API_KEY.clone(),
			pool: pool.clone(),
		})
	}

	pub async fn get_upload_url(&self) -> Result<String> {
		let response = self
			.request(HTTP_CLIENT.get(format!("{API_URL}/files/upload_url")))
			.await?;
		let value = response
			.json::<Value>()
			.await
			.wrap_err("reading VirusTotal upload URL response")?;
		value["data"]
			.as_str()
			.map(ToOwned::to_owned)
			.ok_or_else(|| eyre!("VirusTotal upload URL response has no URL"))
	}

	pub async fn upload_file(
		&self,
		upload_url: Option<&str>,
		file_name: &str,
		file_data: Bytes,
	) -> Result<String> {
		let url = upload_url
			.map(ToOwned::to_owned)
			.unwrap_or_else(|| format!("{API_URL}/files"));
		let part = multipart::Part::bytes(file_data.to_vec())
			.file_name(file_name.to_string());
		let response = self
			.request(
				HTTP_CLIENT
					.post(url)
					.multipart(multipart::Form::new().part("file", part)),
			)
			.await?;
		let value = response
			.json::<Value>()
			.await
			.wrap_err("reading VirusTotal upload response")?;
		value["data"]["id"]
			.as_str()
			.map(ToOwned::to_owned)
			.ok_or_else(|| {
				eyre!("VirusTotal upload response has no analysis ID")
			})
	}

	pub async fn get_analysis(&self, analysis_id: &str) -> Result<Value> {
		let response = self
			.request(
				HTTP_CLIENT.get(format!("{API_URL}/analyses/{analysis_id}")),
			)
			.await?;
		let value = response
			.json::<Value>()
			.await
			.wrap_err("reading VirusTotal analysis response")?;
		value
			.get("data")
			.and_then(|data| data.get("attributes"))
			.cloned()
			.ok_or_else(|| {
				eyre!("VirusTotal analysis response has no attributes")
			})
	}

	async fn request(
		&self,
		request: reqwest::RequestBuilder,
	) -> Result<reqwest::Response> {
		reserve_api_request(&self.pool).await?;
		let response = request
			.header("x-apikey", &self.api_key)
			.send()
			.await
			.wrap_err("sending VirusTotal request")?;
		if response.status() == StatusCode::TOO_MANY_REQUESTS {
			let seconds = response
				.headers()
				.get(reqwest::header::RETRY_AFTER)
				.and_then(|value| value.to_str().ok())
				.and_then(|value| value.parse::<u32>().ok())
				.unwrap_or(60)
				.max(1);
			return Err(VirusTotalRetryAfter {
				seconds: f64::from(seconds),
			}
			.into());
		}
		response
			.error_for_status()
			.wrap_err("VirusTotal request failed")
	}
}

async fn reserve_api_request(pool: &PgPool) -> Result<()> {
	let mut transaction = pool
		.begin()
		.await
		.wrap_err("beginning VirusTotal quota transaction")?;
	AdvisoryLock::VirusTotalApiQuota
		.acquire(&mut transaction)
		.await
		.wrap_err("locking shared VirusTotal API quota")?;
	let usage = sqlx::query!(
			"SELECT minute_started_at, minute_requests, day_started_at, day_requests FROM virustotal_api_usage WHERE id = TRUE FOR UPDATE",
		)
		.fetch_one(&mut transaction)
		.await
		.wrap_err("reading VirusTotal API quota")?;
	let now = Utc::now();
	let minute_start = if now
		.signed_duration_since(usage.minute_started_at)
		.num_seconds()
		>= 60
	{
		now
	} else {
		usage.minute_started_at
	};
	let day_start = if now.date_naive() != usage.day_started_at.date_naive() {
		now
	} else {
		usage.day_started_at
	};
	let minute_count = if minute_start == now {
		0
	} else {
		usage.minute_requests
	};
	let day_count = if day_start == now {
		0
	} else {
		usage.day_requests
	};
	let mut wait = Duration::ZERO;
	if minute_count >= ENV.VIRUSTOTAL_REQUESTS_PER_MINUTE.max(1) as i32 {
		wait = wait.max(
			(minute_start + chrono::Duration::minutes(1) - now)
				.to_std()
				.unwrap_or_default(),
		);
	}
	if day_count >= ENV.VIRUSTOTAL_REQUESTS_PER_DAY.max(1) as i32 {
		let midnight = day_start
			.date_naive()
			.and_hms_opt(0, 0, 0)
			.expect("midnight is valid")
			.and_utc();
		wait = wait.max(
			(midnight + chrono::Duration::days(1) - now)
				.to_std()
				.unwrap_or_default(),
		);
	}
	if wait.is_zero() {
		sqlx::query!(
				"UPDATE virustotal_api_usage SET minute_started_at = $1, minute_requests = $2, day_started_at = $3, day_requests = $4 WHERE id = TRUE",
				minute_start,
				minute_count + 1,
				day_start,
				day_count + 1,
			)
			.execute(&mut transaction)
			.await
			.wrap_err("recording VirusTotal API quota usage")?;
		transaction
			.commit()
			.await
			.wrap_err("committing VirusTotal API quota")?;
		return Ok(());
	}
	transaction
		.commit()
		.await
		.wrap_err("committing VirusTotal API quota wait")?;
	Err(VirusTotalRetryAfter {
		seconds: wait.as_secs_f64().max(1.0),
	}
	.into())
}
