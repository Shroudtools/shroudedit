pub(super) fn parse_jsonc(data: &[u8]) -> Result<serde_json::Value, String> {
	let mut bytes = data
		.strip_prefix(&[0xef, 0xbb, 0xbf])
		.unwrap_or(data)
		.to_vec();
	let (mut quoted, mut escaped) = (false, false);
	let mut index = 0;
	while index < bytes.len() {
		let byte = bytes[index];
		if quoted {
			if escaped {
				escaped = false;
			} else if byte == b'\\' {
				escaped = true;
			} else if byte == b'"' {
				quoted = false;
			}
		} else if byte == b'"' {
			quoted = true;
		} else if byte == b'/'
			&& matches!(bytes.get(index + 1), Some(b'/' | b'*'))
		{
			let block = bytes[index + 1] == b'*';
			bytes[index] = b' ';
			index += 1;
			bytes[index] = b' ';
			index += 1;
			let mut closed = !block;
			while index < bytes.len() {
				if block
					&& bytes[index] == b'*'
					&& bytes.get(index + 1) == Some(&b'/')
				{
					bytes[index] = b' ';
					index += 1;
					bytes[index] = b' ';
					closed = true;
					break;
				}
				if !block && matches!(bytes[index], b'\r' | b'\n') {
					break;
				}
				if !matches!(bytes[index], b'\r' | b'\n') {
					bytes[index] = b' ';
				}
				index += 1;
			}
			if !closed {
				return Err("unterminated JSON comment".into());
			}
		}
		index += 1;
	}
	(quoted, escaped) = (false, false);
	for index in 0..bytes.len() {
		let byte = bytes[index];
		if quoted {
			if escaped {
				escaped = false;
			} else if byte == b'\\' {
				escaped = true;
			} else if byte == b'"' {
				quoted = false;
			}
			continue;
		}
		if byte == b'"' {
			quoted = true;
		}
		if byte != b',' {
			continue;
		}
		let previous = bytes[..index]
			.iter()
			.rfind(|byte| !matches!(byte, b' ' | b'\t' | b'\r' | b'\n'));
		let next = bytes[index + 1..]
			.iter()
			.find(|byte| !matches!(byte, b' ' | b'\t' | b'\r' | b'\n'));
		if previous
			.is_some_and(|byte| !matches!(byte, b'{' | b'[' | b',' | b':'))
			&& matches!(next, Some(b'}' | b']'))
		{
			bytes[index] = b' ';
		}
	}
	serde_json::from_slice(&bytes).map_err(|error| error.to_string())
}
