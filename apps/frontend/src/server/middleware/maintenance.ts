import { getRequestHeader, getRequestURL, sendRedirect, setResponseHeader } from 'h3'

import { readEnv } from '~/helpers/env'
import { isMaintenanceIpAllowed } from '~/server/utils/maintenance'

export default defineEventHandler(async (event) => {
	if (!useRuntimeConfig(event).public.maintenanceMode) return

	const url = getRequestURL(event)
	const isLegalPath = url.pathname === '/legal' || url.pathname.startsWith('/legal/')
	const isCdnDownload = url.hostname === 'cdn.shroudedit.com' && url.pathname.startsWith('/data/')
	const isEmailTemplate = url.pathname.startsWith('/_internal/templates/email/')
	if (isCdnDownload || isEmailTemplate || url.pathname.startsWith('/_nuxt/')) return

	setResponseHeader(event, 'Cache-Control', 'private, no-store')
	const clientIp = getRequestHeader(event, 'cf-connecting-ip') ?? ''
	const adminIps = (await readEnv('ADMIN_IPS')) ?? ''
	event.context.maintenanceAllowed = isMaintenanceIpAllowed(clientIp, adminIps)

	if (event.context.maintenanceAllowed || url.pathname === '/maintenance' || isLegalPath) return

	return sendRedirect(event, '/maintenance', 302)
})
