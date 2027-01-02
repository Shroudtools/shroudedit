<script setup lang="ts">
import { Heading, Link as VLink, Section, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="An update to the tax on your subscription">
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>An update to the tax on your subscription</Heading
		>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>The tax amount for your {taxnotification.service} subscription is changing. Here’s the
			breakdown for your next {taxnotification.billing_interval} payment, due on
			<b>{taxnotification.due}</b>:</Text
		>

		<Section class="mb-4 mt-4">
			<table class="w-full border-collapse text-base">
				<thead>
					<tr>
						<th scope="col" class="border-b border-divider pb-2 text-left">Amount</th>
						<th scope="col" class="border-b border-divider pb-2 text-left">Current</th>
						<th scope="col" class="border-b border-divider pb-2 text-left">New</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<th scope="row" class="py-2 text-left">Before tax</th>
						<td class="py-2">{taxnotification.old_amount}</td>
						<td class="py-2">{taxnotification.new_amount}</td>
					</tr>
					<tr>
						<th scope="row" class="py-2 text-left">Tax</th>
						<td class="py-2">{taxnotification.old_tax_amount}</td>
						<td class="py-2">{taxnotification.new_tax_amount}</td>
					</tr>
					<tr>
						<th scope="row" class="py-2 text-left">Total</th>
						<td class="py-2 font-bold">{taxnotification.old_total_amount}</td>
						<td class="py-2 font-bold">{taxnotification.new_total_amount}</td>
					</tr>
				</tbody>
			</table>
		</Section>

		<Text class="text-muted text-base"
			>Your subscription price before tax stays the same. Only the tax amount is changing.</Text
		>

		<Text class="text-muted text-base"
			>If you’d like help understanding the update, contact us at
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
