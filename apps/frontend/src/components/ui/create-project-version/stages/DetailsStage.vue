<template>
	<Tabs
		v-if="editingVersion"
		value="add-details"
		:tabs="editTabs"
		class="mb-5 border border-solid border-surface-5 !shadow-none !drop-shadow-none"
		@change="setEditTab"
	/>
	<div class="flex w-full flex-col gap-6">
		<div class="flex flex-col gap-2">
			<span class="font-semibold text-contrast">
				{{ formatMessage(messages.versionType) }} <span class="text-red">*</span>
			</span>
			<Chips
				v-model="draftVersion.version_type"
				:items="['release', 'beta', 'alpha']"
				:never-empty="true"
				:capitalize="true"
				:disabled="isUploading"
				hide-checkmark-icon
			/>
		</div>
		<div class="flex flex-col gap-2">
			<span class="font-semibold text-contrast">
				{{ formatMessage(messages.versionNumber) }} <span class="text-red">*</span>
			</span>
			<Input
				id="version-number"
				v-model="draftVersion.version_number"
				:disabled="isUploading"
				:placeholder="formatMessage(messages.versionNumberPlaceholder)"
				autocomplete="off"
				:maxlength="32"
			/>
			<span>{{ formatMessage(messages.versionNumberDescription) }}</span>
		</div>
		<div class="flex flex-col gap-2">
			<span class="font-semibold text-contrast">{{ formatMessage(messages.versionSubtitle) }}</span>
			<Input
				id="version-number"
				v-model="draftVersion.name"
				:placeholder="formatMessage(messages.versionSubtitlePlaceholder)"
				autocomplete="off"
				:maxlength="120"
				:disabled="isUploading"
			/>
		</div>
		<div v-if="projectType === 'blueprint'" class="flex flex-col gap-5">
			<div class="rounded-xl border border-solid border-surface-5 bg-surface-2 p-4">
				<div class="font-semibold text-contrast">
					{{ formatMessage(messages.blueprintMetadata) }}
				</div>
				<div class="mt-1 text-sm text-secondary">
					{{ formatMessage(messages.blueprintMetadataDescription) }}
				</div>
			</div>
			<div class="grid gap-4 sm:grid-cols-2">
				<div class="flex flex-col gap-2">
					<span class="font-semibold text-contrast">
						{{ formatMessage(messages.blueprintFormatVersion) }} <span class="text-red">*</span>
					</span>
					<Input
						id="blueprint-format-version"
						v-model="draftVersion.blueprint_format_version"
						type="number"
						:min="8"
						:max="8"
						:disabled="true"
					/>
				</div>
				<div class="flex flex-col gap-2">
					<span class="font-semibold text-contrast">
						{{ formatMessage(messages.worldEditorVersion) }} <span class="text-red">*</span>
					</span>
					<Input
						id="world-editor-version"
						v-model="draftVersion.world_editor_version"
						:disabled="isUploading"
						:placeholder="formatMessage(messages.worldEditorVersionPlaceholder)"
						:maxlength="64"
					/>
				</div>
			</div>
			<div class="grid gap-4 sm:grid-cols-3">
				<div v-for="dimension in dimensions" :key="dimension.key" class="flex flex-col gap-2">
					<span class="font-semibold text-contrast">
						{{ formatMessage(dimension.label) }} <span class="text-red">*</span>
					</span>
					<Input
						:id="`blueprint-${dimension.key}`"
						v-model="draftVersion[dimension.key]"
						type="number"
						:min="1"
						:max="65536"
						:disabled="isUploading"
					/>
				</div>
			</div>
			<div class="flex flex-col gap-2">
				<span class="font-semibold text-contrast">{{ formatMessage(messages.installation) }}</span>
				<Textarea
					id="blueprint-installation"
					v-model="draftVersion.blueprint_installation"
					:disabled="isUploading"
					:placeholder="formatMessage(messages.installationPlaceholder)"
					:maxlength="4096"
				/>
				<span>{{ formatMessage(messages.previewDescription) }}</span>
			</div>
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
					:disabled="isUploading"
				/>
			</div>
		</div>
	</div>
</template>

<script lang="ts" setup>
import {
	Chips,
	defineMessages,
	Input,
	MarkdownEditor,
	Tabs,
	type TabsTab,
	Textarea,
	useVIntl,
} from '@shroudedit/ui'

import { useImageUpload } from '~/composables/image-upload.ts'
import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

const { draftVersion, isUploading, editingVersion, modal, projectType } =
	injectManageVersionContext()
const { formatMessage } = useVIntl()

const messages = defineMessages({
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
	versionSubtitle: {
		id: 'create-project-version.create-modal.stage.details.version-subtitle',
		defaultMessage: 'Version subtitle',
	},
	versionSubtitlePlaceholder: {
		id: 'create-project-version.create-modal.stage.details.version-subtitle-placeholder',
		defaultMessage: 'Enter subtitle...',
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
		id: 'create-project-version.sfbp.metadata-description',
		defaultMessage:
			'The .sfbp file is uploaded unchanged. These details describe the ShroudForge World Editor blueprint on ShroudEdit.',
	},
	blueprintFormatVersion: {
		id: 'create-project-version.blueprint.format-version',
		defaultMessage: 'Format version',
	},
	worldEditorVersion: {
		id: 'create-project-version.blueprint.world-editor-version',
		defaultMessage: 'World Editor version',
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
		defaultMessage: 'Explain how to import this file with the World Editor...',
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

const dimensions = [
	{ key: 'blueprint_width' as const, label: messages.blueprintWidth },
	{ key: 'blueprint_height' as const, label: messages.blueprintHeight },
	{ key: 'blueprint_depth' as const, label: messages.blueprintDepth },
]

watch(
	projectType,
	(type) => {
		if (type === 'blueprint') draftVersion.value.blueprint_format_version ??= 8
	},
	{ immediate: true },
)

const editTabs = computed<TabsTab[]>(() => [
	{ label: formatMessage(messages.metadataTab), value: 'metadata' },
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
