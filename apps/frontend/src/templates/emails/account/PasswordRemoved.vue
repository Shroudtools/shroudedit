<script setup lang="ts">
import { Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="Password sign-in has been removed">
		<Heading as="h1" class="mb-2 text-2xl font-bold">Password sign-in has been removed</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>The password on your ShroudEdit account has been removed. You’ll now need to sign in using a
			linked account.</Text
		>

		<Text class="text-muted text-base"
			>If you didn’t make this change, contact us immediately at
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
