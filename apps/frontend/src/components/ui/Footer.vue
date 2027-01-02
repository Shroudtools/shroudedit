<script setup lang="ts">
import { CoffeeIcon, DiscordIcon, ExternalIcon, ToggleRightIcon } from '@shroudedit/assets'
import {
	AutoLink,
	Button,
	ButtonLink,
	defineMessage,
	defineMessages,
	injectNotificationManager,
	IntlFormatted,
	type MessageDescriptor,
	NewModal,
	useVIntl,
} from '@shroudedit/ui'
import { commonSettingsMessages } from '@shroudedit/ui/src/utils/common-messages.js'

import TextLogo from '~/components/brand/TextLogo.vue'
import { useAdConsent } from '~/composables/useAdConsent'
import { legalMessages } from '~/utils/legal-messages'

const flags = useFeatureFlags()
const { formatMessage } = useVIntl()
const { addNotification } = injectNotificationManager()
const config = useRuntimeConfig()
const { canManageConsent, manageAdConsent } = useAdConsent()
const supportModal = useTemplateRef<InstanceType<typeof NewModal>>('supportModal')

const messages = defineMessages({
	supportOnKofi: {
		id: 'layout.footer.support.ko-fi',
		defaultMessage: 'Support us on Ko-fi',
	},
	supportTitle: {
		id: 'layout.footer.support.title',
		defaultMessage: 'Support ShroudEdit',
	},
	supportFormTitle: {
		id: 'layout.footer.support.form-title',
		defaultMessage: 'Support ShroudEdit on Ko-fi',
	},
	openKofi: {
		id: 'layout.footer.support.open-ko-fi',
		defaultMessage: 'Open on Ko-fi',
	},
	adPreferences: { id: 'ads.preferences.label', defaultMessage: 'Advertising preferences' },
	shroudEditInformation: {
		id: 'layout.footer.shroudedit-information',
		defaultMessage: 'ShroudEdit information',
	},
	openSource: {
		id: 'layout.footer.shroudedit-open-source',
		defaultMessage: 'ShroudEdit is <github-link>open source</github-link>.',
	},
	legalDisclaimer: {
		id: 'layout.footer.shroudedit-legal-disclaimer',
		defaultMessage:
			'NOT AN OFFICIAL ENSHROUDED SERVICE. NOT APPROVED BY OR ASSOCIATED WITH KEEN GAMES.',
	},
	basedOnLabel: {
		id: 'layout.footer.based-on-label',
		defaultMessage: 'Based on',
	},
	unknownCommit: {
		id: 'layout.footer.unknown-commit',
		defaultMessage: 'unknown',
	},
	developerModeActivatedTitle: {
		id: 'layout.footer.developer-mode-activated.title',
		defaultMessage: 'Developer mode activated',
	},
	developerModeActivatedText: {
		id: 'layout.footer.developer-mode-activated.text',
		defaultMessage: 'Developer mode has been enabled',
	},
	developerModeDeactivatedTitle: {
		id: 'layout.footer.developer-mode-deactivated.title',
		defaultMessage: 'Developer mode deactivated',
	},
	developerModeDeactivatedText: {
		id: 'layout.footer.developer-mode-deactivated.text',
		defaultMessage: 'Developer mode has been disabled',
	},
})

const socialLinks: {
	label: MessageDescriptor
	href: string
	icon: Component
	rel?: string
}[] = [
	{
		label: defineMessage({ id: 'layout.footer.social.discord', defaultMessage: 'Discord' }),
		href: 'https://discord.gg/XM3TbqM5GB',
		icon: DiscordIcon,
	},
]

