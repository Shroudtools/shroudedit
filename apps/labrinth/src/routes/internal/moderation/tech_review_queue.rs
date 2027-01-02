use std::collections::{HashMap, HashSet};

use itertools::Itertools;
use serde_json::Value;

use crate::{
	database::{
		Executor, PgPool, PgTransaction,
		advisory_lock::AdvisoryLock,
		models::{
			DBFileId, DBProjectId, DBThreadId, DBUserId, DBVersionId,
			notification_item::NotificationBuilder,
			thread_item::ThreadMessageBuilder,
		},
	},
	env::ENV,
	models::{
		notifications::{NotificationBody, VirusTotalEmailStatus},
		projects::{
			FileMalwareCheck, FileMalwareScan, MalwareScanner, MalwareStatus,
			Version, VersionStatus,
		},
		threads::MessageBody,
	},
	routes::ApiError,
	util::error::Context,
};
use xredis::RedisPool;

#[derive(Debug, Clone, Copy)]
pub enum TechReviewRemovalReason {
	ScanCompleted,
	FileDeleted,
	ReviewCompleted,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum VersionMalwareStatus {
	Pending,
	Passed,
	ReviewRequired,
	ManuallyApproved,
	UnsafeConfirmed,
	ScanFailed,
}

pub async fn add_projects(
	project_ids: &[DBProjectId],
	txn: &mut PgTransaction<'_>,
) -> Result<(), ApiError> {
	let project_ids = project_ids.iter().copied().unique().collect::<Vec<_>>();
	if project_ids.is_empty() {
		return Ok(());
	}

	let rows = sqlx::query!(
		r#"
		WITH inserted AS (
			INSERT INTO technical_review_queue (project_id)
			SELECT unnest($1::bigint[])
			ON CONFLICT (project_id) DO NOTHING
			RETURNING project_id
		)
		SELECT inserted.project_id AS "project_id!: DBProjectId",
			(
				SELECT thread.id
				FROM threads thread
				WHERE thread.mod_id = inserted.project_id
				ORDER BY thread.id
				LIMIT 1
			) AS "thread_id!: DBThreadId"
		FROM inserted
		"#,
		&project_ids.iter().map(|id| id.0).collect::<Vec<_>>(),
	)
	.fetch_all(&mut *txn)
	.await
	.wrap_internal_err("adding projects to technical review queue")?;

	for row in rows {
		ThreadMessageBuilder {
			author_id: None,
			body: MessageBody::TechReviewEntered,
			thread_id: row.thread_id,
			hide_identity: false,
		}
		.insert(txn)
		.await
		.wrap_internal_err("adding technical review queue thread message")?;
	}
	Ok(())
}

pub async fn remove_projects(
	project_ids: &[DBProjectId],
	reason: TechReviewRemovalReason,
	txn: &mut PgTransaction<'_>,
) -> Result<(), ApiError> {
	let project_ids = project_ids.iter().copied().unique().collect::<Vec<_>>();
	if project_ids.is_empty() {
		return Ok(());
	}

	let rows = sqlx::query!(
		r#"
		WITH removed AS (
			DELETE FROM technical_review_queue
			WHERE project_id = ANY($1::bigint[])
			RETURNING project_id
		)
		SELECT removed.project_id AS "project_id!: DBProjectId",
			(
				SELECT thread.id
				FROM threads thread
				WHERE thread.mod_id = removed.project_id
				ORDER BY thread.id
				LIMIT 1
			) AS "thread_id!: DBThreadId"
		FROM removed
		"#,
		&project_ids.iter().map(|id| id.0).collect::<Vec<_>>(),
	)
	.fetch_all(&mut *txn)
	.await
	.wrap_internal_err("removing projects from technical review queue")?;

	let body = match reason {
		TechReviewRemovalReason::ScanCompleted
		| TechReviewRemovalReason::ReviewCompleted => MessageBody::TechReviewExited,
		TechReviewRemovalReason::FileDeleted => {
			MessageBody::TechReviewExitFileDeleted
		}
	};
	for row in rows {
		ThreadMessageBuilder {
			author_id: None,
			body: body.clone(),
			thread_id: row.thread_id,
			hide_identity: false,
		}
		.insert(txn)
		.await
		.wrap_internal_err("adding technical review exit thread message")?;
	}
	Ok(())
}

pub(crate) struct FileScanResult {
	pub project_id: DBProjectId,
	pub version_id: DBVersionId,
	pub version_status: VersionStatus,
	pub malware: FileMalwareScan,
	pub scan_complete: bool,
	pub unresolved: bool,
	pub confirmed: bool,
	pub report_scanner: MalwareScanner,
}

pub(crate) async fn file_scan_results<'a>(
	executor: impl Executor<'a, Database = sqlx::Postgres>,
	version_ids: &[DBVersionId],
	project_ids: &[DBProjectId],
) -> Result<HashMap<DBFileId, FileScanResult>, ApiError> {
	if version_ids.is_empty() && project_ids.is_empty() {
		return Ok(HashMap::new());
	}

	let rows = sqlx::query!(
		r#"
		SELECT f.id, v.mod_id, f.version_id, v.status AS version_status,
			s.status::text AS "scan_status?", s.analysis_id AS "analysis_id?", s.scanner AS "scanner?",
			s.submitted_at AS "submitted_at?",
			s.analysis AS "analysis?: sqlx::types::Json<Value>",
			(
				SELECT jsonb_agg(
					jsonb_build_array(d.engine_name, d.category, d.result, d.verdict::text)
					ORDER BY d.engine_name, d.category, d.result, (d.scope = 'local') DESC
				)
				FROM virustotal_finding_verdicts d
				WHERE d.sha256 = s.sha256 AND d.scanner = s.scanner
					AND (
						(d.scope = 'local' AND d.file_id = f.id AND d.updated_at >= s.checked_at)
						OR d.scope = 'global'
					)
			) AS "decisions?: sqlx::types::Json<Vec<[String; 4]>>"
		FROM versions v
		INNER JOIN files f ON f.version_id = v.id
		LEFT JOIN virustotal_file_scans s ON s.file_id = f.id
		WHERE v.id = ANY($1::bigint[]) OR v.mod_id = ANY($2::bigint[])
		"#,
		&version_ids.iter().map(|id| id.0).collect::<Vec<_>>(),
		&project_ids.iter().map(|id| id.0).collect::<Vec<_>>(),
	)
	.fetch_all(executor)
	.await
	.wrap_internal_err("reading file malware scans")?;

	let mut results: HashMap<DBFileId, FileScanResult> = HashMap::new();
	for row in rows {
		let scanner = if row.scanner.as_deref() == Some("virustotal") {
			MalwareScanner::Virustotal
		} else {
			MalwareScanner::Clamav
		};
		let result =
			results
				.entry(DBFileId(row.id))
				.or_insert_with(|| FileScanResult {
					project_id: DBProjectId(row.mod_id),
					version_id: DBVersionId(row.version_id),
					version_status: VersionStatus::from_string(
						&row.version_status,
					),
					malware: FileMalwareScan::default(),
					scan_complete: false,
					unresolved: false,
					confirmed: false,
					report_scanner: MalwareScanner::Clamav,
				});
		let complete = matches!(
			row.scan_status.as_deref(),
			Some("completed" | "failed" | "unknown")
		);
		let mut check = FileMalwareCheck {
			scanner,
			status: MalwareStatus::Pending,
			requested: row.scan_status.is_some(),
			failed: matches!(
				row.scan_status.as_deref(),
				Some("failed" | "unknown")
			),
			analysis_url: row
				.analysis_id
				.as_ref()
				.filter(|_| {
					scanner == MalwareScanner::Virustotal
						&& row.submitted_at.is_some()
				})
				.map(|id| {
					format!("https://www.virustotal.com/gui/file-analysis/{id}")
				}),
		};
		if row.scan_status.as_deref() == Some("completed")
			&& row.submitted_at.is_some()
		{
			let decisions =
				row.decisions.map(|value| value.0).unwrap_or_default();
			match row.analysis.as_ref().and_then(|analysis| {
				assess_analysis(&analysis.0, &decisions, scanner)
			}) {
				Some((status, unresolved, confirmed)) => {
					check.status = status;
					result.unresolved |= unresolved;
					result.confirmed |= confirmed;
				}
				None => check.failed = true,
			}
		}
		if scanner == MalwareScanner::Clamav {
			result.scan_complete = complete;
		}
		result.malware.checks.push(check);
	}
	for result in results.values_mut() {
		if !result
			.malware
			.checks
			.iter()
			.any(|check| check.scanner == MalwareScanner::Clamav)
		{
			result.malware.checks.push(FileMalwareCheck {
				scanner: MalwareScanner::Clamav,
				status: MalwareStatus::Pending,
				requested: false,
				failed: false,
				analysis_url: None,
			});
		}
		if ENV.VIRUSTOTAL_ENABLED
			&& !result
				.malware
				.checks
				.iter()
				.any(|check| check.scanner == MalwareScanner::Virustotal)
		{
			result.malware.checks.push(FileMalwareCheck {
				scanner: MalwareScanner::Virustotal,
				status: MalwareStatus::Pending,
				requested: false,
				failed: false,
				analysis_url: None,
			});
		}
		result
			.malware
			.checks
			.sort_by_key(|check| check.scanner == MalwareScanner::Virustotal);
		let primary = result
			.malware
			.checks
			.iter()
			.find(|check| check.scanner == MalwareScanner::Clamav)
			.expect("primary scan exists");
		result.malware.status = primary.status;
		result.malware.failed = primary.failed;
		if result
			.malware
			.checks
			.iter()
			.any(|check| check.status == MalwareStatus::Blocked)
		{
			result.malware.status = MalwareStatus::Blocked;
		} else if primary.status.allows_download()
			&& result
				.malware
				.checks
				.iter()
				.any(|check| check.status == MalwareStatus::ManuallyApproved)
		{
			result.malware.status = MalwareStatus::ManuallyApproved;
		}
		let selected = result
			.malware
			.checks
			.iter()
			.find(|check| check.status == MalwareStatus::Blocked)
			.or_else(|| {
				(primary.requested && !primary.status.allows_download())
					.then_some(primary)
			})
			.or_else(|| {
				result.malware.checks.iter().find(|check| {
					check.scanner == MalwareScanner::Virustotal
						&& check.requested
				})
			})
			.unwrap_or(primary);
		result.report_scanner = selected.scanner;
		result.malware.analysis_url =
			selected.analysis_url.clone().or_else(|| {
				result.malware.checks.iter().find_map(|check| {
					(check.scanner == MalwareScanner::Virustotal)
						.then(|| check.analysis_url.clone())
						.flatten()
				})
			});
	}
	Ok(results)
}

