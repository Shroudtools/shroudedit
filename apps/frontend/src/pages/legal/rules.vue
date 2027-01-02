<template>
	<div class="content-rules">
		<header class="rules-header">
			<p class="rules-eyebrow">{{ formatMessage(messages.pageTitle) }}</p>
			<h1>{{ formatMessage(messages.headline) }}</h1>
			<p class="rules-intro">{{ formatMessage(messages.introduction) }}</p>
			<p class="rules-updated">
				<time datetime="2027-01-02">{{ formatMessage(messages.updated) }}</time>
			</p>
		</header>

		<ul class="rules-legend" :aria-label="formatMessage(messages.legend)">
			<li v-for="status in legend" :key="status" :class="statuses[status].color">
				<component :is="statuses[status].icon" aria-hidden="true" />
				<span>{{ formatMessage(statuses[status].label) }}</span>
			</li>
		</ul>

		<div class="rules-sections">
			<details
				v-for="(section, index) in contentRuleSections"
				:id="section.id"
				:key="section.id"
				ref="sectionElements"
				class="rules-section"
				:open="section.expanded"
			>
				<summary class="rules-section-heading">
					<span class="rules-section-number">
						{{ String(index + 1).padStart(2, '0') }}
					</span>
					<h2>{{ formatMessage(section.title) }}</h2>
					<ChevronDownIcon class="rules-chevron" aria-hidden="true" />
				</summary>

				<ul class="rules-list">
					<li v-for="(rule, ruleIndex) in section.rules" :key="rule.title.id" class="rules-row">
						<component
							:is="statuses[rule.status].icon"
							class="rules-status-icon"
							:class="statuses[rule.status].color"
							aria-hidden="true"
						/>
						<div class="rules-row-content">
							<div class="rules-row-heading">
								<span class="rules-clause-number">{{ index + 1 }}.{{ ruleIndex + 1 }}</span>
								<h3>{{ formatMessage(rule.title) }}</h3>
								<span class="rules-status-label" :class="statuses[rule.status].color">
									{{ formatMessage(statuses[rule.status].label) }}
								</span>
							</div>
							<p v-for="paragraph in rule.paragraphs" :key="paragraph.id">
								<IntlFormatted :message-id="paragraph">
									<template #code="{ children }">
										<code><component :is="() => children" /></code>
									</template>
									<template #blueprint="{ children }">
										<span translate="no"><component :is="() => children" /></span>
									</template>
									<template #support="{ children }">
										<a href="mailto:support@shroudedit.com">
											<component :is="() => children" />
										</a>
									</template>
								</IntlFormatted>
							</p>
						</div>
					</li>
				</ul>
			</details>
		</div>

		<footer class="rules-footer">
			<p>
				<IntlFormatted :message-id="messages.scope">
					<template #terms="{ children }">
						<NuxtLink to="/legal/terms"><component :is="() => children" /></NuxtLink>
					</template>
				</IntlFormatted>
			</p>
			<p>{{ formatMessage(messages.projectScope) }}</p>
			<p>
				<IntlFormatted :message-id="messages.report">
					<template #support="{ children }">
						<a href="mailto:support@shroudedit.com"><component :is="() => children" /></a>
					</template>
					<template #copyright="{ children }">
						<NuxtLink to="/legal/copyright"><component :is="() => children" /></NuxtLink>
					</template>
				</IntlFormatted>
			</p>
		</footer>
	</div>
</template>

<script setup lang="ts">
import {
	CheckCircleIcon,
	ChevronDownIcon,
	CircleAlertIcon,
	InfoIcon,
	XCircleIcon,
} from '@shroudedit/assets'
import { IntlFormatted, useVIntl } from '@shroudedit/ui'

import {
	contentRuleMessages as messages,
	contentRuleSections,
	type ContentRuleStatus,
} from '~/utils/legal-rules'

const { formatMessage } = useVIntl()
const route = useNativeRoute()
const sectionElements = ref<HTMLDetailsElement[]>([])

function openLinkedSection() {
	const section = sectionElements.value.find((element) => `#${element.id}` === route.hash)
	if (section) section.open = true
}

