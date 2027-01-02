use std::collections::{BTreeMap, HashSet};
use std::io::{Cursor, Read};
use std::sync::LazyLock;

use bytes::Bytes;
use serde_json::Value;
use sha2::{Digest, Sha256};
use unicode_normalization::UnicodeNormalization;
use zip::ZipArchive;

const SCHEMA: &str = include_str!("schemas/kiln/kiln-modpack.schema.json");
const COMMON: &str = include_str!("schemas/kiln/common.schema.json");
const SOURCE: &str = "https://github.com/Kiln-Team/kiln/blob/d9a001c406aa1fc5432895baa444a970bfec7dd2/schema/";

static VALIDATOR: LazyLock<jsonschema::Validator> = LazyLock::new(|| {
	jsonschema::options()
		.with_base_uri("https://kiln.invalid/kiln-modpack.schema.json")
		.with_resource(
			"https://kiln.invalid/common.schema.json",
			jsonschema::Resource::from_contents(
				serde_json::from_str(COMMON)
					.expect("bundled common schema is JSON"),
			)
			.expect("common schema is valid"),
		)
		.build(
			&serde_json::from_str::<Value>(SCHEMA)
				.expect("bundled pack schema is JSON"),
		)
		.expect("pack schema is valid")
});

pub fn package_validator(include_schemas: bool) -> super::PackageValidatorInfo {
	super::PackageValidatorInfo {
		formats: Vec::new(),
		id: "kiln-modpack".into(),
		name: "Kiln · Modpack".into(),
		schema_version: None,
		manifest_filename: "kiln-modpack.json".into(),
		check_scope: "archive".into(),
		project_type: "modpack".into(),
		file_extensions: vec!["kilnpack".into(), "zip".into()],
		exact_file_count: Some(1),
		schemas: if include_schemas {
			[
				("kiln-modpack.schema.json", SCHEMA),
				("common.schema.json", COMMON),
			]
			.map(|(name, data)| super::PackageValidatorSchema {
				source: format!("{SOURCE}{name}"),
				document: serde_json::from_str(data)
					.expect("bundled schema is JSON"),
			})
			.to_vec()
		} else {
			vec![]
		},
	}
}

fn text<'a>(value: &'a Value, key: &str) -> Result<&'a str, String> {
	value[key]
		.as_str()
		.ok_or_else(|| format!("invalid pack field `{key}`"))
}

type Records = BTreeMap<String, (u64, String)>;

fn directory_hash(records: &Records) -> String {
	let mut hash = Sha256::new();
	for (path, (size, digest)) in records {
		hash.update(format!("{path}\0{size}\0{digest}\n").as_bytes());
	}
	format!("kdh1:{}", hex::encode(hash.finalize()))
}

fn nested_hash(data: Vec<u8>, expanded: &mut u64) -> Result<String, String> {
	let mut zip =
		ZipArchive::new(Cursor::new(data)).map_err(|e| e.to_string())?;
	if zip.len() > 10_000 {
		return Err("nested Kiln package has too many entries".into());
	}
	let mut records = Records::new();
	let mut names = HashSet::new();
	for index in 0..zip.len() {
		let mut entry = zip.by_index(index).map_err(|e| e.to_string())?;
		let path = super::archive::check_entry(&entry, &mut names)?;
		if path.split('/').any(|p| p.starts_with('.'))
			|| path.starts_with("assets/cooked/")
		{
			return Err("invalid nested Kiln package path".into());
		}
		if entry.is_dir() {
			continue;
		}
		let (size, hash) = hash_entry(&mut entry, expanded, None)?;
		records.insert(path.nfc().collect(), (size, hash));
	}
	if !records.contains_key("kiln.mod.json") {
		return Err("nested Kiln package has no manifest".into());
	}
	Ok(directory_hash(&records))
}

