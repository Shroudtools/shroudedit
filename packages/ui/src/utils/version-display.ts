interface VersionDisplay {
	name?: string | null
	version_number: string
}

export function getVersionTitle(version: VersionDisplay): string | undefined {
	const title = version.name?.trim()
	return title && title !== version.version_number.trim() ? title : undefined
}

export function formatVersionLabel(version: VersionDisplay): string {
	const title = getVersionTitle(version)
	return title ? `${version.version_number} – ${title}` : version.version_number
}
