import type { Entry, FileEntry } from '@zip.js/zip.js'

export function validateArchiveEntries(entries: Entry[]) {
	if (entries.length > 10_000) throw new Error('The package contains too many entries.')
	const names = new Set<string>()
	let expanded = 0
	for (const entry of entries) {
		const name = entry.filename
		const path = name.replace(/\/$/, '')
		const key = path.normalize('NFC').toLowerCase()
		if (
			name.startsWith('/') ||
			name.length > 4096 ||
			/[\\:<>"?*|]/.test(name) ||
			[...name].some((c) => {
				const n = c.codePointAt(0)!
				return n <= 31 || (n >= 127 && n <= 159)
			}) ||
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
			names.has(key) ||
			entry.encrypted ||
			![0, 8].includes(entry.compressionMethod) ||
			(entry.unixMode !== undefined && (entry.unixMode & 0o170000) === 0o120000)
		)
			throw new Error(`Unsafe or duplicate package entry: ${name}`)
		names.add(key)
		if (!entry.directory) expanded += (entry as FileEntry).uncompressedSize
		if (expanded > 512 * 1024 * 1024) throw new Error('The package contents exceed 512 MiB.')
	}
}
