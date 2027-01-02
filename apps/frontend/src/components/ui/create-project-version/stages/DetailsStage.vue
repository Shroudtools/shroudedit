<template>
	<Tabs
		v-if="editingVersion"
		value="add-details"
		:tabs="editTabs"
		class="mb-5 border border-solid border-surface-5 !shadow-none !drop-shadow-none"
		@change="setEditTab"
	/>
	<div class="flex w-full flex-col gap-6">
		<BlueprintDetails v-if="projectType === 'blueprint'" />
		<div
			v-else
			class="flex flex-col gap-3 rounded-xl border border-solid border-surface-5 bg-surface-2 p-4"
		>
			<div class="flex flex-col gap-1">
				<span class="text-sm font-semibold text-secondary">{{
					formatMessage(messages.projectName, { projectType })
				}}</span>
				<span class="break-words font-semibold text-contrast">{{ projectName }}</span>
			</div>
			<template v-if="projectNameDiffers">
				<div class="flex flex-col gap-1">
					<span class="text-sm font-semibold text-secondary">{{
						formatMessage(messages.detectedName, { projectType, file: manifestFilename })
					}}</span>
					<span class="break-words text-contrast">{{ inferredProjectName }}</span>
				</div>
				<p class="m-0 text-sm text-secondary">
					{{ formatMessage(projectNameKept ? messages.nameKept : messages.renameDescription) }}
				</p>
				<div v-if="!projectNameKept" class="flex flex-wrap gap-2">
					<Button :disabled="!canAdoptProjectName" @click="adoptProjectName">
						<SpinnerIcon
							v-if="isUpdatingProjectName"
							class="size-4 animate-spin"
							aria-hidden="true"
						/>
						{{ formatMessage(messages.adoptName, { projectType }) }}
					</Button>
					<Button type="outlined" :disabled="isUpdatingProjectName" @click="keepProjectName">
						{{ formatMessage(messages.keepName) }}
					</Button>
				</div>
				<Button
					v-if="packageValidationStatus === 'failed'"
					type="quiet"
					@click="modal?.setStage('publication')"
				>
					{{ formatMessage(messages.reviewCheck) }}
				</Button>
			</template>
		</div>
		<Button
			v-if="projectType === 'blueprint'"
			type="outlined"
			@click="showOptional = !showOptional"
			>{{ formatMessage(messages.optionalDetails) }}</Button
		>
		<template v-if="projectType !== 'blueprint' || showOptional">
			<div class="flex flex-col gap-2">
				<span class="font-semibold text-contrast">
					{{ formatMessage(messages.versionType) }}
					<span v-if="projectType !== 'blueprint'" class="text-red">*</span>
				</span>
				<Chips
					v-model="draftVersion.version_type"
					:items="['release', 'beta', 'alpha']"
					:never-empty="true"
					:capitalize="true"
					:disabled="isUploading || isUpdatingProjectName || blueprintFileSaved"
					hide-checkmark-icon
				/>
			</div>
			<div class="flex flex-col gap-2">
				<span class="font-semibold text-contrast">
					{{ formatMessage(messages.versionNumber) }}
					<span v-if="projectType !== 'blueprint'" class="text-red">*</span>
				</span>
				<Input
					id="version-number"
					v-model="draftVersion.version_number"
					:disabled="isUploading || isUpdatingProjectName || blueprintFileSaved"
					:placeholder="formatMessage(messages.versionNumberPlaceholder)"
					autocomplete="off"
					:maxlength="32"
				/>
				<span>{{ formatMessage(messages.versionNumberDescription) }}</span>
			</div>
			<div class="flex flex-col gap-2">
				<span class="font-semibold text-contrast">{{ formatMessage(messages.versionTitle) }}</span>
				<Input
					id="version-title"
					v-model="draftVersion.name"
					:placeholder="formatMessage(messages.versionTitlePlaceholder)"
					autocomplete="off"
					:maxlength="120"
					:disabled="isUploading || isUpdatingProjectName || blueprintFileSaved"
				/>
				<span class="text-sm text-secondary">{{
					formatMessage(messages.versionTitleDescription)
				}}</span>
			</div>
			<div v-if="projectType === 'blueprint'" class="flex flex-col gap-3">
				<label
					>{{ formatMessage(messages.worldEditorVersion)
					}}<Input
						v-model="draftVersion.world_editor_version"
						:maxlength="64"
						:disabled="isUploading"
				/></label>
				<label
					>{{ formatMessage(messages.installation)
					}}<Textarea
						v-model="draftVersion.blueprint_installation"
						:maxlength="4096"
						:disabled="isUploading"
				/></label>
			</div>
			<div class="flex flex-col gap-2">
				<span class="font-semibold text-contrast">{{
					formatMessage(messages.versionChangelog)
				}}</span>

				<div class="w-full">
					<MarkdownEditor
						v-model="draftVersion.changelog"
						:on-image-upload="onImageUpload"
						:min-height="150"
						:disabled="isUploading || isUpdatingProjectName || blueprintFileSaved"
					/>
				</div>
			</div>
		</template>
	</div>
</template>

<script lang="ts" setup>
import { SpinnerIcon } from '@shroudedit/assets'
import {
	Button,
	Chips,
	defineMessages,
	Input,
	MarkdownEditor,
	Tabs,
	type TabsTab,
	Textarea,
	useVIntl,
} from '@shroudedit/ui'
import { ref } from 'vue'

import { useImageUpload } from '~/composables/image-upload.ts'
import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

import BlueprintDetails from './BlueprintDetails.vue'

