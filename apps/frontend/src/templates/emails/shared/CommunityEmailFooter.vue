<script setup lang="ts">
import { Link as VLink, Text } from '@vue-email/components'
</script>

<template>
	<Text class="text-base">
		See you in-game or on
		<VLink href="https://discord.gg/XM3TbqM5GB" target="_blank" class="text-mail-brand underline"
			>Discord</VLink
		>,<br />The ShroudEdit team
	</Text>

	<Text class="text-base">
		Need a hand? We’re here at
		<VLink href="mailto:support@shroudedit.com" class="text-mail-brand underline"
			>support@shroudedit.com</VLink
		>.
	</Text>
</template>
