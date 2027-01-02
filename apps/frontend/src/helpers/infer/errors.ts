export class InvalidModManifestError extends Error {
	constructor(
		readonly filename?: string,
		readonly validationErrors: string[] = [],
	) {
		super(filename)
	}
}

export class UnsupportedPackageValidatorError extends Error {
	constructor(validatorId: string) {
		super(`The package validator ${validatorId} has no client-side schema.`)
		this.name = 'UnsupportedPackageValidatorError'
	}
}
