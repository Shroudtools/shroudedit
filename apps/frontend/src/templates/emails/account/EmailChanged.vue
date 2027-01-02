<script setup lang="ts">
import { Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="Your ShroudEdit email address has changed">
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>Your ShroudEdit email address has changed</Heading
		>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>The email address on your ShroudEdit account has been changed to
			<b>{emailchanged.new_email}</b>.</Text
		>

		<Text class="text-muted text-base"
			>If you didn’t make this change, contact us immediately at
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>
			so we can help.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