const footerLinks: {
	label: MessageDescriptor
	links: {
		href: string
		label: MessageDescriptor
	}[]
}[] = [
	{
		label: defineMessage({ id: 'layout.footer.about', defaultMessage: 'About' }),
		links: [
			{
				href: '/news',
				label: defineMessage({ id: 'layout.footer.about.news', defaultMessage: 'News' }),
			},
			{
				href: '/news/changelog',
				label: defineMessage({ id: 'layout.footer.about.changelog', defaultMessage: 'Changelog' }),
			},
		],
	},
	{
		label: defineMessage({ id: 'layout.footer.content', defaultMessage: 'Content' }),
		links: [
			{
				href: '/discover/mods',
				label: defineMessage({ id: 'project-type.mod.category', defaultMessage: 'Mods' }),
			},
			{
				href: '/discover/blueprints',
				label: defineMessage({
					id: 'project-type.blueprint.category',
					defaultMessage: 'Blueprints',
				}),
			},
			{
				href: '/discover/modpacks',
				label: defineMessage({
					id: 'project-type.modpack.category',
					defaultMessage: 'Modpacks',
				}),
			},
			{
				href: '/discover/servers',
				label: defineMessage({ id: 'project-type.server.category', defaultMessage: 'Servers' }),
			},
		],
	},
	{
		label: defineMessage({ id: 'layout.footer.resources', defaultMessage: 'Resources' }),
		links: [
			{
				href: 'https://status.shroudedit.com',
				label: defineMessage({
					id: 'layout.footer.resources.status',
					defaultMessage: 'Status',
				}),
			},
			{
				href: 'https://github.com/Shroudtools/shroudedit/blob/1.1.0/docs/translations.md',
				label: defineMessage({
					id: 'layout.footer.resources.translate',
					defaultMessage: 'Translate',
				}),
			},
			{
				href: 'https://github.com/Shroudtools/shroudedit/issues/new/choose',
				label: defineMessage({
					id: 'layout.footer.resources.report-issues',
					defaultMessage: 'Report issues',
				}),
			},
			{
				href: 'https://shroudedit.com/placeholder/api',
				label: defineMessage({
					id: 'layout.footer.resources.api-docs',
					defaultMessage: 'API documentation',
				}),
			},
		],
	},
	{
		label: legalMessages.heading,
		links: [
			{
				href: '/legal/imprint',
				label: legalMessages.imprint,
			},
			{
				href: '/legal/rules',
				label: legalMessages.rules,
			},
			{
				href: '/legal/terms',
				label: legalMessages.terms,
			},
			{
				href: '/legal/privacy',
				label: legalMessages.privacy,
			},
			{
				href: '/legal/security',
				label: legalMessages.security,
			},
			{
				href: '/legal/copyright',
				label: legalMessages.copyright,
			},
		],
	},
]

const developerModeCounter = ref(0)
const state = useGeneratedState()

function developerModeIncrement() {
	developerModeCounter.value++
	if (developerModeCounter.value >= 5) {
		flags.value.developerMode = !flags.value.developerMode
		developerModeCounter.value = 0
		saveFeatureFlags()
		if (flags.value.developerMode) {
			addNotification({
				title: formatMessage(messages.developerModeActivatedTitle),
				text: formatMessage(messages.developerModeActivatedText),
				type: 'success',
			})
		} else {
			addNotification({
				title: formatMessage(messages.developerModeDeactivatedTitle),
				text: formatMessage(messages.developerModeDeactivatedText),
				type: 'success',
			})
		}
	}
}
</script>

