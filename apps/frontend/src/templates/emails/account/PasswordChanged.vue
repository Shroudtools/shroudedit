<script setup lang="ts">
import { Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="Your ShroudEdit password has changed">
		<Heading as="h1" class="mb-2 text-2xl font-bold">Your ShroudEdit password has changed</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>Your ShroudEdit password has been updated. You can use your new password the next time you
			sign in.</Text
		>

		<Text class="text-muted text-base"
			>If you didn’t change it, contact
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>
			immediately.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
