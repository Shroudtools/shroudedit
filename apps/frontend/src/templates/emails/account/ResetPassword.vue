<script setup lang="ts">
import { Button, Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="Choose a new ShroudEdit password"
		:manual-links="[{ link: '{resetpassword.url}', label: 'Reset password' }]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold">Choose a new ShroudEdit password</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>Use the button below to choose a new password for your ShroudEdit account. The link is valid
			for 24 hours.</Text
		>

		<Text class="text-muted text-base"
			>If you didn’t request a password reset, you can ignore this email.</Text
		>

		<Button
			href="{resetpassword.url}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Reset password
		</Button>

		<VLink href="{resetpassword.url}">
			<Text class="text-muted mt-2 break-words text-xs font-bold">{resetpassword.url}</Text>
		</VLink>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
