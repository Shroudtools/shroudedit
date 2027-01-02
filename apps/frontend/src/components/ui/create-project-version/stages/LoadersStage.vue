<template>
	<div class="space-y-6">
		<LoaderPicker
			v-model="selectedLoaders"
			:loaders="availableLoaders"
			:toggle-loader="toggleLoader"
		/>

		<div v-if="selectedLoaders.length" class="space-y-1">
			<div class="flex items-center justify-between">
				<span class="font-semibold text-contrast">
					{{ formatMessage(messages.addedLoaders) }}
				</span>
				<Button type="quiet" @click="onClearAll()">
					{{ formatMessage(messages.clearAll) }}
				</Button>
			</div>
			<div
				class="flex flex-col gap-1.5 gap-y-4 rounded-xl border border-solid border-surface-5 p-3 py-4"
			>
				<div class="flex flex-wrap gap-2">
					<template
						v-for="loader in selectedLoaders.map((loaderName) =>
							loaders.find((loader) => loaderName === loader.name),
						)"
					>
						<TagItem
							v-if="loader"
							:key="`loader-${loader.name}`"
							:action="() => toggleLoader(loader.name)"
							class="border !border-solid border-surface-5 !transition-all hover:bg-button-bgHover hover:no-underline"
							:style="`--_color: var(--color-platform-${loader.name})`"
						>
							<component :is="getLoaderIcon(loader.name)" v-if="getLoaderIcon(loader.name)" />
							<FormattedTag :tag="loader.name" enforce-type="loader" />
							<XIcon class="text-secondary" />
						</TagItem>
					</template>
				</div>
			</div>
		</div>
		<PackageValidationSummary />
		<ButtonLink href="https://discord.gg/XM3TbqM5GB" target="_blank" type="outlined">
			<DiscordIcon aria-hidden="true" />
			{{ formatMessage(messages.suggestLoader) }}
		</ButtonLink>
	</div>
</template>

<script lang="ts" setup>
import { DiscordIcon, getLoaderIcon, XIcon } from '@shroudedit/assets'
import { Button, ButtonLink, defineMessages, FormattedTag, TagItem, useVIntl } from '@shroudedit/ui'

import { injectManageVersionContext } from '~/providers/version/manage-version-modal'

import LoaderPicker from '../components/LoaderPicker.vue'
import PackageValidationSummary from '../components/PackageValidationSummary.vue'

const generatedState = useGeneratedState()

const { formatMessage } = useVIntl()

const messages = defineMessages({
	addedLoaders: {
		id: 'create-project-version.create-modal.stage.loaders.added-loaders',
		defaultMessage: 'Added loaders',
	},
	clearAll: {
		id: 'create-project-version.create-modal.stage.loaders.clear-all',
		defaultMessage: 'Clear all',
	},
	suggestLoader: {
		id: 'create-project-version.create-modal.stage.loaders.suggest-loader',
		defaultMessage: 'Modloader vorschlagen',
	},
})

const loaders = computed(() => generatedState.value.loaders)

const { draftVersion, projectType } = injectManageVersionContext()

const selectedLoaders = computed({
	get: () => draftVersion.value.loaders,
	set: (selected) => {
		draftVersion.value.loaders = selected
	},
})

const availableLoaders = computed(() => {
	if (!['mod', 'modpack', 'blueprint', 'project'].includes(projectType.value)) return []

	return loaders.value.filter((loader) =>
		loader.supported_project_types.includes(projectType.value),
	)
})

const toggleLoader = (loader: string) => {
	if (draftVersion.value.loaders.includes(loader)) {
		draftVersion.value.loaders = draftVersion.value.loaders.filter((l) => l !== loader)
	} else {
		draftVersion.value.loaders = [...draftVersion.value.loaders, loader]
	}
}

const onClearAll = () => {
	draftVersion.value.loaders = []
}
</script>
