use std::sync::LazyLock;

use super::{ValidationError, ValidationResult};
use crate::database::models::loader_fields::VersionField;
use crate::models::projects::Loader;
use bytes::Bytes;

const SCHEMA: &str = include_str!("schemas/kiln/kschem-header.schema.json");
const SOURCE: &str = "https://github.com/Kiln-Team/kiln/blob/3b8a67aa5ec36f494fa5f624596da20c1c855072/schema/kschem-header.schema.json";

static VALIDATOR: LazyLock<jsonschema::Validator> =
	LazyLock::new(|| super::mod_package::schema_validator(SCHEMA));

pub fn package_validator(include_schemas: bool) -> super::PackageValidatorInfo {
	super::PackageValidatorInfo {
		formats: vec![super::PackageFormat {
			version: 1,
			source: SOURCE.into(),
		}],
		id: "kiln-blueprint".into(),
		name: "Kiln · Blueprint".into(),
		schema_version: Some("1".into()),
		manifest_filename: ".kschem header".into(),
		check_scope: "blueprint".into(),
		project_type: "blueprint".into(),
		file_extensions: vec!["kschem".into()],
		exact_file_count: None,
		schemas: if include_schemas {
			vec![super::PackageValidatorSchema {
				source: SOURCE.into(),
				document: serde_json::from_str(SCHEMA)
					.expect("bundled schema is JSON"),
			}]
		} else {
			vec![]
		},
	}
}

pub fn validate(data: &[u8]) -> Result<[i32; 3], String> {
	let number = |at: usize| -> Result<usize, String> {
		let bytes: [u8; 4] = data
			.get(at..at + 4)
			.ok_or("truncated kschem field")?
			.try_into()
			.map_err(|_| "invalid kschem field")?;
		Ok(u32::from_le_bytes(bytes) as usize)
	};
	if data.len() > 95 * 1024 * 1024
		|| !data.starts_with(b"KSCHEM\r\n")
		|| number(8)? != 1
	{
		return Err("expected a kschem format 1 file".into());
	}
	let header_len = number(12)?;
	if header_len > 1024 * 1024 {
		return Err("kschem header exceeds 1 MiB".into());
	}
	let header = data
		.get(16..16 + header_len)
		.ok_or("truncated kschem header")?;
	let value: serde_json::Value =
		serde_json::from_slice(header).map_err(|e| e.to_string())?;
	VALIDATOR.validate(&value).map_err(|e| e.to_string())?;
	let size = value["size"]
		.as_array()
		.ok_or("missing kschem dimensions")?;
	let mut dimensions = [0; 3];
	let mut count = 1u64;
	for (index, dimension) in size.iter().enumerate() {
		let n = dimension
			.as_u64()
			.filter(|n| (1..=65536).contains(n))
			.ok_or("invalid kschem dimension")?;
		count = count.checked_mul(n).ok_or("kschem dimensions overflow")?;
		dimensions[index] = n as i32;
	}
	let bytes = count
		.checked_mul(2)
		.filter(|n| *n <= super::archive::MAX_EXPANDED_BYTES)
		.ok_or("kschem cell data exceeds upload limits")?;
	let packed = number(16 + header_len)?;
	let start = 20 + header_len;
	let compressed = data
		.get(start..start + packed)
		.ok_or("truncated kschem cell data")?;
	if start + packed != data.len() {
		return Err("unexpected data after kschem cell data".into());
	}
	let mut decoder = flate2::Decompress::new(false);
	let mut output = vec![0; 65536].into_boxed_slice();
	loop {
		let before = (decoder.total_in(), decoder.total_out());
		let status = decoder
			.decompress(
				&compressed[decoder.total_in() as usize..],
				&mut output,
				flate2::FlushDecompress::None,
			)
			.map_err(|error| error.to_string())?;
		if decoder.total_out() > bytes {
			return Err("kschem cell data exceeds its dimensions".into());
		}
		if status == flate2::Status::StreamEnd {
			break;
		}
		if before == (decoder.total_in(), decoder.total_out()) {
			return Err("truncated kschem DEFLATE data".into());
		}
	}
	if decoder.total_out() != bytes || decoder.total_in() != packed as u64 {
		return Err("kschem cell data does not match its dimensions".into());
	}

	Ok(dimensions)
}

pub async fn validate_file(
	data: Bytes,
	loaders: Vec<Loader>,
	fields: Vec<VersionField>,
) -> Result<ValidationResult, ValidationError> {
	if loaders.len() != 1 || loaders[0].0 != "kiln" {
		return Err(ValidationError::InvalidInput(
			"kschem requires only the kiln loader".into(),
		));
	}
	if data.len() < 20
		|| !data.starts_with(b"KSCHEM\r\n")
		|| u32::from_le_bytes(data[8..12].try_into().unwrap()) != 1
	{
		return Err(ValidationError::InvalidInput(
			"unrecognized kschem format".into(),
		));
	}
	let header_len =
		u32::from_le_bytes(data[12..16].try_into().unwrap()) as usize;
	if header_len + 20 > data.len() {
		return Err(ValidationError::InvalidInput(
			"invalid kschem header length".into(),
		));
	}
	let header: serde_json::Value =
		serde_json::from_slice(&data[16..16 + header_len])?;
	if !header.is_object()
		|| header
			.get("version")
			.is_some_and(|version| version.as_f64() != Some(1.0))
		|| header
			.get("format")
			.is_some_and(|format| format.as_str() != Some("kiln.schematic"))
		|| super::blueprint::integer_field(&fields, "blueprint_format_version")
			!= Some(1)
	{
		return Err(ValidationError::InvalidInput(
			"selected kschem format does not match the file".into(),
		));
	}
	Ok(ValidationResult::Pass)
}
