<template>
	<div class="flex w-full flex-col gap-5">
		<div v-if="packageRulesStatus !== 'ready'" class="flex flex-col gap-3">
			<Admonition v-if="packageRulesStatus === 'failed'" type="critical">
				{{ formatMessage(messages.rulesUnavailable) }}
			</Admonition>
			<p v-else class="m-0 text-sm text-secondary">{{ formatMessage(messages.loadingRules) }}</p>
			<Button :disabled="packageRulesStatus === 'loading'" @click="retryPackageCheck">
				{{ formatMessage(messages.retryCheck) }}
			</Button>
		</div>
		<PackageValidationSummary v-if="packageRulesStatus === 'ready'" show-status />
		<div
			v-if="projectType === 'blueprint'"
			class="flex flex-col gap-2 rounded-xl border border-solid border-surface-5 p-4"
		>
			<strong>{{ blueprintName }}</strong>
			<span>{{ primaryFile?.name }}</span>
			<span
				>{{ draftVersion.loaders.join(', ') }} · {{ draftVersion.blueprint_format_version }}</span
			>
		</div>
		<Admonition v-if="!compatibilityReady" type="warning">
			<p class="m-0">{{ formatMessage(messages.missingCompatibility) }}</p>
			<Button
				type="quiet"
				@click="modal?.setStage(projectType === 'blueprint' ? 'add-details' : 'metadata')"
				>{{ formatMessage(messages.reviewMetadata) }}</Button
			>
		</Admonition>
		<Admonition v-if="!versionDetailsValid" type="warning">
			<p class="m-0">{{ formatMessage(messages.missingDetails) }}</p>
			<Button type="quiet" @click="modal?.setStage('add-details')">{{
				formatMessage(messages.reviewDetails)
			}}</Button>
		</Admonition>
		<Admonition v-if="!hasPackageValidator && packageValidationStatus === 'failed'" type="critical">
			<ul class="m-0 list-disc space-y-1 pl-5">
				<li v-for="(error, index) in packageValidationErrors" :key="index">{{ error }}</li>
			</ul>
		</Admonition>
		<template v-if="hasPackageValidator">
			<Admonition v-if="packageValidationStatus === 'failed'" type="critical">
				<ul class="m-0 list-disc space-y-1 pl-5">
					<li v-for="(error, index) in packageValidationErrors" :key="index">
						{{ error }}
					</li>
				</ul>
			</Admonition>
			<div class="flex flex-wrap gap-2">
				<FileButton
					:prompt="formatMessage(messages.replacePackageFile)"
					:accept="
						activePackageValidator?.file_extensions.map((extension) => `.${extension}`).join(',')
					"
					:max-size="95 * 1024 * 1024"
					:disabled="correctionBusy"
					:allow-drop="false"
					@change="replacePackageFile"
				/>
				<Button
					v-if="packageVersionMismatch"
					:disabled="correctionBusy"
					@click="modal?.setStage('add-details')"
				>
					{{ formatMessage(messages.reviewDetails) }}
				</Button>
			</div>

			<section
				v-if="
					activePackageValidator?.check_scope !== 'blueprint' &&
					(inferredVersionData?.mod_id !== undefined ||
						activePackageValidator?.project_type === 'mod')
				"
				class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
			>
				<div class="flex items-start gap-3">
					<InfoIcon v-if="packageIdStatus !== 'matches'" class="mt-0.5 size-5 shrink-0 text-blue" />
					<CheckCircleIcon v-else class="mt-0.5 size-5 shrink-0 text-green" />
					<div class="min-w-0 flex-1">
						<h3 class="m-0 font-semibold text-contrast">
							{{ formatMessage(messages.projectIdentity) }}
						</h3>
						<p class="mb-0 mt-1 text-sm text-secondary">
							{{
								packageIdStatus === 'mismatch'
									? formatMessage(messages.identityNeedsUpdate, {
											packageId: inferredVersionData?.mod_id ?? '—',
											projectSlug,
										})
									: formatMessage(
											packageIdStatus === 'matches'
												? messages.identityMatches
												: messages.identityUnavailable,
										)
							}}
						</p>
					</div>
				</div>

				<div v-if="packageIdMismatch" class="mt-4 rounded-lg bg-surface-3 p-3">
					<div class="grid gap-3 sm:grid-cols-2">
						<div>
							<div class="mb-1 text-xs font-semibold text-secondary">
								{{ formatMessage(messages.primaryFile) }}
							</div>
							<div class="break-all font-mono text-sm text-contrast">
								{{ primaryFile?.name }}
							</div>
						</div>
						<div>
							<div class="mb-1 text-xs font-semibold text-secondary">
								{{ formatMessage(messages.projectSlug) }}
							</div>
							<div class="break-all font-mono text-sm text-contrast">{{ projectSlug }}</div>
						</div>
						<div>
							<div class="mb-1 text-xs font-semibold text-secondary">
								{{ formatMessage(messages.packageId, { manifestFile: manifestFilename }) }}
							</div>
							<div class="break-all font-mono text-sm text-contrast">
								{{ inferredVersionData?.mod_id ?? '—' }}
							</div>
						</div>
					</div>
					<p class="mb-0 mt-3 text-sm text-secondary">
						{{
							formatMessage(messages.packageIdInstruction, {
								projectSlug,
								manifestFile: manifestFilename,
							})
						}}
					</p>
					<template v-if="canEditProjectUrl">
						<p class="mb-0 mt-3 text-sm text-secondary">
							{{
								formatMessage(messages.projectUrlInstruction, {
									packageId: inferredVersionData?.mod_id ?? '—',
								})
							}}
						</p>
						<ButtonLink
							type="quiet"
							:to="`/${projectV2.project_type}/${projectV2.id}/settings`"
							:disabled="correctionBusy"
							target="_blank"
							class="mt-2"
						>
							{{ formatMessage(messages.editProjectUrl) }}
						</ButtonLink>
					</template>
				</div>
			</section>

			<section v-if="packageDifferences.length" class="flex flex-col gap-3">
				<div>
					<h3 class="mb-1 font-semibold text-contrast">
						{{ formatMessage(messages.metadataDifferences) }}
					</h3>
					<p class="m-0 text-sm text-secondary">
						{{ formatMessage(messages.metadataDifferencesDescription) }}
					</p>
				</div>

				<div
					v-for="difference in packageDifferences"
					:key="difference.key"
					class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
				>
					<h4 class="mb-3 mt-0 font-semibold text-contrast">
						{{ formatMessage(difference.label) }}
					</h4>
					<div class="grid gap-3 sm:grid-cols-2">
						<div class="min-w-0 rounded-lg bg-surface-3 p-3">
							<div class="mb-1 text-xs font-semibold text-secondary">
								{{ formatMessage(messages.packageValue) }}
							</div>
							<div
								class="max-h-36 overflow-auto whitespace-pre-wrap break-words text-sm text-primary"
							>
								{{ displayValue(difference.packageValue) }}
							</div>
						</div>
						<div class="min-w-0 rounded-lg bg-surface-3 p-3">
							<div class="mb-1 text-xs font-semibold text-secondary">
								{{ formatMessage(messages.catalogValue) }}
							</div>
							<div
								class="max-h-36 overflow-auto whitespace-pre-wrap break-words text-sm text-primary"
							>
								{{ displayValue(difference.publicationValue) }}
							</div>
						</div>
					</div>
					<p
						v-if="difference.key === 'version_number' && packageVersionMismatch"
						class="mb-0 mt-3 text-sm text-secondary"
					>
						{{
							formatMessage(messages.packageVersionInstruction, {
								publicationVersion: displayValue(difference.publicationValue),
								manifestFile: manifestFilename,
							})
						}}
					</p>
					<Admonition
						v-if="
							publicationDecisions[difference.key] === 'publication' &&
							((difference.key === 'version_number' && packageVersionMismatch) ||
								(difference.key === 'game_versions' && projectType === 'modpack'))
						"
						type="warning"
						class="mt-3"
					>
						{{ formatMessage(messages.packageCorrectionRequired) }}
					</Admonition>

					<div class="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-end">
						<Button
							:type="publicationDecisions[difference.key] === 'package' ? 'colored' : 'outlined'"
							:color="publicationDecisions[difference.key] === 'package' ? 'brand' : undefined"
							:aria-pressed="publicationDecisions[difference.key] === 'package'"
							:disabled="correctionBusy"
							class="sm:min-w-48"
							@click="usePackageValue(difference.key)"
						>
							<CheckIcon
								v-if="publicationDecisions[difference.key] === 'package'"
								aria-hidden="true"
							/>
							{{ formatMessage(messages.usePackageValue) }}
						</Button>
						<Button
							:type="
								publicationDecisions[difference.key] === 'publication' ? 'colored' : 'outlined'
							"
							:color="publicationDecisions[difference.key] === 'publication' ? 'brand' : undefined"
							:aria-pressed="publicationDecisions[difference.key] === 'publication'"
							:disabled="correctionBusy"
							class="sm:min-w-48"
							@click="keepPublicationValue(difference.key)"
						>
							<CheckIcon
								v-if="publicationDecisions[difference.key] === 'publication'"
								aria-hidden="true"
							/>
							{{ formatMessage(messages.keepPublicationValue) }}
						</Button>
					</div>
				</div>
			</section>

			<div
				v-else-if="packageValidationStatus === 'passed' && !packageIdMismatch"
				class="flex items-start gap-3 rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
			>
				<CheckCircleIcon class="mt-0.5 size-5 shrink-0 text-green" />
				<p class="m-0 text-sm text-secondary">
					{{ formatMessage(messages.noMetadataDifferences) }}
				</p>
			</div>

			<section
				v-if="inferredVersionData?.modpack_contents?.length"
				class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
			>
				<h3 class="m-0 font-semibold text-contrast">
					{{ formatMessage(messages.modpackContents) }}
				</h3>
				<ul class="mb-0 mt-2 max-h-48 list-none overflow-auto p-0 text-sm text-secondary">
					<li
						v-for="item in inferredVersionData.modpack_contents"
						:key="'path' in item ? item.path : item.id"
					>
						{{ 'path' in item ? item.path : item.id }} ·
						{{
							'path' in item
								? formatMessage(messages.bundledMod)
								: 'url' in item
									? formatMessage(messages.externalMod)
									: formatMessage(messages.catalogMod)
						}}
						<span v-if="item.optional"> · {{ formatMessage(messages.optionalMod) }}</span>
					</li>
				</ul>
			</section>
		</template>
	</div>
