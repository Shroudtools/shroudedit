<script setup lang="ts">
import type { Labrinth } from '@shroudedit/api-client'
import { CheckCircleIcon, InfoIcon } from '@shroudedit/assets'
import { defineMessages, FloatingMenu, formatLoader, IconButton, useVIntl } from '@shroudedit/ui'

import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

const { showStatus = false } = defineProps<{ showStatus?: boolean }>()
const {
	activePackageValidators,
	unvalidatedPackageLoaders,
	packageValidationStatus,
	packageRulesStatus,
	inferredVersionData,
	draftVersion,
	projectType,
} = injectManageVersionContext()
const { formatMessage } = useVIntl()
const messages = defineMessages({
	legacyFormat: {
		id: 'package-validation.blueprint-legacy-format',
		defaultMessage: 'Format 7 is a text format. Its specification is linked below.',
	},
	formatPassed: {
		id: 'package-validation.status.format-passed',
		defaultMessage: 'File format identified',
	},
	name: {
		id: 'package-validation.name',
		defaultMessage:
			'{loader} · {projectType, select, mod {Mod} modpack {Modpack} blueprint {Blueprint} other {Package}}',
	},
	version: { id: 'package-validation.schema-version', defaultMessage: 'Schema version: {version}' },
	details: { id: 'package-validation.details', defaultMessage: 'Show validation details' },
	source: { id: 'package-validation.source', defaultMessage: 'View schema or source definition' },
	unversioned: {
		id: 'package-validation.unversioned',
		defaultMessage:
			'This validation contract has no separately published schema version. The source link identifies the rules used.',
	},
	manifest: {
		id: 'package-validation.scope.manifest',
		defaultMessage:
			'The manifest is checked against its schema and its ID against the project slug.',
	},
	identity: {
		id: 'package-validation.scope.identity',
		defaultMessage:
			'If mod.json is present, its ID must match the project slug. All other fields are optional suggestions. A package without mod.json is allowed.',
	},
	archive: {
		id: 'package-validation.scope.archive',
		defaultMessage:
			'The modpack manifest and bundled contents are checked. A declared pack ID and version must match the publication. Remote references are checked as metadata. A server ID is not a pack ID.',
	},
	blueprint: {
		id: 'package-validation.scope.blueprint-format',
		defaultMessage:
			'The file signature and format version are identified and compared with the selected format.',
	},
	file: { id: 'package-validation.file', defaultMessage: 'File: {file}' },
	format: { id: 'package-validation.format', defaultMessage: 'Package format: {format}' },
	missing: {
		id: 'package-validation.missing',
		defaultMessage: 'No schema validation is available for: {loaders}.',
	},
	idle: {
		id: 'package-validation.status.idle',
		defaultMessage: 'Package validation · Not checked yet',
	},
	checking: {
		id: 'package-validation.status.checking',
		defaultMessage: 'Package validation · Checking…',
	},
	passed: { id: 'package-validation.status.passed', defaultMessage: 'Package validation · Passed' },
	failed: { id: 'package-validation.status.failed', defaultMessage: 'Package validation · Failed' },
	unavailable: {
		id: 'package-validation.status.unavailable',
		defaultMessage: 'Package validation · No schema validation available',
	},
	archivePassed: {
		id: 'package-validation.status.archive-passed',
		defaultMessage: 'Archive check passed · No schema validation available',
	},
	skipped: {
		id: 'package-validation.status.skipped',
		defaultMessage: 'Package validation · ID check not required, no mod.json found',
	},
})
function references(validator: Labrinth.Tags.v2.PackageValidator) {
	if (validator.project_type !== 'blueprint')
		return validator.schemas.map((schema) => ({
			source: schema.source,
			title: typeof schema.document.title === 'string' ? schema.document.title : undefined,
		}))
	return (validator.formats ?? [])
		.filter((format) => format.version === draftVersion.value.blueprint_format_version)
		.map((format) => {
			const schema = validator.schemas.find((schema) => schema.source === format.source)
			return {
				source: format.source,
				title: typeof schema?.document.title === 'string' ? schema.document.title : undefined,
			}
		})
}

