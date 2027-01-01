function parseIpAddress(value) {
	if (value.includes(':') && value.includes('.')) {
		const separator = value.lastIndexOf(':')
		const ipv4Parts = value.slice(separator + 1).split('.').map(Number)
		if (ipv4Parts.length !== 4) return null
		const upper = ((ipv4Parts[0] << 8) | ipv4Parts[1]).toString(16)
		const lower = ((ipv4Parts[2] << 8) | ipv4Parts[3]).toString(16)
		value = `${value.slice(0, separator)}:${upper}:${lower}`
	}

	if (value.includes(':')) {
		const [left, right = ''] = value.toLowerCase().split('::')
		const leftParts = left ? left.split(':') : []
		const rightParts = right ? right.split(':') : []
		const zeroCount = value.includes('::') ? 8 - leftParts.length - rightParts.length : 0
		const parts = [...leftParts, ...Array(zeroCount).fill('0'), ...rightParts]
		if (parts.length !== 8) return null
		return {
			bits: 128,
			value: parts.reduce((result, part) => (result << 16n) | BigInt(`0x${part || '0'}`), 0n),
		}
	}

	const parts = value.split('.')
	if (parts.length !== 4) return null
	return {
		bits: 32,
		value: parts.reduce((result, part) => (result << 8n) | BigInt(Number(part)), 0n),
	}
}

function matchesNetwork(clientIp, allowedIp) {
	const [networkIp, prefixLength] = allowedIp.split('/')
	const client = parseIpAddress(clientIp)
	const network = parseIpAddress(networkIp)
	if (!client || !network || client.bits !== network.bits) return false
	if (!prefixLength) return client.value === network.value

	const prefix = Number(prefixLength)
	if (prefix < 0 || prefix > client.bits) return false
	const hostBits = BigInt(client.bits - prefix)
	const mask = hostBits === BigInt(client.bits) ? 0n : ((1n << BigInt(client.bits)) - 1n) ^ ((1n << hostBits) - 1n)
	return (client.value & mask) === (network.value & mask)
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url)
		const clientIp = request.headers.get('cf-connecting-ip') ?? ''
		const adminIps = (env.ADMIN_IPS ?? '').split(',').filter(Boolean)
		const isAdmin = adminIps.some((allowedIp) => matchesNetwork(clientIp, allowedIp))

		if (isAdmin || url.pathname === '/maintenance' || url.pathname.startsWith('/_nuxt/')) {
			return fetch(request)
		}

		const maintenanceUrl = new URL('/maintenance', request.url)
		const headers = new Headers({ accept: 'text/html' })
		const language = request.headers.get('accept-language')
		if (language) headers.set('accept-language', language)
		return fetch(new Request(maintenanceUrl, { headers }))
	},
}
