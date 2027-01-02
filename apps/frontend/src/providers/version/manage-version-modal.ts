import type { Labrinth, UploadProgress } from '@shroudedit/api-client'
import { SaveIcon, SpinnerIcon } from '@shroudedit/assets'
import {
	type ComboboxOption,
	createContext,
	DEFAULT_MOD_LOADERS,
	defineMessage,
	injectNotificationManager,
	injectProjectPageContext,
	injectShroudEditClient,
	type MessageDescriptor,
	type MultiStageModal,
	resolveCtxFn,
	type StageButtonConfig,
	type StageConfigInput,
	useVIntl,
} from '@shroudedit/ui'
import { isAdmin, TeamMemberPermission } from '@shroudedit/utils'
import type { ComputedRef, Ref, ShallowRef } from 'vue'
import type { ComponentExposed } from 'vue-component-type-helpers'

import {
	type InferredVersionInfo,
	inferVersionInfo,
	InvalidModManifestError,
} from '~/helpers/infer'
import { detectPackageValidator, validateArchive } from '~/helpers/infer/infer'
import { InvalidSfpackError } from '~/helpers/infer/sfpack'

import { stageConfigs } from './stages'

const EMPTY_DRAFT_VERSION: Labrinth.Versions.v3.DraftVersion = {
	project_id: '',
	name: '',
	version_number: '',
	version_type: 'release',
	loaders: [],
	game_versions: [],
	featured: false,
	status: 'draft',
	changelog: '',
	dependencies: [],
}

const MAX_VERSION_FILE_SIZE_BYTES = 95 * 1024 * 1024
const versionFileTooLargeMessage = defineMessage({
	id: 'create-project-version.file-too-large',
	defaultMessage: '{filename} exceeds the 95 MiB upload limit.',
})
const packageFileCountMessage = defineMessage({
	id: 'create-project-version.package-file-count',
	defaultMessage: 'This package validator requires exactly {count} package file(s).',
})

function cloneReactiveValue<T>(value: T): T {
	if (!value || typeof value !== 'object') return value

	const rawValue = toRaw(value)
	if (Array.isArray(rawValue)) return rawValue.map(cloneReactiveValue) as T

	const prototype = Object.getPrototypeOf(rawValue)
	if (prototype !== Object.prototype && prototype !== null) return rawValue as T

	return Object.fromEntries(
		Object.entries(rawValue).map(([key, nestedValue]) => [key, cloneReactiveValue(nestedValue)]),
	) as T
}

function cloneDraftVersion(
	version: Labrinth.Versions.v3.DraftVersion | null = null,
): Labrinth.Versions.v3.DraftVersion {
	const clonedVersion = cloneReactiveValue(version ?? EMPTY_DRAFT_VERSION)
	return { ...clonedVersion, loaders: clonedVersion.loaders ?? [] }
}

export type VersionStage =
	| 'add-files'
	| 'add-details'
	| 'publication'
	| 'add-loaders'
	| 'add-mc-versions'
	| 'add-environment'
	| 'add-changelog'
	| 'from-details-loaders'
	| 'from-details-mc-versions'
	| 'from-details-environment'
	| 'from-details-dependencies'

export type SuggestedDependency = Labrinth.Versions.v3.Dependency & {
	name?: string
	icon?: string
	versionNumber?: string
}

export interface PrimaryFile {
	name: string
	fileType?: string
	existing?: boolean
}

export type ComparableField =
	| 'version_number'
	| 'version_type'
	| 'game_versions'
	| 'environment'
	| 'changelog'
	| 'loaders'

export interface PackageDifference {
	key: ComparableField
	label: MessageDescriptor
	packageValue: unknown
	publicationValue: unknown
}

export interface ManageVersionContextValue {
	// State
	draftVersion: Ref<Labrinth.Versions.v3.DraftVersion>
	filesToAdd: Ref<Labrinth.Versions.v3.DraftVersionFile[]>
	existingFilesToDelete: Ref<Labrinth.Versions.v3.VersionFileHash['sha1'][]>
	inferredVersionData: Ref<InferredVersionInfo | undefined>
	projectName: ComputedRef<string>
	blueprintName: Ref<string>
	blueprintFileSaved: ComputedRef<boolean>
	blueprintCoverFile: Ref<File | undefined>
	blueprintCoverUrl: Ref<string | undefined>
	blueprintFormats: ComputedRef<ComboboxOption<number>[]>
	canEditProjectName: ComputedRef<boolean>
	inferredProjectName: ComputedRef<string | undefined>
	projectNameDiffers: ComputedRef<boolean>
	projectNameKept: ComputedRef<boolean>
	canAdoptProjectName: ComputedRef<boolean>
	isUpdatingProjectName: Ref<boolean>
	adoptProjectName: () => Promise<void>
	keepProjectName: () => void
	projectType: Ref<Labrinth.Projects.v2.ProjectType | undefined>
	dependencyProjects: Ref<Record<string, Labrinth.Projects.v3.Project>>
	dependencyVersions: Ref<Record<string, Labrinth.Versions.v3.Version>>
	projectsFetchLoading: Ref<boolean>
	handlingNewFiles: Ref<boolean>
	suggestedDependencies: Ref<SuggestedDependency[] | null>
	newDependencyProjectId: Ref<string | undefined>
	newDependencyType: Ref<Labrinth.Versions.v2.DependencyType>
	newDependencyVersionId: Ref<string | null>
	newDependencyVersions: Ref<ComboboxOption<string>[]>
	visibleSuggestedDependencies: ComputedRef<SuggestedDependency[]>
	primaryFile: ComputedRef<PrimaryFile | null>
	activePackageValidator: ComputedRef<Labrinth.Tags.v2.PackageValidator | undefined>
	activePackageValidators: ComputedRef<Labrinth.Tags.v2.PackageValidator[]>
	manifestFilename: ComputedRef<string>
	packageRulesStatus: Ref<'idle' | 'loading' | 'ready' | 'failed'>
	unvalidatedPackageLoaders: ComputedRef<string[]>
	packageIdMismatch: ComputedRef<boolean>
	packageVersionMismatch: ComputedRef<boolean>
	hasPackageValidator: ComputedRef<boolean>
	packageDifferences: ComputedRef<PackageDifference[]>
	unresolvedPackageDifferences: ComputedRef<PackageDifference[]>
	publicationReady: ComputedRef<boolean>
	versionDetailsValid: ComputedRef<boolean>
	compatibilityReady: ComputedRef<boolean>
	publicationDecisions: Ref<Partial<Record<ComparableField, 'package' | 'publication'>>>
	packageValidationStatus: Ref<'idle' | 'checking' | 'passed' | 'failed' | 'unavailable'>
	packageValidationErrors: Ref<string[]>
	isPreparingPackage: Ref<boolean>

	// Stage management
	stageConfigs: StageConfigInput<ManageVersionContextValue>[]
	isSubmitting: Ref<boolean>
	isUploading: Ref<boolean>
	uploadProgress: Ref<UploadProgress>
	modal: ShallowRef<ComponentExposed<typeof MultiStageModal> | null>

	// Computed state
	editingVersion: ComputedRef<boolean>
	packageIdStatus: ComputedRef<'unavailable' | 'matches' | 'mismatch'>
	noEnvironmentProject: ComputedRef<boolean>
	noDependenciesProject: ComputedRef<boolean>

