use std::collections::HashSet;
use std::io::{Cursor, Read};

use bytes::Bytes;
use serde_json::Value;
use unicode_normalization::UnicodeNormalization;
use zip::{ZipArchive, read::ZipFile};

pub(super) const MAX_EXPANDED_BYTES: u64 = 512 * 1024 * 1024;

pub(super) fn open(data: Bytes) -> Result<ZipArchive<Cursor<Bytes>>, String> {
	if data.len() > 95 * 1024 * 1024 {
		return Err("package exceeds the 95 MiB upload limit".into());
	}
	let archive = ZipArchive::new(Cursor::new(data))
		.map_err(|error| error.to_string())?;
	if archive.len() > 10_000 {
		return Err("package contains too many entries".into());
	}
	Ok(archive)
}

pub(super) fn check_entry<R: Read>(
	entry: &ZipFile<'_, R>,
	names: &mut HashSet<String>,
) -> Result<String, String> {
	let name = entry.name();
	let path = name.trim_end_matches('/');
	if name.starts_with('/')
		|| name.len() > 4096
		|| name.contains('\\')
		|| name.chars().any(|c| {
			c.is_control()
				|| matches!(c, ':' | '<' | '>' | '"' | '?' | '*' | '|')
		}) || path.split('/').any(|p| {
		p.is_empty() || matches!(p, "." | "..") || p.ends_with([' ', '.'])
	}) || path_util::SafeRelativeUtf8UnixPathBuf::try_from(path.to_owned())
		.is_err()
		|| !names.insert(path.nfc().collect::<String>().to_lowercase())
		|| entry
			.unix_mode()
			.is_some_and(|mode| mode & 0o170000 == 0o120000)
		|| !matches!(
			entry.compression(),
			zip::CompressionMethod::Stored | zip::CompressionMethod::Deflated
		) {
		return Err(format!("unsafe or duplicate package entry `{name}`"));
	}
	Ok(path.to_owned())
}

pub(super) fn read_json(
	archive: &mut ZipArchive<Cursor<Bytes>>,
	path: &str,
) -> Result<Value, String> {
	let mut contents = Vec::new();
	archive
		.by_name(path)
		.map_err(|error| format!("{path}: {error}"))?
		.take(1024 * 1024 + 1)
		.read_to_end(&mut contents)
		.map_err(|error| error.to_string())?;
	if contents.len() > 1024 * 1024 {
		return Err(format!("{path} exceeds 1 MiB"));
	}
	serde_json::from_slice(&contents)
		.map_err(|error| format!("{path}: {error}"))
}

pub fn validate(data: Bytes) -> Result<(), String> {
	let mut archive = open(data)?;
	let mut names = HashSet::new();
	let mut expanded = 0;
	for index in 0..archive.len() {
		let entry =
			archive.by_index(index).map_err(|error| error.to_string())?;
		check_entry(&entry, &mut names)?;
		let declared = entry.size();
		let read = std::io::copy(
			&mut entry.take(MAX_EXPANDED_BYTES + 1),
			&mut std::io::sink(),
		)
		.map_err(|error| error.to_string())?;
		expanded += read;
		if read != declared || expanded > MAX_EXPANDED_BYTES {
			return Err("package contents exceed their size limit".into());
		}
	}
	Ok(())
}
