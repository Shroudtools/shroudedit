<script setup lang="ts">
import { Button, Heading, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="You’re invited to join {teaminvite.project.name}!"
		:manual-links="[
			{ link: 'https://shroudedit.com/dashboard/notifications', label: 'View invitation' },
		]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>You’re invited to join {teaminvite.project.name}!</Heading
		>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			><b>{teaminvite.inviter.name}</b> has invited you to join <b>{teaminvite.project.name}</b> on
			ShroudEdit as <b>{teaminvite.role.name}</b>.</Text
		>

		<Text class="text-base"
			>Take a look at the invitation to get started. What you can manage depends on the permissions
			assigned to you.</Text
		>

		<Text class="text-base">Turns out “just a small project” can become a team sport.</Text>

		<Text class="text-base"
			>Not expecting an invite? You can decline it from your notifications.</Text
		>

		<Button
			href="https://shroudedit.com/dashboard/notifications"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			View invitation
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