pub(crate) async fn version_malware_statuses<'a>(
	executor: impl Executor<'a, Database = sqlx::Postgres>,
	version_ids: &[DBVersionId],
) -> Result<HashMap<DBVersionId, (DBProjectId, VersionMalwareStatus)>, ApiError>
{
	if version_ids.is_empty() {
		return Ok(HashMap::new());
	}

	let scans = file_scan_results(executor, version_ids, &[]).await?;
	let mut by_version: HashMap<
		DBVersionId,
		(DBProjectId, Vec<FileScanResult>),
	> = HashMap::new();
	for scan in scans.into_values() {
		by_version
			.entry(scan.version_id)
			.or_insert_with(|| (scan.project_id, Vec::new()))
			.1
			.push(scan);
	}

	Ok(by_version
		.into_iter()
		.map(|(version_id, (project_id, scans))| {
			let status = if scans.iter().any(|scan| scan.unresolved) {
				VersionMalwareStatus::ReviewRequired
			} else if scans.iter().any(|scan| scan.malware.failed) {
				VersionMalwareStatus::ScanFailed
			} else if scans.iter().any(|scan| scan.confirmed) {
				VersionMalwareStatus::UnsafeConfirmed
			} else if scans.iter().any(|scan| !scan.scan_complete) {
				VersionMalwareStatus::Pending
			} else if scans
				.iter()
				.any(|scan| scan.malware.status == MalwareStatus::Pending)
			{
				VersionMalwareStatus::ScanFailed
			} else if scans.iter().any(|scan| {
				scan.malware.status == MalwareStatus::ManuallyApproved
			}) {
				VersionMalwareStatus::ManuallyApproved
			} else {
				VersionMalwareStatus::Passed
			};
			(version_id, (project_id, status))
		})
		.collect())
}

