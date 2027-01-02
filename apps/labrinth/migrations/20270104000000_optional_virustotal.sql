ALTER TABLE virustotal_file_scans
	ADD COLUMN scanner TEXT NOT NULL DEFAULT 'clamav'
	CHECK (scanner IN ('clamav', 'virustotal'));

UPDATE virustotal_file_scans
SET scanner = 'virustotal'
WHERE analysis_id IS NOT NULL AND analysis_id NOT LIKE 'clamav-%';

ALTER TABLE virustotal_file_scans DROP CONSTRAINT virustotal_file_scans_pkey;
ALTER TABLE virustotal_file_scans ADD PRIMARY KEY (file_id, scanner);

DROP INDEX virustotal_file_scans_polling;
CREATE INDEX virustotal_file_scans_polling
	ON virustotal_file_scans (next_poll_at)
	WHERE status = 'submitted'
		OR (status = 'queued' AND scanner = 'virustotal' AND next_poll_at IS NOT NULL);

ALTER TABLE virustotal_finding_verdicts
	ADD COLUMN scanner TEXT NOT NULL DEFAULT 'clamav'
	CHECK (scanner IN ('clamav', 'virustotal'));

UPDATE virustotal_finding_verdicts verdict
SET scanner = scan.scanner
FROM virustotal_file_scans scan
WHERE verdict.scope = 'local' AND verdict.file_id = scan.file_id;

UPDATE virustotal_finding_verdicts
SET scanner = 'virustotal'
WHERE scope = 'global' AND engine_name <> 'ClamAV';

DROP INDEX virustotal_finding_verdicts_local_unique;
CREATE UNIQUE INDEX virustotal_finding_verdicts_local_unique
	ON virustotal_finding_verdicts (file_id, scanner, engine_name, category, result)
	WHERE scope = 'local';

DROP INDEX virustotal_finding_verdicts_global_unique;
CREATE UNIQUE INDEX virustotal_finding_verdicts_global_unique
	ON virustotal_finding_verdicts (sha256, scanner, engine_name, category, result)
	WHERE scope = 'global';

INSERT INTO virustotal_finding_verdicts (
	scope, file_id, sha256, engine_name, category, result, verdict,
	moderator_id, updated_at, scanner
)
SELECT scope, file_id, sha256, engine_name, category, result, verdict,
	moderator_id, updated_at, 'virustotal'
FROM virustotal_finding_verdicts
WHERE scope = 'global' AND engine_name = 'ClamAV' AND scanner = 'clamav';
