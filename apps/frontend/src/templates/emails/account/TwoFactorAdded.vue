<script setup lang="ts">
import { Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="Two-factor authentication is now on">
		<Heading as="h1" class="mb-2 text-2xl font-bold">Two-factor authentication is now on</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>You’ve enabled two-factor authentication for your ShroudEdit account. Keep your authenticator
			app handy when you sign in.</Text
		>

		<Text class="text-muted text-base">An extra lock on the door. Nicely done.</Text>

		<Text class="text-muted text-base"
			>If you didn’t enable this, contact
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>
			immediately.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
