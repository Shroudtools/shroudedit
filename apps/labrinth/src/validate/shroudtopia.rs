use std::sync::LazyLock;

use bytes::Bytes;

use super::mod_package::{
	ModManifestFormat, ModPackageRules, PackageMetadata, schema_validator,
};

const IDENTITY_SCHEMA: &str =
	include_str!("schemas/shroudtopia/identity.schema.json");

static IDENTITY_VALIDATOR: LazyLock<jsonschema::Validator> =
	LazyLock::new(|| schema_validator(IDENTITY_SCHEMA));

pub fn package_validator(include_schemas: bool) -> super::PackageValidatorInfo {
	super::PackageValidatorInfo {
		formats: Vec::new(),
		name: "Shroudtopia · Mod".to_string(),
		schema_version: None,
		manifest_filename: "mod.json".to_string(),
		check_scope: "identity".to_string(),
		id: "shroudtopia-mod".to_string(),
		project_type: "mod".to_string(),
		file_extensions: vec!["zip".to_string()],
		exact_file_count: None,
		schemas: if include_schemas {
			vec![super::package_validator_schema(IDENTITY_SCHEMA)]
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
			manifest: &IDENTITY_VALIDATOR,
			extension: None,
			format: ModManifestFormat::ModJson,
			identity_only: true,
			allow_api_dependency: false,
		},
	)
}
