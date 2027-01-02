INSERT INTO loaders (loader, icon, metadata)
VALUES (
	'kiln',
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="7" height="7" x="14" y="3" rx="1"/><path d="M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3"/></svg>',
	'{"platform":false}'::jsonb
)
ON CONFLICT (loader) DO UPDATE SET icon = EXCLUDED.icon, metadata = EXCLUDED.metadata;

INSERT INTO loaders_project_types (joining_loader_id, joining_project_type_id)
SELECT loaders.id, project_types.id
FROM loaders
CROSS JOIN project_types
WHERE loaders.loader = 'kiln' AND project_types.name = 'mod'
ON CONFLICT DO NOTHING;

INSERT INTO loaders_project_types_games (loader_id, project_type_id, game_id)
SELECT loaders.id, project_types.id, games.id
FROM loaders
CROSS JOIN project_types
CROSS JOIN games
WHERE loaders.loader = 'kiln' AND project_types.name = 'mod' AND games.name = 'enshrouded'
ON CONFLICT DO NOTHING;

INSERT INTO loader_fields_loaders (loader_id, loader_field_id)
SELECT loaders.id, loader_fields.id
FROM loaders
CROSS JOIN loader_fields
WHERE loaders.loader = 'kiln' AND loader_fields.field IN ('game_versions', 'environment')
ON CONFLICT DO NOTHING;
