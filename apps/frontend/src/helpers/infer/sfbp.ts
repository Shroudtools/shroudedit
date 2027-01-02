import type { Labrinth } from '@shroudedit/api-client'

import type { InferredVersionInfo } from './infer'

export async function inferSfbpMetadata(
	file: File,
	_validator: Labrinth.Tags.v2.PackageValidator,
	_validate = true,
): Promise<InferredVersionInfo> {
	if (file.size > 95 * 1024 * 1024) throw new Error('SFBP uploads cannot exceed 95 MiB')
	const text = await file.text()
	let format: number | undefined
	if (text.split(/\r?\n/, 1)[0] === 'SHROUDFORGE_WORLD_BLUEPRINT_V7') format = 7
	else {
		const value = JSON.parse(text)
		if (value?.formatVersion === 8) format = 8
	}
	if (!format) throw new Error('Expected an SFBP version 7 or 8 file.')
	return {
		loaders: ['shroudforge'],
		package_fields: ['loaders', 'blueprint_format_version'],
		blueprint_format_version: format,
		project_name: file.name.replace(/\.sfbp$/i, ''),
	}
}
