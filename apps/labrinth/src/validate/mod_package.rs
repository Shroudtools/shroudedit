use std::io::{Cursor, Read};

use bytes::Bytes;
use serde::Deserialize;
use serde_json::Value;
use zip::ZipArchive;

const MAX_MANIFEST_BYTES: u64 = 1024 * 1024;

#[derive(Deserialize)]
pub struct PackageDependency {
	pub id: String,
	pub version: String,
	pub optional: Option<bool>,
}

pub struct PackageMetadata {
	pub dependencies: Vec<PackageDependency>,
}

pub(super) struct ModPackageRules<'a> {
	pub manifest: &'a jsonschema::Validator,
	pub extension: Option<&'a jsonschema::Validator>,
	pub format: ModManifestFormat,
	pub identity_only: bool,
	pub allow_api_dependency: bool,
}

#[derive(Clone, Copy, PartialEq)]
pub(super) enum ModManifestFormat {
	ModJson,
	Kiln,
}

impl ModManifestFormat {
	fn filename(self) -> &'static str {
		match self {
			Self::ModJson => "mod.json",
			Self::Kiln => "kiln.mod.json",
		}
	}
	fn max_bytes(self) -> u64 {
		match self {
			Self::ModJson => MAX_MANIFEST_BYTES,
			Self::Kiln => 4 * MAX_MANIFEST_BYTES,
		}
	}
}

pub(super) fn schema_validator(schema: &str) -> jsonschema::Validator {
	jsonschema::validator_for(
		&serde_json::from_str::<Value>(schema)
			.expect("bundled manifest schema is JSON"),
	)
	.expect("bundled manifest schema is valid")
}

fn read_json(
	archive: &mut ZipArchive<Cursor<Bytes>>,
	path: &str,
	format: ModManifestFormat,
) -> Result<Value, String> {
	let entry = archive
		.by_name(path)
		.map_err(|error| format!("{path}: {error}"))?;
	let mut contents = Vec::new();
	entry
		.take(format.max_bytes() + 1)
		.read_to_end(&mut contents)
		.map_err(|error| format!("{path}: {error}"))?;
	if contents.len() as u64 > format.max_bytes() {
		return Err(format!("{path} exceeds the manifest size limit"));
	}
	if format == ModManifestFormat::Kiln {
		return super::jsonc::parse_jsonc(&contents)
			.map_err(|error| format!("{path}: {error}"));
	}
	serde_json::from_slice(&contents)
		.map_err(|error| format!("{path}: {error}"))
}

pub(super) fn validate_package(
	data: Bytes,
	expected_slug: Option<&str>,
	expected_version: &str,
	rules: ModPackageRules<'_>,
) -> Result<Option<PackageMetadata>, String> {
	let mut archive = ZipArchive::new(Cursor::new(data))
		.map_err(|error| format!("invalid mod ZIP: {error}"))?;
	let manifest_filename = rules.format.filename();
	let manifest_suffix = format!("/{manifest_filename}");
	let manifests = archive
		.file_names()
		.filter(|path| {
			*path == manifest_filename || path.ends_with(&manifest_suffix)
		})
		.map(str::to_owned)
		.collect::<Vec<_>>();
	let manifest_path = match manifests.as_slice() {
		[path] => path,
		[] if rules.identity_only => return Ok(None),
		[] => {
			return Err(format!("the ZIP must contain a {manifest_filename}"));
		}
		_ => {
			return Err(format!(
				"the ZIP contains more than one {manifest_filename}"
			));
		}
	};
	let manifest = read_json(&mut archive, manifest_path, rules.format)?;
	rules.manifest.validate(&manifest).map_err(|error| {
		format!(
			"{manifest_path} does not match the package schema at {}: {error}",
			error.instance_path
		)
	})?;
	let slug =
		expected_slug.ok_or("the project has no slug for its manifest id")?;
	if manifest["id"].as_str() != Some(slug.to_ascii_lowercase().as_str()) {
		return Err(format!(
			"{manifest_filename}.id must match project slug '{slug}'"
		));
	}
	if rules.identity_only {
		return Ok(None);
	}
	let version = manifest["version"]
		.as_str()
		.ok_or("mod.json.version must be a string")?;
	if rules.format != ModManifestFormat::Kiln {
		semver::Version::parse(version)
			.map_err(|error| format!("invalid mod.json.version: {error}"))?;
	}
	if version != expected_version {
		return Err(format!(
			"{manifest_filename}.version '{version}' must match published version '{expected_version}'"
		));
	}
	if rules.format == ModManifestFormat::Kiln {
		return Ok(None);
	}
	let dependencies = serde_json::from_value::<Vec<PackageDependency>>(
		manifest
			.get("dependencies")
			.cloned()
			.unwrap_or_else(|| Value::Array(Vec::new())),
	)
	.map_err(|error| format!("mod.json.dependencies: {error}"))?;
	for dependency in &dependencies {
		if !rules.allow_api_dependency || dependency.id != "shroudforge-api" {
			semver::VersionReq::parse(&dependency.version).map_err(
				|error| {
					format!(
						"invalid version requirement for '{}': {error}",
						dependency.id
					)
				},
			)?;
		}
	}
	if let Some(validator) = rules.extension {
		let prefix = manifest_path
			.strip_suffix("mod.json")
			.expect("manifest suffix was checked");
		let extension_path = format!("{prefix}extended.mod.json");
		let extensions = archive
			.file_names()
			.filter(|path| {
				*path == "extended.mod.json"
					|| path.ends_with("/extended.mod.json")
			})
			.collect::<Vec<_>>();
		if extensions.len() > 1
			|| extensions
				.first()
				.is_some_and(|path| *path != extension_path)
		{
			return Err(
				"extended.mod.json must belong to the same mod.json".into()
			);
		}
		if !extensions.is_empty() {
			let extension =
				read_json(&mut archive, &extension_path, rules.format)?;
			validator.validate(&extension).map_err(|error| {
				format!(
					"{extension_path} does not match the package schema at {}: {error}",
					error.instance_path
				)
			})?;
		}
	}
	Ok(Some(PackageMetadata { dependencies }))
}
