<script setup lang="ts">
import { Button, Heading, Img, Link as VLink, Section, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="{project.name} has a new owner"
		:manual-links="[{ link: 'https://shroudedit.com/project/{project.id}', label: 'View project' }]"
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

		<Heading as="h1" class="mb-2 text-2xl font-bold">{project.name} has a new owner</Heading>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			>Ownership of <b>{project.name}</b> has been transferred to <b>{new_owner.name}</b>.</Text
		>

		<Text class="text-base">You can head over to the project page to view it.</Text>

		<Text class="text-base"
			>If this transfer doesn’t look right, contact us straight away at
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>.</Text
		>

		<Button
			href="https://shroudedit.com/project/{project.id}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			View project
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
