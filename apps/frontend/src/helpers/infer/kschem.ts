import type { Labrinth } from '@shroudedit/api-client'

import type { InferredVersionInfo } from './infer'

export async function inferKschemMetadata(
	file: File,
	_validator: Labrinth.Tags.v2.PackageValidator,
	_validate = true,
): Promise<InferredVersionInfo> {
	if (file.size > 95 * 1024 * 1024) throw new Error('KSCHEM uploads cannot exceed 95 MiB')
	const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer())
	const data = new DataView(bytes.buffer)
	if (
		bytes.length < 16 ||
		new TextDecoder().decode(bytes.slice(0, 8)) !== 'KSCHEM\r\n' ||
		data.getUint32(8, true) !== 1
	)
		throw new Error('Expected a KSCHEM version 1 file.')
	const length = data.getUint32(12, true)
	if (length + 20 > file.size) throw new Error('Invalid KSCHEM header length.')
	const header = JSON.parse(await file.slice(16, 16 + length).text())
	if (!header || typeof header !== 'object' || Array.isArray(header))
		throw new Error('Expected a KSCHEM header object.')
	if (
		(header.version !== undefined && header.version !== 1) ||
		(header.format !== undefined && header.format !== 'kiln.schematic')
	)
		throw new Error('Expected a KSCHEM version 1 header.')
	return {
		loaders: ['kiln'],
		blueprint_format_version: 1,
		project_name:
			typeof header.name === 'string' && header.name.trim()
				? header.name
				: file.name.replace(/\.kschem$/i, ''),
		blueprint_thumbnail:
			typeof header.shaper?.thumbnailPng === 'string' &&
			header.shaper.thumbnailPng.length <= 1024 * 1024
				? header.shaper.thumbnailPng
				: undefined,
		package_fields: ['loaders', 'blueprint_format_version'],
	}
}
