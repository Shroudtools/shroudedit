import type { Labrinth } from '@shroudedit/api-client'

import { validateArchiveEntries } from './archive'
import { UnsupportedPackageValidatorError } from './errors'
import { inferKilnPack } from './kiln-pack'
import { inferKschemMetadata } from './kschem'
import { inferModVersion } from './mod-package'
import { inferSfbpMetadata } from './sfbp'
import { inferSfpackVersion, InvalidSfpackError } from './sfpack'

export type InferredVersionInfo = Partial<
	Pick<
		Labrinth.Versions.v3.DraftVersion,
		| 'version_number'
		| 'version_type'
		| 'loaders'
		| 'game_versions'
		| 'environment'
		| 'changelog'
		| 'blueprint_format_version'
		| 'blueprint_width'
		| 'blueprint_height'
		| 'blueprint_depth'
	>
> & {
	project_name?: string
	blueprint_thumbnail?: string
	requires_environment_selection?: boolean
	package_format_version?: number
	mod_id?: string
	package_fields?: string[]
	modpack_contents?: Labrinth.Versions.v3.ModpackContent[]
	hasModManifest?: boolean
	hasExtendedModManifest?: boolean
}

export async function detectPackageValidator(
	file: File,
	validators: Labrinth.Tags.v2.PackageValidator[],
): Promise<Labrinth.Tags.v2.PackageValidator | undefined> {
	const filename = file.name.toLowerCase()
	const candidates = validators.filter((validator) =>
		validator.file_extensions.some((extension) => filename.endsWith(`.${extension.toLowerCase()}`)),
	)
	if (!candidates.length || candidates[0].project_type === 'blueprint') return candidates[0]

	const { BlobReader, ZipReader } = await import('@zip.js/zip.js')
	const reader = new ZipReader(new BlobReader(file))
	try {
		const entries = await reader.getEntries()
		const matches = candidates.filter((validator) =>
			entries.some(
				(entry) =>
					!entry.directory &&
					(entry.filename === validator.manifest_filename ||
						(validator.project_type === 'mod' &&
							entry.filename.endsWith(`/${validator.manifest_filename}`))),
			),
		)
		if (new Set(matches.map((validator) => validator.manifest_filename)).size !== 1)
			return undefined
		return matches.find((validator) => validator.id === 'shroudforge-mod') ?? matches[0]
	} finally {
		await reader.close()
	}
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

	if (validator.id === 'kiln-blueprint') return inferKschemMetadata(file, validator, validate)
	if (validator.id === 'shroudforge-blueprint') {
		return inferSfbpMetadata(file, validator, validate)
	}
	if (['shroudforge-mod', 'eml-mod', 'shroudtopia-mod', 'kiln-mod'].includes(validator.id)) {
		const { BlobReader, ZipReader } = await import('@zip.js/zip.js')
		const reader = new ZipReader(new BlobReader(file))
		try {
			const entries = await reader.getEntries()
			return await inferModVersion(
				entries.filter((entry) => !entry.directory),
				validator,
				validate,
			)
		} finally {
			await reader.close()
		}
	}
	if (!['shroudforge-modpack', 'kiln-modpack'].includes(validator.id)) {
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
			if (validate) throw new InvalidSfpackError(`The ${formatName} package is not a valid ZIP.`)
			throw error
		})
		return validator.id === 'kiln-modpack'
			? inferKilnPack(entries, validator, validate)
			: inferSfpackVersion(entries, validator, validate)
	} finally {
		await reader.close()
	}
}

export async function validateArchive(file: File) {
	if (!file.name.toLowerCase().endsWith('.zip') || file.size > 95 * 1024 * 1024)
		throw new Error('A modpack requires a ZIP package of at most 95 MiB.')
	const { BlobReader, ZipReader } = await import('@zip.js/zip.js')
	const reader = new ZipReader(new BlobReader(file))
	try {
		validateArchiveEntries(await reader.getEntries())
	} finally {
		await reader.close()
	}
}
