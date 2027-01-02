import { type Schema, type ValidationResult, Validator } from '@cfworker/json-schema'

export function createSchemaValidator(schema: Schema | boolean, resources: Schema[] = []) {
	const validator = new Validator(schema, '2020-12')
	for (const resource of resources) validator.addSchema(resource)
	return (value: unknown): ValidationResult => validator.validate(value)
}
