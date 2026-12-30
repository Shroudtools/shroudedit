import type { Schema } from '@cfworker/json-schema'
import { type FileEntry, TextWriter } from '@zip.js/zip.js'

import type { Labrinth } from '@shroudedit/api-client'

import type { InferredVersionInfo } from './infer'
import { UnsupportedPackageValidatorError } from './errors'
import { createSchemaValidator } from './schema-validator'

interface ModManifest {
	id: string
	name: string
	version: string
}

function getSchema(
	validator: Labrinth.Tags.v2.PackageValidator,
	suffix: string,
): Schema {
	const schema = validator.schemas?.find(({ source }) => source.endsWith(suffix))?.document
	if (!schema) throw new UnsupportedPackageValidatorError(validator.id)
	return schema as Schema
}

function createValidators(validator: Labrinth.Tags.v2.PackageValidator) {
	const manifestSchema = getSchema(validator, '/manifest.schema.json')
	const extensionSchema = getSchema(validator, '/extended.mod.schema.json')
	const properties = extensionSchema.properties as Record<string, Schema | boolean>
	return {
		validateManifest: createSchemaValidator(manifestSchema),
		validateExtension: createSchemaValidator(extensionSchema),
		validateLauncher: createSchemaValidator(properties.launcher),
		validateTargets: createSchemaValidator(properties.targets),
		validateReleaseChannel: createSchemaValidator(properties.releaseChannel),
		validateGameVersions: createSchemaValidator(properties.gameVersions),
		validateChangelog: createSchemaValidator(properties.changelog),
	}
}

export class InvalidModManifestError extends Error {
	constructor(
		readonly filename?: string,
		readonly validationErrors: string[] = [],
	) {
		super(filename)
	}
}

async function readJson(entry?: FileEntry): Promise<Record<string, unknown> | undefined> {
	if (!entry) return undefined
	try {
		const data: unknown = JSON.parse(await entry.getData(new TextWriter()))
		return data && typeof data === 'object' && !Array.isArray(data)
			? (data as Record<string, unknown>)
			: undefined
	} catch {
		return undefined
	}
}

export async function inferShroudForgeVersion(
	entries: FileEntry[],
	validator: Labrinth.Tags.v2.PackageValidator,
	validatePackage = true,
): Promise<InferredVersionInfo> {
	const packageValidators = validatePackage ? createValidators(validator) : undefined
	const packagePaths = new Set<string>()
	const manifests = new Map<string, ModManifest>()
	let hasModManifest = false
	let hasExtendedModManifest = false
	for (const entry of entries) {
		const isModManifest = entry.filename === 'mod.json' || entry.filename.endsWith('/mod.json')
		const isExtendedModManifest =
			entry.filename === 'extended.mod.json' || entry.filename.endsWith('/extended.mod.json')
		if (!isModManifest && !isExtendedModManifest) continue

		const packagePath = entry.filename.slice(0, entry.filename.lastIndexOf('/') + 1)
		packagePaths.add(packagePath)
		if (isModManifest) {
			hasModManifest = true
			const manifest = await readJson(entry)
			const validation = validatePackage
				? packageValidators!.validateManifest(manifest)
				: undefined
			if (validation && !validation.valid) {
				throw new InvalidModManifestError(
					entry.filename,
					validation.errors.map(
						(error) => `${error.instanceLocation || '/'} ${error.error}`,
					),
				)
			}
			if (
				manifest &&
				typeof manifest.id === 'string' &&
				typeof manifest.name === 'string' &&
				typeof manifest.version === 'string'
			) {
				manifests.set(packagePath, manifest as ModManifest)
			}
		} else {
			hasExtendedModManifest = true
		}
	}
	const packagePath = packagePaths.has('') ? '' : [...packagePaths][0]
	if (packagePath === undefined || (packagePath !== '' && packagePaths.size > 1)) {
		return { hasModManifest, hasExtendedModManifest }
	}

	const manifest = manifests.get(packagePath)
	const extensionFile = entries.find(
		({ filename }) => filename === `${packagePath}extended.mod.json`,
	)
	const extension = await readJson(extensionFile)
	const extensionValidation = validatePackage && extensionFile
		? packageValidators!.validateExtension(extension)
		: undefined
	if (extensionValidation && !extensionValidation.valid) {
		throw new InvalidModManifestError(
			extensionFile.filename,
			extensionValidation.errors.map(
				(error) => `${error.instanceLocation || '/'} ${error.error}`,
			),
		)
	}

	let loader: 'eml' | 'shroudforge' | undefined
	if (extension) {
		const launcher = extension.launcher
		if (
			launcher === undefined ||
			(validatePackage
				? packageValidators!.validateLauncher(launcher).valid
				: launcher === 'EML' || launcher === 'SF')
		) {
			loader = launcher === 'EML' ? 'eml' : 'shroudforge'
		}
	} else if (manifest && !extensionFile) {
		loader = entries.some(
			({ filename }) =>
				filename === `${packagePath}src/mod.lua` || filename === `${packagePath}native-plugin.ini`,
		)
			? 'shroudforge'
			: 'eml'
	}

	const targets = extension?.targets
	let environment: InferredVersionInfo['environment']
	const validTargets = packageValidators?.validateTargets(targets).valid ?? false
	const stringTargets =
		Array.isArray(targets) && targets.every((target) => typeof target === 'string')
	const inferredTargets =
		validTargets || (!validatePackage && stringTargets) ? (targets as string[]) : undefined
	if (inferredTargets) {
		if (inferredTargets.length === 1 && inferredTargets[0] === 'client') environment = 'client_only'
		if (inferredTargets.length === 1 && inferredTargets[0]?.includes('_')) {
			environment = inferredTargets[0] as InferredVersionInfo['environment']
		}
	} else if (targets === undefined) {
		if (loader === 'shroudforge') environment = 'client_only'
	}

	const changelog = extension?.changelog
	const releaseChannel = extension?.releaseChannel
	const gameVersions = extension?.gameVersions
	const packageFields = manifest ? ['name', 'version_number'] : []
	const validReleaseChannel =
		(packageValidators?.validateReleaseChannel(releaseChannel).valid ?? false) ||
		(!validatePackage && ['release', 'beta', 'alpha'].includes(String(releaseChannel)))
	const validGameVersions =
		(packageValidators?.validateGameVersions(gameVersions).valid ?? false) ||
		(!validatePackage &&
			Array.isArray(gameVersions) &&
			gameVersions.every((version) => typeof version === 'string'))
	const validChangelog =
		(packageValidators?.validateChangelog(changelog).valid ?? false) ||
		(!validatePackage &&
			Array.isArray(changelog) &&
			changelog.every((entry) => typeof entry === 'string'))
	if (validReleaseChannel) packageFields.push('version_type')
	if (validGameVersions) packageFields.push('game_versions')
	if (inferredTargets) packageFields.push('environment')
	if (validChangelog) packageFields.push('changelog')
	if (loader) packageFields.push('loaders')
	return {
		mod_id: manifest?.id,
		package_fields: packageFields,
		hasModManifest,
		hasExtendedModManifest,
		name: manifest?.name,
		version_number: manifest?.version,
		loaders: loader ? [loader] : undefined,
		version_type: validReleaseChannel
			? (releaseChannel as InferredVersionInfo['version_type'])
			: undefined,
		game_versions: validGameVersions ? (gameVersions as string[]) : undefined,
		environment,
		changelog: validChangelog ? (changelog as string[]).join('\n\n') : undefined,
	}
}