onMounted(openLinkedSection)
watch(() => route.hash, openLinkedSection)

const statuses = {
	forbidden: { icon: XCircleIcon, color: 'text-red', label: messages.forbidden },
	allowed: { icon: CheckCircleIcon, color: 'text-green', label: messages.allowed },
	required: { icon: CheckCircleIcon, color: 'text-green', label: messages.required },
	approval: { icon: CircleAlertIcon, color: 'text-orange', label: messages.approval },
	information: { icon: InfoIcon, color: 'text-secondary', label: messages.information },
}
const legend: ContentRuleStatus[] = ['forbidden', 'allowed', 'approval']

useSeoMeta({
	title: () => `${formatMessage(messages.pageTitle)} - ShroudEdit`,
	description: () => formatMessage(messages.description),
	ogTitle: () => formatMessage(messages.pageTitle),
	ogDescription: () => formatMessage(messages.description),
})
</script>

<style scoped>
.content-rules {
	@apply min-w-0;
}

.rules-eyebrow {
	@apply m-0 mb-2 text-sm font-medium text-secondary;
}

.rules-header h1 {
	@apply m-0 text-3xl font-bold leading-tight tracking-tight text-contrast sm:text-4xl;
}

.rules-intro {
	@apply mb-0 mt-3 max-w-prose leading-relaxed;
}

.rules-updated {
	@apply mb-0 mt-3 text-xs text-secondary;
}

.rules-legend {
	@apply m-0 flex list-none flex-wrap gap-x-5 gap-y-3 px-0 py-6;
}

.rules-legend li {
	@apply m-0 inline-flex items-center gap-2 text-xs font-semibold;
}

.rules-legend svg {
	@apply size-[1.125rem] shrink-0;
}

.rules-sections {
	@apply flex flex-col gap-4;
}

.rules-section {
	@apply min-w-0 scroll-mt-6 rounded-xl border border-solid border-surface-4 bg-surface-2;
}

.rules-section-heading {
	@apply flex cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-4 sm:px-5;
}

.rules-section-heading::-webkit-details-marker {
	display: none;
}

.rules-section-heading:focus-visible {
	outline: 2px solid var(--color-focus-ring);
	outline-offset: 3px;
}

.rules-section-number {
	@apply text-xs font-medium tabular-nums text-secondary;
}

.rules-section-heading h2 {
	@apply m-0 min-w-0 flex-1 text-base font-semibold leading-snug text-contrast;
}

.rules-chevron {
	@apply size-4 shrink-0 text-secondary;
}

.rules-section[open] > .rules-section-heading {
	@apply rounded-b-none border-0 border-b border-solid border-surface-4;
}

.rules-section[open] > .rules-section-heading .rules-chevron {
	transform: rotate(180deg);
}

.rules-list {
	@apply m-0 list-none p-0;
}

.rules-row {
	@apply m-0 flex items-start gap-3 px-4 py-4 sm:px-5;
}

.rules-row + .rules-row {
	@apply border-0 border-t border-solid border-surface-4;
}

.rules-status-icon {
	@apply mt-0.5 size-6 shrink-0;
}

.rules-row-content {
	@apply min-w-0 flex-1;
	overflow-wrap: anywhere;
}

.rules-row-heading {
	@apply flex flex-wrap items-baseline gap-x-3 gap-y-1;
}

.rules-row-heading h3 {
	@apply m-0 text-sm font-semibold leading-snug text-contrast;
}

.rules-clause-number {
	@apply text-xs font-medium tabular-nums text-secondary;
}

.rules-status-label {
	@apply text-xs font-semibold;
}

.rules-row p {
	@apply mb-0 mt-2 text-sm leading-relaxed;
}

.rules-row code {
	@apply rounded bg-surface-3 px-1.5 py-0.5 text-xs;
}

.rules-footer {
	@apply mt-6 border-0 border-t border-solid border-surface-4 pt-4 text-sm leading-relaxed;
	overflow-wrap: anywhere;
}

.rules-footer p {
	@apply mb-0 mt-3;
}

.content-rules a {
	@apply font-semibold text-brand;
}
</style>
