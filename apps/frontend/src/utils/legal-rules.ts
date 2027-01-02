import { defineMessages, type MessageDescriptor } from '@shroudedit/ui'

export type ContentRuleStatus = 'forbidden' | 'allowed' | 'required' | 'approval' | 'information'

interface ContentRule {
	status: ContentRuleStatus
	title: MessageDescriptor
	paragraphs: MessageDescriptor[]
}

interface ContentRuleSection {
	id: string
	title: MessageDescriptor
	expanded?: boolean
	rules: ContentRule[]
}

export const contentRuleMessages = defineMessages({
	pageTitle: { id: 'legal.rules.title', defaultMessage: 'Content Rules' },
	headline: { id: 'legal.rules.headline', defaultMessage: 'Clear rules. Fair content.' },
	introduction: {
		id: 'legal.rules.introduction',
		defaultMessage:
			'What you can publish on ShroudEdit and what you need to consider. For projects, files, Blueprints, modpacks, server listings, images, descriptions, comments and Wiki contributions.',
	},
	updated: { id: 'legal.rules.updated', defaultMessage: 'Last updated: January 2, 2027' },
	description: {
		id: 'legal.rules.description',
		defaultMessage: 'The rules for content shared through ShroudEdit and related services.',
	},
	legend: { id: 'legal.rules.legend', defaultMessage: 'What the rule icons mean' },
	forbidden: { id: 'legal.rules.status.forbidden', defaultMessage: 'Prohibited' },
	allowed: { id: 'legal.rules.status.allowed', defaultMessage: 'Allowed with conditions' },
	required: { id: 'legal.rules.status.required', defaultMessage: 'Required' },
	approval: { id: 'legal.rules.status.approval', defaultMessage: 'Prior approval required' },
	information: { id: 'legal.rules.status.information', defaultMessage: 'Information' },
	scope: {
		id: 'legal.rules.scope',
		defaultMessage:
			'These Content Rules form part of the <terms>Terms of Use</terms> and apply to all projects, files, Blueprints, modpacks, server listings, images, descriptions, comments and other material shared through the Service, including contributions to the ShroudForge Wiki (“Content”).',
	},
	projectScope: {
		id: 'legal.rules.project-scope',
		defaultMessage:
			'The content-type requirements apply to ShroudEdit project listings. The other rules apply to Content across the Service.',
	},
	report: {
		id: 'legal.rules.report',
		defaultMessage:
			'Want to report Content? Use the report button where available, or email <support>support@shroudedit.com</support> if there is no report button. Include the content URL. Copyright reports are handled under our <copyright>Copyright Policy</copyright>.',
	},
	safetyTitle: { id: 'legal.rules.safety.title', defaultMessage: 'Files & technical safety' },
	malwareTitle: { id: 'legal.rules.malware.title', defaultMessage: 'Malware & credential theft' },
	malwareBody: {
		id: 'legal.rules.malware.body',
		defaultMessage:
			'Content must not contain malware, ransomware, credential theft, destructive payloads, cryptominers or code designed to compromise a device, account, server or network.',
	},
	executableTitle: { id: 'legal.rules.executables.title', defaultMessage: 'No .exe uploads' },
	executableBody: {
		id: 'legal.rules.executables.body',
		defaultMessage:
			'Windows executable files (<code>.exe</code>) must not be uploaded or published on ShroudEdit, including when packaged inside an archive.',
	},
	remoteCodeTitle: {
		id: 'legal.rules.remote-code.title',
		defaultMessage: 'Undisclosed downloads & code execution',
	},
	remoteCodeBody: {
		id: 'legal.rules.remote-code.body',
		defaultMessage: 'Content must not download or execute undisclosed remote code or dependencies.',
	},
	dataTitle: {
		id: 'legal.rules.personal-data.title',
		defaultMessage: 'Undisclosed data collection',
	},
	dataBody: {
		id: 'legal.rules.personal-data.body',
		defaultMessage:
			'Content must not collect, transmit or expose personal data, files, identifiers or telemetry without clear prior disclosure and a lawful basis.',
	},
	abuseTitle: {
		id: 'legal.rules.security-controls.title',
		defaultMessage: 'Bypassing security & interfering with others',
	},
	abuseBody: {
		id: 'legal.rules.security-controls.body',
		defaultMessage:
			'Content must not circumvent Service security or moderation controls, manipulate ShroudEdit download accounting, or interfere with Enshrouded servers or other users without their informed permission.',
	},
	updatesTitle: { id: 'legal.rules.updates.title', defaultMessage: 'Automatic mod updates' },
	updatesBody: {
		id: 'legal.rules.updates.body',
		defaultMessage:
			'Mods must not automatically check for or install updates. Automatic updates are not considered essential to a mod’s functionality.',
	},
	networkTitle: { id: 'legal.rules.network.title', defaultMessage: 'External connections by mods' },
	networkBody: {
		id: 'legal.rules.network.body',
		defaultMessage:
			'A mod must not connect to external servers to download files or transmit information unless this is strictly necessary for its advertised core functionality and approved by ShroudEdit before publication. Any approved network activity must be prominently disclosed on the project page.',
	},
	networkReview: {
		id: 'legal.rules.network.review',
		defaultMessage:
			'Send review requests to <support>support@shroudedit.com</support>. Include the mod’s source code and a clear description of the network activity, data transmitted and files downloaded.',
	},
	disclosureTitle: {
		id: 'legal.rules.disclosure.title',
		defaultMessage: 'Explain permissions & external activity',
	},
	disclosureBody: {
		id: 'legal.rules.disclosure.body',
		defaultMessage:
			'Network access, telemetry, external executables and elevated permissions must be explained prominently on the project page. Disclosures must be accurate for every published version. Disclosure does not override the upload restrictions or approval requirements.',
	},
	typesTitle: { id: 'legal.rules.types.title', defaultMessage: 'What can be published?' },
	modsTitle: { id: 'legal.rules.mods.title', defaultMessage: 'Mods' },
	modsBody: {
		id: 'legal.rules.mods.body',
		defaultMessage:
			'Mods must identify their supported Enshrouded versions and loader, including Shroudtopia, ShroudForge, EML or Kiln where applicable. Any client or server requirements and configuration steps must be disclosed. The technical safety rules apply to every version.',
	},
	modManifestsTitle: {
		id: 'legal.rules.mod-manifests.title',
		defaultMessage: 'Mod packages & manifests',
	},
	modManifestsBody: {
		id: 'legal.rules.mod-manifests.body',
		defaultMessage:
			'EML and ShroudForge mods use <code>.zip</code> packages with exactly one <code>mod.json</code>. The manifest must match the selected loader’s schema. Its ID must match the project slug and its version must match the published version. An optional ShroudForge <code>extended.mod.json</code> must belong to the same mod and match its schema.',
	},
	shroudtopiaManifest: {
		id: 'legal.rules.mod-manifests.shroudtopia',
		defaultMessage:
			'Shroudtopia mods use <code>.zip</code> packages. A <code>mod.json</code> is optional. When present, it must contain an ID matching the project slug. This identity check does not impose the EML or ShroudForge manifest schema.',
	},
	kilnModsTitle: { id: 'legal.rules.kiln-mods.title', defaultMessage: 'Kiln mods' },
	kilnModsBody: {
		id: 'legal.rules.kiln-mods.body',
		defaultMessage:
			'Kiln mods use <code>.zip</code> or <code>.kiln</code> packages with exactly one <code>kiln.mod.json</code>. The manifest must match the supported Kiln schema. Its ID must match the project slug and its version must match the published version.',
	},
	blueprintsTitle: {
		id: 'legal.rules.blueprints.title',
		defaultMessage: 'ShroudForge Blueprints (.sfbp)',
	},
	blueprintsBody: {
		id: 'legal.rules.blueprints.body',
		defaultMessage:
			'New <code>.sfbp</code> uploads must be genuine <blueprint>Blueprints</blueprint> in JSON format 8 and match the supported Blueprint schema. Select ShroudForge, EML or Shroudtopia as applicable and exactly one supported game version. Published format version and dimensions must match the file.',
	},
	kilnBlueprintsTitle: {
		id: 'legal.rules.kiln-blueprints.title',
		defaultMessage: 'Kiln Blueprints (.kschem)',
	},
	kilnBlueprintsBody: {
		id: 'legal.rules.kiln-blueprints.body',
		defaultMessage:
			'Kiln <blueprint>Blueprints</blueprint> use <code>.kschem</code> format 1 with a valid schematic header and cell data. Select only Kiln and at least one supported game version. Published format version and dimensions must match the file.',
	},
	blueprintRightsTitle: {
		id: 'legal.rules.blueprint-rights.title',
		defaultMessage: 'Permission to share Blueprints',
	},
	blueprintRightsBody: {
		id: 'legal.rules.blueprint-rights.body',
		defaultMessage:
			'A <blueprint>Blueprint</blueprint> must not include a world or asset that the uploader is not permitted to redistribute. This applies to every supported Blueprint format.',
	},
	modpacksTitle: { id: 'legal.rules.modpacks.title', defaultMessage: 'Modpacks' },
	modpacksBody: {
		id: 'legal.rules.modpacks.body',
		defaultMessage:
			'Modpacks must respect the licences and redistribution permissions of included projects. Every required project or external file must be declared through the supported dependency and pack metadata mechanisms. Each modpack version contains exactly one package file. Publish a new version to change its files.',
	},
	sfpackTitle: { id: 'legal.rules.sfpack.title', defaultMessage: 'ShroudForge modpacks (.sfpack)' },
	sfpackBody: {
		id: 'legal.rules.sfpack.body',
		defaultMessage:
			'Use a <code>.sfpack</code> archive with a schema-valid <code>modpack.json</code> at its root and select ShroudForge Pack. The manifest ID, version and game versions must match the publication. Declare bundled mods, catalog references and external files. External references require an HTTPS URL and a SHA-512 checksum. Do not include undeclared archive contents.',
	},
	kilnpackTitle: {
		id: 'legal.rules.kilnpack.title',
		defaultMessage: 'Kiln modpacks (.kilnpack or .zip)',
	},
	kilnpackBody: {
		id: 'legal.rules.kilnpack.body',
		defaultMessage:
			'Select Kiln and provide a <code>.kilnpack</code> or <code>.zip</code> archive with a schema-valid <code>kiln-modpack.json</code> at its root. Formats 1, 2 and 3 are supported. The version and, where required by the format, the pack ID must match the publication. A server ID is not a pack ID.',
	},
	kilnpackContents: {
		id: 'legal.rules.kilnpack.contents',
		defaultMessage:
			'Declare bundled mods, linked mods and configuration overrides as required by the format. Paths, sizes and checksums must match the contents. Linked mods require format 3 and must not also contain bundled files. Do not include undeclared files or generated cooked assets in Kiln mod content.',
	},
	zipPacksTitle: {
		id: 'legal.rules.zip-packs.title',
		defaultMessage: 'Other supported ZIP modpacks',
	},
	zipPacksBody: {
		id: 'legal.rules.zip-packs.body',
		defaultMessage:
			'Other supported loader selections use a <code>.zip</code> package. Where no dedicated pack schema is available, only archive structure and limits are checked. Declare the required loaders, installation steps and dependencies accurately. An archive check does not mean that a manifest schema or runtime compatibility has been verified.',
	},
	archiveTitle: { id: 'legal.rules.archives.title', defaultMessage: 'Safe modpack archives' },
	archiveBody: {
		id: 'legal.rules.archives.body',
		defaultMessage:
			'A package file must not exceed 95 MiB. Modpack archive contents must remain within the supported limits, including 512 MiB when expanded. Do not include unsafe paths, duplicate entries or symbolic links. A successful format or schema check does not guarantee that a file is safe or compatible.',
	},
	serversTitle: { id: 'legal.rules.servers.title', defaultMessage: 'Server listings' },
	serversBody: {
		id: 'legal.rules.servers.body',
		defaultMessage:
			'Server listings must describe the actual server, access requirements and enabled communication features. Passwords published for guest, friend or visitor roles are visible to users and must not be reused for administrative access or other services. Listings must not conceal paywalls, misrepresent player counts or redirect users to unrelated services.',
	},
	loadersTitle: { id: 'legal.rules.loaders.title', defaultMessage: 'Uploading mod loaders' },
	loadersBody: {
		id: 'legal.rules.loaders.body',
		defaultMessage:
			'Mod loaders and similar software designed to load or run mods are not an uploadable content type and must not be uploaded or published on ShroudEdit. Mods may list an external loader, including EML, Shroudtopia or ShroudForge, as a requirement only if they identify the loader and its supported version.',
	},
	loaderReviewTitle: {
		id: 'legal.rules.loader-review.title',
		defaultMessage: 'Loaders with additional components',
	},
	loaderReviewBody: {
		id: 'legal.rules.loader-review.body',
		defaultMessage:
			'Loaders that load or update additional DLLs, files or frameworks must be reviewed by ShroudEdit before they may be listed as supported requirements. Send review requests to <support>support@shroudedit.com</support>. Include the loader’s source code, a list of the files and components it loads or updates, and details of any network access, downloads or update functionality.',
	},
	loaderReviewPurpose: {
		id: 'legal.rules.loader-review.purpose',
		defaultMessage:
			'This review is intended to make the additional files and components loaded or updated by a referenced loader identifiable.',
	},
	listingsTitle: {
		id: 'legal.rules.listings.title',
		defaultMessage: 'Clear & honest project listings',
	},
	listingDetailsTitle: {
		id: 'legal.rules.listing-details.title',
		defaultMessage: 'Explain what your project does',
	},
	listingDetailsBody: {
		id: 'legal.rules.listing-details.body',
		defaultMessage:
			'A project listing must clearly explain what the project does, how it is installed or used, what game and loader versions it supports and any important limitations or risks. Titles, summaries, categories, dependencies, licences and environment tags must be accurate and must not be used to manipulate search or impersonate another project.',
	},
	mediaTitle: {
		id: 'legal.rules.media.title',
		defaultMessage: 'Accurate images & readable descriptions',
	},
	mediaBody: {
		id: 'legal.rules.media.body',
		defaultMessage:
			'Images and videos must represent the actual project. Descriptions must remain readable without relying exclusively on images.',
	},
	dependenciesTitle: {
		id: 'legal.rules.dependencies.title',
		defaultMessage: 'Relevant links & declared dependencies',
	},
	dependenciesBody: {
		id: 'legal.rules.dependencies.body',
		defaultMessage:
			'External links must be relevant, safe and publicly accessible where required. Required dependencies must be declared for the affected versions. Material differences in purpose should be published as a separate project.',
	},
	harmTitle: { id: 'legal.rules.harm.title', defaultMessage: 'Illegal & harmful content' },
	illegalTitle: {
		id: 'legal.rules.illegal.title',
		defaultMessage: 'Unlawful activity & rights violations',
	},
	illegalBody: {
		id: 'legal.rules.illegal.body',
		defaultMessage:
			'Content must comply with applicable law. It must not promote, facilitate or contain unlawful activity or unlawful material, or infringe copyright, trademarks, privacy, personality rights, trade secrets or other rights.',
	},
	harassmentTitle: {
		id: 'legal.rules.harassment.title',
		defaultMessage: 'Threats, harassment & hate',
	},
	harassmentBody: {
		id: 'legal.rules.harassment.body',
		defaultMessage:
			'Content must not contain credible threats, targeted harassment, doxxing, incitement to violence or hateful content directed at protected groups.',
	},
	exploitationTitle: {
		id: 'legal.rules.exploitation.title',
		defaultMessage: 'Sexual exploitation & grooming',
	},
	exploitationBody: {
		id: 'legal.rules.exploitation.body',
		defaultMessage:
			'Content must not contain sexual exploitation, sexualised content involving minors or grooming behaviour.',
	},
	deceptionTitle: {
		id: 'legal.rules.deception.title',
		defaultMessage: 'Impersonation & deception',
	},
	deceptionBody: {
		id: 'legal.rules.deception.body',
		defaultMessage:
			'Content must not impersonate another person or falsely claim approval, authorship or affiliation. It must not deceive users about the nature, origin, safety or behaviour of a file or service.',
	},
	privacyTitle: {
		id: 'legal.rules.privacy.title',
		defaultMessage: 'Publishing private information',
	},
	privacyBody: {
		id: 'legal.rules.privacy.body',
		defaultMessage:
			'Content must not publish personal or confidential information without a lawful basis.',
	},
	rightsTitle: {
		id: 'legal.rules.rights.title',
		defaultMessage: 'Copyright, licences & reuploads',
	},
	permissionsTitle: {
		id: 'legal.rules.permissions.title',
		defaultMessage: 'Own the rights or obtain permission',
	},
	permissionsBody: {
		id: 'legal.rules.permissions.body',
		defaultMessage:
			'You must own or have all licences, rights and permissions needed to publish and distribute your Content. Third-party assets and code must be credited where required.',
	},
	reuploadsTitle: { id: 'legal.rules.reuploads.title', defaultMessage: 'Unauthorised reuploads' },
	reuploadsBody: {
		id: 'legal.rules.reuploads.body',
		defaultMessage:
			'Direct reuploads are prohibited unless authorised by the rightsholder or permitted by the applicable licence. Forks must comply with the original licence and clearly identify their source and changes.',
	},
	cheatsTitle: { id: 'legal.rules.cheats.title', defaultMessage: 'Cheats & abusive functionality' },
	unfairTitle: {
		id: 'legal.rules.unfair.title',
		defaultMessage: 'Unfair advantages & disrupting other players',
	},
	unfairBody: {
		id: 'legal.rules.unfair.body',
		defaultMessage:
			'Projects designed primarily to gain an undisclosed unfair advantage, evade server rules, interfere with other players or bypass access controls are not permitted.',
	},
	legitimateTitle: {
		id: 'legal.rules.legitimate.title',
		defaultMessage: 'Tools with legitimate purposes',
	},
	legitimateBody: {
		id: 'legal.rules.legitimate.body',
		defaultMessage:
			'Tools with legitimate administrative, accessibility, testing or single-player purposes must describe those purposes and include safeguards appropriate to their risk.',
	},
	aiTitle: { id: 'legal.rules.ai.title', defaultMessage: 'Generative AI' },
	aiDisclosureTitle: {
		id: 'legal.rules.ai-disclosure.title',
		defaultMessage: 'Disclose material AI use',
	},
	aiDisclosureBody: {
		id: 'legal.rules.ai-disclosure.body',
		defaultMessage:
			'Material use of generative AI in code, assets, descriptions or project functionality must be disclosed accurately. AI-assisted Content remains subject to the same requirements for rights, quality, safety and truthful attribution.',
	},
	aiSpamTitle: {
		id: 'legal.rules.ai-spam.title',
		defaultMessage: 'Mass-generated, deceptive or spam content',
	},
	aiSpamBody: {
		id: 'legal.rules.ai-spam.body',
		defaultMessage:
			'Content that is predominantly mass-generated, deceptive, infringing or published as spam may be rejected or removed.',
	},
	moderationTitle: { id: 'legal.rules.moderation.title', defaultMessage: 'Moderation & appeals' },
	enforcementTitle: {
		id: 'legal.rules.enforcement.title',
		defaultMessage: 'What happens when rules are broken?',
	},
	enforcementBody: {
		id: 'legal.rules.enforcement.body',
		defaultMessage:
			'Depending on severity and context, we may request changes, reject a submission, reduce visibility, remove files or Wiki edits, suspend distribution, restrict Wiki editing or restrict an account. We consider intent, harm, recurrence, cooperation and the reliability of available evidence.',
	},
	appealsTitle: { id: 'legal.rules.appeals.title', defaultMessage: 'Reasons & review' },
	appealsBody: {
		id: 'legal.rules.appeals.body',
		defaultMessage:
			'Where required by law, we provide reasons and an opportunity to request review. Appeals may be sent to <support>support@shroudedit.com</support>.',
	},
})

