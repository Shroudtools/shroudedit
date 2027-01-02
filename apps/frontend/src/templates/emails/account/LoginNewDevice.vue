<script setup lang="ts">
import { Column, Heading, Img, Link as VLink, Row, Section, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail title="A new sign-in to your ShroudEdit account">
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>A new sign-in to your ShroudEdit account</Heading
		>

		<Text class="text-muted text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-muted text-base"
			>We noticed a sign-in to your ShroudEdit account from a new device or location.</Text
		>

		<Section class="bg-bg-super rounded-lg border border-divider pb-4 pl-4 pr-4 pt-4">
			<Row>
				<Column class="w-full">
					<Row class="mb-2 mt-0">
						<Column class="w-8">
							<Img
								width="20"
								height="20"
								alt="Location icon"
								src="https://cdn.shroudedit.com/email/earth.png"
							/>
						</Column>
						<Column>
							<Text class="m-0 text-sm font-semibold text-secondary">Approximate location</Text>
							<Text class="m-0 text-base">{newdevice.location}</Text>
						</Column>
					</Row>

					<Row class="mb-2">
						<Column class="w-8">
							<Img
								width="20"
								height="20"
								alt="IP address icon"
								src="https://cdn.shroudedit.com/email/monitor-smartphone.png"
							/>
						</Column>
						<Column>
							<Text class="m-0 text-sm font-semibold text-secondary">IP address</Text>
							<Text class="m-0 font-mono text-base">{newdevice.ip}</Text>
						</Column>
					</Row>

					<Row>
						<Column class="w-8">
							<Img
								width="20"
								height="20"
								alt="Time icon"
								src="https://cdn.shroudedit.com/email/clock.png"
							/>
						</Column>
						<Column>
							<Text class="m-0 text-sm font-semibold text-secondary">Time</Text>
							<Text class="m-0 text-base">{time.now}</Text>
						</Column>
					</Row>
				</Column>
			</Row>
		</Section>

		<Text class="text-muted text-base">If this was you, there’s nothing you need to do.</Text>

		<Text class="text-muted text-base"
			>If you don’t recognise this sign-in, change your password and review your account security
			settings. If you can’t access your account, contact
			<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
				>support@shroudedit.com</VLink
			>
			immediately.</Text
		>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