</template>

<script setup lang="ts">
import { CheckCircleIcon, CheckIcon, InfoIcon } from '@shroudedit/assets'
import {
	Admonition,
	Button,
	ButtonLink,
	defineMessages,
	FileButton,
	injectProjectPageContext,
	useVIntl,
} from '@shroudedit/ui'
import { isAdmin, TeamMemberPermission } from '@shroudedit/utils'

import { isProjectSlugLocked } from '~/helpers/projects.js'
import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

import PackageValidationSummary from '../components/PackageValidationSummary.vue'

const {
	inferredVersionData,
	packageIdMismatch,
	packageIdStatus,
	packageVersionMismatch,
	packageDifferences,
	publicationDecisions,
	packageValidationStatus,
	packageValidationErrors,
	packageRulesStatus,
	manifestFilename,
	activePackageValidator,
	hasPackageValidator,
	loadPackageValidators,
	preparePackageMetadata,
	checkPackage,
	isPreparingPackage,
	isSubmitting,
	isUploading,
	isUpdatingProjectName,
	projectType,
	blueprintName,
	draftVersion,
	primaryFile,
	editingVersion,
	compatibilityReady,
	versionDetailsValid,
	modal,
	usePackageValue,
	keepPublicationValue,
	replacePrimaryFile,
} = injectManageVersionContext()
const { projectV2, projectV3, currentMember } = injectProjectPageContext()
const { formatMessage } = useVIntl()
const projectSlug = computed(() => projectV3.value?.slug ?? projectV2.value.slug)
const correctionBusy = computed(
	() =>
		isPreparingPackage.value ||
		isSubmitting.value ||
		isUploading.value ||
		isUpdatingProjectName.value,
)
const canEditProjectUrl = computed(
	() =>
		!isProjectSlugLocked(projectV2.value) &&
		Boolean(
			isAdmin(currentMember.value?.user) ||
			(currentMember.value?.permissions ?? 0) & TeamMemberPermission.EDIT_DETAILS,
		),
)

