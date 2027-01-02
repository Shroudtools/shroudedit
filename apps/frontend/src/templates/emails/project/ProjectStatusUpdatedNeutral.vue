<script setup lang="ts">
import { Button, Heading, Img, Section, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="An update on {project.name}"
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

		<Heading as="h1" class="mb-2 text-2xl font-bold">An update on {project.name}</Heading>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			>The status of {project.name} has changed from <b>{project.oldstatus}</b> to
			<b>{project.newstatus}</b>.</Text
		>

		<Text class="text-base"
			>Check your moderation thread for any notes from our team. If something doesn’t look right or
			you have a question, reply there so we can work through it together.</Text
		>

		<Button
			href="https://shroudedit.com/project/{project.id}/moderation"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Open moderation thread
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
