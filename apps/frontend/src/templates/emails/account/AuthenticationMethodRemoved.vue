<script setup lang="ts">
import { Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="{authprovider.name} has been disconnected">
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>{authprovider.name} has been disconnected</Heading
		>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>Your {authprovider.name} account has been disconnected from ShroudEdit. You can no longer use
			it to sign in.</Text
		>

		<Text class="text-muted text-base"
			>You’ll need to use another sign-in method linked to your account.</Text
		>

		<Text class="text-muted text-base"
			>If you didn’t make this change, contact
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>
			right away.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
