<script setup lang="ts">
import { Button, Heading, Img, Section, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="We’ve left you a message about {project.name}"
		:manual-links="[
			{ link: 'https://shroudedit.com/project/{project.id}/moderation', label: 'Read the message' },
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

		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>We’ve left you a message about {project.name}</Heading
		>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			>There’s a new message from our moderation team in your project’s moderation thread.</Text
		>

		<Text class="text-base"
			>Take a look when you can, and drop us a reply if we’ve asked you a question.</Text
		>

		<Text class="text-base"
			>Thanks for working with us. A little context from the person who made it can save a lot of
			guesswork.</Text
		>

		<Button
			href="https://shroudedit.com/project/{project.id}/moderation"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Read the message
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
