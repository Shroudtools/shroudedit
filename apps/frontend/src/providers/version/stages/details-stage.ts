import {
	LeftArrowIcon,
	RightArrowIcon,
	SaveIcon,
	SpinnerIcon,
	XIcon,
} from '@shroudedit/assets'
import type { StageConfigInput } from '@shroudedit/ui'
import { markRaw } from 'vue'

import DetailsStage from '~/components/ui/create-project-version/stages/DetailsStage.vue'

import type { ManageVersionContextValue } from '../manage-version-modal'

function hasValidSchematicMetadata(ctx: ManageVersionContextValue) {
	if (ctx.projectType.value !== 'schematic') return true

	const version = ctx.draftVersion.value
	const formatVersion = Number(version.schematic_format_version)
	return Boolean(
		Number.isInteger(formatVersion) &&
		formatVersion >= 1 &&
		formatVersion <= 2147483647 &&
		version.world_editor_version?.trim() &&
		version.schematic_width &&
		version.schematic_height &&
		version.schematic_depth,
	)
}

export const stageConfig: StageConfigInput<ManageVersionContextValue> = {
	id: 'add-details',
	stageContent: markRaw(DetailsStage),
	title: (ctx) => (ctx.editingVersion.value ? 'Edit version' : 'Details'),
	maxWidth: '744px',
	disableClose: (ctx) => ctx.isUploading.value,
	cannotNavigateForward: (ctx) => !hasValidSchematicMetadata(ctx),
	leftButtonConfig: (ctx) =>
		ctx.editingVersion.value
			? {
					label: 'Cancel',
					icon: XIcon,
					onClick: () => ctx.modal.value?.hide(),
				}
			: {
					label: 'Back',
					icon: LeftArrowIcon,
					disabled: ctx.isUploading.value,
					onClick: () => ctx.modal.value?.prevStage(),
				},
	rightButtonConfig: (ctx) => {
		if (ctx.editingVersion.value) {
			return {
				label: 'Save changes',
				icon: ctx.isSubmitting.value ? SpinnerIcon : SaveIcon,
				iconPosition: 'before',
				iconClass: ctx.isSubmitting.value ? 'animate-spin' : undefined,
				color: 'brand',
				disabled: ctx.isSubmitting.value || !hasValidSchematicMetadata(ctx),
				onClick: () => ctx.handleSaveVersionEdits(),
			}
		}

		return {
			label: ctx.getNextLabel(),
			icon: ctx.isPreparingPackage.value ? SpinnerIcon : RightArrowIcon,
			iconPosition: 'after',
			iconClass: ctx.isPreparingPackage.value ? 'animate-spin' : undefined,
			disabled:
				ctx.isSubmitting.value ||
				ctx.isPreparingPackage.value ||
				!hasValidSchematicMetadata(ctx),
			onClick: async () => {
				await ctx.checkPackage()
				ctx.modal.value?.nextStage()
			},
		}
	},
	nonProgressStage: (ctx) => ctx.editingVersion.value,
}