const {
	draftVersion,
	isUploading,
	blueprintFileSaved,
	editingVersion,
	modal,
	projectType,
	projectName,
	inferredProjectName,
	projectNameDiffers,
	projectNameKept,
	canAdoptProjectName,
	isUpdatingProjectName,
	adoptProjectName,
	keepProjectName,
	manifestFilename,
	packageValidationStatus,
} = injectManageVersionContext()
const { formatMessage } = useVIntl()
const showOptional = ref(false)

const messages = defineMessages({
	optionalDetails: {
		id: 'blueprint.upload.optional-details',
		defaultMessage: 'Version details and additional information (optional)',
	},
	projectName: {
		id: 'create-project-version.project-name',
		defaultMessage:
			'{projectType, select, mod {Mod name on ShroudEdit} modpack {Modpack name on ShroudEdit} blueprint {Blueprint name on ShroudEdit} other {Project name on ShroudEdit}}',
	},
	detectedName: {
		id: 'create-project-version.detected-project-name',
		defaultMessage:
			'{projectType, select, mod {Mod name in {file}} modpack {Modpack name in {file}} blueprint {Blueprint name in the uploaded file} other {Project name in the uploaded file}}',
	},
	adoptName: {
		id: 'create-project-version.adopt-project-name',
		defaultMessage:
			'{projectType, select, mod {Use mod name from file} modpack {Use modpack name from file} blueprint {Use blueprint name from file} other {Use project name from file}}',
	},
	keepName: {
		id: 'create-project-version.keep-project-name',
		defaultMessage: 'Keep name on ShroudEdit',
	},
	nameKept: {
		id: 'create-project-version.project-name-kept',
		defaultMessage: 'The name on ShroudEdit is kept. The name in the uploaded file may differ.',
	},
	renameDescription: {
		id: 'create-project-version.rename-description',
		defaultMessage:
			'Using the name from the file updates the name of the entire project. You need permission to edit project details. The project slug stays the same.',
	},
	reviewCheck: {
		id: 'create-project-version.review-name-package-check',
		defaultMessage: 'Review failed package check',
	},
	versionTitleDescription: {
		id: 'create-project-version.version-title-description',
		defaultMessage:
			'A title for this release. The mod, modpack or blueprint name is shown separately above.',
	},
	versionType: {
		id: 'create-project-version.create-modal.stage.details.version-type',
		defaultMessage: 'Version type',
	},
	versionNumber: {
		id: 'create-project-version.create-modal.stage.details.version-number',
		defaultMessage: 'Version number',
	},
	versionNumberPlaceholder: {
		id: 'create-project-version.create-modal.stage.details.version-number-placeholder',
		defaultMessage: 'Enter version number, e.g. 1.2.3-alpha.1',
	},
	versionNumberDescription: {
		id: 'create-project-version.create-modal.stage.details.version-number-description',
		defaultMessage: 'The version number differentiates this specific version from others.',
	},
	versionTitle: {
		id: 'create-project-version.version-title',
		defaultMessage: 'Version title (optional)',
	},
	versionTitlePlaceholder: {
		id: 'create-project-version.version-title-placeholder',
		defaultMessage: 'For example, new recipes and bug fixes',
	},
	versionChangelog: {
		id: 'create-project-version.create-modal.stage.details.version-changelog',
		defaultMessage: 'Version changelog',
	},
	blueprintMetadata: {
		id: 'create-project-version.blueprint.metadata',
		defaultMessage: 'Blueprint information',
	},
	blueprintMetadataDescription: {
		id: 'create-project-version.blueprint.metadata-description',
		defaultMessage:
			'The blueprint file is uploaded unchanged. Format and dimensions are read from the file. Compatibility is selected separately.',
	},
	blueprintFormatVersion: {
		id: 'create-project-version.blueprint.format-version',
		defaultMessage: 'Format version',
	},
	worldEditorVersion: {
		id: 'create-project-version.blueprint.editor-version',
		defaultMessage: 'Editor version (optional)',
	},
	worldEditorVersionPlaceholder: {
		id: 'create-project-version.blueprint.world-editor-version-placeholder',
		defaultMessage: 'For example 0.4.0',
	},
	blueprintWidth: {
		id: 'create-project-version.blueprint.width',
		defaultMessage: 'Width',
	},
	blueprintHeight: {
		id: 'create-project-version.blueprint.height',
		defaultMessage: 'Height',
	},
	blueprintDepth: {
		id: 'create-project-version.blueprint.depth',
		defaultMessage: 'Depth',
	},
	installation: {
		id: 'create-project-version.blueprint.installation',
		defaultMessage: 'Installation instructions',
	},
	installationPlaceholder: {
		id: 'create-project-version.blueprint.installation-placeholder',
		defaultMessage: 'Explain how to import this blueprint with its compatible loader...',
	},
	previewDescription: {
		id: 'create-project-version.blueprint.preview-description',
		defaultMessage: 'The featured image from the project gallery is used as the blueprint preview.',
	},
	metadataTab: {
		id: 'create-project-version.create-modal.stage.details.metadata-tab',
		defaultMessage: 'Metadata',
	},
	detailsTab: {
		id: 'create-project-version.create-modal.stage.details.details-tab',
		defaultMessage: 'Details',
	},
	filesTab: {
		id: 'create-project-version.create-modal.stage.details.files-tab',
		defaultMessage: 'Files',
	},
})

const editTabs = computed<TabsTab[]>(() => [
	...(projectType.value === 'blueprint'
		? []
		: [{ label: formatMessage(messages.metadataTab), value: 'metadata' }]),
	{ label: formatMessage(messages.detailsTab), value: 'add-details' },
	{ label: formatMessage(messages.filesTab), value: 'add-files' },
])

function setEditTab(tab: TabsTab) {
	modal.value?.setStage(tab.value)
}

async function onImageUpload(file: File) {
	const response = await useImageUpload(file, { context: 'version' })
	return response.url
}
</script>
