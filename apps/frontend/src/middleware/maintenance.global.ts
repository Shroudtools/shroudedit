export default defineNuxtRouteMiddleware((to) => {
	const isLegalPath = to.path === '/legal' || to.path.startsWith('/legal/')
	if (!useRuntimeConfig().public.maintenanceMode || to.path === '/maintenance' || isLegalPath)
		return

	const allowed = useState('maintenance-allowed', () => {
		if (import.meta.server) return useRequestEvent()?.context.maintenanceAllowed === true
		return false
	})
	const nuxtApp = useNuxtApp()
	if (import.meta.client && !(nuxtApp.isHydrating && nuxtApp.payload.serverRendered)) {
		return navigateTo(to.fullPath, { external: true, replace: true })
	}
	if (allowed.value) return

	return navigateTo('/maintenance', { replace: true })
})
