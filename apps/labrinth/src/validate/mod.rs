use crate::database::PgTransaction;
use crate::models::projects::{FileType, Loader};
use bytes::Bytes;
use thiserror::Error;
use xredis::RedisPool;

pub mod archive;
mod blueprint;
pub mod blueprint_v8;
pub mod eml;
mod jsonc;
pub mod kiln;
pub mod kiln_blueprint;
pub mod kiln_pack;
pub mod mod_package;
pub mod project;
pub mod sfpack;
pub mod shroudforge;
pub mod shroudtopia;

#[derive(
	Clone, Debug, serde::Serialize, serde::Deserialize, utoipa::ToSchema,
)]
pub struct PackageValidatorSchema {
	pub source: String,
	#[schema(value_type = Object)]
	pub document: serde_json::Value,
}

#[derive(
	Clone, Debug, serde::Serialize, serde::Deserialize, utoipa::ToSchema,
)]
pub struct PackageFormat {
	pub version: u32,
	pub source: String,
}

#[derive(
	Clone, Debug, serde::Serialize, serde::Deserialize, utoipa::ToSchema,
)]
pub struct PackageValidatorInfo {
	pub name: String,
	pub schema_version: Option<String>,
	pub manifest_filename: String,
	pub check_scope: String,
	pub id: String,
	pub project_type: String,
	pub file_extensions: Vec<String>,
	#[serde(default)]
	pub formats: Vec<PackageFormat>,
	pub exact_file_count: Option<usize>,
	pub schemas: Vec<PackageValidatorSchema>,
}

struct PackageValidatorRegistration {
	loaders: &'static [&'static str],
	build: fn(bool) -> PackageValidatorInfo,
}

const PACKAGE_VALIDATORS: &[PackageValidatorRegistration] = &[
	PackageValidatorRegistration {
		loaders: &["shroudforge"],
		build: shroudforge::package_validator,
	},
	PackageValidatorRegistration {
		loaders: &["eml"],
		build: eml::package_validator,
	},
	PackageValidatorRegistration {
		loaders: &["shroudtopia"],
		build: shroudtopia::package_validator,
	},
	PackageValidatorRegistration {
		loaders: &["kiln"],
		build: kiln::package_validator,
	},
	PackageValidatorRegistration {
		loaders: &["shroudforge"],
		build: blueprint::package_validator,
	},
	PackageValidatorRegistration {
		loaders: &["sfpack", "shroudforge"],
		build: sfpack::package_validator,
	},
	PackageValidatorRegistration {
		loaders: &["kiln"],
		build: kiln_pack::package_validator,
	},
	PackageValidatorRegistration {
		loaders: &["kiln"],
		build: kiln_blueprint::package_validator,
	},
];

pub fn package_validator_schema(source: &str) -> PackageValidatorSchema {
	let document: serde_json::Value = serde_json::from_str(source)
		.expect("bundled validator schema is valid JSON");
	let source = document
		.get("$id")
		.and_then(serde_json::Value::as_str)
		.expect("bundled validator schema has a $id")
		.to_string();
	PackageValidatorSchema { source, document }
}

impl PackageValidatorInfo {
	pub fn accepts_extension(&self, extension: &str) -> bool {
		self.file_extensions
			.iter()
			.any(|accepted| accepted.eq_ignore_ascii_case(extension))
	}
}

pub fn package_validator_for_extension(
	extension: &str,
) -> Option<PackageValidatorInfo> {
	PACKAGE_VALIDATORS
		.iter()
		.map(|registration| (registration.build)(false))
		.find(|validator| validator.accepts_extension(extension))
}

pub fn package_validators_for_loader(
	loader: &str,
	include_schemas: bool,
) -> Vec<PackageValidatorInfo> {
	PACKAGE_VALIDATORS
		.iter()
		.filter(|registration| registration.loaders.contains(&loader))
		.map(|registration| (registration.build)(include_schemas))
		.collect()
}

pub fn package_validators_for(
	project_type: &str,
	loaders: &[Loader],
) -> Vec<PackageValidatorInfo> {
	PACKAGE_VALIDATORS
		.iter()
		.filter(|registration| {
			registration.loaders.iter().any(|supported_loader| {
				loaders.iter().any(|loader| loader.0 == *supported_loader)
			})
		})
		.map(|registration| (registration.build)(false))
		.filter(|validator| validator.project_type == project_type)
		.collect()
}

#[derive(Error, Debug)]
pub enum ValidationError {
	#[error("Unable to read Zip Archive: {0}")]
	Zip(#[from] zip::result::ZipError),
	#[error("IO Error: {0}")]
	Io(#[from] std::io::Error),
	#[error("Error while validating JSON for uploaded file: {0}")]
	SerDe(#[from] serde_json::Error),
	#[error("Invalid Input: {0}")]
	InvalidInput(std::borrow::Cow<'static, str>),
	#[error("Error while managing threads")]
	Blocking(#[from] actix_web::error::BlockingError),
	#[error("internal error while validating uploaded file")]
	Internal(#[from] eyre::Report),
}

#[derive(Eq, PartialEq, Debug)]
pub enum ValidationResult {
	Pass,
	Warning(&'static str),
}

impl ValidationResult {
	pub fn is_passed(&self) -> bool {
		matches!(self, Self::Pass)
	}
}

pub async fn validate_file(
	data: Bytes,
	file_extension: String,
	loaders: Vec<Loader>,
	file_type: Option<FileType>,
	version_fields: Vec<crate::database::models::loader_fields::VersionField>,
	_transaction: &mut PgTransaction<'_>,
	_redis: &RedisPool,
) -> Result<ValidationResult, ValidationError> {
	if kiln_blueprint::package_validator(false)
		.accepts_extension(&file_extension)
	{
		return kiln_blueprint::validate_file(data, loaders, version_fields)
			.await;
	}
	if blueprint::package_validator(false).accepts_extension(&file_extension) {
		return blueprint::validate_file(data, loaders, version_fields).await;
	}
	if sfpack::package_validator(false).accepts_extension(&file_extension) {
		if !loaders.iter().any(|loader| loader.0 == "sfpack") {
			let extension = sfpack::package_validator(false)
				.file_extensions
				.into_iter()
				.next()
				.unwrap_or_else(|| "package".to_string());
			return Err(ValidationError::InvalidInput(
				format!(".{extension} requires the sfpack loader").into(),
			));
		}
		sfpack::validate_package(data, None, None)
			.map_err(|error| ValidationError::InvalidInput(error.into()))?;
		return Ok(ValidationResult::Pass);
	}
	if matches!(file_type, Some(FileType::Signature))
		&& !["asc", "gpg", "sig"].contains(&file_extension.as_str())
	{
		return Err(ValidationError::InvalidInput(
			format!(
				"File extension {file_extension} is invalid for input file"
			)
			.into(),
		));
	}
	Ok(ValidationResult::Pass)
}
