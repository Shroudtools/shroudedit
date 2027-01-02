<template>
	<MultiStageModal
		ref="modal"
		:stages="ctx.stageConfigs"
		:context="ctx"
		:breadcrumbs="!editingVersion"
		:close-on-click-outside="false"
		@hide="() => (modalOpen = false)"
	/>
	<DropArea v-if="!modalOpen" @change="handleDropArea" />
</template>

<script setup lang="ts">
import type { Labrinth } from '@shroudedit/api-client'
import {
	DropArea,
	injectNotificationManager,
	injectProjectPageContext,
	injectShroudEditClient,
	MultiStageModal,
} from '@shroudedit/ui'
import type { ComponentExposed } from 'vue-component-type-helpers'

import {
	createManageVersionContext,
	provideManageVersionContext,
} from '~/providers/version/manage-version-modal'

const emit = defineEmits<{
	(e: 'save'): void
}>()

const modal = useTemplateRef<ComponentExposed<typeof MultiStageModal>>('modal')
const modalOpen = ref(false)

const ctx = createManageVersionContext(modal, () => emit('save'))
provideManageVersionContext(ctx)

const { newDraftVersion, editingVersion, handleNewFiles, loadPackageValidators } = ctx

const { projectV2, projectV3 } = injectProjectPageContext()
const { addNotification } = injectNotificationManager()
const { labrinth } = injectShroudEditClient()

async function openEditVersionModal(versionId: string, projectId: string, stageId?: string | null) {
	try {
		const versionData = await labrinth.versions_v3.getVersion(versionId)

		const draftVersionData: Labrinth.Versions.v3.DraftVersion = {
			project_id: projectId,
			version_id: versionId,
			name: versionData.name?.trim() === versionData.version_number ? '' : (versionData.name ?? ''),
			version_number: versionData.version_number ?? '',
			changelog: versionData.changelog ?? '',
			game_versions: versionData.game_versions ?? [],
			version_type: versionData.version_type ?? 'release',
			loaders: versionData.loaders ?? [],
			modpack_loaders: versionData.modpack_loaders,
			dependencies: versionData.dependencies ?? [],
			existing_files: versionData.files ?? [],
			environment: versionData.environment,
			blueprint_format_version: versionData.blueprint_format_version,
			world_editor_version: versionData.world_editor_version,
			blueprint_width: versionData.blueprint_width,
			blueprint_height: versionData.blueprint_height,
			blueprint_depth: versionData.blueprint_depth,
			blueprint_installation: versionData.blueprint_installation,
		}

		await openCreateVersionModal(
			draftVersionData,
			projectV3.value?.project_types.includes('blueprint') && (!stageId || stageId === 'metadata')
				? 'add-details'
				: stageId,
		)
	} catch (err: any) {
		addNotification({
			title: 'An error occurred',
			text: err.data ? err.data.description : err,
			type: 'error',
		})
	}
}

async function openCreateVersionModal(
	version: Labrinth.Versions.v3.DraftVersion | null = null,
	stageId: string | null = null,
) {
	await loadPackageValidators()
	newDraftVersion(projectV2.value.id, version)
	modal.value?.setStage(stageId ?? 0)
	modal.value?.show()
	modalOpen.value = true
}

async function handleDropArea(files: FileList) {
	await loadPackageValidators()
	newDraftVersion(projectV2.value.id, null)
	modal.value?.setStage(0)
	await handleNewFiles(Array.from(files))
	modal.value?.show()
	modalOpen.value = true
}

defineExpose({
	openEditVersionModal,
	openCreateVersionModal,
})
</script>
