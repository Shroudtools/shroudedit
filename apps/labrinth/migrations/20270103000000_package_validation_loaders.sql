INSERT INTO loaders_project_types (joining_loader_id, joining_project_type_id)
SELECT loaders.id, project_types.id
FROM
	loaders
	CROSS JOIN project_types
WHERE
	(loaders.loader = 'kiln' AND project_types.name IN ('modpack', 'blueprint'))
	OR (loaders.loader IN ('shroudforge', 'eml', 'shroudtopia') AND project_types.name = 'modpack')
ON CONFLICT DO NOTHING;

INSERT INTO loaders_project_types_games (loader_id, project_type_id, game_id)
SELECT loaders.id, project_types.id, games.id
FROM
	loaders
	CROSS JOIN project_types
	CROSS JOIN games
WHERE
	games.name = 'enshrouded'
	AND (
		(loaders.loader = 'kiln' AND project_types.name IN ('modpack', 'blueprint'))
		OR (loaders.loader IN ('shroudforge', 'eml', 'shroudtopia') AND project_types.name = 'modpack')
	)
ON CONFLICT DO NOTHING;

INSERT INTO loader_fields_loaders (loader_id, loader_field_id)
SELECT loaders.id, loader_fields.id
FROM
	loaders
	CROSS JOIN loader_fields
WHERE
	loaders.loader = 'kiln'
	AND loader_fields.field IN (
		'blueprint_format_version',
		'world_editor_version',
		'blueprint_width',
		'blueprint_height',
		'blueprint_depth',
		'blueprint_installation'
	)
ON CONFLICT DO NOTHING;

INSERT INTO loader_fields_loaders (loader_id, loader_field_id)
SELECT loaders.id, loader_fields.id
FROM
	loaders
	CROSS JOIN loader_fields
WHERE
	loaders.loader IN ('kiln', 'eml', 'shroudtopia', 'shroudforge')
	AND loader_fields.field = 'modpack_loaders'
ON CONFLICT DO NOTHING;

INSERT INTO loader_field_enum_values (enum_id, value)
SELECT loader_field_enums.id, loaders.loader
FROM
	loader_field_enums
	CROSS JOIN loaders
WHERE
	loader_field_enums.enum_name = 'modpack_loaders'
	AND loaders.loader IN ('shroudforge', 'kiln', 'eml', 'shroudtopia')
ON CONFLICT (enum_id, value) DO NOTHING;

UPDATE loader_fields SET optional = TRUE WHERE field IN ('world_editor_version', 'modpack_loaders');

UPDATE loader_fields
SET
	min_val = 1,
	max_val = 65536
WHERE field IN ('blueprint_width', 'blueprint_height', 'blueprint_depth');
