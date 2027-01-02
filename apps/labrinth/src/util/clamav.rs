use std::time::Duration;

use chrono::{NaiveDateTime, Utc};
use eyre::{Result, WrapErr, bail};
use serde_json::{Value, json};
use tokio::{
	io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader},
	net::TcpStream,
	time::timeout,
};

use crate::env::ENV;

const MAX_RESPONSE_BYTES: u64 = 4096;
const STREAM_CHUNK_BYTES: usize = 64 * 1024;
const MAX_STREAM_BYTES: usize = 128 * 1024 * 1024;

pub struct ClamAvClient;

impl ClamAvClient {
	pub fn new() -> Result<Self> {
		if ENV.CLAMAV_ADDRESS.trim().is_empty() {
			bail!("clamav address is not configured");
		}
		if ENV.CLAMAV_DETECTION_THRESHOLD != 1 {
			bail!(
				"`CLAMAV_DETECTION_THRESHOLD` must be 1 for a single scanner"
			);
		}
		Ok(Self)
	}

	pub async fn scan(&self, data: &[u8]) -> Result<Value> {
		if data.len() > MAX_STREAM_BYTES {
			bail!("file exceeds the ClamAV stream limit");
		}
		timeout(
			Duration::from_secs(ENV.CLAMAV_SCAN_TIMEOUT_SECONDS.max(1)),
			self.scan_inner(data),
		)
		.await
		.wrap_err("timing out ClamAV scan")?
	}

	async fn scan_inner(&self, data: &[u8]) -> Result<Value> {
		let mut version_stream = self.connect().await?;
		version_stream
			.write_all(b"zVERSION\0")
			.await
			.wrap_err("requesting ClamAV version")?;
		let version = read_response(version_stream).await?;
		let mut version_parts = version.splitn(3, '/');
		let engine_version = version_parts.next().unwrap_or_default();
		let database_version = version_parts.next().unwrap_or_default();
		let database_date = version_parts.next().unwrap_or_default();
		if !engine_version.starts_with("ClamAV ") || database_version.is_empty()
		{
			bail!("clamav returned an invalid version: {version}");
		}
		let database_time = NaiveDateTime::parse_from_str(
			database_date,
			"%a %b %e %H:%M:%S %Y",
		)
		.wrap_err("parsing ClamAV signature database date")?
		.and_utc();
		if Utc::now().signed_duration_since(database_time)
			> chrono::Duration::hours(i64::from(
				ENV.CLAMAV_MAX_SIGNATURE_AGE_HOURS.max(1),
			)) {
			bail!("clamav signature database is too old: {database_date}");
		}

		let mut stream = self.connect().await?;
		stream
			.write_all(b"zINSTREAM\0")
			.await
			.wrap_err("starting ClamAV stream scan")?;
		for chunk in data.chunks(STREAM_CHUNK_BYTES) {
			stream
				.write_all(&(chunk.len() as u32).to_be_bytes())
				.await
				.wrap_err("writing ClamAV chunk length")?;
			stream
				.write_all(chunk)
				.await
				.wrap_err("streaming file to ClamAV")?;
		}
		stream
			.write_all(&0u32.to_be_bytes())
			.await
			.wrap_err("finishing ClamAV stream")?;
		let response = read_response(stream).await?;
		let finding = if response == "stream: OK" {
			None
		} else if let Some(signature) = response
			.strip_prefix("stream: ")
			.and_then(|result| result.strip_suffix(" FOUND"))
			.filter(|signature| !signature.is_empty())
		{
			if signature.starts_with("Heuristics.Limits.Exceeded")
				|| signature.starts_with("Heuristics.Encrypted")
			{
				bail!(
					"clamav could not completely inspect the file: {signature}"
				);
			}
			Some(signature)
		} else {
			bail!("clamav scan failed: {response}");
		};
		let detected = u64::from(finding.is_some());
		Ok(json!({
			"scanner": "ClamAV",
			"status": "completed",
			"date": Utc::now().timestamp(),
			"stats": {
				"malicious": detected,
				"suspicious": 0,
				"undetected": 1 - detected,
				"harmless": 0,
				"failure": 0,
				"timeout": 0,
			},
			"results": {
				"ClamAV": {
					"engine_name": "ClamAV",
					"engine_version": engine_version.trim_start_matches("ClamAV "),
					"engine_update": database_version,
					"database_date": database_date,
					"category": if finding.is_some() { "malicious" } else { "undetected" },
					"result": finding,
				},
			},
		}))
	}

	async fn connect(&self) -> Result<TcpStream> {
		timeout(
			Duration::from_secs(ENV.CLAMAV_CONNECT_TIMEOUT_SECONDS.max(1)),
			TcpStream::connect(&ENV.CLAMAV_ADDRESS),
		)
		.await
		.wrap_err("timing out connection to ClamAV")?
		.wrap_err("connecting to ClamAV")
	}
}

async fn read_response(stream: TcpStream) -> Result<String> {
	let mut response = Vec::new();
	BufReader::new(stream.take(MAX_RESPONSE_BYTES + 1))
		.read_until(0, &mut response)
		.await
		.wrap_err("reading ClamAV response")?;
	if response.len() as u64 > MAX_RESPONSE_BYTES || response.pop() != Some(0) {
		bail!("clamav returned an oversized or incomplete response");
	}
	String::from_utf8(response).wrap_err("decoding ClamAV response")
}
