<script setup lang="ts">
import { Button, Heading, Link as VLink, Text } from '@vue-email/components'

import CommunityEmailFooter from '../shared/CommunityEmailFooter.vue'
import StyledEmail from '../shared/StyledEmail.vue'
</script>

<template>
	<StyledEmail
		title="We’ve received your report about {report.title}"
		:manual-links="[
			{ link: 'https://shroudedit.com/dashboard/report/{newreport.id}', label: 'View your report' },
		]"
	>
		<Heading as="h1" class="mb-2 text-2xl font-bold"
			>We’ve received your report about {report.title}</Heading
		>

		<Text class="text-base">Hi <span class="no-auto-link">{user.name}</span>,</Text>

		<Text class="text-base"
			>Thanks for letting us know about {report.title}. Our moderation team will review your report
			against our
			<VLink href="https://shroudedit.com/legal/rules" class="text-mail-brand underline"
				>Community Guidelines</VLink
			>,
			<VLink href="https://shroudedit.com/legal/terms" class="text-mail-brand underline"
				>Terms of Service</VLink
			>
			and
			<VLink href="https://shroudedit.com/legal/copyright" class="text-mail-brand underline"
				>Copyright Policy</VLink
			>.</Text
		>

		<Text class="text-base"
			>We’ll email you when the review is complete. If you have another useful detail to share, add
			it to your report thread so the team can see it.</Text
		>

		<Text class="text-base">Thanks for looking out for fellow Enshrouded players.</Text>

		<Button
			href="https://shroudedit.com/dashboard/report/{newreport.id}"
			target="_blank"
			class="text-accentContrast bg-mail-brand inline-block rounded-[12px] pb-3 pl-4 pr-4 pt-3 text-[14px] font-bold"
		>
			View your report
		</Button>

		<CommunityEmailFooter />
	</StyledEmail>
</template>
