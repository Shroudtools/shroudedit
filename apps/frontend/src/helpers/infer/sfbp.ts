import type { Schema } from '@cfworker/json-schema'
import type { Labrinth } from '@shroudedit/api-client'

import { UnsupportedPackageValidatorError } from './errors'
import type { InferredVersionInfo } from './infer'
import { createSchemaValidator } from './schema-validator'

interface Blueprint {
	formatVersion: number
	extent: [number, number, number]
	voxels?: { dimensions: [number, number, number]; cells: number[]; coverage: number[] }
	props: { rotation: number[]; templateUuidHighHex: string; templateUuidLowHex: string }[]
}
export async function inferSfbpMetadata(
	file: File,
	validator: Labrinth.Tags.v2.PackageValidator,
	validatePackage = true,
): Promise<InferredVersionInfo> {
	if (!validatePackage) {
		try {
			const value: unknown = JSON.parse(await file.text())
			if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
			const blueprint = value as Partial<Blueprint>
			const dimensions = blueprint.voxels?.dimensions ?? blueprint.extent?.map(Math.ceil)
			if (!dimensions || dimensions.length !== 3 || !dimensions.every(Number.isFinite)) return {}
			return {
				loaders: ['shroudforge'],
				package_fields: ['loaders'],
				blueprint_format_version:
					typeof blueprint.formatVersion === 'number' ? blueprint.formatVersion : undefined,
				blueprint_width: dimensions[0],
				blueprint_height: dimensions[1],
				blueprint_depth: dimensions[2],
			}
		} catch {
			return {}
		}
	}
	if (file.size > 95 * 1024 * 1024) throw new Error('SFBP uploads cannot exceed 95 MiB')
	const blueprint: unknown = JSON.parse(await file.text())
	const schema = validator.schemas?.find(({ source }) =>
		source.endsWith('/manifest.schema.json'),
	)?.document
	if (!schema) throw new UnsupportedPackageValidatorError(validator.id)
	const validate = createSchemaValidator(schema as Schema)
	if (!validate(blueprint).valid)
		throw new Error(
			`The uploaded package does not match ${typeof schema.title === 'string' ? schema.title : validator.id}.`,
		)
	if (blueprint.voxels) {
		const { dimensions, cells, coverage } = blueprint.voxels
		const count = dimensions.reduce((total, value) => total * value, 1)
		if (
			count > 65_536 ||
			cells.length !== count ||
			coverage.length !== count ||
			coverage.some((state, index) => state === 2 && cells[index] === 0)
		) {
			throw new Error('SFBP voxel cells and coverage must match the dimensions')
		}
	}
	for (const prop of blueprint.props) {
		const norm = prop.rotation.reduce((total, value) => total + value * value, 0)
		if (
			!Number.isFinite(norm) ||
			norm < 1e-12 ||
			(/^0+$/.test(prop.templateUuidHighHex) && /^0+$/.test(prop.templateUuidLowHex))
		) {
			throw new Error('SFBP contains an invalid prop transform or template UUID')
		}
	}
	const dimensions = blueprint.voxels?.dimensions ?? blueprint.extent.map(Math.ceil)
	if (dimensions.some((value) => !Number.isFinite(value) || value < 1 || value > 65_536))
		throw new Error('SFBP dimensions must be between 1 and 65536')
	return {
		loaders: ['shroudforge'],
		package_fields: ['loaders'],
		blueprint_format_version: blueprint.formatVersion,
		blueprint_width: dimensions[0],
		blueprint_height: dimensions[1],
		blueprint_depth: dimensions[2],
	}
}
