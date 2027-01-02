use std::time::Duration;

use actix_web::web;
use eyre::{Result, WrapErr, eyre};
use rdkafka::{
	Message, Offset,
	consumer::{CommitMode, Consumer, StreamConsumer},
	message::BorrowedMessage,
	producer::FutureRecord,
	util::Timeout,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use tracing::{info, warn};
use uuid::Uuid;
use xredis::RedisPool;

use crate::{
	database::{
		PgPool, PgTransaction,
		advisory_lock::AdvisoryLock,
		models::{DBFileId, DBProjectId, DBVersionId},
	},
	env::ENV,
	file_hosting::{FileHost, FileHostPublicity},
	models::{ids::FileId, projects::MalwareScanner},
	routes::internal::moderation::tech_review_queue,
	util::{
		clamav::ClamAvClient,
		kafka::{
			KAFKA_OPERATION_INTERVAL, KafkaClientState, KafkaEvent,
			VIRUSTOTAL_FILE_SCAN_TASK,
		},
		virustotal::{VirusTotalClient, VirusTotalRetryAfter},
	},
};

pub const VIRUSTOTAL_FILE_SCAN_TOPIC: &str =
	"private.labrinth.virustotal-file-scan.v1";

const MAX_SUBMISSION_ATTEMPTS: i16 = 5;
const MAX_POLL_ATTEMPTS: i16 = 5;
const POLL_INTERVAL: Duration = Duration::from_secs(1);

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct VirusTotalFileScanEvent {
	pub file_id: FileId,
	pub force: bool,
	pub scanner: MalwareScanner,
}

#[derive(Debug, Deserialize)]
struct VirusTotalFileScanMessage {
	event_metadata: EventMetadata,
	file_id: FileId,
	#[serde(default)]
	scanner: MalwareScanner,
}

#[derive(Debug, Deserialize)]
struct EventMetadata {
	event_id: Uuid,
}

pub async fn enqueue_file(
	transaction: &mut PgTransaction<'_>,
	kafka_client: &KafkaClientState,
	file_id: DBFileId,
) -> Result<()> {
	enqueue_file_inner(
		transaction,
		kafka_client,
		file_id,
		false,
		MalwareScanner::Clamav,
	)
	.await
}

pub async fn force_enqueue_file(
	transaction: &mut PgTransaction<'_>,
	kafka_client: &KafkaClientState,
	file_id: DBFileId,
	scanner: MalwareScanner,
) -> Result<()> {
	enqueue_file_inner(transaction, kafka_client, file_id, true, scanner).await
}

async fn enqueue_file_inner(
	transaction: &mut PgTransaction<'_>,
	kafka_client: &KafkaClientState,
	file_id: DBFileId,
	force: bool,
	scanner: MalwareScanner,
) -> Result<()> {
	AdvisoryLock::VirusTotalFile(file_id)
		.acquire(transaction)
		.await
		.wrap_err("locking file for ClamAV scan enqueue")?;

	let event = KafkaEvent::new(
		VIRUSTOTAL_FILE_SCAN_TOPIC,
		VirusTotalFileScanEvent {
			file_id: file_id.into(),
			force,
			scanner,
		},
	);
	let queued = sqlx::query!(
		r#"
		INSERT INTO virustotal_file_scans (file_id, status, event_id, scanner)
		VALUES ($1, 'queued', $2, $4)
		ON CONFLICT (file_id, scanner) DO UPDATE SET
			sha256 = NULL,
			analysis_id = NULL,
			status = 'queued',
			analysis = NULL,
			error = NULL,
			submission_attempts = 0,
			poll_attempts = 0,
			submitted_at = NULL,
			checked_at = NULL,
			next_poll_at = NULL,
			event_id = EXCLUDED.event_id,
			updated_at = NOW()
		WHERE $3 OR (virustotal_file_scans.status = 'completed' AND virustotal_file_scans.submitted_at IS NULL)
		"#,
		file_id.0,
		event.event_metadata.event_id,
		force,
		scanner.as_str(),
	)
	.execute(&mut *transaction)
	.await
	.wrap_err("recording queued ClamAV scan")?;
	if queued.rows_affected() == 0 {
		return Ok(());
	}
	let key = event.data.file_id.to_string();
	let payload = serde_json::to_vec(&event)
		.wrap_err("serializing ClamAV file scan event")?;
	let record = FutureRecord::to(VIRUSTOTAL_FILE_SCAN_TOPIC)
		.key(&key)
		.payload(&payload);

	tokio::time::timeout(
		KAFKA_OPERATION_INTERVAL,
		kafka_client
			.client
			.send(record, Timeout::After(KAFKA_OPERATION_INTERVAL)),
	)
	.await
	.wrap_err("timing out ClamAV file scan event publication")?
	.map_err(|(err, _)| eyre!(err))
	.wrap_err("publishing ClamAV file scan event")?;

	Ok(())
}

pub async fn run(
	pool: PgPool,
	kafka_client: web::Data<KafkaClientState>,
	file_host: web::Data<dyn FileHost>,
	redis_pool: RedisPool,
) -> Result<()> {
	let client = ClamAvClient::new()?;
	let consumer = &kafka_client.virustotal_file_scan_consumer;
	consumer
		.subscribe(&[VIRUSTOTAL_FILE_SCAN_TOPIC])
		.wrap_err("subscribing to ClamAV file scan Kafka topic")?;

	info!(
		kafka.topic = VIRUSTOTAL_FILE_SCAN_TOPIC,
		kafka.consumer_group = VIRUSTOTAL_FILE_SCAN_TASK,
		"Started file scan Kafka consumer"
	);

	let mut poll_interval = tokio::time::interval(POLL_INTERVAL);
	let mut backfill_interval = tokio::time::interval(Duration::from_secs(60));
	backfill_interval
		.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
	let mut reconcile_review_queue = true;
	loop {
		tokio::select! {
			_ = backfill_interval.tick() => {
				if reconcile_review_queue {
					match tech_review_queue::reconcile_cleared_projects(&pool).await {
						Ok(()) => reconcile_review_queue = false,
						Err(err) => warn!("Reconciling technical review queue failed: {err:#}"),
					}
				}
				if let Err(err) = enqueue_unscanned_files(&pool, &kafka_client).await {
					warn!("Queueing unscanned version files failed: {err:#}");
				}
			}
			_ = poll_interval.tick() => {
				if let Err(err) = poll_submitted_analyses(&pool, &client, file_host.get_ref(), &redis_pool).await {
					warn!("File scan polling failed: {err:#}");
				}
			}
			message = consumer.recv() => {
				let message = message.wrap_err("receiving ClamAV file scan Kafka message")?;
				if let Err(err) = process_message(
					&pool,
					consumer,
					&message,
					file_host.get_ref(),
					&client,
					&redis_pool,
				).await {
					tracing::error!(
						kafka.topic = message.topic(),
						kafka.partition = message.partition(),
						kafka.offset = message.offset(),
						"Failed to process file scan event: {err:?}"
					);
					consumer.seek(
						message.topic(),
						message.partition(),
						Offset::Offset(message.offset()),
						Timeout::After(KAFKA_OPERATION_INTERVAL),
					).wrap_err("seeking failed ClamAV file scan Kafka message")?;
					tokio::time::sleep(KAFKA_OPERATION_INTERVAL).await;
				}
			}
		}
	}
}

async fn enqueue_unscanned_files(
	pool: &PgPool,
	kafka_client: &KafkaClientState,
) -> Result<()> {
	let file_ids = sqlx::query_scalar!(
		r#"
		SELECT f.id
		FROM files f
		LEFT JOIN virustotal_file_scans scan ON scan.file_id = f.id AND scan.scanner = 'clamav'
		WHERE (scan.file_id IS NULL OR (scan.status = 'completed' AND scan.submitted_at IS NULL))
			AND (SELECT COUNT(*) FROM virustotal_file_scans WHERE status = 'queued' AND scanner = 'clamav') < 16
		ORDER BY f.id
		LIMIT 4
		"#,
	)
	.fetch_all(pool)
	.await
	.wrap_err("finding files without their own ClamAV scan")?;
	for file_id in file_ids {
		let mut transaction = pool
			.begin()
			.await
			.wrap_err("beginning file scan backfill")?;
		enqueue_file(&mut transaction, kafka_client, DBFileId(file_id)).await?;
		transaction
			.commit()
			.await
			.wrap_err("committing file scan backfill")?;
	}
	Ok(())
}

async fn process_message(
	pool: &PgPool,
	consumer: &StreamConsumer,
	message: &BorrowedMessage<'_>,
	file_host: &dyn FileHost,
	client: &ClamAvClient,
	redis_pool: &RedisPool,
) -> Result<()> {
	let Some(payload) = message.payload() else {
		return commit_message(consumer, message);
	};
	let event =
		match serde_json::from_slice::<VirusTotalFileScanMessage>(payload) {
			Ok(event) => event,
			Err(err) => {
				tracing::error!(
					"Skipping malformed ClamAV file scan event: {err:?}"
				);
				return commit_message(consumer, message);
			}
		};
	let file_id = DBFileId::from(event.file_id);
	let scan_id = event.event_metadata.event_id;
	let scanner = event.scanner;

	if !wait_for_file_transaction(pool, file_id).await? {
		info!(%event.file_id, %scan_id, "Discarding ClamAV scan for missing file");
		return commit_message(consumer, message);
	}

	process_file_scan(
		pool, file_id, scan_id, scanner, file_host, client, redis_pool,
	)
	.await?;
	commit_message(consumer, message)
}

async fn process_file_scan(
	pool: &PgPool,
	file_id: DBFileId,
	scan_id: Uuid,
	scanner: MalwareScanner,
	file_host: &dyn FileHost,
	client: &ClamAvClient,
	redis_pool: &RedisPool,
) -> Result<()> {
	let file = sqlx::query!(
		r#"
		SELECT url, filename, size,
			version.mod_id AS "project_id!: crate::database::models::DBProjectId",
			version.id AS "version_id!: DBVersionId"
		FROM files
		INNER JOIN versions version ON version.id = files.version_id
		WHERE files.id = $1
		"#,
		file_id.0,
	)
	.fetch_optional(pool)
	.await
	.wrap_err("fetching ClamAV scan file")?
	.ok_or_else(|| eyre!("clamav scan file no longer exists"))?;

	let context = ScanContext {
		file_id,
		project_id: file.project_id,
		version_id: file.version_id,
		event_id: scan_id,
		scanner,
	};

	let existing = sqlx::query!(
		r#"
		SELECT event_id, status::text AS "status!", submission_attempts,
			analysis AS "analysis: sqlx::types::Json<Value>"
		FROM virustotal_file_scans
		WHERE file_id = $1 AND scanner = $2
			AND (next_poll_at IS NULL OR next_poll_at <= NOW())
		"#,
		file_id.0,
		scanner.as_str(),
	)
	.fetch_optional(pool)
	.await
	.wrap_err("checking existing ClamAV scan")?;

	let Some(existing) = existing
		.filter(|row| row.event_id == scan_id && row.status == "queued")
	else {
		return Ok(());
	};

	if scanner == MalwareScanner::Virustotal {
		let active_count = sqlx::query_scalar!(
			r#"SELECT COUNT(*) FROM virustotal_file_scans
			WHERE status = 'submitted' AND scanner = 'virustotal'"#,
		)
		.fetch_one(pool)
		.await
		.wrap_err("counting active VirusTotal analyses")?
		.unwrap_or_default();
		if !ENV.VIRUSTOTAL_ENABLED
			|| ENV.VIRUSTOTAL_API_KEY.is_empty()
			|| active_count >= ENV.VIRUSTOTAL_MAX_ACTIVE_ANALYSES.max(1)
		{
			defer_scan(
				pool,
				&context,
				poll_interval(scanner) as f64,
				"waiting for an available VirusTotal analysis slot or configuration",
				None,
			)
			.await?;
			return Ok(());
		}
	}

	let storage_key = event_storage_key(&file.url)?;
	let file_data = match file_host
		.read_file(&storage_key, FileHostPublicity::Public)
		.await
	{
		Ok(data) => data,
		Err(error) => {
			record_submission_failure(
				pool,
				&context,
				&format!("{error:#}"),
				redis_pool,
			)
			.await?;
			return Ok(());
		}
	};
	let sha256 = hex::encode(Sha256::digest(&file_data));
	let updated = sqlx::query!(
		"UPDATE virustotal_file_scans SET sha256 = $2 WHERE file_id = $1 AND event_id = $3 AND status = 'queued' AND scanner = $4",
		file_id.0,
		sha256,
		scan_id,
		scanner.as_str(),
	)
	.execute(pool)
	.await
	.wrap_err("recording uploaded file hash for ClamAV")?;
	if updated.rows_affected() == 0 {
		return Ok(());
	}

	let mut last_error =
		"maximum file scan submission attempts reached".to_owned();
	let mut analysis = None;
	for attempt in (existing.submission_attempts + 1)..=MAX_SUBMISSION_ATTEMPTS
	{
		let updated = sqlx::query!(
			"UPDATE virustotal_file_scans SET submission_attempts = $2, updated_at = NOW() WHERE file_id = $1 AND event_id = $3 AND scanner = $4",
			file_id.0,
			attempt,
			scan_id,
			scanner.as_str(),
		)
		.execute(pool)
		.await
		.wrap_err("recording ClamAV submission attempt")?;
		if updated.rows_affected() == 0 {
			return Ok(());
		}

		let scan_result = match scanner {
			MalwareScanner::Clamav => client.scan(&file_data).await,
			MalwareScanner::Virustotal => {
				submit_virustotal(
					pool,
					&context,
					&file.filename,
					file_data.clone(),
					existing
						.analysis
						.as_ref()
						.and_then(|analysis| analysis["upload_url"].as_str()),
				)
				.await
			}
		};

		match scan_result {
			Ok(result) => {
				analysis = Some(result);
				break;
			}
			Err(err) => {
				last_error = format!("{err:#}");
				if let Some(retry) = err.downcast_ref::<VirusTotalRetryAfter>()
				{
					defer_scan(
						pool,
						&context,
						retry.seconds,
						&last_error,
						Some(attempt - 1),
					)
					.await?;
					return Ok(());
				}
				if attempt < MAX_SUBMISSION_ATTEMPTS {
					let delay = Duration::from_secs(2u64.pow(attempt as u32));
					if scanner == MalwareScanner::Virustotal {
						defer_scan(
							pool,
							&context,
							delay.as_secs_f64(),
							&last_error,
							None,
						)
						.await?;
						return Ok(());
					}
					tokio::time::sleep(delay).await;
				}
			}
		}
	}

	if let Some(analysis) = analysis {
		mark_submitted(pool, file_id, scan_id, scanner, &analysis).await?;
		save_analysis(pool, &context, analysis, redis_pool).await?;
	} else {
		record_submission_failure(pool, &context, &last_error, redis_pool)
			.await?;
	}

	Ok(())
}

async fn defer_scan(
	pool: &PgPool,
	context: &ScanContext,
	seconds: f64,
	error: &str,
	submission_attempts: Option<i16>,
) -> Result<()> {
	sqlx::query!(
		r#"
		UPDATE virustotal_file_scans
		SET next_poll_at = NOW() + make_interval(secs => $3),
			error = $4, submission_attempts = COALESCE($5, submission_attempts), updated_at = NOW()
		WHERE file_id = $1 AND event_id = $2 AND scanner = $6 AND status IN ('queued', 'submitted')
		"#,
		context.file_id.0,
		context.event_id,
		seconds.max(1.0),
		error,
		submission_attempts,
		context.scanner.as_str(),
	)
	.execute(pool)
	.await
	.wrap_err("scheduling deferred file scan")?;
	Ok(())
}

async fn record_submission_failure(
	pool: &PgPool,
	row: &ScanContext,
	error: &str,
	redis_pool: &RedisPool,
) -> Result<()> {
	let ScanContext {
		file_id,
		project_id,
		version_id,
		event_id: scan_id,
		scanner,
	} = *row;
	let mut transaction = pool
		.begin()
		.await
		.wrap_err("beginning failed scan transaction")?;
	let before = tech_review_queue::version_malware_statuses(
		&mut transaction,
		&[version_id],
	)
	.await?;
	let updated = sqlx::query!(
		"UPDATE virustotal_file_scans SET status = 'failed', error = $2, updated_at = NOW() WHERE file_id = $1 AND event_id = $3 AND scanner = $4",
		file_id.0,
		error,
		scan_id,
		scanner.as_str(),
	)
	.execute(&mut transaction)
	.await
	.wrap_err("recording failed ClamAV submission")?;
	if updated.rows_affected() != 0 {
		tech_review_queue::sync_projects(
			&[project_id],
			tech_review_queue::TechReviewRemovalReason::ScanCompleted,
			&mut transaction,
		)
		.await?;
		let after = tech_review_queue::version_malware_statuses(
			&mut transaction,
			&[version_id],
		)
		.await?;
		tech_review_queue::notify_version_malware_status_changes(
			&before,
			&after,
			&mut transaction,
			redis_pool,
		)
		.await?;
	}
	transaction
		.commit()
		.await
		.wrap_err("committing failed scan")?;
	Ok(())
}

async fn wait_for_file_transaction(
	pool: &PgPool,
	file_id: DBFileId,
) -> Result<bool> {
	let mut transaction = pool
		.begin()
		.await
		.wrap_err("beginning file existence transaction")?;
	AdvisoryLock::VirusTotalFile(file_id)
		.acquire(&mut transaction)
		.await
		.wrap_err("waiting for version upload transaction")?;
	let exists = sqlx::query_scalar!(
		"SELECT EXISTS(SELECT 1 FROM files WHERE id = $1) AS \"exists!\"",
		file_id.0,
	)
	.fetch_one(&mut transaction)
	.await
	.wrap_err("checking ClamAV scan file existence")?;
	transaction
		.commit()
		.await
		.wrap_err("committing file existence transaction")?;
	Ok(exists)
}

fn event_storage_key(file_url: &str) -> Result<String> {
	let key = file_url
		.strip_prefix(&ENV.CDN_URL)
		.unwrap_or(file_url)
		.trim_start_matches('/');
	let decoded =
		urlencoding::decode(key).wrap_err("decoding file storage key")?;
	Ok(decoded.into_owned())
}

async fn poll_submitted_analyses(
	pool: &PgPool,
	client: &ClamAvClient,
	file_host: &dyn FileHost,
	redis_pool: &RedisPool,
) -> Result<()> {
	let virustotal_enabled =
		ENV.VIRUSTOTAL_ENABLED && !ENV.VIRUSTOTAL_API_KEY.is_empty();
	let batch_size = if virustotal_enabled {
		ENV.VIRUSTOTAL_MAX_ACTIVE_ANALYSES.max(1)
	} else {
		4
	};
	let rows = sqlx::query!(
		r#"
		SELECT scan.file_id AS "file_id!: DBFileId",
			scan.analysis_id, scan.event_id, scan.poll_attempts, scan.scanner,
			scan.status::text AS "status!",
			version.mod_id AS "project_id!: crate::database::models::DBProjectId",
			version.id AS "version_id!: DBVersionId"
		FROM virustotal_file_scans scan
		INNER JOIN files ON files.id = scan.file_id
		INNER JOIN versions version ON version.id = files.version_id
		WHERE (scan.status = 'submitted' OR (scan.status = 'queued' AND scan.scanner = 'virustotal' AND scan.next_poll_at IS NOT NULL))
			AND scan.next_poll_at <= NOW()
			AND (scan.scanner = 'clamav' OR $2)
		ORDER BY (scan.scanner = 'clamav') DESC, (scan.status = 'submitted') DESC, scan.next_poll_at, scan.file_id
		LIMIT $1
		"#,
		batch_size,
		virustotal_enabled,
	)
	.fetch_all(pool)
	.await
	.wrap_err("fetching file scans due for processing")?;

	for row in rows {
		let scanner = if row.scanner == "virustotal" {
			MalwareScanner::Virustotal
		} else {
			MalwareScanner::Clamav
		};
		let context = ScanContext {
			file_id: row.file_id,
			project_id: row.project_id,
			version_id: row.version_id,
			event_id: row.event_id,
			scanner,
		};
		if row.status == "queued" {
			process_file_scan(
				pool,
				row.file_id,
				row.event_id,
				scanner,
				file_host,
				client,
				redis_pool,
			)
			.await?;
			continue;
		}
		let result = match scanner {
			MalwareScanner::Clamav => {
				rescan_file(pool, row.file_id, file_host, client).await
			}
			MalwareScanner::Virustotal => match VirusTotalClient::new(pool) {
				Ok(client) => {
					client
						.get_analysis(row.analysis_id.as_deref().ok_or_else(
							|| eyre!("submitted scan has no analysis id"),
						)?)
						.await
				}
				Err(error) => Err(error),
			},
		};
		match result {
			Ok(analysis) => {
				save_analysis(pool, &context, analysis, redis_pool).await?;
			}
			Err(err) => {
				if let Some(retry) = err.downcast_ref::<VirusTotalRetryAfter>()
				{
					defer_scan(
						pool,
						&context,
						retry.seconds,
						&format!("{err:#}"),
						None,
					)
					.await?;
					continue;
				}
				let attempts = row.poll_attempts + 1;
				let should_fail = attempts >= MAX_POLL_ATTEMPTS;
				let next_poll = poll_interval(scanner);
				let error = format!("{err:#}");
				let mut transaction = pool
					.begin()
					.await
					.wrap_err("beginning scan polling error transaction")?;
				let before = tech_review_queue::version_malware_statuses(
					&mut transaction,
					&[row.version_id],
				)
				.await?;
				let updated = sqlx::query!(
					r#"
					UPDATE virustotal_file_scans
					SET status = CASE WHEN $2 THEN 'failed'::virustotal_scan_status ELSE status END,
						error = $3,
						poll_attempts = $4,
						checked_at = NOW(),
						next_poll_at = CASE WHEN $2 THEN NULL ELSE NOW() + make_interval(secs => $5) END,
						updated_at = NOW()
					WHERE file_id = $1 AND event_id = $6 AND status = 'submitted' AND scanner = $7
					"#,
					row.file_id.0,
					should_fail,
					&error,
					attempts,
					next_poll as f64,
					row.event_id,
					&row.scanner,
				)
				.execute(&mut transaction)
				.await
				.wrap_err("recording ClamAV polling error")?;
				if should_fail && updated.rows_affected() != 0 {
					tech_review_queue::sync_projects(
						&[row.project_id],
						tech_review_queue::TechReviewRemovalReason::ScanCompleted,
						&mut transaction,
					).await?;
					let after = tech_review_queue::version_malware_statuses(
						&mut transaction,
						&[row.version_id],
					)
					.await?;
					tech_review_queue::notify_version_malware_status_changes(
						&before,
						&after,
						&mut transaction,
						redis_pool,
					)
					.await?;
				}
				transaction
					.commit()
					.await
					.wrap_err("committing ClamAV polling error")?;
				warn!(
					file_id = row.file_id.0,
					scanner = scanner.as_str(),
					attempt = attempts,
					"File scan analysis poll failed: {err:#}"
				);
			}
		}
	}
	Ok(())
}

#[derive(Clone, Copy)]
struct ScanContext {
	file_id: DBFileId,
	project_id: DBProjectId,
	version_id: DBVersionId,
	event_id: Uuid,
	scanner: MalwareScanner,
}

async fn mark_submitted(
	pool: &PgPool,
	file_id: DBFileId,
	scan_id: Uuid,
	scanner: MalwareScanner,
	analysis: &Value,
) -> Result<()> {
	let analysis_id = match scanner {
		MalwareScanner::Clamav => format!("clamav-{scan_id}"),
		MalwareScanner::Virustotal => analysis["analysis_id"]
			.as_str()
			.ok_or_else(|| eyre!("missing VirusTotal analysis id"))?
			.to_owned(),
	};
	let poll_after = poll_interval(scanner);
	sqlx::query!(
		r#"
			UPDATE virustotal_file_scans
			SET analysis_id = $2,
				status = 'submitted',
				submitted_at = NOW(),
				next_poll_at = NOW() + make_interval(secs => $3),
				error = NULL,
				updated_at = NOW()
			WHERE file_id = $1 AND event_id = $4 AND scanner = $5
			"#,
		file_id.0,
		analysis_id,
		poll_after as f64,
		scan_id,
		scanner.as_str(),
	)
	.execute(pool)
	.await
	.wrap_err("saving ClamAV analysis ID")?;
	Ok(())
}

async fn rescan_file(
	pool: &PgPool,
	file_id: DBFileId,
	file_host: &dyn FileHost,
	client: &ClamAvClient,
) -> Result<Value> {
	let file = sqlx::query!(
		r#"
		SELECT url, filename, size,
			version.mod_id AS "project_id!: crate::database::models::DBProjectId",
			version.id AS "version_id!: DBVersionId"
		FROM files
		INNER JOIN versions version ON version.id = files.version_id
		WHERE files.id = $1
		"#,
		file_id.0,
	)
	.fetch_optional(pool)
	.await
	.wrap_err("fetching ClamAV scan file")?
	.ok_or_else(|| eyre!("clamav scan file no longer exists"))?;
	let storage_key = event_storage_key(&file.url)?;
	let data = file_host
		.read_file(&storage_key, FileHostPublicity::Public)
		.await
		.wrap_err("reading file for ClamAV recovery scan")?;
	client.scan(&data).await
}

async fn save_analysis(
	pool: &PgPool,
	row: &ScanContext,
	analysis: Value,
	redis_pool: &RedisPool,
) -> Result<()> {
	let api_status = analysis["status"].as_str().unwrap_or("unknown");
	let scan_status = match api_status {
		"queued" | "in-progress" => "submitted",
		"completed" => "completed",
		_ => "unknown",
	};
	let poll_after = poll_interval(row.scanner);
	let mut transaction = pool
		.begin()
		.await
		.wrap_err("beginning scan result transaction")?;
	let before = tech_review_queue::version_malware_statuses(
		&mut transaction,
		&[row.version_id],
	)
	.await?;
	let updated = sqlx::query!(
					r#"
					UPDATE virustotal_file_scans
					SET status = CASE
							WHEN $2 THEN 'submitted'::virustotal_scan_status
							WHEN $3 THEN 'completed'::virustotal_scan_status
							ELSE 'unknown'::virustotal_scan_status
						END,
						analysis = $4,
						checked_at = NOW(),
						next_poll_at = CASE WHEN $2 THEN NOW() + make_interval(secs => $5) ELSE NULL END,
						error = CASE WHEN NOT $2 AND NOT $3 THEN 'VirusTotal returned an unknown analysis status' ELSE NULL END,
						poll_attempts = 0,
						updated_at = NOW()
					WHERE file_id = $1 AND event_id = $6 AND status = 'submitted' AND scanner = $7
					"#,
					row.file_id.0,
					scan_status == "submitted",
					scan_status == "completed",
					analysis.clone(),
					poll_after as f64,
					row.event_id,
					row.scanner.as_str(),
				)
				.execute(&mut transaction)
				.await
				.wrap_err("saving ClamAV analysis result")?;

	if scan_status != "submitted" && updated.rows_affected() != 0 {
		tech_review_queue::sync_projects(
			&[row.project_id],
			tech_review_queue::TechReviewRemovalReason::ScanCompleted,
			&mut transaction,
		)
		.await?;
		let after = tech_review_queue::version_malware_statuses(
			&mut transaction,
			&[row.version_id],
		)
		.await?;
		tech_review_queue::notify_version_malware_status_changes(
			&before,
			&after,
			&mut transaction,
			redis_pool,
		)
		.await?;
	}
	transaction
		.commit()
		.await
		.wrap_err("committing ClamAV analysis result")?;
	Ok(())
}

fn commit_message(
	consumer: &StreamConsumer,
	message: &BorrowedMessage<'_>,
) -> Result<()> {
	consumer
		.commit_message(message, CommitMode::Sync)
		.wrap_err("committing ClamAV file scan Kafka message")
}

fn poll_interval(scanner: MalwareScanner) -> i64 {
	match scanner {
		MalwareScanner::Clamav => ENV.CLAMAV_RETRY_INTERVAL_SECONDS,
		MalwareScanner::Virustotal => ENV.VIRUSTOTAL_POLL_INTERVAL_SECONDS,
	}
	.max(1) as i64
}

async fn submit_virustotal(
	pool: &PgPool,
	context: &ScanContext,
	filename: &str,
	data: bytes::Bytes,
	cached_upload_url: Option<&str>,
) -> Result<Value> {
	let client = VirusTotalClient::new(pool)?;
	let upload_url = if data.len() > 32 * 1024 * 1024 {
		let url = if let Some(url) = cached_upload_url {
			url.to_owned()
		} else {
			let url = client.get_upload_url().await?;
			let updated = sqlx::query!(
				r#"UPDATE virustotal_file_scans SET analysis = jsonb_build_object('upload_url', $3::text)
				WHERE file_id = $1 AND event_id = $2 AND scanner = 'virustotal' AND status = 'queued'"#,
				context.file_id.0,
				context.event_id,
				&url,
			)
			.execute(pool)
			.await
			.wrap_err("saving VirusTotal upload URL for quota waits")?;
			if updated.rows_affected() == 0 {
				return Err(eyre!(
					"VirusTotal scan was superseded before upload"
				));
			}
			url
		};
		Some(url)
	} else {
		None
	};
	let upload = client
		.upload_file(upload_url.as_deref(), filename, data)
		.await;
	if let Err(error) = &upload
		&& error.downcast_ref::<VirusTotalRetryAfter>().is_none()
	{
		sqlx::query!(
				r#"UPDATE virustotal_file_scans SET analysis = NULL
				WHERE file_id = $1 AND event_id = $2 AND scanner = 'virustotal' AND status = 'queued'"#,
				context.file_id.0,
				context.event_id,
			)
			.execute(pool)
			.await
			.wrap_err("clearing unsuccessful VirusTotal upload URL")?;
	}
	let id = upload?;
	Ok(serde_json::json!({"status": "queued", "analysis_id": id}))
}
