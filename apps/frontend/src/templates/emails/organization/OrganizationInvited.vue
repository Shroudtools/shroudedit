<script setup lang="ts">
import { Button, Heading, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="You’re invited to {organizationinvite.organization.name}!"
		:manual-links="[
			{ link: 'https://shroudedit.com/dashboard/notifications', label: 'View invitation' },
		]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>You’re invited to {organizationinvite.organization.name}!</Heading
		>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			><b>{organizationinvite.inviter.name}</b> has invited you to join
			<b>{organizationinvite.organization.name}</b> on ShroudEdit as
			<b>{organizationinvite.role.name}</b>.</Text
		>

		<Text class="text-base"
			>Your permissions determine which projects, members and settings you can manage.</Text
		>

		<Text class="text-base"
			>More people, more ideas. Someone’s definitely going to say “what if…”</Text
		>

		<Text class="text-base"
			>If this invitation wasn’t meant for you, you can decline it from your notifications.</Text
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
