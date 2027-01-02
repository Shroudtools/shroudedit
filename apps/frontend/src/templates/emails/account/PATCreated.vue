<script setup lang="ts">
import { Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="A new access token was created">
		<Heading as="h1" class="mb-2 text-2xl font-bold">A new access token was created</Heading>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>A new personal access token named <b>{newpat.token_name}</b> has been created for your
			ShroudEdit account.</Text
		>

		<Text class="text-muted text-base"
			>If you created it, this is your confirmation. If you didn’t, contact
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>
			immediately.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
