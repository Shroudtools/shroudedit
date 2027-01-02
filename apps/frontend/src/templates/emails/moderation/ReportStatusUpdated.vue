<script setup lang="ts">
import { Button, Heading, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="There’s an update on your report"
		:manual-links="[
			{ link: 'https://shroudedit.com/dashboard/report/{report.id}', label: 'Read the update' },
		]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold">There’s an update on your report</Heading>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			>Our moderation team has updated your report about {report.title}, submitted on
			{report.date}.</Text
		>

		<Text class="text-base"
			>Open your report thread to see what’s new. If you have anything else to add, you can reply
			there too.</Text
		>

		<Text class="text-base"
			>Thanks for taking the time to help keep the Enshrouded community welcoming.</Text
		>

		<Button
			href="https://shroudedit.com/dashboard/report/{report.id}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Read the update
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
