import type { Schema } from '@cfworker/json-schema'
import { type Entry, type FileEntry, TextWriter } from '@zip.js/zip.js'
import type { Labrinth } from '@shroudedit/api-client'

import type { InferredVersionInfo } from './infer'
import { UnsupportedPackageValidatorError } from './errors'
import { createSchemaValidator } from './schema-validator'

interface SfpackManifest {
	id: string
	name: string
	version: string
	gameVersions: string[]
	mods: (
		| { path: string; optional?: boolean }
		| { id: string; version: string; optional?: boolean }
		| { id: string; version: string; url: string; sha512: string; optional?: boolean }
	)[]
}

export class InvalidSfpackError extends Error {}

function getSchema(
	validator: Labrinth.Tags.v2.PackageValidator,
	suffix: string,
): Schema {
	const schema = validator.schemas?.find(({ source }) => source.endsWith(suffix))?.document
	if (!schema) throw new UnsupportedPackageValidatorError(validator.id)
	return schema as Schema
}

function hasControlCharacters(value: string): boolean {
	return [...value].some((character) => {
		const codePoint = character.codePointAt(0)!
		return codePoint <= 0x1f || (codePoint >= 0x7f && codePoint <= 0x9f)
	})
}

function isBundled(
	mod: SfpackManifest['mods'][number],
): mod is { path: string; optional?: boolean } {
	return 'path' in mod
}