pub(crate) async fn notify_version_malware_status_changes(
	before: &HashMap<DBVersionId, (DBProjectId, VersionMalwareStatus)>,
	after: &HashMap<DBVersionId, (DBProjectId, VersionMalwareStatus)>,
	txn: &mut PgTransaction<'_>,
	redis: &RedisPool,
) -> Result<(), ApiError> {
	let mut users_by_project: HashMap<DBProjectId, Vec<DBUserId>> =
		HashMap::new();
	for (version_id, (project_id, status)) in after {
		if before
			.get(version_id)
			.is_some_and(|(_, old_status)| old_status == status)
		{
			continue;
		}
		let email_status = match status {
			VersionMalwareStatus::Pending => continue,
			VersionMalwareStatus::Passed => VirusTotalEmailStatus::Passed,
			VersionMalwareStatus::ReviewRequired => {
				VirusTotalEmailStatus::ReviewRequired
			}
			VersionMalwareStatus::ManuallyApproved => {
				VirusTotalEmailStatus::ManuallyApproved
			}
			VersionMalwareStatus::UnsafeConfirmed => {
				VirusTotalEmailStatus::UnsafeConfirmed
			}
			VersionMalwareStatus::ScanFailed => {
				VirusTotalEmailStatus::ScanFailed
			}
		};
		let users = if let Some(users) = users_by_project.get(project_id) {
			users.clone()
		} else {
			let users = project_team_members(*project_id, txn).await?;
			users_by_project.insert(*project_id, users.clone());
			users
		};
		if users.is_empty() {
			continue;
		}
		NotificationBuilder {
			body: NotificationBody::VirusTotalStatusUpdated {
				project_id: (*project_id).into(),
				version_id: Some((*version_id).into()),
				status: email_status,
			},
		}
		.insert_many(users, txn, redis)
		.await
		.wrap_internal_err("queuing VirusTotal status email")?;
	}
	Ok(())
}