fn hash_entry(
	reader: &mut impl Read,
	expanded: &mut u64,
	mut capture: Option<&mut Vec<u8>>,
) -> Result<(u64, String), String> {
	let mut hash = Sha256::new();
	let mut size = 0;
	let mut buffer = vec![0; 65536].into_boxed_slice();
	loop {
		let n = reader.read(&mut buffer).map_err(|e| e.to_string())?;
		if n == 0 {
			break;
		}
		size += n as u64;
		*expanded += n as u64;
		if *expanded > super::archive::MAX_EXPANDED_BYTES {
			return Err("modpack expanded contents exceed 512 MiB".into());
		}
		hash.update(&buffer[..n]);
		if let Some(bytes) = capture.as_mut() {
			bytes.extend_from_slice(&buffer[..n]);
		}
	}
	Ok((size, hex::encode(hash.finalize())))
}

pub fn validate_package(
	data: Bytes,
	slug: Option<&str>,
	version: &str,
) -> Result<Value, String> {
	let mut archive = super::archive::open(data)?;
	let pack = super::archive::read_json(&mut archive, "kiln-modpack.json")?;
	VALIDATOR
		.validate(&pack)
		.map_err(|e| format!("invalid kiln-modpack.json: {e}"))?;
	let format = pack["format"].as_u64().ok_or("invalid pack format")?;
	if format != 1 && Some(text(&pack, "id")?) != slug {
		return Err("kiln-modpack.json id must match project slug".into());
	}
	if text(&pack, "version")? != version {
		return Err(
			"kiln-modpack.json version must match published version".into()
		);
	}
	let mods = pack["mods"].as_array().ok_or("invalid mod list")?;
	let mut identities = HashSet::new();
	let mut roots = Vec::new();
	for item in mods {
		let (kind, id, path) =
			(text(item, "kind")?, text(item, "id")?, text(item, "path")?);
		if !identities.insert((kind, id)) {
			return Err(format!("duplicate pack mod `{kind}/{id}`"));
		}
		let prefix = if format == 1 { "" } else { "mods/" };
		if kind == "plugin" {
			if !path.starts_with(&format!("{prefix}plugin/"))
				|| !path.to_ascii_lowercase().ends_with(".dll")
				|| path[prefix.len() + 7..].contains('/')
			{
				return Err("invalid plugin path".into());
			}
		} else if path != format!("{prefix}{kind}/{id}") {
			return Err(format!("invalid pack mod path `{path}`"));
		}
		if item.get("source").is_some() && format != 3 {
			return Err("linked mods require pack format 3".into());
		}
		if item["dep"] == "required" && item.get("default").is_some() {
			return Err("default is only valid for optional mods".into());
		}
		roots.push((item, path.to_owned(), kind == "plugin"));
	}
	if format == 3 && !mods.iter().any(|m| m.get("source").is_some()) {
		return Err("pack format 3 needs a linked mod".into());
	}
	if let Some(layer) = pack.get("layer") {
		if layer["id"] != format!("pack.{}", text(&pack, "id")?)
			|| layer["version"] != pack["version"]
		{
			return Err("pack layer identity does not match the pack".into());
		}
		roots.push((layer, "layer".into(), false));
	}
	for (key, kind) in [("kiln", "kiln"), ("late", "native")] {
		for id in pack["order"][key].as_array().into_iter().flatten() {
			if !(mods
				.iter()
				.any(|item| item["kind"] == kind && item["id"] == *id)
				|| kind == "kiln" && pack["layer"]["id"] == *id)
			{
				return Err(
					"load order names a mod absent from the pack".into()
				);
			}
		}
	}
	let mut overrides = BTreeMap::new();
	for item in pack["overrides"].as_array().into_iter().flatten() {
		let path = text(item, "path")?;
		let side = item["side"].as_str().unwrap_or("both");
		let prefix = match side {
			"client" => "client-overrides",
			"server" => "server-overrides",
			_ => "overrides",
		};
		let extension = path
			.rsplit('.')
			.next()
			.unwrap_or_default()
			.to_ascii_lowercase();
		if !["txt", "ini", "cfg", "json", "toml", "yaml", "yml"]
			.contains(&extension.as_str())
			|| path.eq_ignore_ascii_case("native.json")
			|| path.split('/').any(|p| p.starts_with('.'))
		{
			return Err("invalid override path".into());
		}
		if (item["mode"] == "ini" && extension != "ini")
			|| (item["mode"] == "merge-patch" && extension != "json")
		{
			return Err("override mode does not match its file".into());
		}
		if overrides.insert(format!("{prefix}/{path}"), item).is_some() {
			return Err("duplicate override path".into());
		}
	}
	let mut records = vec![Records::new(); roots.len()];
	let mut found_overrides = HashSet::new();
	let mut checked_nested = HashSet::new();
	let mut names = HashSet::new();
	let mut expanded = 0;
	let mut override_bytes = 0;
	for index in 0..archive.len() {
		let mut entry = archive.by_index(index).map_err(|e| e.to_string())?;
		let path = super::archive::check_entry(&entry, &mut names)?;
		if path.split('/').any(|p| p.starts_with('.')) {
			return Err("dot entries are not allowed in Kiln packs".into());
		}
		if entry.is_dir() || path == "kiln-modpack.json" {
			continue;
		}
		let declared = entry.size();
		if let Some(item) = overrides.get(&path) {
			if declared > 65536 {
				return Err("override exceeds 64 KiB".into());
			}
			let (size, hash) = hash_entry(&mut entry, &mut expanded, None)?;
			override_bytes += size;
			if size != declared
				|| item["sha256"] != hash
				|| item["size"].as_u64().is_some_and(|n| n != size)
				|| override_bytes > 1024 * 1024
			{
				return Err("override hash or size mismatch".into());
			}
			found_overrides.insert(path);
			continue;
		}
		let (owner, inner) = roots
			.iter()
			.enumerate()
			.find_map(|(i, (_, root, plugin))| {
				if *plugin {
					(path == *root).then(|| {
						(
							i,
							path.rsplit('/')
								.next()
								.unwrap_or_default()
								.to_owned(),
						)
					})
				} else {
					path.strip_prefix(&format!("{root}/"))
						.map(|inner| (i, inner.to_owned()))
				}
			})
			.ok_or_else(|| format!("undeclared pack entry `{path}`"))?;
		let item = roots[owner].0;
		if item.get("source").is_some() {
			return Err("linked mods cannot also carry bundled files".into());
		}
		if item["kind"] == "kiln" && inner.starts_with("assets/cooked/") {
			return Err("Kiln packs cannot carry cooked outputs".into());
		}
		let mut bytes = Vec::new();
		let nested =
			item.get("contentHash").is_some() && inner.ends_with(".kiln");
		let (size, hash) = hash_entry(
			&mut entry,
			&mut expanded,
			nested.then_some(&mut bytes),
		)?;
		if size != declared {
			return Err("pack entry size mismatch".into());
		}
		if nested && item["contentHash"] != nested_hash(bytes, &mut expanded)? {
			return Err("packaged Kiln mod contentHash mismatch".into());
		}
		if nested {
			checked_nested.insert(owner);
		}
		records[owner].insert(inner.nfc().collect(), (size, hash));
	}
	if found_overrides.len() != overrides.len() {
		return Err("a declared override is missing".into());
	}
	for (index, ((item, _, plugin), records)) in
		roots.iter().zip(&records).enumerate()
	{
		if item.get("contentHash").is_some()
			&& item.get("source").is_none()
			&& !checked_nested.contains(&index)
		{
			return Err("a contentHash requires a packaged Kiln mod".into());
		}
		if item.get("source").is_some() {
			continue;
		}
		if records.is_empty() {
			return Err("a bundled mod or layer is empty or missing".into());
		}
		let hash = if *plugin {
			records.values().next().ok_or("missing plugin")?.1.clone()
		} else {
			directory_hash(records)
		};
		if item["hash"] != hash {
			return Err("mod or layer hash does not match its content".into());
		}
	}
	Ok(pack)
}
