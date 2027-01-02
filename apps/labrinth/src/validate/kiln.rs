use std::sync::LazyLock;

use bytes::Bytes;

use super::mod_package::{
	ModManifestFormat, ModPackageRules, PackageMetadata, schema_validator,
};

const MANIFEST_SCHEMA: &str = include_str!("schemas/kiln/kiln.mod.schema.json");
const SCHEMA_SOURCE: &str = "https://github.com/Kiln-Team/kiln/blob/9a07aa7a15c05edc0357b3a71371dc55feb44ecb/schema/kiln.mod.schema.json";

static MANIFEST_VALIDATOR: LazyLock<jsonschema::Validator> =
	LazyLock::new(|| schema_validator(MANIFEST_SCHEMA));

pub fn package_validator(include_schemas: bool) -> super::PackageValidatorInfo {
	super::PackageValidatorInfo {
		formats: Vec::new(),
		name: "Kiln · Mod".to_string(),
		schema_version: Some("2".to_string()),
		manifest_filename: "kiln.mod.json".to_string(),
		check_scope: "manifest".to_string(),
		id: "kiln-mod".to_string(),
		project_type: "mod".to_string(),
		file_extensions: vec!["zip".to_string(), "kiln".to_string()],
		exact_file_count: None,
		schemas: if include_schemas {
			vec![super::PackageValidatorSchema {
				source: SCHEMA_SOURCE.to_string(),
				document: serde_json::from_str(MANIFEST_SCHEMA)
					.expect("bundled Kiln schema is JSON"),
			}]
		} else {
			Vec::new()
		},
	}
}

pub fn validate_package(
	data: Bytes,
	expected_slug: Option<&str>,
	expected_version: &str,
) -> Result<Option<PackageMetadata>, String> {
	super::mod_package::validate_package(
		data,
		expected_slug,
		expected_version,
		ModPackageRules {
			manifest: &MANIFEST_VALIDATOR,
			extension: None,
			format: ModManifestFormat::Kiln,
			identity_only: false,
			allow_api_dependency: false,
		},
	)
}
