export const loaderDisplayNames: Record<string, string> = {
	shroudforge: 'Shroudforge',
	eml: 'EML',
	kiln: 'Kiln',
	shroudtopia: 'Shroudtopia',
	sfpack: 'Shroudforge Pack',
}

export const formatLoaderLabel = (item: string) =>
	loaderDisplayNames[item] ?? item.charAt(0).toUpperCase() + item.slice(1)