export async function inferSfpackVersion(
	entries: Entry[],
	validator: Labrinth.Tags.v2.PackageValidator,
	validatePackage = true,
): Promise<InferredVersionInfo> {
	const formatName = validator.file_extensions.map((extension) => `.${extension}`).join('/')
	const manifestEntries = entries.filter(
		(entry) => entry.filename === 'modpack.json' && !entry.directory,
	)
	if (manifestEntries.length !== 1) {
		throw new InvalidSfpackError(`A ${formatName} archive needs one root modpack.json.`)
	}
	const manifest = manifestEntries[0] as FileEntry
	if (manifest.uncompressedSize > 1024 * 1024) {
		throw new InvalidSfpackError('modpack.json exceeds 1 MiB.')
	}
	let value: unknown
	try {
		value = JSON.parse(await manifest.getData(new TextWriter()))
	} catch {
		if (!validatePackage) return {}
		throw new InvalidSfpackError('modpack.json is not valid JSON.')
	}
	if (!validatePackage) {
		if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
		const pack = value as Partial<SfpackManifest>
		if (
			typeof pack.id !== 'string' ||
			typeof pack.name !== 'string' ||
			typeof pack.version !== 'string' ||
			!Array.isArray(pack.gameVersions) ||
			!pack.gameVersions.every((version) => typeof version === 'string')
		)
			return {}
		return {
			package_fields: ['name', 'version_number', 'game_versions', 'loaders'],
			modpack_contents: Array.isArray(pack.mods) ? pack.mods : undefined,
			mod_id: pack.id,
			name: pack.name,
			version_number: pack.version,
			game_versions: pack.gameVersions,
			loaders: ['shroudforge'],
		}
	}
	const modpackSchema = getSchema(validator, '/modpack.schema.json')
	const schemaValidator = createSchemaValidator(modpackSchema)
	if (!schemaValidator(value).valid) {
		const schemaName =
			typeof modpackSchema.title === 'string' ? modpackSchema.title : validator.id
		throw new InvalidSfpackError(`modpack.json does not match ${schemaName}.`)
	}
	const pack = value as SfpackManifest
	const modSchema = getSchema(validator, '/manifest.schema.json')
	const extendedSchema = getSchema(validator, '/extended.mod.schema.json')
	const validateMod = createSchemaValidator(modSchema)
	const validateExtended = createSchemaValidator(extendedSchema)
	const roots = pack.mods.filter(isBundled).map((mod) => mod.path)
	const ids = pack.mods.map((mod) => ('path' in mod ? mod.path.split('/').at(-1)! : mod.id))
	if (new Set(ids.map((id) => id.toLowerCase())).size !== ids.length) {
		throw new InvalidSfpackError('modpack.json contains duplicate mod IDs.')
	}
	for (const mod of pack.mods) {
		if (!('url' in mod)) continue
		let url: URL
		try {
			url = new URL(mod.url)
		} catch {
			throw new InvalidSfpackError(`External mod ${mod.id} has an invalid URL.`)
		}
		if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
			throw new InvalidSfpackError(`External mod ${mod.id} needs an HTTPS URL without credentials.`)
		}
	}
	const names = new Set<string>()
	const populated = new Set<string>()
	let expanded = 0
	if (entries.length > 10000) {
		throw new InvalidSfpackError(`The ${formatName} archive contains too many entries.`)
	}
	for (const entry of entries) {
		const name = entry.filename
		const path = name.replace(/\/$/, '')
		const owner = roots.find((root) => path === root || path.startsWith(`${root}/`))
		if (
			name.startsWith('/') ||
			name.length > 4096 ||
			name.includes('\\') ||
			hasControlCharacters(name) ||
			/[:<>"?*|]/.test(name) ||
			path
				.split('/')
				.some(
					(part) =>
						!part ||
						part === '.' ||
						part === '..' ||
						/[ .]$/.test(part) ||
						/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9]|conin\$|conout\$)(?:\.|$)/i.test(part),
				) ||
			names.has(path.toLowerCase()) ||
			entry.encrypted ||
			![0, 8].includes(entry.compressionMethod) ||
			(entry.unixMode !== undefined && (entry.unixMode & 0o170000) === 0o120000) ||
			(owner === path && !entry.directory) ||
			(name !== 'modpack.json' && !owner && !(entry.directory && path === 'mods'))
		) {
			throw new InvalidSfpackError(`Invalid or undeclared ${formatName} entry: ${name}`)
		}
		names.add(path.toLowerCase())
		if (!entry.directory) {
			expanded += (entry as FileEntry).uncompressedSize
			if (expanded > 512 * 1024 * 1024) {
				throw new InvalidSfpackError(`The ${formatName} contents exceed 512 MiB.`)
			}
			if (owner) populated.add(owner)
		}
	}
	if (roots.some((root) => !populated.has(root))) {
		throw new InvalidSfpackError('A bundled mod folder is empty or missing.')
	}
	for (const root of roots) {
		for (const [name, isMod] of [
			['mod.json', true],
			['extended.mod.json', false],
		] as const) {
			const path = `${root}/${name}`
			const entry = entries.find(
				(candidate) => candidate.filename === path && !candidate.directory,
			) as FileEntry | undefined
			if (!entry) continue
			if (entry.uncompressedSize > 1024 * 1024) {
				throw new InvalidSfpackError(`${path} exceeds 1 MiB.`)
			}
			let contents: unknown
			try {
				contents = JSON.parse(await entry.getData(new TextWriter()))
			} catch {
				throw new InvalidSfpackError(`${path} is not valid JSON.`)
			}
			if (isMod) {
				if (
					!validateMod(contents).valid ||
					(contents as { id: string }).id !== root.split('/').at(-1)
				) {
					throw new InvalidSfpackError(`${path} has an invalid schema or ID.`)
				}
			} else {
				if (!validateExtended(contents).valid) {
					const schemaName =
						typeof extendedSchema.title === 'string'
							? extendedSchema.title
							: validator.id
					throw new InvalidSfpackError(`${path} does not match ${schemaName}.`)
				}
			}
		}
	}
	return {
		package_fields: ['name', 'version_number', 'game_versions', 'loaders'],
		modpack_contents: pack.mods,
		mod_id: pack.id,
		name: pack.name,
		version_number: pack.version,
		game_versions: pack.gameVersions,
		loaders: ['shroudforge'],
	}
}
