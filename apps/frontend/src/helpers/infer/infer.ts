import type { Labrinth } from '@shroudedit/api-client'

import { UnsupportedPackageValidatorError } from './errors'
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
	validator: Labrinth.Tags.v2.PackageValidator,
	validate = true,
): Promise<InferredVersionInfo> {
	const filename = file.name.toLowerCase()
	const acceptsFile = validator.file_extensions.some((extension) =>
		filename.endsWith(`.${extension.toLowerCase()}`),
	)
	if (!acceptsFile) {
		if (!validate) return {}
		throw new Error(
			`The selected package validator accepts ${validator.file_extensions
				.map((extension) => `.${extension}`)
				.join(', ')} files.`,
		)
	}

	if (validator.id === 'shroudforge-schematic') {
		return inferSfbpMetadata(file, validator, validate)
	}
	if (validator.id === 'shroudforge-mod') {
		const { BlobReader, ZipReader } = await import('@zip.js/zip.js')
		const reader = new ZipReader(new BlobReader(file))
		try {
			const entries = await reader.getEntries()
			return await inferShroudForgeVersion(
				entries.filter((entry) => !entry.directory),
				validator,
				validate,
			)
		} finally {
			await reader.close()
		}
	}
	if (validator.id !== 'shroudforge-modpack') {
		if (validate) throw new UnsupportedPackageValidatorError(validator.id)
		return {}
	}
	const formatName = validator.file_extensions.map((extension) => `.${extension}`).join('/')

	if (file.size > 95 * 1024 * 1024) {
		if (!validate) return {}
		throw new InvalidSfpackError(`The ${formatName} package exceeds 95 MiB.`)
	}

	const { BlobReader, ZipReader } = await import('@zip.js/zip.js')
	const reader = new ZipReader(new BlobReader(file))
	try {
		const entries = await reader.getEntries().catch((error) => {
			if (validate)
				throw new InvalidSfpackError(`The ${formatName} package is not a valid ZIP.`)
			throw error
		})
		return inferSfpackVersion(entries, validator, validate)
	} finally {
		await reader.close()
	}
}
