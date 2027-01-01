INSERT INTO project_types (name)
VALUES ('blueprint')
ON CONFLICT (name) DO NOTHING;

INSERT INTO loaders_project_types (joining_loader_id, joining_project_type_id)
SELECT loaders_project_types.joining_loader_id, blueprint_project_type.id
FROM loaders_project_types
INNER JOIN project_types AS legacy_project_type
	ON legacy_project_type.id = loaders_project_types.joining_project_type_id
INNER JOIN project_types AS blueprint_project_type
	ON blueprint_project_type.name = 'blueprint'
WHERE legacy_project_type.name = 'schematic'
ON CONFLICT DO NOTHING;

INSERT INTO loaders_project_types_games (loader_id, project_type_id, game_id)
SELECT loaders_project_types_games.loader_id, blueprint_project_type.id, loaders_project_types_games.game_id
FROM loaders_project_types_games
INNER JOIN project_types AS legacy_project_type
	ON legacy_project_type.id = loaders_project_types_games.project_type_id
INNER JOIN project_types AS blueprint_project_type
	ON blueprint_project_type.name = 'blueprint'
WHERE legacy_project_type.name = 'schematic'
ON CONFLICT DO NOTHING;

UPDATE categories
SET project_type = blueprint_project_type.id
FROM project_types AS legacy_project_type
CROSS JOIN project_types AS blueprint_project_type
WHERE categories.project_type = legacy_project_type.id
	AND legacy_project_type.name = 'schematic'
	AND blueprint_project_type.name = 'blueprint';

ALTER TABLE mods DROP CONSTRAINT IF EXISTS mods_project_type_fkey;

UPDATE mods
SET project_type = 'blueprint'
WHERE project_type = 'schematic';

ALTER TABLE mods
	ADD CONSTRAINT mods_project_type_fkey
	FOREIGN KEY (project_type) REFERENCES project_types(name);

UPDATE mods
SET components = components - 'schematic' || jsonb_build_object('blueprint', components->'schematic')
WHERE components ? 'schematic';

UPDATE versions
SET components = components - 'schematic' || jsonb_build_object('blueprint', components->'schematic')
WHERE components ? 'schematic';

UPDATE loader_fields
SET field = replace(field, 'schematic', 'blueprint')
WHERE field LIKE '%schematic%';

DELETE FROM loaders_project_types_games
WHERE project_type_id = (SELECT id FROM project_types WHERE name = 'schematic');

DELETE FROM loaders_project_types
WHERE joining_project_type_id = (SELECT id FROM project_types WHERE name = 'schematic');

DELETE FROM project_types
WHERE name = 'schematic';