<template>
	<footer class="footer-brand-background border-0 border-t-[1px] border-solid">
		<div class="mx-auto flex max-w-screen-xl flex-col gap-6 p-6 pb-20 sm:px-12 md:py-12">
			<div
				class="grid grid-cols-1 gap-4 text-primary md:grid-cols-[1fr_2fr] lg:grid-cols-[auto_auto_auto_auto_auto]"
			>
				<div
					class="flex flex-col items-center gap-3 md:items-start"
					role="region"
					:aria-label="formatMessage(messages.shroudEditInformation)"
				>
					<div class="flex items-center gap-2">
						<Button
							type="quiet"
							interaction="none"
							aria-label="ShroudEdit"
							class="!h-auto !p-0"
							@click="developerModeIncrement()"
						>
							<span class="inline-flex">
								<TextLogo aria-hidden="true" class="text-logo h-6 w-auto text-contrast lg:h-8" />
							</span>
						</Button>
						<ButtonLink
							v-if="flags.developerMode"
							v-tooltip="formatMessage(commonSettingsMessages.featureFlags)"
							type="quiet"
							color="brand"
							to="/settings/flags"
							class="!w-9 !rounded-full !px-0"
						>
							<ToggleRightIcon />
						</ButtonLink>
					</div>
					<div class="flex flex-wrap items-center justify-center gap-2 sm:-mx-2">
						<ButtonLink
							v-for="(social, index) in socialLinks"
							:key="`footer-social-${index}`"
							v-tooltip="formatMessage(social.label)"
							:aria-label="formatMessage(social.label)"
							type="quiet"
							:href="social.href"
							target="_blank"
							:rel="`noopener${social.rel ? ` ${social.rel}` : ''}`"
							class="!w-9 !rounded-full !px-0"
						>
							<component :is="social.icon" class="h-5 w-5" />
						</ButtonLink>
						<Button type="colored" color="brand" @click="supportModal?.show($event)">
							<CoffeeIcon aria-hidden="true" />
							{{ formatMessage(messages.supportOnKofi) }}
						</Button>
					</div>
					<div class="mt-auto flex flex-wrap justify-center gap-3 md:flex-col">
						<p class="m-0">
							<IntlFormatted :message-id="messages.openSource">
								<template #github-link="{ children }">
									<a
										href="https://github.com/Shroudtools/shroudedit"
										class="text-brand hover:underline"
										target="_blank"
										rel="noopener"
									>
										<component :is="() => children" />
									</a>
								</template>
							</IntlFormatted>
						</p>
						<p class="m-0">© {{ state.buildYear ?? '2026' }} ShroudEdit</p>
					</div>
				</div>
				<div class="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:contents">
					<div
						v-for="group in footerLinks"
						:key="group.label.id"
						class="flex flex-col items-center gap-3 sm:items-start"
					>
						<h3 class="m-0 text-base text-contrast">{{ formatMessage(group.label) }}</h3>
						<template v-for="item in group.links" :key="item.label">
							<nuxt-link
								v-if="item.href.startsWith('/')"
								:to="item.href"
								class="w-fit hover:underline"
							>
								{{ formatMessage(item.label) }}
							</nuxt-link>
							<a
								v-else
								:href="item.href"
								class="w-fit hover:underline"
								target="_blank"
								rel="noopener"
							>
								{{ formatMessage(item.label) }}
							</a>
						</template>
						<button
							v-if="
								config.public.adsEnabled &&
								canManageConsent &&
								group.label.id === legalMessages.heading.id
							"
							type="button"
							class="w-fit cursor-pointer border-0 bg-transparent p-0 text-inherit hover:underline"
							@click="manageAdConsent"
						>
							{{ formatMessage(messages.adPreferences) }}
						</button>
					</div>
				</div>
			</div>
			<p v-if="flags.developerMode" class="m-0 text-sm text-secondary">
				{{ formatMessage(messages.basedOnLabel) }}
				<a
					v-if="config.public.owner && config.public.branch"
					class="hover:underline"
					target="_blank"
					:href="`https://github.com/${config.public.owner}/${config.public.slug}/tree/${config.public.branch}`"
				>
					{{ config.public.owner }}/{{ config.public.slug }} / {{ config.public.branch }}
				</a>
				@
				<span v-if="config.public.hash === 'unknown'">{{
					formatMessage(messages.unknownCommit)
				}}</span>
				<AutoLink
					v-else
					class="text-link"
					target="_blank"
					:to="`https://github.com/${config.public.owner}/${config.public.slug}/commit/${config.public.hash}`"
				>
					{{ config.public.hash }}
				</AutoLink>
			</p>
			<div class="flex justify-center text-center text-xs font-medium text-secondary opacity-50">
				{{ formatMessage(messages.legalDisclaimer) }}
			</div>
		</div>
		<NewModal ref="supportModal" :header="formatMessage(messages.supportTitle)" width="36rem">
			<iframe
				src="https://ko-fi.com/shroudteam/?hidefeed=true&widget=true&embed=true&preview=true"
				:title="formatMessage(messages.supportFormTitle)"
				height="712"
				class="block max-h-[60dvh] w-full rounded-xl border-0 bg-surface-1"
			/>
			<template #actions>
				<div class="flex justify-end">
					<ButtonLink
						href="https://ko-fi.com/shroudteam"
						target="_blank"
						type="outlined"
						color="brand"
					>
						{{ formatMessage(messages.openKofi) }}
						<ExternalIcon aria-hidden="true" />
					</ButtonLink>
				</div>
			</template>
		</NewModal>
	</footer>
</template>

<style scoped lang="scss">
.footer-brand-background {
	background: var(--brand-gradient-strong-bg);
	border-color: var(--brand-gradient-border);
}
</style>
