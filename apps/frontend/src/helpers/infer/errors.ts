export class UnsupportedPackageValidatorError extends Error {
	constructor(validatorId: string) {
		super(`The package validator ${validatorId} has no client-side schema.`)
		this.name = 'UnsupportedPackageValidatorError'
	}
}
