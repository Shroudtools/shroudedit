INSERT INTO loader_field_enum_values (enum_id, value, created, metadata)
SELECT loader_field_enums.id, versions.value, versions.created, versions.metadata
FROM loader_field_enums
CROSS JOIN (
	VALUES
		('1.0.2.5', '2026-12-15T14:24:02Z'::timestamptz, '{"type":"release","major":false,"revision":1326332}'::jsonb)
) AS versions(value, created, metadata)
WHERE loader_field_enums.enum_name = 'game_versions'
ON CONFLICT (enum_id, value) DO UPDATE SET
	created = EXCLUDED.created,
	metadata = EXCLUDED.metadata;
