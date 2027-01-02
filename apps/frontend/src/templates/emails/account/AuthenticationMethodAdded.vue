<script setup lang="ts">
import { Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="You can now sign in with {authprovider.name}">
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>You can now sign in with {authprovider.name}</Heading
		>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>Your {authprovider.name} account is now connected to ShroudEdit. You can use it the next time
			you sign in.</Text
		>

		<Text class="text-muted text-base"
			>If you didn’t connect this account, contact us straight away at
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
