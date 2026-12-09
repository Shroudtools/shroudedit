import type { Labrinth } from '@shroudedit/api-client'

import { inferSfbpMetadata } from './sfbp'
import { inferSfpackVersion, InvalidSfpackError } from './sfpack'
import { inferShroudForgeVersion } from './shroudforge'

export type InferredVersionInfo = Partial<
	Pick<
		Labrinth.Versions.v3.DraftVersion,
		| 'name'
		| 'version_number'
		| 'version_type'
		| 'loaders'
		| 'game_versions'
		| 'environment'
		| 'changelog'
		| 'schematic_format_version'
		| 'schematic_width'
		| 'schematic_height'
		| 'schematic_depth'
	>
> & {
	mod_id?: string
	package_fields?: string[]
	modpack_contents?: Labrinth.Versions.v3.ModpackContent[]
	hasModManifest?: boolean
	hasExtendedModManifest?: boolean
}

export async function inferVersionInfo(
	file: File,
	projectType: Labrinth.Projects.v2.ProjectType,
	validate = true,
): Promise<InferredVersionInfo> {
	const filename = file.name.toLowerCase()
	if (projectType === 'schematic') {
		if (!filename.endsWith('.sfbp')) {
			if (!validate) return {}
			throw new Error('Blueprints must use the .sfbp file extension')
		}
		return inferSfbpMetadata(file, validate)
	}

	const isModpack = filename.endsWith('.sfpack')
	if (isModpack && projectType !== 'modpack') {
		if (!validate) return {}
		throw new InvalidSfpackError('A .sfpack archive must be uploaded to a modpack project.')
	}
	if (projectType === 'modpack' && !isModpack) {
		if (!validate) return {}
		throw new InvalidSfpackError('Modpacks must use the .sfpack file extension.')
	}
	if (filename.endsWith('.sfbp')) {
		if (!validate) return {}
		throw new Error('Blueprints must be uploaded to a schematic project.')
	}
	if (isModpack && file.size > 95 * 1024 * 1024) {
		if (!validate) return {}
		throw new InvalidSfpackError('The .sfpack archive exceeds 95 MiB.')
	}
	if (projectType !== 'mod' && projectType !== 'modpack') return {}
	if (!isModpack && !filename.endsWith('.zip')) {
		if (validate) {
			throw new Error('ShroudForge package validation currently supports ZIP packages.')
		}
		return {}
	}

	const { BlobReader, ZipReader } = await import('@zip.js/zip.js')
	const reader = new ZipReader(new BlobReader(file))
	try {
		const entries = await reader.getEntries().catch((error) => {
			if (isModpack && validate)
				throw new InvalidSfpackError('The .sfpack archive is not a valid ZIP.')
			throw error
		})
		if (!isModpack) {
			return await inferShroudForgeVersion(entries.filter((entry) => !entry.directory), validate)
		}
		return inferSfpackVersion(entries, validate)
	} finally {
		await reader.close()
	}
}
