<script setup lang="ts">
import { Button, Heading, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="Your earnings are ready to withdraw 🎉"
		:manual-links="[
			{ link: 'https://shroudedit.com/dashboard/revenue', label: 'View your earnings' },
		]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>Your earnings are ready to withdraw 🎉</Heading
		>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>Your <b>{payout.amount}</b> in earnings from <b>{payout.period}</b> has been processed and is
			ready to withdraw.</Text
		>

		<Text class="text-muted text-base"
			>Thanks for sharing your creations with the Enshrouded community. Looks like all that
			tinkering paid off.</Text
		>

		<Button
			href="https://shroudedit.com/dashboard/revenue"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			View your earnings
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
