use crate::database::models::loader_fields::{VersionField, VersionFieldValue};
use crate::models::projects::Loader;
use crate::validate::{ValidationError, ValidationResult};
use bytes::Bytes;
use std::borrow::Cow;

pub fn package_validator(include_schemas: bool) -> super::PackageValidatorInfo {
	let schema = super::package_validator_schema(include_str!(
		"schemas/sfbp/8/manifest.schema.json"
	));
	let formats = vec![
		super::PackageFormat {
			version: 7,
			source: "https://shroudforge.net/schemas/sfbp/v7.txt".into(),
		},
		super::PackageFormat {
			version: 8,
			source: schema.source.clone(),
		},
	];
	let schemas = if include_schemas {
		vec![schema]
	} else {
		Vec::new()
	};
	super::PackageValidatorInfo {
		formats,
		name: "ShroudForge · Blueprint".to_string(),
		schema_version: Some("8".to_string()),
		manifest_filename: ".sfbp".to_string(),
		check_scope: "blueprint".to_string(),
		id: "shroudforge-blueprint".to_string(),
		project_type: "blueprint".to_string(),
		file_extensions: vec!["sfbp".to_string()],
		exact_file_count: None,
		schemas,
	}
}

fn invalid(message: impl Into<String>) -> ValidationError {
	ValidationError::InvalidInput(Cow::Owned(message.into()))
}

pub(super) fn integer_field(
	fields: &[VersionField],
	name: &str,
) -> Option<i32> {
	fields.iter().find_map(|field| {
		(field.field_name == name)
			.then_some(&field.value)
			.and_then(|value| match value {
				VersionFieldValue::Integer(value) => Some(*value),
				_ => None,
			})
	})
}

pub async fn validate_file(
	data: Bytes,
	loaders: Vec<Loader>,
	fields: Vec<VersionField>,
) -> Result<ValidationResult, ValidationError> {
	if loaders.len() != 1 || loaders[0].0 != "shroudforge" {
		return Err(invalid("sfbp requires only the `shroudforge` loader"));
	}
	let detected = actix_web::web::block(move || detect_format(&data))
		.await?
		.ok_or_else(|| invalid("unrecognized sfbp format"))?;
	if integer_field(&fields, "blueprint_format_version") != Some(detected) {
		return Err(invalid("selected sfbp format does not match the file"));
	}
	Ok(ValidationResult::Pass)
}

pub fn detect_format(data: &[u8]) -> Option<i32> {
	let text = std::str::from_utf8(data).ok()?;
	if text.lines().next()? == "SHROUDFORGE_WORLD_BLUEPRINT_V7" {
		return Some(7);
	}
	let value: serde_json::Value = serde_json::from_slice(data).ok()?;
	(value.get("formatVersion")?.as_f64()? == 8.0).then_some(8)
}