	// Stage helpers
	formatMessage: (message: MessageDescriptor, values?: Record<string, unknown>) => string
	getNextLabel: (currentIndex?: number | null) => string
	saveButtonConfig: () => StageButtonConfig
	usePackageValue: (key: ComparableField) => void
	keepPublicationValue: (key: ComparableField) => void
	preparePackageMetadata: (file?: File) => Promise<void>
	loadPackageValidators: () => Promise<void>
	checkPackage: () => Promise<void>

	// Version methods
	newDraftVersion: (projectId: string, version?: Labrinth.Versions.v3.DraftVersion | null) => void
	handleNewFiles: (newFiles: File[]) => Promise<void>
	swapPrimaryFile: (index: number) => void
	replacePrimaryFile: (file: File) => Promise<void>
	getProject: (projectId: string) => Promise<Labrinth.Projects.v3.Project>
	getVersion: (versionId: string) => Promise<Labrinth.Versions.v3.Version>
	resetNewDependency: () => void
	addNewDependency: () => boolean

	// Submission methods
	handleCreateVersion: () => Promise<void>
	handleSaveVersionEdits: () => Promise<void>
}

const PROJECT_TYPE_LOADERS: Record<string, readonly string[]> = {
	mod: DEFAULT_MOD_LOADERS,
} as const

export const fileTypeLabels: Record<Labrinth.Versions.v3.FileType | 'primary', string> = {
	primary: 'Primary',
	unknown: 'Other',
	'sources-jar': 'Sources JAR',
	'dev-jar': 'Dev JAR',
	'javadoc-jar': 'Javadoc JAR',
	signature: 'Signature',
}

export const fileTypeMessages: Record<
	Labrinth.Versions.v3.FileType | 'primary',
	MessageDescriptor
> = {
	primary: defineMessage({
		id: 'version.file-type.primary',
		defaultMessage: 'Primary',
	}),
	unknown: defineMessage({
		id: 'version.file-type.unknown',
		defaultMessage: 'Other',
	}),
	'sources-jar': defineMessage({
		id: 'version.file-type.sources-jar',
		defaultMessage: 'Sources jar',
	}),
	'dev-jar': defineMessage({
		id: 'version.file-type.dev-jar',
		defaultMessage: 'Dev jar',
	}),
	'javadoc-jar': defineMessage({
		id: 'version.file-type.javadoc-jar',
		defaultMessage: 'Javadoc jar',
	}),
	signature: defineMessage({
		id: 'version.file-type.signature',
		defaultMessage: 'Signature file',
	}),
}

const comparableFields: { key: ComparableField; label: MessageDescriptor }[] = [
	{
		key: 'version_number',
		label: defineMessage({
			id: 'create-project-version.publication.field.version-number',
			defaultMessage: 'Version number',
		}),
	},
	{
		key: 'version_type',
		label: defineMessage({
			id: 'create-project-version.publication.field.release-channel',
			defaultMessage: 'Release channel',
		}),
	},
	{
		key: 'game_versions',
		label: defineMessage({
			id: 'create-project-version.publication.field.game-versions',
			defaultMessage: 'Game versions',
		}),
	},
	{
		key: 'environment',
		label: defineMessage({
			id: 'create-project-version.publication.field.environment',
			defaultMessage: 'Environment',
		}),
	},
	{
		key: 'changelog',
		label: defineMessage({
			id: 'create-project-version.publication.field.changelog',
			defaultMessage: 'Changelog',
		}),
	},
	{
		key: 'loaders',
		label: defineMessage({
			id: 'create-project-version.publication.field.loaders',
			defaultMessage: 'Loaders',
		}),
	},
]

const invalidModManifestMessage = defineMessage({
	id: 'create-project-version.invalid-mod-manifest',
	defaultMessage: '{filename} does not match the loaded package schema.',
})

const missingModManifestMessage = defineMessage({
	id: 'create-project-version.missing-package-manifest',
	defaultMessage: 'Upload a package with a valid {manifestFile} file.',
})

const packageRulesUnavailableMessage = defineMessage({
	id: 'create-project-version.package-rules-unavailable',
	defaultMessage: 'The package validation rules could not be loaded. Please try again.',
})

const missingPackageRulesMessage = defineMessage({
	id: 'create-project-version.missing-package-rules',
	defaultMessage: 'The backend did not provide the required package schema for: {loaders}.',
})

export const [injectManageVersionContext, provideManageVersionContext] =
	createContext<ManageVersionContextValue>('CreateProjectVersionModal')