const statusMessage = computed(() => {
	if (projectType.value === 'blueprint' && packageValidationStatus.value === 'passed')
		return messages.formatPassed
	if (
		packageValidationStatus.value === 'passed' &&
		activePackageValidators.value.length === 1 &&
		activePackageValidators.value[0].check_scope === 'identity' &&
		!inferredVersionData.value?.hasModManifest
	)
		return messages.skipped
	if (packageValidationStatus.value === 'unavailable' && projectType.value === 'modpack')
		return messages.archivePassed
	return messages[packageValidationStatus.value]
})
</script>

<template>
	<div class="flex flex-col gap-3">
		<p
			v-if="showStatus && packageRulesStatus === 'ready'"
			class="m-0 flex items-center gap-2 font-semibold text-contrast"
		>
			<CheckCircleIcon
				v-if="packageValidationStatus === 'passed'"
				class="size-5 text-green"
				aria-hidden="true"
			/>
			{{ formatMessage(statusMessage) }}
		</p>
		<div
			v-for="validator in activePackageValidators"
			:key="validator.id"
			class="flex flex-col gap-1"
		>
			<span class="font-semibold text-contrast">{{ validator.name }}</span>
			<div class="flex items-center gap-1 text-sm text-secondary">
				<span>{{
					projectType === 'blueprint'
						? formatMessage(messages.format, {
								format: draftVersion.blueprint_format_version ?? '—',
							})
						: formatMessage(messages.version, { version: validator.schema_version ?? '—' })
				}}</span>
				<FloatingMenu
					trigger="hover"
					theme="tooltip"
					placement="top"
					panel-class="card-shadow max-w-[min(24rem,calc(100vw-2rem))]"
				>
					<IconButton
						type="quiet"
						size="xs"
						:label="formatMessage(messages.details)"
						class="cursor-help"
						aria-haspopup="dialog"
					>
						<InfoIcon class="size-4" aria-hidden="true" />
					</IconButton>
					<template #popper>
						<div
							class="flex flex-col gap-3 text-sm leading-normal"
							role="dialog"
							:aria-label="formatMessage(messages.details)"
						>
							<strong>{{ validator.name }}</strong>
							<p class="m-0">{{ formatMessage(messages[validator.check_scope]) }}</p>
							<p v-if="!validator.schema_version" class="m-0">
								{{ formatMessage(messages.unversioned) }}
							</p>
							<p
								v-if="projectType === 'blueprint' && draftVersion.blueprint_format_version === 7"
								class="m-0"
							>
								{{ formatMessage(messages.legacyFormat) }}
							</p>
							<p class="m-0">
								{{ formatMessage(messages.file, { file: validator.manifest_filename }) }}
							</p>
							<p
								v-if="
									validator.id === 'kiln-modpack' && inferredVersionData?.package_format_version
								"
								class="m-0"
							>
								{{
									formatMessage(messages.format, {
										format: inferredVersionData.package_format_version,
									})
								}}
							</p>
							<a
								v-for="schema in references(validator)"
								:key="schema.source"
								:href="schema.source"
								target="_blank"
								rel="noopener noreferrer"
								class="text-brand hover:underline"
							>
								{{ schema.title ?? formatMessage(messages.source) }}
								<span class="block break-all font-mono text-xs text-secondary">{{
									schema.source
								}}</span>
							</a>
						</div>
					</template>
				</FloatingMenu>
			</div>
		</div>
		<div v-for="loader in unvalidatedPackageLoaders" :key="loader" class="flex flex-col gap-1">
			<span class="font-semibold text-contrast">{{
				formatMessage(messages.name, { loader: formatLoader(formatMessage, loader), projectType })
			}}</span>
			<div class="flex items-center gap-1 text-sm text-secondary">
				<span>{{ formatMessage(messages.version, { version: '—' }) }}</span>
				<FloatingMenu
					trigger="hover"
					theme="tooltip"
					placement="top"
					panel-class="card-shadow max-w-[min(24rem,calc(100vw-2rem))]"
				>
					<IconButton
						type="quiet"
						size="xs"
						:label="formatMessage(messages.details)"
						class="cursor-help"
					>
						<InfoIcon class="size-4" aria-hidden="true" />
					</IconButton>
					<template #popper>
						<p class="m-0 leading-normal" role="tooltip">
							{{
								formatMessage(messages.missing, { loaders: formatLoader(formatMessage, loader) })
							}}
						</p>
					</template>
				</FloatingMenu>
			</div>
		</div>
	</div>
</template>
