export default {
	async fetch(request) {
		const url = new URL('/maintenance', request.url)
		const headers = new Headers({ accept: 'text/html' })
		const language = request.headers.get('accept-language')
		if (language) headers.set('accept-language', language)

		return fetch(new Request(url, { headers }))
	},
}
