INSERT INTO loader_field_enum_values (enum_id, value, created, metadata)
SELECT loader_field_enums.id, versions.value, versions.created, versions.metadata
FROM loader_field_enums
CROSS JOIN (
	VALUES
		('1.0.2.0', '2026-12-01T00:00:00Z'::timestamptz, '{"type":"release","major":false,"revision":1313305}'::jsonb),
		('1.0.2.2', '2026-12-01T00:00:00Z'::timestamptz, '{"type":"release","major":false,"revision":1313305}'::jsonb),
		('1.0.2.3', '2026-12-03T00:00:00Z'::timestamptz, '{"type":"release","major":false,"revision":1317040}'::jsonb),
		('1.0.2.4', '2026-12-09T00:00:00Z'::timestamptz, '{"type":"release","major":false,"revision":1321983}'::jsonb)
) AS versions(value, created, metadata)
WHERE loader_field_enums.enum_name = 'game_versions'
ON CONFLICT (enum_id, value) DO UPDATE SET
	created = EXCLUDED.created,
	metadata = EXCLUDED.metadata;
