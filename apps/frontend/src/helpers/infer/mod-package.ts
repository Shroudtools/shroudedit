import type { Schema } from '@cfworker/json-schema'
import type { Labrinth } from '@shroudedit/api-client'
import { type FileEntry, TextWriter } from '@zip.js/zip.js'

import { InvalidModManifestError, UnsupportedPackageValidatorError } from './errors'
import type { InferredVersionInfo } from './infer'
import { parseJsonc } from './jsonc'
import { createSchemaValidator } from './schema-validator'

interface ModManifest {
	id: string
	name?: string
	version?: string
	description?: string | null
}

function createValidators(validator: Labrinth.Tags.v2.PackageValidator) {
	const manifestSchema = validator.schemas.find(
		({ document }) => Array.isArray(document.required) && document.required.includes('id'),
	)?.document as Schema | undefined
	if (!manifestSchema) throw new UnsupportedPackageValidatorError(validator.id)
	const extensionSchema = validator.schemas.find(({ source }) =>
		source.endsWith('/extended.mod.schema.json'),
	)?.document as Schema | undefined
	if (validator.id === 'shroudforge-mod' && !extensionSchema) {
		throw new UnsupportedPackageValidatorError(validator.id)
	}
	return {
		validateManifest: createSchemaValidator(manifestSchema),
		validateExtension: extensionSchema ? createSchemaValidator(extensionSchema) : undefined,
	}
}

async function readJson(
	entry?: FileEntry,
	jsonc = false,
): Promise<Record<string, unknown> | undefined> {
	if (!entry) return undefined
	if (entry.uncompressedSize > (jsonc ? 4 : 1) * 1024 * 1024) {
		throw new InvalidModManifestError(entry.filename, ['The manifest exceeds the size limit.'])
	}
	try {
		const text = await entry.getData(new TextWriter())
		const data: unknown = jsonc ? parseJsonc(text) : JSON.parse(text)
		return data && typeof data === 'object' && !Array.isArray(data)
			? (data as Record<string, unknown>)
			: undefined
	} catch {
		return undefined
	}
}

function isStringArray(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

export async function inferModVersion(
	entries: FileEntry[],
	validator: Labrinth.Tags.v2.PackageValidator,
	validatePackage = true,
): Promise<InferredVersionInfo> {
	const validators = validatePackage ? createValidators(validator) : undefined
	const usesExtension = validator.id === 'shroudforge-mod'
	const identityOnly = validator.id === 'shroudtopia-mod'
	const isKiln = validator.id === 'kiln-mod'
	const manifestFilename = isKiln ? 'kiln.mod.json' : 'mod.json'
	const manifestEntries = entries.filter(
		({ filename }) => filename === manifestFilename || filename.endsWith(`/${manifestFilename}`),
	)
	const extensionEntries = entries.filter(
		({ filename }) => filename === 'extended.mod.json' || filename.endsWith('/extended.mod.json'),
	)
	const manifestFlags = {
		hasModManifest: manifestEntries.length > 0,
		hasExtendedModManifest: extensionEntries.length > 0,
	}
	if (manifestEntries.length !== 1) {
		if (!validatePackage || (identityOnly && manifestEntries.length === 0)) return manifestFlags
		throw new InvalidModManifestError(undefined, [
			`The ZIP must contain exactly one ${manifestFilename}.`,
		])
	}
	const manifestEntry = manifestEntries[0]
	const packagePath = manifestEntry.filename.slice(0, manifestEntry.filename.lastIndexOf('/') + 1)
	const manifestData = await readJson(manifestEntry, isKiln)
	if (validatePackage) {
		if (!manifestData) {
			throw new InvalidModManifestError(manifestEntry.filename, [
				'The manifest must be a JSON object.',
			])
		}
		const validation = validators!.validateManifest(manifestData)
		if (!validation.valid) {
			throw new InvalidModManifestError(
				manifestEntry.filename,
				validation.errors.map((error) => `${error.instanceLocation || '/'} ${error.error}`),
			)
		}
	}
	const manifest =
		manifestData && typeof manifestData.id === 'string'
			? (manifestData as unknown as ModManifest)
			: undefined
	if (!manifest) return manifestFlags
	const extensionFile = usesExtension
		? extensionEntries.find(({ filename }) => filename === `${packagePath}extended.mod.json`)
		: undefined
	if (
		validatePackage &&
		usesExtension &&
		(extensionEntries.length > 1 || (extensionEntries.length === 1 && !extensionFile))
	) {
		throw new InvalidModManifestError(undefined, [
			'extended.mod.json must belong to the same mod.json.',
		])
	}
	const extension = await readJson(extensionFile)
	if (validatePackage && extensionFile) {
		if (!extension) {
			throw new InvalidModManifestError(extensionFile.filename, [
				'The manifest must be a JSON object.',
			])
		}
		const validation = validators!.validateExtension!(extension)
		if (!validation.valid) {
			throw new InvalidModManifestError(
				extensionFile.filename,
				validation.errors.map((error) => `${error.instanceLocation || '/'} ${error.error}`),
			)
		}
	}
	let loader: 'eml' | 'shroudforge' | 'shroudtopia' | 'kiln'
	if (isKiln) {
		loader = 'kiln'
	} else if (identityOnly) {
		loader = 'shroudtopia'
	} else if (!usesExtension) {
		loader = 'eml'
	} else if (extension) {
		loader = extension.launcher === 'EML' ? 'eml' : 'shroudforge'
	} else {
		loader = 'eml'
	}
	const targets = extension?.targets
	let environment: InferredVersionInfo['environment']
	if (isStringArray(targets)) {
		if (targets.length === 1 && targets[0] === 'client') environment = 'client_only'
		if (targets.length === 1 && targets[0]?.includes('_')) {
			environment = targets[0] as InferredVersionInfo['environment']
		}
	} else if (targets === undefined && loader === 'shroudforge') {
		environment = 'client_only'
	}
	const description = typeof manifest.description === 'string' ? manifest.description : undefined
	const changelog =
		isStringArray(extension?.changelog) && extension.changelog.length > 0
			? extension.changelog.join('\n\n')
			: description
	const releaseChannel = extension?.releaseChannel
	const versionType = ['release', 'beta', 'alpha'].includes(String(releaseChannel))
		? (releaseChannel as InferredVersionInfo['version_type'])
		: undefined
	const gameVersions = isStringArray(extension?.gameVersions) ? extension.gameVersions : undefined
	const name = typeof manifest.name === 'string' ? manifest.name : undefined
	const version = typeof manifest.version === 'string' ? manifest.version : undefined
	const packageFields = ['loaders']
	if (version !== undefined) packageFields.push('version_number')
	if (versionType !== undefined) packageFields.push('version_type')
	if (gameVersions !== undefined) packageFields.push('game_versions')
	if (isStringArray(targets) && environment !== undefined) packageFields.push('environment')
	if (changelog !== undefined) packageFields.push('changelog')
	return {
		...manifestFlags,
		mod_id: manifest.id,
		package_fields: packageFields,
		project_name: name,
		requires_environment_selection: usesExtension && environment === undefined,
		version_number: version,
		loaders: [loader],
		version_type: versionType,
		game_versions: gameVersions,
		environment,
		changelog,
	}
}
