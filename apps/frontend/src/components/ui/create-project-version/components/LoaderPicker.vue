<template>
	<div class="flex flex-col gap-2.5">
		<span class="font-semibold text-contrast">
			{{ formatMessage(messages.compatibleLoaders) }}
		</span>

		<div class="flex flex-wrap gap-2">
			<TagItem
				v-for="loader in sortedLoaders"
				:key="`loader-${loader.name}`"
				:action="() => toggleLoader(loader.name)"
				class="border !border-solid !transition-all hover:bg-button-bgHover hover:no-underline"
				:class="
					selectedLoaders.includes(loader.name)
						? 'border-brand bg-brand-highlight text-brand'
						: 'border-surface-5'
				"
				:style="`--_color: var(--color-platform-${loader.name})`"
			>
				<component :is="getLoaderIcon(loader.name)" v-if="getLoaderIcon(loader.name)" />
				<FormattedTag :tag="loader.name" enforce-type="loader" />
			</TagItem>
		</div>

		<span>{{ formatMessage(messages.loaderSelectionDescription) }}</span>
	</div>
</template>

<script lang="ts" setup>
import type { Labrinth } from '@shroudedit/api-client'
import { getLoaderIcon } from '@shroudedit/assets'
import {
	DEFAULT_MOD_LOADERS,
	defineMessages,
	FormattedTag,
	TagItem,
	useVIntl,
} from '@shroudedit/ui'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	compatibleLoaders: {
		id: 'create-project-version.create-modal.stage.loaders.compatible-loaders',
		defaultMessage: 'Compatible loaders',
	},
	loaderSelectionDescription: {
		id: 'create-project-version.create-modal.stage.loaders.selection-description',
		defaultMessage: 'Select one or more loaders this version supports.',
	},
})

const selectedLoaders = defineModel<string[]>({ default: [] })

const { loaders } = defineProps<{
	loaders: Labrinth.Tags.v2.Loader[]
	toggleLoader: (loader: string) => void
}>()

const loaderOrder = DEFAULT_MOD_LOADERS

const sortedLoaders = computed(() =>
	[...loaders].sort((a, b) => {
		const aIndex = loaderOrder.indexOf(a.name.toLowerCase())
		const bIndex = loaderOrder.indexOf(b.name.toLowerCase())
		return (
			(aIndex === -1 ? loaderOrder.length : aIndex) - (bIndex === -1 ? loaderOrder.length : bIndex)
		)
	}),
)
</script>
