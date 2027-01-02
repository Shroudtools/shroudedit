import type { Schema } from '@cfworker/json-schema'
import type { Labrinth } from '@shroudedit/api-client'

import type { InferredVersionInfo } from './infer'
import { createSchemaValidator } from './schema-validator'

export async function inferKschemMetadata(
	file: File,
	validator: Labrinth.Tags.v2.PackageValidator,
	validate = true,
): Promise<InferredVersionInfo> {
	const bytes = new Uint8Array(await file.arrayBuffer())
	const data = new DataView(bytes.buffer)
	if (
		bytes.length < 20 ||
		new TextDecoder().decode(bytes.slice(0, 8)) !== 'KSCHEM\r\n' ||
		data.getUint32(8, true) !== 1
	)
		throw new Error('Expected a kschem format 1 file.')
	const length = data.getUint32(12, true)
	if (length > 1024 * 1024 || length + 20 > bytes.length)
		throw new Error('Invalid kschem header length.')
	const value = JSON.parse(
		new TextDecoder('utf-8', { fatal: true }).decode(bytes.slice(16, 16 + length)),
	)
	const dimensions: unknown = value.size
	if (
		!Array.isArray(dimensions) ||
		dimensions.length !== 3 ||
		!dimensions.every((n) => Number.isInteger(n) && n > 0 && n <= 65536)
	)
		throw new Error('Invalid kschem dimensions.')
	if (validate) {
		const schema = validator.schemas.find((s) =>
			s.source.endsWith('/kschem-header.schema.json'),
		)?.document
		if (!schema || !createSchemaValidator(schema as Schema)(value).valid)
			throw new Error('The kschem header does not match its schema.')
		const size = data.getUint32(16 + length, true)
		if (length + size + 20 !== bytes.length) throw new Error('Invalid kschem cell data length.')
		const expected = dimensions.reduce((a, b) => a * b, 2)
		if (expected > 512 * 1024 * 1024) throw new Error('The kschem cell data exceeds 512 MiB.')
		const stream = new Blob([bytes.slice(20 + length)])
			.stream()
			.pipeThrough(new DecompressionStream('deflate-raw'))
			.getReader()
		let decoded = 0
		try {
			while (true) {
				const result = await stream.read()
				if (result.done) break
				decoded += result.value.byteLength
				if (decoded > expected) throw new Error('The kschem cells do not match its dimensions.')
			}
		} finally {
			await stream.cancel()
		}
		if (decoded !== expected) throw new Error('The kschem cells do not match its dimensions.')
	}
	return {
		loaders: ['kiln'],
		blueprint_format_version: 1,
		blueprint_width: dimensions[0],
		blueprint_height: dimensions[1],
		blueprint_depth: dimensions[2],
		project_name: typeof value.name === 'string' ? value.name : undefined,
		changelog: typeof value.description === 'string' ? value.description : undefined,
		package_fields: ['loaders', 'changelog'],
	}
}
