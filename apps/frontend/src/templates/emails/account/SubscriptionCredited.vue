<script setup lang="ts">
import { Heading, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="We’ve added time to your subscription">
		<Heading as="h1" class="mb-2 text-2xl font-bold">We’ve added time to your subscription</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base">{credit.header_message}</Text>

		<Text class="text-muted text-base"
			>We’ve added <b>{credit.days_formatted}</b> to your
			<b>{credit.subscription.type}</b> subscription.</Text
		>

		<Text class="text-muted text-base"
			>Your next payment has moved from <b>{credit.previous_due}</b> to
			<b>{credit.next_due}</b>.</Text
		>

		<Text class="text-muted text-base"
			>Thanks for helping keep ShroudEdit going. We’re glad to have you with us.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
