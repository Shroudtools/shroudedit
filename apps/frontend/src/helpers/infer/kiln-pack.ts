import type { Schema } from '@cfworker/json-schema'
import type { Labrinth } from '@shroudedit/api-client'
import { BlobWriter, type Entry, type FileEntry, TextWriter } from '@zip.js/zip.js'

import { validateArchiveEntries } from './archive'
import type { InferredVersionInfo } from './infer'
import { createSchemaValidator } from './schema-validator'

interface PackPart {
	id: string
	path: string
	hash: string
	kind?: string
	dep?: string
	source?: unknown
	contentHash?: string
	default?: boolean
}

export async function inferKilnPack(
	entries: Entry[],
	validator: Labrinth.Tags.v2.PackageValidator,
	validate = true,
): Promise<InferredVersionInfo> {
	const manifests = entries.filter(
		(entry) => entry.filename === 'kiln-modpack.json' && !entry.directory,
	) as FileEntry[]
	if (manifests.length !== 1 || manifests[0].uncompressedSize > 1024 * 1024)
		throw new Error('The package needs one root kiln-modpack.json of at most 1 MiB.')
	const pack = JSON.parse(await manifests[0].getData(new TextWriter()))
	if (!pack || typeof pack !== 'object' || Array.isArray(pack))
		throw new Error('Invalid Kiln modpack manifest.')
	if (validate) {
		const schema = validator.schemas.find((s) =>
			s.source.endsWith('/kiln-modpack.schema.json'),
		)?.document
		const common = validator.schemas.find((s) => s.source.endsWith('/common.schema.json'))?.document
		if (
			!schema ||
			!common ||
			!createSchemaValidator(schema as Schema, [common as Schema])(pack).valid
		)
			throw new Error('The package does not match the Kiln modpack schema.')
		validateArchiveEntries(entries)
		const identities = new Set<string>()
		const parts: PackPart[] = [...pack.mods]
		for (const part of parts) {
			const key = `${part.kind}/${part.id}`
			const prefix = pack.format === 1 ? '' : 'mods/'
			if (identities.has(key)) throw new Error('The pack contains duplicate mod identities.')
			identities.add(key)
			if (
				part.kind === 'plugin'
					? !new RegExp(`^${prefix}plugin/[^/]+\\.dll$`, 'i').test(part.path)
					: part.path !== `${prefix}${key}`
			)
				throw new Error('Invalid Kiln mod path.')
			if (part.source && pack.format !== 3) throw new Error('Linked mods require pack format 3.')
			if (part.dep === 'required' && part.default !== undefined)
				throw new Error('Default is only valid for optional mods.')
		}
		if (pack.format === 3 && !parts.some((part) => part.source))
			throw new Error('Pack format 3 needs a linked mod.')
		if (pack.layer) {
			if (pack.layer.id !== `pack.${pack.id}` || pack.layer.version !== pack.version)
				throw new Error('The pack layer does not match the pack identity.')
			parts.push(pack.layer)
		}
		for (const [key, kind] of [
			['kiln', 'kiln'],
			['late', 'native'],
		]) {
			for (const id of pack.order?.[key] ?? []) {
				if (
					!parts.some(
						(part) =>
							part.id === id && (part.kind === kind || (part === pack.layer && kind === 'kiln')),
					)
				)
					throw new Error('Load order names a mod absent from the pack.')
			}
		}
		const overrides = new Map<string, { sha256: string; size?: number }>()
		for (const item of pack.overrides ?? []) {
			const prefix =
				item.side === 'client'
					? 'client-overrides'
					: item.side === 'server'
						? 'server-overrides'
						: 'overrides'
			const path = `${prefix}/${item.path}`
			const extension = item.path.split('.').at(-1)?.toLowerCase()
			if (
				!['txt', 'ini', 'cfg', 'json', 'toml', 'yaml', 'yml'].includes(extension) ||
				item.path.toLowerCase() === 'native.json' ||
				item.path.split('/').some((p: string) => p.startsWith('.'))
			)
				throw new Error('Invalid override path.')
			if (
				(item.mode === 'ini' && extension !== 'ini') ||
				(item.mode === 'merge-patch' && extension !== 'json')
			)
				throw new Error('Override mode does not match its file.')
			if (overrides.has(path)) throw new Error('Duplicate override path.')
			overrides.set(path, item)
		}
		const records = parts.map(() => [] as { path: string; size: number; hash: string }[])
		const foundOverrides = new Set<string>()
		const checkedNested = new Set<number>()
		let overrideBytes = 0
		let nestedBytes = 0
		const digest = async (data: ArrayBuffer) =>
			[...new Uint8Array(await crypto.subtle.digest('SHA-256', data))]
				.map((n) => n.toString(16).padStart(2, '0'))
				.join('')
		const encoder = new TextEncoder()
		const directoryHash = async (files: { path: string; size: number; hash: string }[]) => {
			files.sort((a, b) => {
				const left = encoder.encode(a.path),
					right = encoder.encode(b.path)
				for (let i = 0; i < Math.min(left.length, right.length); i++)
					if (left[i] !== right[i]) return left[i] - right[i]
				return left.length - right.length
			})
			return `kdh1:${await digest(encoder.encode(files.map((f) => `${f.path}\0${f.size}\0${f.hash}\n`).join('')).buffer as ArrayBuffer)}`
		}
		for (const entry of entries) {
			if (entry.filename.split('/').some((part) => part.startsWith('.')))
				throw new Error('Dot entries are not allowed in Kiln packs.')
			if (entry.directory || entry.filename === 'kiln-modpack.json') continue
			const override = overrides.get(entry.filename)
			const owner = parts.findIndex((part) =>
				part.kind === 'plugin'
					? entry.filename === part.path
					: entry.filename.startsWith(`${part.path}/`),
			)
			if (!override && owner < 0) throw new Error(`Undeclared pack entry: ${entry.filename}`)
			if (!override && parts[owner].source)
				throw new Error('Linked mods cannot carry bundled files.')
			if (override && (entry as FileEntry).uncompressedSize > 65536)
				throw new Error('An override exceeds 64 KiB.')
			const blob = await (entry as FileEntry).getData(new BlobWriter())
			const hash = await digest(await blob.arrayBuffer())
			if (override) {
				overrideBytes += blob.size
				if (overrideBytes > 1024 * 1024) throw new Error('Pack overrides exceed 1 MiB.')
				if (
					override.sha256 !== hash ||
					(override.size !== undefined && override.size !== blob.size)
				)
					throw new Error('Override hash or size mismatch.')
				foundOverrides.add(entry.filename)
			} else {
				const part = parts[owner]
				const path = (
					part.kind === 'plugin'
						? entry.filename.split('/').at(-1)!
						: entry.filename.slice(part.path.length + 1)
				).normalize('NFC')
				if (part.kind === 'kiln' && path.startsWith('assets/cooked/'))
					throw new Error('A Kiln pack cannot carry cooked outputs.')
				if (part.contentHash && path.endsWith('.kiln')) {
					const { BlobReader, ZipReader } = await import('@zip.js/zip.js')
					const reader = new ZipReader(new BlobReader(blob))
					try {
						const nested = await reader.getEntries()
						validateArchiveEntries(nested)
						const innerRecords = []
						for (const inner of nested) {
							if (
								inner.filename.split('/').some((p) => p.startsWith('.')) ||
								inner.filename.startsWith('assets/cooked/')
							)
								throw new Error('Invalid nested Kiln package path.')
							if (inner.directory) continue
							const content = await inner.getData(new BlobWriter())
							nestedBytes += content.size
							if (
								nestedBytes +
									entries.reduce(
										(sum, e) => sum + (e.directory ? 0 : (e as FileEntry).uncompressedSize),
										0,
									) >
								512 * 1024 * 1024
							)
								throw new Error('Nested pack contents exceed 512 MiB.')
							innerRecords.push({
								path: inner.filename.normalize('NFC'),
								size: content.size,
								hash: await digest(await content.arrayBuffer()),
							})
						}
						if (
							!innerRecords.some((r) => r.path === 'kiln.mod.json') ||
							(await directoryHash(innerRecords)) !== part.contentHash
						)
							throw new Error('Packaged Kiln mod contentHash mismatch.')
						checkedNested.add(owner)
					} finally {
						await reader.close()
					}
				}
				records[owner].push({ path, size: blob.size, hash })
			}
		}
		if (foundOverrides.size !== overrides.size) throw new Error('A declared override is missing.')
		for (let index = 0; index < parts.length; index++) {
			if (parts[index].source) continue
			if (parts[index].contentHash && !checkedNested.has(index))
				throw new Error('A contentHash requires a packaged Kiln mod.')
			const files = records[index]
			if (!files.length) throw new Error('A bundled mod or layer is empty or missing.')
			const hash = parts[index].kind === 'plugin' ? files[0].hash : await directoryHash(files)
			if (hash !== parts[index].hash)
				throw new Error('A mod or layer hash does not match its content.')
		}
	}
	const id = pack.format === 1 ? undefined : typeof pack.id === 'string' ? pack.id : undefined
	const changelog =
		typeof pack.changes === 'string'
			? pack.changes
			: typeof pack.description === 'string'
				? pack.description
				: undefined
	return {
		mod_id: id,
		project_name: typeof pack.name === 'string' ? pack.name : undefined,
		version_number: typeof pack.version === 'string' ? pack.version : undefined,
		changelog,
		package_format_version: pack.format,
		loaders: ['kiln'],
		package_fields: [
			'version_number',
			'loaders',
			...(changelog !== undefined ? ['changelog'] : []),
		],
		modpack_contents: Array.isArray(pack.mods)
			? pack.mods.map((mod: PackPart) => ({ path: mod.path, optional: mod.dep === 'optional' }))
			: undefined,
	}
}
