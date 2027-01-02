<script setup lang="ts">
import { DiscordIcon } from '@shroudedit/assets'
import {
	Admonition,
	Button,
	ButtonLink,
	Combobox,
	defineMessages,
	FileButton,
	FormattedTag,
	injectProjectPageContext,
	Input,
	useVIntl,
} from '@shroudedit/ui'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import AiImageWarningModal from '~/components/ui/AiImageWarningModal.vue'
import { fileDeclaresAi } from '~/helpers/c2pa'
import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

import PackageValidationSummary from '../components/PackageValidationSummary.vue'

const {
	blueprintName,
	blueprintCoverFile,
	blueprintCoverUrl,
	blueprintFormats,
	blueprintFileSaved,
	canEditProjectName,
	draftVersion,
	inferredVersionData,
	isSubmitting,
	editingVersion,
	packageValidationErrors,
} = injectManageVersionContext()
const { projectV2 } = injectProjectPageContext()
const { formatMessage } = useVIntl()
const imageWarning = ref<InstanceType<typeof AiImageWarningModal>>()
const localPreview = ref<string>()
watch(
	blueprintCoverFile,
	(file) => {
		if (localPreview.value) URL.revokeObjectURL(localPreview.value)
		localPreview.value = file ? URL.createObjectURL(file) : undefined
	},
	{ immediate: true },
)
onBeforeUnmount(() => {
	if (localPreview.value) URL.revokeObjectURL(localPreview.value)
})
const gallery = computed(
	() => projectV2.value.gallery?.filter((image) => image.title !== '__mc_server_banner__') ?? [],
)
const galleryOptions = computed(() =>
	gallery.value.map((image, index) => ({
		value: image.url,
		label: image.title || formatMessage(messages.galleryImage, { number: index + 1 }),
	})),
)
const preview = computed(() => localPreview.value ?? blueprintCoverUrl.value)
const suggestedName = computed(() => inferredVersionData.value?.project_name?.trim())
async function chooseImage(files: File[]) {
	const file = files[0]
	if (!file) return
	if (await fileDeclaresAi(file)) {
		imageWarning.value?.show()
		return
	}
	blueprintCoverFile.value = file
}
async function useEmbeddedImage() {
	const encoded = inferredVersionData.value?.blueprint_thumbnail
	if (!encoded) return
	try {
		const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0))
		await chooseImage([new File([bytes], 'blueprint-preview.png', { type: 'image/png' })])
	} catch {
		return
	}
}
const messages = defineMessages({
	mismatch: {
		id: 'blueprint.format-mismatch',
		defaultMessage: 'The selected format does not match the uploaded file.',
	},
	name: { id: 'blueprint.upload.name', defaultMessage: 'Blueprint name' },
	useName: { id: 'blueprint.upload.use-name', defaultMessage: 'Use suggested name: {name}' },
	loader: { id: 'blueprint.upload.loader', defaultMessage: 'Detected loader' },
	format: { id: 'blueprint.upload.format', defaultMessage: 'Format' },
	suggestFormat: {
		id: 'blueprint.upload.suggest-format',
		defaultMessage: 'Suggest a blueprint format',
	},
	cover: { id: 'blueprint.upload.cover', defaultMessage: 'Title image' },
	chooseImage: { id: 'blueprint.upload.choose-image', defaultMessage: 'Choose image' },
	fromGallery: { id: 'blueprint.upload.from-gallery', defaultMessage: 'Choose from gallery' },
	embedded: { id: 'blueprint.upload.embedded-image', defaultMessage: 'Use image from file' },
	galleryImage: { id: 'blueprint.upload.gallery-image', defaultMessage: 'Gallery image {number}' },
})
</script>

<template>
	<div class="flex flex-col gap-5">
		<AiImageWarningModal ref="imageWarning" />
		<Admonition v-for="error in packageValidationErrors" :key="error" type="critical">{{
			error
		}}</Admonition>
		<Admonition
			v-if="
				!editingVersion &&
				inferredVersionData?.blueprint_format_version &&
				inferredVersionData.blueprint_format_version !== draftVersion.blueprint_format_version
			"
			type="critical"
			>{{ formatMessage(messages.mismatch) }}</Admonition
		>
		<label class="flex flex-col gap-2">
			<span class="font-semibold">{{ formatMessage(messages.name) }}</span>
			<Input
				v-model="blueprintName"
				:minlength="3"
				:maxlength="64"
				:disabled="!canEditProjectName || isSubmitting"
			/>
		</label>
		<Button
			v-if="suggestedName && suggestedName !== blueprintName"
			type="outlined"
			:disabled="!canEditProjectName || isSubmitting"
			@click="blueprintName = suggestedName"
		>
			{{ formatMessage(messages.useName, { name: suggestedName }) }}
		</Button>
		<div class="flex flex-col gap-2">
			<span class="font-semibold">{{ formatMessage(messages.loader) }}</span>
			<div>
				<FormattedTag
					v-for="loader in draftVersion.loaders"
					:key="loader"
					:tag="loader"
					enforce-type="loader"
				/>
			</div>
		</div>
		<label class="flex flex-col gap-2">
			<span class="font-semibold">{{ formatMessage(messages.format) }}</span>
			<Combobox
				v-model="draftVersion.blueprint_format_version"
				:options="blueprintFormats"
				:disabled="isSubmitting || editingVersion || blueprintFileSaved"
			/>
		</label>
		<PackageValidationSummary />
		<ButtonLink href="https://discord.gg/XM3TbqM5GB" target="_blank" type="outlined" class="w-fit">
			<DiscordIcon aria-hidden="true" />
			{{ formatMessage(messages.suggestFormat) }}
		</ButtonLink>
		<div class="flex flex-col gap-2">
			<span class="font-semibold">{{ formatMessage(messages.cover) }}</span>
			<img
				v-if="preview"
				:src="preview"
				:alt="formatMessage(messages.cover)"
				class="max-h-48 w-full rounded-xl object-contain"
			/>
			<div class="flex flex-wrap gap-2">
				<FileButton
					accept="image/png,image/jpeg,image/gif,image/webp"
					:max-size="5242880"
					:prompt="formatMessage(messages.chooseImage)"
					:disabled="!canEditProjectName || isSubmitting"
					@change="chooseImage"
				/>
				<Button
					v-if="inferredVersionData?.blueprint_thumbnail"
					type="outlined"
					:disabled="!canEditProjectName || isSubmitting"
					@click="useEmbeddedImage"
					>{{ formatMessage(messages.embedded) }}</Button
				>
			</div>
			<Combobox
				v-if="gallery.length"
				:model-value="blueprintCoverUrl"
				:options="galleryOptions"
				:placeholder="formatMessage(messages.fromGallery)"
				:disabled="!canEditProjectName || isSubmitting"
				@update:model-value="
					(value) => {
						blueprintCoverUrl = value
						blueprintCoverFile = undefined
					}
				"
			/>
		</div>
	</div>
</template>
