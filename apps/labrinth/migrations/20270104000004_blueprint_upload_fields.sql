UPDATE loader_fields
SET
	min_val = 1,
	max_val = 2147483647
WHERE field = 'blueprint_format_version';

UPDATE loader_fields
SET optional = TRUE
WHERE field IN ('blueprint_width', 'blueprint_height', 'blueprint_depth', 'world_editor_version');