pub(crate) async fn notify_information_requested(
	project_id: DBProjectId,
	version_id: DBVersionId,
	txn: &mut PgTransaction<'_>,
	redis: &RedisPool,
) -> Result<(), ApiError> {
	let users = project_team_members(project_id, txn).await?;
	if users.is_empty() {
		return Ok(());
	}
	NotificationBuilder {
		body: NotificationBody::ModerationInformationRequested {
			project_id: project_id.into(),
			version_id: version_id.into(),
		},
	}
	.insert_many(users, txn, redis)
	.await
	.wrap_internal_err("queuing moderation information request email")?;
	Ok(())
}

async fn project_team_members(
	project_id: DBProjectId,
	txn: &mut PgTransaction<'_>,
) -> Result<Vec<DBUserId>, ApiError> {
	sqlx::query_scalar!(
		r#"
		SELECT team_members.user_id AS "user_id!: DBUserId"
		FROM mods
		INNER JOIN team_members ON team_members.team_id = mods.team_id
		WHERE mods.id = $1 AND team_members.accepted
		"#,
		project_id.0,
	)
	.fetch_all(&mut *txn)
	.await
	.wrap_internal_err("fetching project members for malware status email")
}

fn assess_analysis(
	analysis: &Value,
	decisions: &[[String; 4]],
	scanner: MalwareScanner,
) -> Option<(MalwareStatus, bool, bool)> {
	let malicious = analysis["stats"]["malicious"].as_u64()?;
	let suspicious = analysis["stats"]["suspicious"].as_u64()?;
	let findings = analysis["results"].as_object()?;
	if findings.is_empty() {
		return None;
	}
	let threshold = u64::from(
		match scanner {
			MalwareScanner::Clamav => 1,
			MalwareScanner::Virustotal => ENV.VIRUSTOTAL_DETECTION_THRESHOLD,
		}
		.max(1),
	);
	let mut unresolved = false;
	let mut confirmed = false;
	let mut manually_approved = false;
	let mut clean_result = false;
	let mut malicious_seen = 0;
	let mut suspicious_seen = 0;
	for (key, finding) in findings {
		let category = finding["category"].as_str()?;
		match category {
			"malicious" => malicious_seen += 1,
			"suspicious" => suspicious_seen += 1,
			"harmless" | "undetected" => {
				clean_result = true;
				continue;
			}
			_ => continue,
		}
		if malicious < threshold && suspicious == 0 {
			continue;
		}
		let engine = finding["engine_name"].as_str().unwrap_or(key);
		let result = finding["result"].as_str().unwrap_or_default();
		match decisions
			.iter()
			.find(|decision| {
				decision[0] == engine
					&& decision[1] == category
					&& decision[2] == result
			})
			.map(|decision| decision[3].as_str())
		{
			Some("safe") => manually_approved = true,
			Some("unsafe") => confirmed = true,
			_ => unresolved = true,
		}
	}
	if malicious_seen != malicious
		|| suspicious_seen != suspicious
		|| (!clean_result && malicious_seen == 0 && suspicious_seen == 0)
	{
		return None;
	}
	let status = if unresolved || confirmed {
		MalwareStatus::Blocked
	} else if manually_approved {
		MalwareStatus::ManuallyApproved
	} else {
		MalwareStatus::Passed
	};
	Some((status, unresolved, confirmed))
}

