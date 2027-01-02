<script setup lang="ts">
import { Button, Heading, Img, Link as VLink, Section, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="{project.name} is approved! 🎉"
		:manual-links="[
			{ link: 'https://shroudedit.com/project/{project.id}', label: 'Project page' },
			{ link: 'https://shroudedit.com/legal/rules', label: 'Community Guidelines' },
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
		<Heading as="h1" class="mb-2 text-2xl font-bold">{project.name} is approved! 🎉</Heading>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base">
			Your project,
			<VLink href="https://shroudedit.com/project/{project.id}" class="text-mail-brand underline"
				>{project.name}</VLink
			>, has been <b>approved</b> by our moderation team!
		</Text>

		<Text class="text-base">
			Thanks for sharing your creation with the Enshrouded community. We’re excited to see what
			everyone does with it.
		</Text>

		<Text class="text-base">
			Go enjoy the moment. And if “just one more tiny improvement” turns into another evening of
			tinkering… you’re in good company.
		</Text>

		<Button
			href="https://shroudedit.com/project/{project.id}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Back to your project
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
