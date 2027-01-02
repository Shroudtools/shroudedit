<script setup lang="ts">
import { Button, Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="We couldn’t process your payment"
		:manual-links="[{ link: '{billing.url}', label: 'Check billing details' }]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold">We couldn’t process your payment</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>We couldn’t collect <b>{paymentfailed.amount}</b> for {paymentfailed.service}.</Text
		>

		<Text class="text-muted text-base"
			>Please check your billing details to help keep your subscription running.</Text
		>

		<Text class="text-muted text-base"
			>If you need help sorting it out, reach us at
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>.</Text
		>

		<Button
			href="{billing.url}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Check billing details
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
