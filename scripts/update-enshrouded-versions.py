import datetime
import html
import json
import os
import re
import subprocess
import urllib.request
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "apps/labrinth/migrations"
GENERATED = ROOT / "apps/frontend/src/composables/generated.ts"
APP_ID = 2278520
GAME_APP_ID = 1203620
VERSION_PATTERN = re.compile(r"(?<!\d)(\d+\.\d+\.\d+\.\d+)(?!\d)")
REVISION_PATTERN = re.compile(
	r"(?:game\s+version|version\s+is|svn)\D{0,32}(\d{5,})", re.IGNORECASE
)


def run_steamcmd() -> str:
	steamcmd_dir = Path(os.environ["RUNNER_TEMP"]) / "steamcmd"
	steamcmd_dir.mkdir(parents=True, exist_ok=True)
	archive_path = steamcmd_dir / "steamcmd.zip"
	urllib.request.urlretrieve(
		"https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip",
		archive_path,
	)
	with zipfile.ZipFile(archive_path) as archive:
		archive.extractall(steamcmd_dir)

	executable = steamcmd_dir / "steamcmd.exe"
	command = [
		str(executable),
		"+login",
		"anonymous",
		"+app_info_update",
		"1",
		"+app_info_print",
		str(APP_ID),
		"+app_info_print",
		str(APP_ID),
		"+logoff",
		"+quit",
	]
	steam_output = ""
	build_match = None
	for attempt in range(1, 4):
		result = subprocess.run(
			command,
			check=False,
			capture_output=True,
			text=True,
			timeout=900,
		)
		steam_output = result.stdout + result.stderr
		build_match = None
		for public_branch in re.finditer(
			r'"public"\s*\{([^{}]*)\}', steam_output, re.IGNORECASE | re.DOTALL
		):
			build_match = re.search(
				r'"buildid"\s+"(\d+)"', public_branch.group(1), re.IGNORECASE
			)
			if build_match:
				break
		if build_match:
			break
		print(
			f"SteamCMD attempt {attempt}/3 returned exit code {result.returncode} "
			"without a public build ID"
		)
	if not build_match:
		raise RuntimeError(
			"SteamCMD did not return a public Enshrouded server build ID after 3 attempts\n"
			+ steam_output[-4000:]
		)
	print(f"SteamCMD found Enshrouded Dedicated Server build {build_match.group(1)}")
	github_output = os.environ.get("GITHUB_OUTPUT")
	if github_output:
		with open(github_output, "a", encoding="utf-8") as github_output_file:
			github_output_file.write(f"steam_build_id={build_match.group(1)}\n")
	print(steam_output[-4000:])
	return build_match.group(1)


def fetch_announcements() -> list[dict]:
	url = (
		"https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/"
		f"?appid={GAME_APP_ID}&count=100&maxlength=100000&format=json"
	)
	with urllib.request.urlopen(url, timeout=30) as response:
		payload = json.load(response)
	return payload["appnews"]["newsitems"]


def existing_versions() -> set[str]:
	values = set()
	for migration in MIGRATIONS.glob("*enshrouded*.sql"):
		values.update(VERSION_PATTERN.findall(migration.read_text(encoding="utf-8")))
	return values


def parse_announcements(announcements: list[dict], existing: set[str]) -> list[dict]:
	entries = {}
	for announcement in announcements:
		title = html.unescape(announcement.get("title", ""))
		contents = html.unescape(announcement.get("contents", ""))
		text = title + "\n" + contents
		text = re.sub(r"<[^>]+>", " ", text)
		title_versions = list(VERSION_PATTERN.finditer(title))
		if not title_versions and "changelog" in title.lower():
			title_versions = list(VERSION_PATTERN.finditer(text))
		revision_match = REVISION_PATTERN.search(text)
		if not revision_match:
			continue
		for match in title_versions:
			version = match.group(1)
			if version in existing:
				continue
			entries[version] = {
				"version": version,
				"created": datetime.datetime.fromtimestamp(
					int(announcement["date"]), datetime.timezone.utc
				).strftime("%Y-%m-%dT%H:%M:%SZ"),
				"revision": int(revision_match.group(1)) if revision_match else None,
			}
	return sorted(
		entries.values(),
		key=lambda entry: tuple(map(int, entry["version"].split("."))),
	)


def add_migration(entries: list[dict]) -> None:
	latest_migration = max(
		(
			datetime.datetime.strptime(path.name[:14], "%Y%m%d%H%M%S")
			for path in MIGRATIONS.glob("*.sql")
		),
		default=datetime.datetime.min,
	)
	migration_time = max(
		datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None),
		latest_migration + datetime.timedelta(seconds=1),
	)
	timestamp = migration_time.strftime("%Y%m%d%H%M%S")
	rows = []
	for entry in entries:
		metadata = {
			"type": "release",
			"major": entry["version"].endswith(".0.0"),
		}
		if entry["revision"] is not None:
			metadata["revision"] = entry["revision"]
		metadata_sql = json.dumps(metadata, separators=(",", ":"))
		rows.append(
			f"\t\t('{entry['version']}', '{entry['created']}'::timestamptz, '{metadata_sql}'::jsonb)"
		)
	migration = MIGRATIONS / f"{timestamp}_enshrouded_game_versions.sql"
	migration.write_text(
		"INSERT INTO loader_field_enum_values (enum_id, value, created, metadata)\n"
		"SELECT loader_field_enums.id, versions.value, versions.created, versions.metadata\n"
		"FROM loader_field_enums\n"
		"CROSS JOIN (\n"
		"\tVALUES\n"
		+ ",\n".join(rows)
		+ "\n) AS versions(value, created, metadata)\n"
		"WHERE loader_field_enums.enum_name = 'game_versions'\n"
		"ON CONFLICT (enum_id, value) DO UPDATE SET\n"
		"\tcreated = EXCLUDED.created,\n"
		"\tmetadata = EXCLUDED.metadata;\n",
		encoding="utf-8",
	)


def update_frontend(entries: list[dict]) -> None:
	source = GENERATED.read_text(encoding="utf-8")
	marker = "const ENSHROUDED_GAME_VERSIONS = new Set([\n"
	start = source.index(marker) + len(marker)
	end = source.index("\n])", start)
	versions = set(re.findall(r"'([0-9]+(?:\.[0-9]+){3})'", source[start:end]))
	versions.update(entry["version"] for entry in entries)
	rendered = "".join(
		f"\t'{version}',\n"
		for version in sorted(
			versions,
			key=lambda value: tuple(map(int, value.split("."))),
		)
	)
	GENERATED.write_text(source[:start] + rendered + source[end:], encoding="utf-8")


def main() -> None:
	run_steamcmd()
	entries = parse_announcements(fetch_announcements(), existing_versions())
	if not entries:
		print("No new Enshrouded game versions found")
		return
	add_migration(entries)
	update_frontend(entries)
	print("New Enshrouded game versions:")
	for entry in entries:
		print(f"- {entry['version']} (revision: {entry['revision'] or 'not published'})")


if __name__ == "__main__":
	main()