const m = contentRuleMessages

export const contentRuleSections: ContentRuleSection[] = [
	{
		id: 'technical-safety',
		title: m.safetyTitle,
		expanded: true,
		rules: [
			{ status: 'forbidden', title: m.malwareTitle, paragraphs: [m.malwareBody] },
			{ status: 'forbidden', title: m.executableTitle, paragraphs: [m.executableBody] },
			{ status: 'forbidden', title: m.remoteCodeTitle, paragraphs: [m.remoteCodeBody] },
			{ status: 'forbidden', title: m.dataTitle, paragraphs: [m.dataBody] },
			{ status: 'forbidden', title: m.abuseTitle, paragraphs: [m.abuseBody] },
			{ status: 'forbidden', title: m.updatesTitle, paragraphs: [m.updatesBody] },
			{ status: 'approval', title: m.networkTitle, paragraphs: [m.networkBody, m.networkReview] },
			{ status: 'required', title: m.disclosureTitle, paragraphs: [m.disclosureBody] },
		],
	},
	{
		id: 'content-types',
		title: m.typesTitle,
		expanded: true,
		rules: [
			{ status: 'allowed', title: m.modsTitle, paragraphs: [m.modsBody] },
			{
				status: 'required',
				title: m.modManifestsTitle,
				paragraphs: [m.modManifestsBody, m.shroudtopiaManifest],
			},
			{ status: 'allowed', title: m.kilnModsTitle, paragraphs: [m.kilnModsBody] },
			{ status: 'allowed', title: m.blueprintsTitle, paragraphs: [m.blueprintsBody] },
			{ status: 'allowed', title: m.kilnBlueprintsTitle, paragraphs: [m.kilnBlueprintsBody] },
			{ status: 'required', title: m.blueprintRightsTitle, paragraphs: [m.blueprintRightsBody] },
			{ status: 'allowed', title: m.modpacksTitle, paragraphs: [m.modpacksBody] },
			{ status: 'allowed', title: m.sfpackTitle, paragraphs: [m.sfpackBody] },
			{
				status: 'allowed',
				title: m.kilnpackTitle,
				paragraphs: [m.kilnpackBody, m.kilnpackContents],
			},
			{ status: 'allowed', title: m.zipPacksTitle, paragraphs: [m.zipPacksBody] },
			{ status: 'required', title: m.archiveTitle, paragraphs: [m.archiveBody] },
			{ status: 'allowed', title: m.serversTitle, paragraphs: [m.serversBody] },
			{ status: 'forbidden', title: m.loadersTitle, paragraphs: [m.loadersBody] },
			{
				status: 'approval',
				title: m.loaderReviewTitle,
				paragraphs: [m.loaderReviewBody, m.loaderReviewPurpose],
			},
		],
	},
	{
		id: 'project-description',
		title: m.listingsTitle,
		rules: [
			{ status: 'required', title: m.listingDetailsTitle, paragraphs: [m.listingDetailsBody] },
			{ status: 'required', title: m.mediaTitle, paragraphs: [m.mediaBody] },
			{ status: 'required', title: m.dependenciesTitle, paragraphs: [m.dependenciesBody] },
		],
	},
	{
		id: 'illegal-harmful-content',
		title: m.harmTitle,
		rules: [
			{ status: 'forbidden', title: m.illegalTitle, paragraphs: [m.illegalBody] },
			{ status: 'forbidden', title: m.harassmentTitle, paragraphs: [m.harassmentBody] },
			{ status: 'forbidden', title: m.exploitationTitle, paragraphs: [m.exploitationBody] },
			{ status: 'forbidden', title: m.deceptionTitle, paragraphs: [m.deceptionBody] },
			{ status: 'forbidden', title: m.privacyTitle, paragraphs: [m.privacyBody] },
		],
	},
	{
		id: 'copyright-reuploads',
		title: m.rightsTitle,
		rules: [
			{ status: 'required', title: m.permissionsTitle, paragraphs: [m.permissionsBody] },
			{ status: 'forbidden', title: m.reuploadsTitle, paragraphs: [m.reuploadsBody] },
		],
	},
	{
		id: 'cheats-abuse',
		title: m.cheatsTitle,
		rules: [
			{ status: 'forbidden', title: m.unfairTitle, paragraphs: [m.unfairBody] },
			{ status: 'allowed', title: m.legitimateTitle, paragraphs: [m.legitimateBody] },
		],
	},
	{
		id: 'generative-ai',
		title: m.aiTitle,
		rules: [
			{ status: 'required', title: m.aiDisclosureTitle, paragraphs: [m.aiDisclosureBody] },
			{ status: 'information', title: m.aiSpamTitle, paragraphs: [m.aiSpamBody] },
		],
	},
	{
		id: 'moderation',
		title: m.moderationTitle,
		rules: [
			{ status: 'information', title: m.enforcementTitle, paragraphs: [m.enforcementBody] },
			{ status: 'information', title: m.appealsTitle, paragraphs: [m.appealsBody] },
		],
	},
]