pub(crate) async fn attach_file_scans(
	pool: &PgPool,
	versions: &mut [Version],
) -> Result<(), ApiError> {
	let version_ids = versions
		.iter()
		.filter(|version| !version.files.is_empty())
		.map(|version| version.id.into())
		.collect::<Vec<_>>();
	let mut scans = file_scan_results(pool, &version_ids, &[]).await?;
	let counts = scans.values().counts_by(|scan| scan.version_id);
	for version in versions {
		let version_id = version.id.into();
		if counts.get(&version_id).copied().unwrap_or_default()
			== version.files.len()
		{
			for file in &mut version.files {
				if let Some(scan) =
					file.id.and_then(|id| scans.remove(&id.into()))
				{
					file.malware = scan.malware;
				}
			}
		}
	}
	Ok(())
}

pub async fn sync_projects(
	project_ids: &[DBProjectId],
	removal_reason: TechReviewRemovalReason,
	txn: &mut PgTransaction<'_>,
) -> Result<(), ApiError> {
	let project_ids = project_ids
		.iter()
		.copied()
		.unique()
		.sorted_unstable_by_key(|id| id.0)
		.collect::<Vec<_>>();
	lock_projects(&project_ids, txn).await?;
	let scans = file_scan_results(&mut *txn, &[], &project_ids).await?;
	let needs_review = scans
		.values()
		.filter(|scan| scan.unresolved || scan.malware.failed)
		.map(|scan| scan.project_id)
		.collect::<HashSet<_>>();
	let pending = scans
		.values()
		.filter(|scan| !scan.scan_complete)
		.map(|scan| scan.project_id)
		.collect::<HashSet<_>>();
	let queued = sqlx::query_scalar!(
		r#"SELECT project_id AS "project_id!: DBProjectId"
		FROM technical_review_queue WHERE project_id = ANY($1::bigint[])"#,
		&project_ids.iter().map(|id| id.0).collect::<Vec<_>>(),
	)
	.fetch_all(&mut *txn)
	.await
	.wrap_internal_err("checking projects already in technical review queue")?
	.into_iter()
	.collect::<HashSet<_>>();
	let (waiting, finished): (Vec<_>, Vec<_>) =
		project_ids.into_iter().partition(|project_id| {
			needs_review.contains(project_id)
				|| (pending.contains(project_id) && queued.contains(project_id))
		});
	add_projects(&waiting, txn).await?;
	remove_projects(&finished, removal_reason, txn).await
}

pub async fn reconcile_cleared_projects(pool: &PgPool) -> Result<(), ApiError> {
	let project_ids = sqlx::query_scalar!(
		r#"SELECT project_id AS "project_id!: DBProjectId" FROM technical_review_queue ORDER BY project_id"#,
	)
	.fetch_all(pool)
	.await
	.wrap_internal_err("reading existing technical review queue entries")?;

	for project_ids in project_ids.chunks(32) {
		let mut txn = pool.begin().await.wrap_internal_err(
			"starting technical review queue reconciliation",
		)?;
		lock_projects(project_ids, &mut txn).await?;
		let scans = file_scan_results(&mut txn, &[], project_ids).await?;
		let awaiting_clearance = scans
			.values()
			.filter(|scan| {
				!scan.scan_complete || scan.unresolved || scan.malware.failed
			})
			.map(|scan| scan.project_id)
			.collect::<HashSet<_>>();
		let cleared = project_ids
			.iter()
			.copied()
			.filter(|id| !awaiting_clearance.contains(id))
			.collect::<Vec<_>>();
		remove_projects(
			&cleared,
			TechReviewRemovalReason::ScanCompleted,
			&mut txn,
		)
		.await?;
		txn.commit().await.wrap_internal_err(
			"committing technical review queue reconciliation",
		)?;
	}
	Ok(())
}

async fn lock_projects(
	project_ids: &[DBProjectId],
	txn: &mut PgTransaction<'_>,
) -> Result<(), ApiError> {
	for &project_id in project_ids {
		AdvisoryLock::VirusTotalProject(project_id)
			.acquire(txn)
			.await
			.wrap_internal_err(
				"locking project for technical review queue sync",
			)?;
	}
	Ok(())
}