watch(
	[packageValidationStatus, packageRulesStatus, isPreparingPackage],
	([status, rules, busy]) => {
		if (status === 'idle' && rules === 'ready' && !busy && !editingVersion.value)
			void checkPackage()
	},
	{ immediate: true },
)

async function retryPackageCheck() {
	await loadPackageValidators()
	if (packageRulesStatus.value !== 'ready') return
	await preparePackageMetadata()
	await checkPackage()
}

async function replacePackageFile(files: File[]) {
	if (correctionBusy.value || !files[0]) return
	await replacePrimaryFile(files[0])
	await checkPackage()
}

const messages = defineMessages({
	replacePackageFile: {
		id: 'create-project-version.file-row.replace-primary-file',
		defaultMessage: 'Replace primary file',
	},
	editProjectUrl: {
		id: 'create-project-version.publication.edit-project-url',
		defaultMessage: 'Edit project URL',
	},
	projectUrlInstruction: {
		id: 'create-project-version.publication.project-url-instruction',
		defaultMessage:
			'Alternatively, change the project URL to “{packageId}” in project settings. After saving, reload the project page and upload the package again.',
	},
	packageCorrectionRequired: {
		id: 'create-project-version.publication.package-correction-required',
		defaultMessage:
			'This package value must match the publication value. Update and replace the package file, or use the package value before publishing.',
	},
	missingCompatibility: {
		id: 'create-project-version.publication.missing-compatibility',
		defaultMessage: 'Choose the required loaders, game versions and environment before publishing.',
	},
	missingDetails: {
		id: 'create-project-version.publication.missing-details',
		defaultMessage: 'Complete the required version details before publishing.',
	},
	reviewMetadata: {
		id: 'create-project-version.publication.review-metadata',
		defaultMessage: 'Review metadata',
	},
	reviewDetails: {
		id: 'create-project-version.publication.review-details',
		defaultMessage: 'Review version details',
	},
	rulesUnavailable: {
		id: 'create-project-version.publication.rules-unavailable',
		defaultMessage: 'The package validation rules could not be loaded. Please try again.',
	},
	loadingRules: {
		id: 'create-project-version.publication.loading-rules',
		defaultMessage: 'Loading package validation rules…',
	},
	retryCheck: {
		id: 'create-project-version.publication.retry-check',
		defaultMessage: 'Retry package check',
	},
	schemasPassed: {
		id: 'create-project-version.publication.schemas-passed',
		defaultMessage: 'The package was successfully checked against the following schemas.',
	},
	identityChecked: {
		id: 'create-project-version.publication.identity-checked',
		defaultMessage:
			'The mod.json was read. Only its ID is checked against the project slug. Other fields are suggestions.',
	},
	identitySkipped: {
		id: 'create-project-version.publication.identity-skipped',
		defaultMessage:
			'No mod.json was found. No manifest ID check is required for this Shroudtopia package.',
	},
	reviewTitle: {
		id: 'create-project-version.publication.review-title',
		defaultMessage: 'Review package and publication values',
	},
	reviewDescription: {
		id: 'create-project-version.publication.review-description',
		defaultMessage:
			'Check any differences and choose which values to use before creating the version.',
	},
	noPackageCheck: {
		id: 'create-project-version.publication.no-package-check',
		defaultMessage: 'Für diesen Loader gibt es keine Paketprüfung.',
	},
	projectIdentity: {
		id: 'create-project-version.publication.project-identity',
		defaultMessage: 'Project identity',
	},
	identityNeedsUpdate: {
		id: 'create-project-version.publication.identity-needs-update',
		defaultMessage:
			'The package ID must match this project’s slug. This ZIP contains “{packageId}”, while the project slug is “{projectSlug}”. The upload is blocked until these values match.',
	},
	identityMatches: {
		id: 'create-project-version.publication.identity-matches',
		defaultMessage: 'The package ID matches this project’s slug.',
	},
	identityUnavailable: {
		id: 'create-project-version.publication.identity-unavailable',
		defaultMessage:
			'The package ID could not be compared with the project slug. You can still continue.',
	},
	packageVersionInstruction: {
		id: 'create-project-version.publication.package-version-instruction',
		defaultMessage:
			'To keep publication version “{publicationVersion}”, set {manifestFile}.version to the same value, create a new archive, then select it in the Files step.',
	},
	projectSlug: {
		id: 'create-project-version.publication.project-slug',
		defaultMessage: 'Project slug',
	},
	primaryFile: {
		id: 'create-project-version.publication.primary-file',
		defaultMessage: 'Primary package file',
	},
	packageId: {
		id: 'create-project-version.publication.package-manifest-id',
		defaultMessage: 'Package ID · {manifestFile}.id',
	},
	packageIdInstruction: {
		id: 'create-project-version.publication.package-id-instruction',
		defaultMessage:
			'Set {manifestFile}.id to “{projectSlug}”, create a new archive, then select it in the Files step. The archive is not modified automatically.',
	},
	metadataDifferences: {
		id: 'create-project-version.publication.metadata-differences',
		defaultMessage: 'Metadata differences',
	},
	metadataDifferencesDescription: {
		id: 'create-project-version.publication.metadata-differences-description',
		defaultMessage:
			'Compare the package value with the value that will be published. Choose a value or update the package file for each difference.',
	},
	packageValue: {
		id: 'create-project-version.package-value',
		defaultMessage: 'Package',
	},
	catalogValue: {
		id: 'create-project-version.catalog-value',
		defaultMessage: 'Publication',
	},
	usePackageValue: {
		id: 'create-project-version.use-package-value',
		defaultMessage: 'Use package value',
	},
	keepPublicationValue: {
		id: 'create-project-version.publication.keep-value',
		defaultMessage: 'Keep publication value',
	},
	noMetadataDifferences: {
		id: 'create-project-version.publication.no-metadata-differences',
		defaultMessage: 'No conflicting metadata values were found in this package.',
	},
	modpackContents: {
		id: 'create-project-version.modpack-contents',
		defaultMessage: 'Modpack contents',
	},
	bundledMod: {
		id: 'create-project-version.bundled-mod',
		defaultMessage: 'Included mod',
	},
	externalMod: {
		id: 'create-project-version.external-mod',
		defaultMessage: 'External download',
	},
	catalogMod: {
		id: 'create-project-version.catalog-mod',
		defaultMessage: 'ShroudEdit mod',
	},
	optionalMod: {
		id: 'create-project-version.optional-mod',
		defaultMessage: 'Optional',
	},
})

function displayValue(value: unknown): string {
	if (Array.isArray(value)) return value.length ? value.join(', ') : '—'
	if (value === undefined || value === null || value === '') return '—'
	if (typeof value === 'object') return JSON.stringify(value) ?? String(value)
	return String(value)
}
</script>
