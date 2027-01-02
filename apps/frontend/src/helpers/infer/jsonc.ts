export function parseJsonc(text: string): unknown {
	const characters = text.replace(/^\uFEFF/, '').split('')
	let quoted = false
	let escaped = false
	for (let index = 0; index < characters.length; index++) {
		const character = characters[index]
		if (quoted) {
			if (escaped) escaped = false
			else if (character === '\\') escaped = true
			else if (character === '"') quoted = false
			continue
		}
		if (character === '"') {
			quoted = true
			continue
		}
		if (character !== '/' || !['/', '*'].includes(characters[index + 1])) continue
		const block = characters[index + 1] === '*'
		characters[index++] = ' '
		characters[index] = ' '
		let closed = !block
		while (++index < characters.length) {
			if (block && characters[index] === '*' && characters[index + 1] === '/') {
				characters[index++] = ' '
				characters[index] = ' '
				closed = true
				break
			}
			if (!block && ['\r', '\n'].includes(characters[index])) break
			if (!['\r', '\n'].includes(characters[index])) characters[index] = ' '
		}
		if (!closed) throw new Error('Unterminated JSON comment.')
	}
	quoted = false
	escaped = false
	for (let index = 0; index < characters.length; index++) {
		const character = characters[index]
		if (quoted) {
			if (escaped) escaped = false
			else if (character === '\\') escaped = true
			else if (character === '"') quoted = false
			continue
		}
		if (character === '"') quoted = true
		if (character !== ',') continue
		let previous = index - 1
		let next = index + 1
		while (previous >= 0 && /[ \t\r\n]/.test(characters[previous])) previous--
		while (next < characters.length && /[ \t\r\n]/.test(characters[next])) next++
		if (
			previous >= 0 &&
			!['{', '[', ',', ':'].includes(characters[previous]) &&
			['}', ']'].includes(characters[next])
		)
			characters[index] = ' '
	}
	return JSON.parse(characters.join(''))
}
