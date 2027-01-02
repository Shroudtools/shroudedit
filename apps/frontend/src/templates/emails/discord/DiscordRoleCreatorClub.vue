<script setup lang="ts">
import { Button, Heading, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="20,000 downloads! Come join the Creator Club 🎉"
		:manual-links="[{ link: '{discord.link_url}', label: 'Join the Creator Club' }]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>20,000 downloads! Come join the Creator Club 🎉</Heading
		>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			>Your projects have passed 20,000 total downloads. That’s a lot of “I’ll just download one
			more thing.”</Text
		>

		<Text class="text-base"
			>We’d love to welcome you to ShroudEdit’s Creator Club on Discord. Meet other creators, swap
			ideas and share feedback with our team.</Text
		>

		<Text class="text-base">Link your Discord account through ShroudEdit to get started.</Text>

		<Text class="text-base"
			>Thanks for giving the Enshrouded community more things to discover, build with and
			occasionally lose an entire weekend to.</Text
		>

		<Button
			href="{discord.link_url}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			Join the Creator Club
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
