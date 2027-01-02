<script setup lang="ts">
import { Button, Heading, Img, Section, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="A quick question about {project.name}"
		:manual-links="[
			{
				link: 'https://shroudedit.com/project/{project.id}/moderation',
				label: 'Open moderation thread',
			},
		]"
	>
		<Section class="mb-4 mt-2">
			<Img
				src="{project.icon_url}"
				alt="project icon"
				width="64"
				height="64"
				class="block h-auto rounded-lg"
			/>
		</Section>

		<Heading as="h1" class="mb-2 text-2xl font-bold">A quick question about {project.name}</Heading>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base">
			We’re reviewing version {version.name} and need a little help from you before we can continue.
		</Text>

		<Section class="bg-bg-super mb-4 mt-4 rounded-lg border border-divider pb-4 pl-4 pr-4 pt-4">
			<Text class="m-0 text-base">
				We’ve left a question in your moderation thread. Take a look and drop us a reply there so we
				can keep things moving.
			</Text>
		</Section>

		<Text class="text-base">
			Thanks! You know your creation best, and a little context can go a long way.
		</Text>

		<Button
			href="https://shroudedit.com/project/{project.id}/moderation"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Reply to the team
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
