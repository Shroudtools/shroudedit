<script setup lang="ts">
import { Button, Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="One quick click to confirm your email"
		:manual-links="[{ link: '{verifyemail.url}', label: 'Confirm email address' }]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold">One quick click to confirm your email</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>Please confirm your email address using the button below. The link is valid for 24
			hours.</Text
		>

		<Text class="text-muted text-base">One quick click, then back to the good stuff.</Text>

		<Text class="text-muted text-base"
			>If the button doesn’t work, copy the link below it into your browser.</Text
		>

		<Button
			href="{verifyemail.url}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Confirm email address
		</Button>

		<VLink href="{verifyemail.url}">
			<Text class="text-muted mt-2 break-words text-xs font-bold">{verifyemail.url}</Text>
		</VLink>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