export function createManageVersionContext(
	modal: ShallowRef<ComponentExposed<typeof MultiStageModal> | null>,
	onSave?: () => void,
): ManageVersionContextValue {
	const { labrinth } = injectShroudEditClient()
	const { addNotification } = injectNotificationManager()
	const {
		invalidate,
		projectV2,
		projectV3,
		currentMember,
		patchProjectV3,
		createGalleryItem,
		editGalleryItem,
	} = injectProjectPageContext()
	const { formatMessage } = useVIntl()

	// State
	const blueprintName = ref('')
	const blueprintCoverFile = ref<File>()
	const blueprintCoverUrl = ref<string>()
	const uploadedBlueprintId = ref<string>()
	const blueprintFileSaved = computed(() => Boolean(uploadedBlueprintId.value))
	const draftVersion = ref<Labrinth.Versions.v3.DraftVersion>(structuredClone(EMPTY_DRAFT_VERSION))
	const filesToAdd = ref<Labrinth.Versions.v3.DraftVersionFile[]>([])
	const existingFilesToDelete = ref<Labrinth.Versions.v3.VersionFileHash['sha1'][]>([])
	const handlingNewFiles = ref(false)
	const inferredVersionData = ref<InferredVersionInfo>()
	const dependencyProjects = ref<Record<string, Labrinth.Projects.v3.Project>>({})
	const dependencyVersions = ref<Record<string, Labrinth.Versions.v3.Version>>({})
	const projectsFetchLoading = ref(false)
	const suggestedDependencies = ref<SuggestedDependency[] | null>(null)
	const publicationDecisions = ref<Partial<Record<ComparableField, 'package' | 'publication'>>>({})
	const packageValidationStatus = ref<'idle' | 'checking' | 'passed' | 'failed' | 'unavailable'>(
		'idle',
	)
	const packageValidationErrors = ref<string[]>([])
	const packageRulesStatus = ref<'idle' | 'loading' | 'ready' | 'failed'>('idle')
	const isPreparingPackage = ref(false)
	const newDependencyProjectId = ref<string>()
	const newDependencyType = ref<Labrinth.Versions.v2.DependencyType>('required')
	const newDependencyVersionId = ref<string | null>(null)
	const newDependencyVersions = ref<ComboboxOption<string>[]>([])

	const isSubmitting = ref(false)
	const isUploading = ref(false)
	const uploadProgress = ref<UploadProgress>({ loaded: 0, total: 0, progress: 0 })
	const originalDependencies = ref<Labrinth.Versions.v3.Dependency[]>([])
	const packageValidatorLoaders = shallowRef<Labrinth.Tags.v2.Loader[]>([])

	const projectType = computed<Labrinth.Projects.v2.ProjectType>(() => {
		if (projectV2.value.project_type === 'server') return 'server'
		if (projectV2.value.actualProjectType !== 'project') {
			return projectV2.value.actualProjectType
		}
		const projectTypes = projectV3.value?.project_types ?? []
		if (projectTypes.includes('modpack')) return 'modpack'
		return projectTypes[0] ?? projectV2.value.project_type
	})

	// Computed state
	const editingVersion = computed(() => Boolean(draftVersion.value.version_id))
	const packageIdStatus = computed<'unavailable' | 'matches' | 'mismatch'>(() => {
		const packageId = inferredVersionData.value?.mod_id
		const projectSlug = (projectV3.value?.slug ?? projectV2.value.slug)?.toLowerCase()
		if (packageId === undefined || !projectSlug) return 'unavailable'
		return packageId === projectSlug ? 'matches' : 'mismatch'
	})
	const packageIdMismatch = computed(() => packageIdStatus.value === 'mismatch')
	const packageVersionMismatch = computed(() =>
		Boolean(
			activePackageValidators.value.some((validator) => validator.id !== 'shroudtopia-mod') &&
			inferredVersionData.value?.version_number &&
			inferredVersionData.value.version_number !== draftVersion.value.version_number,
		),
	)
	const selectedLoaderNames = computed(() =>
		projectType.value === 'modpack' && draftVersion.value.loaders.includes('sfpack')
			? (draftVersion.value.modpack_loaders ?? ['shroudforge'])
			: draftVersion.value.loaders,
	)
	const activePackageValidators = computed(() => {
		if (!projectType.value) return []
		const all = packageValidatorLoaders.value
			.flatMap((loader) => loader.package_validators ?? [])
			.filter((validator) => validator.project_type === projectType.value)
		let validators = packageValidatorLoaders.value
			.filter((loader) => selectedLoaderNames.value.includes(loader.name))
			.flatMap((loader) => loader.package_validators ?? [])
			.filter((validator) => validator.project_type === projectType.value)
		if (projectType.value === 'modpack') {
			const file = filesToAdd.value[0]?.file.name.toLowerCase()
			const packaged = all.find((validator) =>
				validator.file_extensions.some(
					(extension) => extension !== 'zip' && file?.endsWith(`.${extension}`),
				),
			)
			if (packaged) validators = [packaged]
			else if (selectedLoaderNames.value.includes('kiln'))
				validators = validators.filter((validator) => validator.id === 'kiln-modpack')
		}
		validators.sort((a, b) => {
			const priority = (id: string) =>
				id === 'shroudforge-mod' ? 0 : id === 'shroudtopia-mod' ? 2 : 1
			return priority(a.id) - priority(b.id)
		})
		return [...new Map(validators.map((validator) => [validator.id, validator])).values()]
	})
	const activePackageValidator = computed(() => activePackageValidators.value[0])
	const blueprintFormats = computed<ComboboxOption<number>[]>(() =>
		(activePackageValidator.value?.formats ?? []).map(({ version: value }) => ({
			value,
			label: formatMessage(
				{ id: 'blueprint.upload.format-version', defaultMessage: '{format} · Version {version}' },
				{ format: activePackageValidator.value?.file_extensions[0]?.toUpperCase(), version: value },
			),
		})),
	)

	const manifestFilename = computed(
		() => activePackageValidator.value?.manifest_filename ?? 'mod.json',
	)
	const unvalidatedPackageLoaders = computed(() => {
		if (!projectType.value || packageRulesStatus.value !== 'ready') return []
		return selectedLoaderNames.value.filter((loaderName) => {
			const loader = packageValidatorLoaders.value.find((item) => item.name === loaderName)
			return !loader?.package_validators?.some(
				(validator) => validator.project_type === projectType.value,
			)
		})
	})
	const hasPackageValidator = computed(() => Boolean(activePackageValidator.value))
	const missingRequiredPackageLoaders = computed(() => {
		if (projectType.value === 'modpack') {
			const file = filesToAdd.value[0]?.file.name.toLowerCase()
			const required = file?.endsWith('.sfpack')
				? ['shroudforge']
				: file?.endsWith('.kilnpack') || selectedLoaderNames.value.includes('kiln')
					? ['kiln']
					: selectedLoaderNames.value.filter((loader) => loader === 'shroudforge')
			return required.filter(
				(loader) =>
					!packageValidatorLoaders.value.some(
						(item) =>
							item.name === loader &&
							item.package_validators?.some((rule) => rule.project_type === 'modpack'),
					),
			)
		}
		return ['mod', 'blueprint'].includes(projectType.value)
			? unvalidatedPackageLoaders.value.filter((loader) =>
					PROJECT_TYPE_LOADERS.mod.includes(loader),
				)
			: []
	})
	const packageValidationRevision = ref(0)
	const preparedPackageRevision = ref(-1)
	const isUpdatingProjectName = ref(false)
	const keptProjectName = ref<string>()
	let automaticallyFilledFields: Record<string, unknown> = {}
	let packageOperationId = 0
	let packageRulesRequestId = 0
	watch(
		[
			() => filesToAdd.value[0]?.file,
			() => draftVersion.value.project_id,
			() => projectV2.value.id,
			() => projectV3.value?.id,
			() => projectV3.value?.slug,
			() => projectV2.value.slug,
			() => projectType.value,
			() => selectedLoaderNames.value.join(','),
			() => activePackageValidators.value.map((validator) => validator.id).join(','),
		],
		() => {
			packageValidationRevision.value++
			keptProjectName.value = undefined
			packageValidationStatus.value = 'idle'
			packageValidationErrors.value = []
		},
		{ flush: 'sync' },
	)
	function beginPackageOperation() {
		const operationId = ++packageOperationId
		const revision = packageValidationRevision.value
		isPreparingPackage.value = true
		return {
			isCurrent: () =>
				operationId === packageOperationId && revision === packageValidationRevision.value,
			finish: () => {
				if (operationId === packageOperationId) isPreparingPackage.value = false
			},
		}
	}
	const projectName = computed(() => projectV3.value?.name ?? projectV2.value.title)
	const inferredProjectName = computed(() =>
		preparedPackageRevision.value === packageValidationRevision.value
			? inferredVersionData.value?.project_name?.trim() || undefined
			: undefined,
	)
	const projectNameDiffers = computed(() =>
		Boolean(inferredProjectName.value && inferredProjectName.value !== projectName.value),
	)
	const projectNameKept = computed(() => keptProjectName.value === inferredProjectName.value)
	const canEditProjectName = computed(() =>
		Boolean(
			isAdmin(currentMember.value?.user) ||
			(currentMember.value?.permissions ?? 0) & TeamMemberPermission.EDIT_DETAILS,
		),
	)
	const canAdoptProjectName = computed(
		() =>
			projectNameDiffers.value &&
			!isUpdatingProjectName.value &&
			!isPreparingPackage.value &&
			!isSubmitting.value &&
			!packageIdMismatch.value &&
			projectV2.value.id === draftVersion.value.project_id &&
			projectV3.value?.id === draftVersion.value.project_id &&
			canEditProjectName.value,
	)

	const modpackGameVersionsMismatch = computed(
		() =>
			projectType.value === 'modpack' &&
			inferredVersionData.value?.game_versions !== undefined &&
			JSON.stringify(inferredVersionData.value?.game_versions ?? []) !==
				JSON.stringify(draftVersion.value.game_versions ?? []),
	)
	const packageDifferences = computed<PackageDifference[]>(() =>
		comparableFields.flatMap(({ key, label }) => {
			if (
				!inferredVersionData.value?.package_fields?.includes(key) &&
				!(key === 'version_number' && packageVersionMismatch.value)
			)
				return []
			const packageValue = inferredVersionData.value[key]
			const publicationValue = draftVersion.value[key]
			if (JSON.stringify(packageValue) === JSON.stringify(publicationValue)) return []
			return [{ key, label, packageValue, publicationValue }]
		}),
	)
	const unresolvedPackageDifferences = computed(() =>
		packageDifferences.value.filter(
			(difference) => publicationDecisions.value[difference.key] === undefined,
		),
	)
	const versionDetailsValid = computed(() => {
		const version = draftVersion.value
		const number =
			publicationDecisions.value.version_number === 'package'
				? (inferredVersionData.value?.version_number ?? version.version_number)
				: version.version_number
		if (
			(!(projectType.value === 'blueprint' && !number) &&
				!/^[a-zA-Z0-9!@$()`.+,_"-]+$/.test(number)) ||
			number.length > 32 ||
			(version.name?.trim().length ?? 0) > 120
		)
			return false
		if (projectType.value !== 'blueprint') return true
		const format = version.blueprint_format_version
		const nameLength = [...blueprintName.value.trim()].length
		return (
			nameLength >= 3 &&
			nameLength <= 64 &&
			(editingVersion.value ||
				Boolean(
					activePackageValidator.value?.formats?.some((entry) => entry.version === format) &&
					inferredVersionData.value?.blueprint_format_version === format,
				))
		)
	})
	const compatibilityReady = computed(() => {
		const draft = draftVersion.value
		const loaders =
			publicationDecisions.value.loaders === 'package'
				? (inferredVersionData.value?.loaders ?? draft.loaders)
				: draft.loaders
		const games =
			publicationDecisions.value.game_versions === 'package'
				? (inferredVersionData.value?.game_versions ?? draft.game_versions)
				: draft.game_versions
		const environment =
			publicationDecisions.value.environment === 'package'
				? (inferredVersionData.value?.environment ?? draft.environment)
				: draft.environment
		return projectType.value === 'blueprint'
			? Boolean(loaders.length && versionDetailsValid.value)
			: Boolean(loaders.length && games.length && (noEnvironmentProject.value || environment))
	})
	const publicationReady = computed(
		() =>
			packageRulesStatus.value === 'ready' &&
			versionDetailsValid.value &&
			compatibilityReady.value &&
			!isUpdatingProjectName.value &&
			projectV2.value.id === draftVersion.value.project_id &&
			projectV3.value?.id === draftVersion.value.project_id &&
			missingRequiredPackageLoaders.value.length === 0 &&
			(packageValidationStatus.value === 'passed' ||
				packageValidationStatus.value === 'unavailable') &&
			!packageIdMismatch.value &&
			(!packageVersionMismatch.value || publicationDecisions.value.version_number === 'package') &&
			(!modpackGameVersionsMismatch.value ||
				publicationDecisions.value.game_versions === 'package') &&
			unresolvedPackageDifferences.value.length === 0,
	)

	const visibleSuggestedDependencies = computed<SuggestedDependency[]>(() => {
		const existingDeps = draftVersion.value.dependencies ?? []
		const seenKeys = new Set<string>()

		const isDuplicateSuggestion = (dep: SuggestedDependency) => {
			const key = `${dep.project_id ?? ''}:${dep.version_id ?? ''}`
			if (seenKeys.has(key)) return true
			seenKeys.add(key)
			return false
		}

		const isAlreadyAdded = (dep: SuggestedDependency) =>
			existingDeps.some((existing) => {
				if (existing.project_id !== dep.project_id) return false
				if (!existing.version_id && !dep.version_id) return true
				return existing.version_id === dep.version_id
			})

		return (suggestedDependencies.value ?? [])
			.filter((dep) => !isDuplicateSuggestion(dep))
			.filter((dep) => !isAlreadyAdded(dep))
			.sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
	})

	// Version management methods
	function newDraftVersion(
		projectId: string,
		version: Labrinth.Versions.v3.DraftVersion | null = null,
	) {
		packageOperationId++
		packageValidationRevision.value++
		automaticallyFilledFields = {}
		keptProjectName.value = undefined
		uploadedBlueprintId.value = undefined
		blueprintName.value = projectName.value
		blueprintCoverFile.value = undefined
		blueprintCoverUrl.value = projectV2.value.gallery?.find((image) => image.featured)?.url
		draftVersion.value = cloneDraftVersion(version)
		originalDependencies.value = cloneReactiveValue(draftVersion.value.dependencies ?? [])
		if (!version && ['mod', 'modpack'].includes(projectType.value)) {
			draftVersion.value.loaders = ['shroudforge']
			automaticallyFilledFields.loaders = ['shroudforge']
		}
		draftVersion.value.project_id = projectId
		filesToAdd.value = []
		handlingNewFiles.value = false
		existingFilesToDelete.value = []
		inferredVersionData.value = undefined
		publicationDecisions.value = {}
		packageValidationStatus.value = 'idle'
		packageValidationErrors.value = []
		isPreparingPackage.value = false
		resetNewDependency()
	}

	function isFileWithinSizeLimit(file: File): boolean {
		if (file.size <= MAX_VERSION_FILE_SIZE_BYTES) return true
		addNotification({
			title: 'File is too large',
			text: formatMessage(versionFileTooLargeMessage, { filename: file.name }),
			type: 'error',
		})
		return false
	}

	async function loadPackageValidators() {
		const requestId = ++packageRulesRequestId
		packageRulesStatus.value = 'loading'
		packageValidatorLoaders.value = []
		packageValidationStatus.value = 'idle'
		try {
			const loaders = await labrinth.tags_v2.getLoaders({
				includeSchemas: true,
			})
			if (requestId !== packageRulesRequestId) return
			if (
				!loaders.length ||
				loaders.some(
					(loader) =>
						!Array.isArray(loader.package_validators) ||
						loader.package_validators.some(
							(validator) =>
								!Array.isArray(validator.schemas) ||
								(validator.project_type !== 'blueprint' && !validator.schemas.length) ||
								(projectType.value === 'blueprint' &&
									validator.project_type === 'blueprint' &&
									!validator.formats?.length) ||
								typeof validator.name !== 'string' ||
								typeof validator.manifest_filename !== 'string' ||
								!['manifest', 'identity', 'archive', 'blueprint'].includes(validator.check_scope) ||
								!(
									validator.schema_version === null || typeof validator.schema_version === 'string'
								),
						),
				)
			)
				throw new Error('The loader response does not contain package validation schemas.')
			packageValidatorLoaders.value = loaders
			packageRulesStatus.value = 'ready'
		} catch (error) {
			if (requestId !== packageRulesRequestId) return
			packageRulesStatus.value = 'failed'
			console.error('Error fetching package validator rules', error)
		}
	}

	async function handleNewFiles(newFiles: File[]) {
		if (handlingNewFiles.value || newFiles.length === 0) return
		const acceptedFiles = (
			projectType.value === 'blueprint' ? newFiles.slice(0, 1) : newFiles
		).filter(isFileWithinSizeLimit)
		if (acceptedFiles.length === 0) return
		const exactFileCount =
			projectType.value === 'modpack' ? 1 : activePackageValidator.value?.exact_file_count
		if (
			exactFileCount &&
			(acceptedFiles.length + filesToAdd.value.length !== exactFileCount || editingVersion.value)
		) {
			addNotification({
				title: 'Invalid package files',
				text: formatMessage(packageFileCountMessage, { count: exactFileCount }),
				type: 'error',
			})
			return
		}

		const primaryFileIndex = primaryFile.value
			? null
			: detectPrimaryFileIndex(acceptedFiles, activePackageValidator.value)
		const addedFiles = filesToAdd.value

		handlingNewFiles.value = true
		try {
			if (primaryFileIndex !== null) {
				const file = acceptedFiles[primaryFileIndex]
				addedFiles.push({ file })
			}

			acceptedFiles.forEach((file, index) => {
				if (index !== primaryFileIndex) addedFiles.push({ file })
			})
			if (primaryFileIndex !== null) await preparePackageMetadata()
			if (filesToAdd.value !== addedFiles) return

			if (
				primaryFileIndex !== null &&
				!editingVersion.value &&
				filesToAdd.value.length === 1 &&
				modal.value?.currentStageIndex === 0
			) {
				modal.value.nextStage()
			}
		} finally {
			if (filesToAdd.value === addedFiles) handlingNewFiles.value = false
		}
	}

	async function replacePrimaryFile(file: File) {
		if (uploadedBlueprintId.value) return
		if (!editingVersion.value && isFileWithinSizeLimit(file)) {
			filesToAdd.value[0] = { file }
			await preparePackageMetadata()
		}
	}

	async function swapPrimaryFile(index: number) {
		const files = filesToAdd.value
		if (index <= 0 || index >= files.length || editingVersion.value) return

		files[0].fileType = 'unknown'
		files[index].fileType = 'unknown'
		;[files[0], files[index]] = [files[index], files[0]]
		await preparePackageMetadata()
	}

	async function inferEnvironmentFromVersions(
		projectId: string,
		loaders: string[],
	): Promise<Labrinth.Projects.v3.Environment | undefined> {
		try {
			const versions = await labrinth.versions_v3.getProjectVersions(projectId, {
				loaders,
			})

			if (versions.length > 0) {
				const mostRecentVersion = versions[0]
				const version = await labrinth.versions_v3.getVersion(mostRecentVersion.id)
				return version.environment !== 'unknown' ? version.environment : undefined
			}
		} catch (error) {
			console.error('Error fetching versions for environment inference:', error)
		}
		return undefined
	}

	async function setInferredVersionData(
		file: File,
		project: Labrinth.Projects.v2.Project,
		validator: Labrinth.Tags.v2.PackageValidator,
	): Promise<InferredVersionInfo> {
		const inferred = await inferVersionInfo(file, validator, false)
		inferred.loaders = inferred.loaders?.filter((loader) =>
			PROJECT_TYPE_LOADERS.mod.includes(loader),
		)
		if (
			projectType.value !== 'blueprint' &&
			inferred.loaders?.length &&
			!draftVersion.value.loaders.includes('kiln') &&
			validator.id !== 'kiln-mod' &&
			!inferred.requires_environment_selection
		) {
			inferred.environment ??= await inferEnvironmentFromVersions(project.id, inferred.loaders)
		}

		return inferred
	}

	// Stage visibility computeds (inlined)
	const noEnvironmentProject = computed(() => {
		if (projectType.value === 'blueprint') return true
		const loaders =
			publicationDecisions.value.loaders === 'package'
				? (inferredVersionData.value?.loaders ?? draftVersion.value.loaders)
				: draftVersion.value.loaders
		const hasModLoaders = loaders.some((loader) => PROJECT_TYPE_LOADERS.mod.includes(loader))
		return !hasModLoaders && projectType.value !== 'modpack'
	})
	const noDependenciesProject = computed(
		() =>
			projectType.value === 'blueprint' ||
			activePackageValidator.value?.id === 'shroudforge-modpack' ||
			Boolean(
				inferredVersionData.value?.mod_id &&
				activePackageValidators.value.some((validator) =>
					['shroudforge-mod', 'eml-mod'].includes(validator.id),
				),
			) ||
			Boolean(
				['shroudforge-mod', 'eml-mod'].includes(activePackageValidator.value?.id ?? '') &&
				activePackageValidator.value?.file_extensions.some((extension) =>
					draftVersion.value.existing_files?.[0]?.filename
						.toLowerCase()
						.endsWith(`.${extension.toLowerCase()}`),
				),
			),
	)

	const getProject = async (projectId: string) => {
		if (dependencyProjects.value[projectId]) {
			return dependencyProjects.value[projectId]
		}
		const proj = await labrinth.projects_v3.get(projectId)
		dependencyProjects.value[projectId] = proj
		return proj
	}

	const getVersion = async (versionId: string) => {
		if (dependencyVersions.value[versionId]) {
			return dependencyVersions.value[versionId]
		}
		const version = await labrinth.versions_v3.getVersion(versionId)
		dependencyVersions.value[versionId] = version
		return version
	}

	function resetNewDependency() {
		newDependencyProjectId.value = undefined
		newDependencyVersionId.value = null
		newDependencyType.value = 'required'
		newDependencyVersions.value = []
	}

	function addNewDependency() {
		if (!newDependencyProjectId.value) return false
		if (!draftVersion.value.dependencies) draftVersion.value.dependencies = []

		const dependency: Labrinth.Versions.v3.Dependency = {
			project_id: newDependencyProjectId.value,
			version_id: newDependencyVersionId.value || undefined,
			dependency_type: newDependencyType.value,
		}

		const alreadyAdded = draftVersion.value.dependencies.some((existing) => {
			if (existing.project_id !== dependency.project_id) return false
			if (!existing.version_id && !dependency.version_id) return true
			return existing.version_id === dependency.version_id
		})

		if (alreadyAdded) {
			addNotification({
				title: 'Dependency already added',
				text: 'You cannot add the same dependency twice.',
				type: 'error',
			})
			return false
		}

		projectsFetchLoading.value = true
		draftVersion.value.dependencies.push(dependency)
		resetNewDependency()
		return true
	}

	// Primary file computed
	const primaryFile = computed<PrimaryFile | null>(() => {
		const existingPrimaryFile = draftVersion.value.existing_files?.[0]
		if (existingPrimaryFile) {
			return {
				name: existingPrimaryFile.filename,
				fileType: existingPrimaryFile.file_type,
				existing: true,
			}
		}

		const addedPrimaryFile = filesToAdd.value[0]
		if (addedPrimaryFile) {
			return {
				name: addedPrimaryFile.file.name,
				fileType: addedPrimaryFile.fileType,
				existing: false,
			}
		}

		return null
	})

	// File handling helpers
	function detectPrimaryFileIndex(
		files: File[],
		validator: Labrinth.Tags.v2.PackageValidator | undefined,
	): number {
		for (const extension of validator?.file_extensions ?? []) {
			const matches = files.filter((file) =>
				file.name.toLowerCase().endsWith(`.${extension.toLowerCase()}`),
			)
			if (matches.length > 0) {
				const shortest = matches.reduce((a, b) => (a.name.length < b.name.length ? a : b))
				return files.indexOf(shortest)
			}
		}

		return 0
	}

	function applyInferredMetadata(inferredData: InferredVersionInfo) {
		const draftFields = draftVersion.value as unknown as Record<string, unknown>
		const updatedFields: Record<string, unknown> = {}
		const nextAutomaticFields: Record<string, unknown> = {}
		const fields = [
			...comparableFields.map(({ key }) => key),
			'blueprint_format_version',
			'blueprint_width',
			'blueprint_height',
			'blueprint_depth',
		] as const
		for (const key of fields) {
			const current = draftFields[key]
			const value = inferredData[key]
			const wasAutomatic =
				key in automaticallyFilledFields &&
				JSON.stringify(current) === JSON.stringify(automaticallyFilledFields[key])
			const empty =
				current === undefined ||
				current === null ||
				current === '' ||
				(Array.isArray(current) && current.length === 0) ||
				(key === 'version_type' && current === 'release')
			if (value !== undefined && (wasAutomatic || empty)) {
				updatedFields[key] = cloneReactiveValue(value)
				nextAutomaticFields[key] = cloneReactiveValue(value)
			} else if (wasAutomatic && value === undefined) {
				updatedFields[key] =
					key === 'version_type'
						? 'release'
						: key === 'loaders' || key === 'game_versions'
							? []
							: key === 'changelog' || key === 'version_number'
								? ''
								: undefined
			}
		}
		automaticallyFilledFields = nextAutomaticFields
		draftVersion.value = { ...draftVersion.value, ...updatedFields }
		preparedPackageRevision.value = packageValidationRevision.value
		inferredVersionData.value = inferredData
	}

	async function preparePackageMetadata(file?: File, forValidation = false) {
		if (editingVersion.value) return
		const primaryFileData = file ?? filesToAdd.value[0]?.file
		if (!primaryFileData) return

		inferredVersionData.value = undefined
		packageValidationStatus.value = forValidation ? 'checking' : 'idle'
		packageValidationErrors.value = []
		publicationDecisions.value = {}

		const operation = beginPackageOperation()
		try {
			const validator =
				(await detectPackageValidator(primaryFileData, [
					...activePackageValidators.value,
					...packageValidatorLoaders.value
						.flatMap((loader) => loader.package_validators ?? [])
						.filter((rule) => rule.project_type === projectType.value),
				])) ?? (projectType.value === 'blueprint' ? undefined : activePackageValidator.value)
			if (!operation.isCurrent()) return
			if (!validator) {
				applyInferredMetadata({})
				return
			}
			const inferredData = await setInferredVersionData(primaryFileData, projectV2.value, validator)
			if (!operation.isCurrent()) return
			applyInferredMetadata(inferredData)
		} catch (error) {
			if (operation.isCurrent()) {
				applyInferredMetadata({})
				if (projectType.value === 'blueprint') {
					packageValidationStatus.value = 'failed'
					packageValidationErrors.value = [error instanceof Error ? error.message : String(error)]
				}
				console.error('Error reading version package metadata', error)
			}
		} finally {
			operation.finish()
		}
	}

	async function checkPackage() {
		const revision = packageValidationRevision.value
		if (preparedPackageRevision.value !== revision && !editingVersion.value) {
			await preparePackageMetadata(undefined, true)
			if (revision !== packageValidationRevision.value) return
		}
		packageValidationErrors.value = []
		if (packageRulesStatus.value !== 'ready') {
			packageValidationStatus.value = 'failed'
			packageValidationErrors.value = [formatMessage(packageRulesUnavailableMessage)]
			return
		}
		if (missingRequiredPackageLoaders.value.length) {
			packageValidationStatus.value = 'failed'
			packageValidationErrors.value = [
				formatMessage(missingPackageRulesMessage, {
					loaders: missingRequiredPackageLoaders.value.join(', '),
				}),
			]
			return
		}
		const validator = activePackageValidator.value
		if (!validator) {
			if (projectType.value !== 'modpack') {
				packageValidationStatus.value = 'unavailable'
				return
			}
			const operation = beginPackageOperation()
			packageValidationStatus.value = 'checking'
			try {
				const file = filesToAdd.value[0]?.file
				if (!file) throw new Error('A primary package file is required.')
				await validateArchive(file)
				if (operation.isCurrent()) {
					inferredVersionData.value = undefined
					packageValidationStatus.value = 'unavailable'
				}
			} catch (error) {
				if (operation.isCurrent()) {
					packageValidationStatus.value = 'failed'
					packageValidationErrors.value = [error instanceof Error ? error.message : String(error)]
				}
			} finally {
				operation.finish()
			}
			return
		}

		const primaryFileData = filesToAdd.value[0]?.file
		if (!primaryFileData) {
			packageValidationStatus.value = 'failed'
			packageValidationErrors.value = ['A primary package file is required.']
			return
		}

		packageValidationStatus.value = 'checking'
		const validators = [...activePackageValidators.value]
		const operation = beginPackageOperation()
		try {
			let inferred: InferredVersionInfo = {}
			const checkedManifests: { validator: string; data: InferredVersionInfo }[] = []
			for (const packageValidator of validators) {
				const checked = await inferVersionInfo(primaryFileData, packageValidator, true)
				if (!operation.isCurrent()) return
				checkedManifests.push({ validator: packageValidator.id, data: checked })
				if (packageValidator.id === validator.id) inferred = checked
			}
			if (
				checkedManifests.some(
					({ data }) => data.mod_id !== undefined && data.mod_id !== inferred.mod_id,
				)
			) {
				throw new InvalidModManifestError(undefined, [
					'The package manifests declare different mod IDs.',
				])
			}
			if (
				checkedManifests.some(
					({ validator, data }) =>
						validator !== 'shroudtopia-mod' &&
						data.version_number !== undefined &&
						data.version_number !== inferred.version_number,
				)
			) {
				throw new InvalidModManifestError(undefined, [
					'The package manifests declare different version numbers.',
				])
			}
			if (!operation.isCurrent()) return
			inferredVersionData.value = inferred
			preparedPackageRevision.value = packageValidationRevision.value
			if (
				validator.project_type === 'blueprint' &&
				inferred.blueprint_format_version !== draftVersion.value.blueprint_format_version
			) {
				packageValidationErrors.value = [
					formatMessage({
						id: 'blueprint.format-mismatch',
						defaultMessage: 'The selected format does not match the uploaded file.',
					}),
				]
			}

			packageValidationStatus.value = packageValidationErrors.value.length ? 'failed' : 'passed'
		} catch (error) {
			if (!operation.isCurrent()) return
			if (error instanceof InvalidModManifestError) {
				packageValidationErrors.value = [
					error.filename
						? formatMessage(invalidModManifestMessage, { filename: error.filename })
						: formatMessage(missingModManifestMessage, { manifestFile: manifestFilename.value }),
					...error.validationErrors,
				]
			} else {
				packageValidationErrors.value = [
					error instanceof InvalidSfpackError
						? error.message
						: error instanceof Error
							? error.message
							: 'The package could not be validated.',
				]
			}
			packageValidationStatus.value = 'failed'
		} finally {
			operation.finish()
		}
	}

	async function adoptProjectName() {
		if (!canAdoptProjectName.value) return
		const name = inferredProjectName.value
		if (projectType.value === 'blueprint' && name) {
			blueprintName.value = name
			return
		}
		const previousName = projectName.value
		const revision = packageValidationRevision.value
		const projectId = draftVersion.value.project_id
		if (!name) return
		isUpdatingProjectName.value = true
		try {
			await checkPackage()
			if (
				revision !== packageValidationRevision.value ||
				projectId !== projectV2.value.id ||
				projectId !== projectV3.value?.id ||
				projectId !== draftVersion.value.project_id ||
				projectName.value !== previousName ||
				inferredProjectName.value !== name ||
				!canEditProjectName.value ||
				packageIdMismatch.value ||
				packageValidationStatus.value !== 'passed'
			)
				return
			await patchProjectV3({ name })
		} finally {
			isUpdatingProjectName.value = false
		}
	}

	function keepProjectName() {
		if (isUpdatingProjectName.value) return
		keptProjectName.value = inferredProjectName.value
	}

	function usePackageValue(key: ComparableField) {
		publicationDecisions.value[key] = 'package'
	}

	function keepPublicationValue(key: ComparableField) {
		publicationDecisions.value[key] = 'publication'
	}

	// Watch draft version dependencies to fetch project/version data
	watch(
		draftVersion,
		async (version) => {
			if (noDependenciesProject.value) return
			const deps = version.dependencies || []

			for (const dep of deps) {
				try {
					if (dep?.project_id) await getProject(dep.project_id)
					if (dep?.version_id) await getVersion(dep.version_id)
				} catch (error: any) {
					addNotification({
						title: 'Could not fetch dependency data',
						text: error.data ? error.data.description : error,
						type: 'error',
					})
				}
			}
			projectsFetchLoading.value = false
		},
		{ immediate: true, deep: true },
	)

	watch(newDependencyProjectId, async (projectId, _previous, onCleanup) => {
		let canceled = false
		onCleanup(() => {
			canceled = true
		})
		newDependencyVersionId.value = null
		newDependencyType.value = 'required'
		newDependencyVersions.value = []

		if (!projectId) return

		try {
			const versions = await labrinth.versions_v3.getProjectVersions(projectId)
			if (canceled) return
			newDependencyVersions.value = versions.map((version) => ({
				label: version.version_number,
				value: version.id,
			}))
		} catch (error: any) {
			if (canceled) return
			addNotification({
				title: 'An error occurred',
				text: error.data ? error.data.description : error,
				type: 'error',
			})
		}
	})

	// Watch loaders to infer environment if not set
	watch(
		[() => draftVersion.value.project_id, () => [...draftVersion.value.loaders]],
		async ([projectId, loaders], _previous, onCleanup) => {
			let canceled = false
			onCleanup(() => {
				canceled = true
			})
			if (noEnvironmentProject.value || hasPackageValidator.value) return
			if (loaders.includes('kiln')) return
			if (draftVersion.value.environment) return
			if (!loaders?.length) return

			if (!projectId) return

			const environment = await inferEnvironmentFromVersions(projectId, loaders)
			if (
				!canceled &&
				projectId === draftVersion.value.project_id &&
				environment &&
				!draftVersion.value.environment
			) {
				draftVersion.value.environment = environment
				inferredVersionData.value = { ...inferredVersionData.value, environment }
			}
		},
	)

	watch(
		[
			() => draftVersion.value.project_id,
			() => [...draftVersion.value.loaders],
			noDependenciesProject,
		],
		async ([projectId, loaders, noDependencies], _previous, onCleanup) => {
			let canceled = false
			onCleanup(() => {
				canceled = true
			})
			suggestedDependencies.value = null
			if (noDependencies || !projectId) return
			try {
				let versions = await labrinth.versions_v3.getProjectVersions(projectId, { loaders })
				if (canceled) return
				if (!versions?.length) {
					versions = await labrinth.versions_v3.getProjectVersions(projectId)
				}
				if (canceled) return
				const suggestions: SuggestedDependency[] =
					versions[0]?.dependencies.map((dep) => ({
						project_id: dep.project_id,
						version_id: dep.version_id,
						dependency_type: dep.dependency_type,
						file_name: dep.file_name,
					})) ?? []
				for (const dep of suggestions) {
					try {
						if (dep.project_id) {
							const proj = await getProject(dep.project_id)
							if (canceled) return
							dep.name = proj.name
							dep.icon = proj.icon_url
						}

						if (dep.version_id) {
							const version = await getVersion(dep.version_id)
							if (canceled) return
							dep.versionNumber = version.version_number
						}
					} catch (error: any) {
						if (canceled) return
						console.error(`Failed to fetch project/version data for dependency:`, error)
					}
				}
				if (!canceled) suggestedDependencies.value = versions.length ? suggestions : null
			} catch (error: any) {
				if (canceled) return
				addNotification({
					title: 'Could not fetch suggested dependencies',
					text: error.data ? error.data.description : error,
					type: 'error',
				})
			}
		},
		{ immediate: true },
	)

	async function saveBlueprintProjectDetails() {
		if (projectType.value !== 'blueprint' || !canEditProjectName.value) return
		if (blueprintName.value.trim() !== projectName.value) {
			if (!(await patchProjectV3({ name: blueprintName.value.trim() })))
				throw new Error(
					formatMessage({
						id: 'blueprint.name-save-failed',
						defaultMessage: 'The file was saved. Retry saving the blueprint name.',
					}),
				)
		}
		if (blueprintCoverFile.value) {
			if (!(await createGalleryItem(blueprintCoverFile.value, undefined, undefined, true)))
				throw new Error(
					formatMessage({
						id: 'blueprint.cover-save-failed',
						defaultMessage: 'The file was saved. Retry saving the title image.',
					}),
				)
			blueprintCoverFile.value = undefined
			blueprintCoverUrl.value = undefined
		} else if (
			blueprintCoverUrl.value &&
			!projectV2.value.gallery?.some(
				(image) => image.url === blueprintCoverUrl.value && image.featured,
			)
		) {
			if (!(await editGalleryItem(blueprintCoverUrl.value, undefined, undefined, true)))
				throw new Error(
					formatMessage({
						id: 'blueprint.cover-save-failed',
						defaultMessage: 'The file was saved. Retry saving the title image.',
					}),
				)
		}
	}

	// Submission handlers
	async function handleCreateVersion() {
		if (isSubmitting.value || isUpdatingProjectName.value) return
		const version = cloneDraftVersion(draftVersion.value)
		const files = toRaw(filesToAdd.value)
		if (!publicationReady.value) {
			modal.value?.setStage('publication')
			return
		}
		const versionFields = version as unknown as Record<string, unknown>
		for (const [key, decision] of Object.entries(publicationDecisions.value)) {
			if (decision !== 'package') continue
			const packageValue = inferredVersionData.value?.[key as ComparableField]
			if (packageValue !== undefined) versionFields[key] = cloneReactiveValue(packageValue)
		}
		if (projectType.value === 'modpack' && files.length !== 1) {
			addNotification({
				title: 'Invalid modpack files',
				text: 'A modpack version must contain exactly one primary package file.',
				type: 'error',
			})
			return
		}

		isSubmitting.value = true
		isUploading.value = true

		// Reset progress and navigate to uploading stage
		uploadProgress.value = { loaded: 0, total: 0, progress: 0 }

		if (noEnvironmentProject.value) version.environment = undefined

		try {
			if (projectType.value !== 'blueprint' || !uploadedBlueprintId.value) {
				const uploadHandle = labrinth.versions_v3.createVersion(
					version,
					files,
					projectType.value ?? null,
				)
				uploadHandle.onProgress((progress) => {
					uploadProgress.value = progress
				})
				const created = await uploadHandle.promise
				if (projectType.value === 'blueprint') uploadedBlueprintId.value = created.id
			}
			await saveBlueprintProjectDetails()

			isUploading.value = false
			await nextTick()
			modal.value?.hide()

			addNotification({
				title: 'Project version created',
				text: 'The version has been successfully added to your project.',
				type: 'success',
			})
			await invalidate()
			onSave?.()
		} catch (err: any) {
			const responseError = err?.v1Error ?? err?.responseData ?? err?.data
			const errorDescription = responseError?.description
			const errorMessage = [
				typeof errorDescription === 'string' ? errorDescription : '',
				err instanceof Error ? err.message : String(err),
			].join(' ')
			const isPublicationMismatch = [
				'must match project slug',
				'must match the project slug',
				'must match published version',
				'must match the published version',
			].some((message) => errorMessage.includes(message))
			const isPackageValidationError =
				isPublicationMismatch ||
				[
					'Error with multipart data:',
					'Error while validating uploaded file:',
					'Invalid file type for version file:',
				].some(
					(prefix) => typeof errorDescription === 'string' && errorDescription.includes(prefix),
				)
			if (isPackageValidationError) {
				packageValidationStatus.value = 'failed'
				packageValidationErrors.value = [errorDescription || errorMessage.trim()]
				modal.value?.setStage('publication')
			} else {
				addNotification({
					title: 'Could not create project version',
					text: errorDescription || errorMessage.trim(),
					type: 'error',
				})
			}
		}
		isUploading.value = false
		isSubmitting.value = false
	}

	async function handleSaveVersionEdits() {
		if (isSubmitting.value || isUpdatingProjectName.value || !versionDetailsValid.value) return
		const version = toRaw(draftVersion.value)
		const files = toRaw(filesToAdd.value)
		const filesToDelete = toRaw(existingFilesToDelete.value)

		isSubmitting.value = true

		// Reset progress if we have files to upload
		if (files.length > 0) {
			isUploading.value = true
			uploadProgress.value = { loaded: 0, total: 0, progress: 0 }
		}

		if (noEnvironmentProject.value) version.environment = undefined

		try {
			if (!version.version_id) throw new Error('Version ID is required to save edits.')

			const data: Labrinth.Versions.v3.ModifyVersionRequest = {
				name: version.name?.trim() || version.version_number,
				version_number: version.version_number,
				changelog: version.changelog,
				version_type: version.version_type,
				game_versions: projectType.value === 'blueprint' ? undefined : version.game_versions,
				loaders: version.loaders,
				environment: version.environment,
				blueprint_format_version: version.blueprint_format_version,
				world_editor_version: version.world_editor_version?.trim() || undefined,
				blueprint_width: projectType.value === 'blueprint' ? undefined : version.blueprint_width,
				blueprint_height: projectType.value === 'blueprint' ? undefined : version.blueprint_height,
				blueprint_depth: projectType.value === 'blueprint' ? undefined : version.blueprint_depth,
				blueprint_installation: version.blueprint_installation,
				file_types: version.existing_files
					?.filter((file) => file.file_type)
					.map((file) => ({
						algorithm: 'sha1',
						hash: file.hashes.sha1,
						file_type: file.file_type ?? null,
					})),
			}
			if (
				projectType.value === 'modpack' &&
				version.existing_files?.some(
					(file) => file.primary && file.filename.toLowerCase().endsWith('.sfpack'),
				)
			) {
				delete data.loaders
				delete data.game_versions
			}
			if (
				JSON.stringify(version.dependencies ?? []) !== JSON.stringify(originalDependencies.value)
			) {
				data.dependencies = version.dependencies ?? []
			}

			await labrinth.versions_v3.modifyVersion(version.version_id, data)

			if (files.length > 0) {
				const uploadHandle = labrinth.versions_v3.addFilesToVersion(version.version_id, files)

				uploadHandle.onProgress((progress) => {
					uploadProgress.value = progress
				})

				await uploadHandle.promise
			}

			// Delete files that were marked for deletion
			for (const hash of filesToDelete) {
				await useBaseFetch(`version_file/${hash}?version_id=${version.version_id}`, {
					method: 'DELETE',
				})
			}

			await saveBlueprintProjectDetails()
			modal.value?.hide()
			addNotification({
				title: 'Project version saved',
				text: 'The version has been successfully saved to your project.',
				type: 'success',
			})
			await invalidate()
			onSave?.()
		} catch (err: any) {
			addNotification({
				title: 'An error occurred',
				text: err.data ? err.data.description : err,
				type: 'error',
			})
		}
		isUploading.value = false
		isSubmitting.value = false
	}

	// Dynamic next button label
	function getNextLabel(currentIndex: number | null = null) {
		const currentStageIndex = currentIndex ? currentIndex : modal.value?.currentStageIndex || 0

		let nextIndex = currentStageIndex + 1
		while (nextIndex < stageConfigs.length) {
			const skip = stageConfigs[nextIndex]?.skip
			if (!skip || !resolveCtxFn(skip, contextValue)) break
			nextIndex++
		}

		const next = stageConfigs[nextIndex]
		if (!next) return 'Done'

		switch (next.id) {
			case 'add-details':
				return editingVersion.value ? 'Edit details' : 'Add details'
			case 'publication':
				return 'Review package'
			case 'add-files':
				return editingVersion.value ? 'Edit files' : 'Add files'
			case 'add-loaders':
				return editingVersion.value ? 'Edit loaders' : 'Set loaders'
			case 'add-mc-versions':
				return editingVersion.value ? 'Edit game versions' : 'Set game versions'
			case 'add-environment':
				return editingVersion.value ? 'Edit environment' : 'Add environment'
			case 'add-changelog':
				return editingVersion.value ? 'Edit changelog' : 'Add changelog'
			case 'metadata':
				return 'Edit metadata'
			default:
				return 'Next'
		}
	}

	const saveButtonConfig = (): StageButtonConfig => ({
		label: 'Save changes',
		icon: isSubmitting.value ? SpinnerIcon : SaveIcon,
		iconPosition: 'before',
		iconClass: isSubmitting.value ? 'animate-spin' : undefined,
		color: 'brand',
		disabled: isSubmitting.value || isUpdatingProjectName.value || !versionDetailsValid.value,
		onClick: () => handleSaveVersionEdits(),
	})

	const contextValue: ManageVersionContextValue = {
		// State
		draftVersion,
		filesToAdd,
		existingFilesToDelete,
		inferredVersionData,
		projectName,
		blueprintName,
		blueprintFileSaved,
		blueprintCoverFile,
		blueprintCoverUrl,
		blueprintFormats,
		canEditProjectName,
		inferredProjectName,
		projectNameDiffers,
		projectNameKept,
		canAdoptProjectName,
		isUpdatingProjectName,
		adoptProjectName,
		keepProjectName,
		projectType,
		dependencyProjects,
		dependencyVersions,
		handlingNewFiles,
		projectsFetchLoading,
		suggestedDependencies,
		newDependencyProjectId,
		newDependencyType,
		newDependencyVersionId,
		newDependencyVersions,
		visibleSuggestedDependencies,
		primaryFile,
		activePackageValidator,
		activePackageValidators,
		manifestFilename,
		packageRulesStatus,
		unvalidatedPackageLoaders,
		packageIdMismatch,
		packageVersionMismatch,
		hasPackageValidator,
		packageDifferences,
		unresolvedPackageDifferences,
		publicationReady,
		versionDetailsValid,
		compatibilityReady,
		publicationDecisions,
		packageValidationStatus,
		packageValidationErrors,
		isPreparingPackage,

		// Stage management
		stageConfigs,
		isSubmitting,
		isUploading,
		uploadProgress,
		modal,

		// Computed
		editingVersion,
		packageIdStatus,
		noEnvironmentProject,
		noDependenciesProject,

		// Stage helpers
		formatMessage,
		getNextLabel,
		saveButtonConfig,
		usePackageValue,
		keepPublicationValue,
		preparePackageMetadata,
		loadPackageValidators,
		checkPackage,

		// Methods
		newDraftVersion,
		swapPrimaryFile,
		replacePrimaryFile,
		getProject,
		getVersion,
		resetNewDependency,
		addNewDependency,
		handleNewFiles,
		handleCreateVersion,
		handleSaveVersionEdits,
	}

	return contextValue
}
