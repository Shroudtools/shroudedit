import { type Schema, type ValidationResult, Validator } from '@cfworker/json-schema'

export function createSchemaValidator(schema: Schema | boolean) {
	const validator = new Validator(schema, '2020-12')
	return (value: unknown): ValidationResult => validator.validate(value)
}
