import { LeftArrowIcon, RightArrowIcon } from '@shroudedit/assets'
import type { StageConfigInput } from '@shroudedit/ui'
import { markRaw } from 'vue'

import LoadersStage from '~/components/ui/create-project-version/stages/LoadersStage.vue'

import type { ManageVersionContextValue } from '../manage-version-modal'

export const stageConfig: StageConfigInput<ManageVersionContextValue> = {
	id: 'add-loaders',
	stageContent: markRaw(LoadersStage),
	title: (ctx) => (ctx.editingVersion.value ? 'Edit version' : 'Loaders'),
	skip: (ctx) => ctx.editingVersion.value || ctx.projectType.value === 'blueprint',
	hideStageInBreadcrumb: (ctx) => !ctx.primaryFile.value || ctx.handlingNewFiles.value,
	cannotNavigateForward: (ctx) => ctx.draftVersion.value.loaders.length === 0,
	leftButtonConfig: (ctx) => ({
		label: 'Back',
		icon: LeftArrowIcon,
		onClick: () => ctx.modal.value?.prevStage(),
	}),
	rightButtonConfig: (ctx) => ({
		label: ctx.getNextLabel(),
		icon: RightArrowIcon,
		iconPosition: 'after',
		disabled:
			ctx.isSubmitting.value ||
			ctx.isUpdatingProjectName.value ||
			ctx.draftVersion.value.loaders.length === 0 ||
			ctx.isPreparingPackage.value,
		onClick: async () => {
			await ctx.preparePackageMetadata()
			ctx.modal.value?.nextStage()
		},
	}),
}

export const fromDetailsStageConfig: StageConfigInput<ManageVersionContextValue> = {
	id: 'from-details-loaders',
	stageContent: markRaw(LoadersStage),
	title: 'Edit loaders',
	nonProgressStage: true,
	leftButtonConfig: (ctx) => ({
		label: 'Back',
		icon: LeftArrowIcon,
		disabled:
			ctx.isSubmitting.value ||
			ctx.isUpdatingProjectName.value ||
			ctx.draftVersion.value.loaders.length === 0,
		onClick: async () => {
			await ctx.preparePackageMetadata()
			ctx.modal.value?.setStage('metadata')
		},
	}),
	rightButtonConfig: (ctx) =>
		ctx.editingVersion.value
			? {
					...ctx.saveButtonConfig(),
					disabled: ctx.saveButtonConfig().disabled || ctx.draftVersion.value.loaders.length === 0,
				}
			: {
					label: 'Add details',
					icon: RightArrowIcon,
					iconPosition: 'after',
					disabled:
						ctx.isSubmitting.value ||
						ctx.isUpdatingProjectName.value ||
						ctx.draftVersion.value.loaders.length === 0,
					onClick: async () => {
						await ctx.preparePackageMetadata()
						ctx.modal.value?.setStage('add-details')
					},
				},
}
