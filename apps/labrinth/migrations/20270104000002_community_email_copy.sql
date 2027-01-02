UPDATE notifications_templates
SET
	subject_line = '{virustotal.subject}',
	plaintext_fallback = CONCAT(
		'Hi {user.name},',
		CHR(10),
		CHR(10),
		'{virustotal.message}',
		CHR(10),
		CHR(10),
		'{virustotal.details}',
		CHR(10),
		CHR(10),
		'{virustotal.action_label}: {virustotal.action_url}',
		CHR(10),
		CHR(10),
		'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),',
		CHR(10),
		'The ShroudEdit team',
		CHR(10),
		CHR(10),
		'Need a hand? We’re here at support@shroudedit.com.'
	)
WHERE channel = 'email' AND notification_type = 'virustotal_status_updated';

UPDATE notifications_templates
SET
	subject_line = 'A quick question about {project.name}',
	plaintext_fallback = CONCAT(
		'Hi {user.name},',
		CHR(10),
		CHR(10),
		'We’re reviewing version {version.name} and need a little help from you before we can continue.',
		CHR(10),
		CHR(10),
		'We’ve left a question in your moderation thread. Take a look and drop us a reply there so we can keep things moving.',
		CHR(10),
		CHR(10),
		'Thanks! You know your creation best, and a little context can go a long way.',
		CHR(10),
		CHR(10),
		'Reply to the team: https://shroudedit.com/project/{project.id}/moderation',
		CHR(10),
		CHR(10),
		'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),',
		CHR(10),
		'The ShroudEdit team',
		CHR(10),
		CHR(10),
		'Need a hand? We’re here at support@shroudedit.com.'
	)
WHERE channel = 'email' AND notification_type = 'moderation_information_requested';

UPDATE notifications_templates
SET
	subject_line = '{project.name} is approved! 🎉',
	plaintext_fallback = CONCAT(
		'Hi {user.name},',
		CHR(10),
		CHR(10),
		'Your project, {project.name}, has been approved by our moderation team!',
		CHR(10),
		CHR(10),
		'Thanks for sharing your creation with the Enshrouded community. We’re excited to see what everyone does with it.',
		CHR(10),
		CHR(10),
		'Go enjoy the moment. And if “just one more tiny improvement” turns into another evening of tinkering… you’re in good company.',
		CHR(10),
		CHR(10),
		'Back to your project: https://shroudedit.com/project/{project.id}',
		CHR(10),
		CHR(10),
		'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),',
		CHR(10),
		'The ShroudEdit team',
		CHR(10),
		CHR(10),
		'Need a hand? We’re here at support@shroudedit.com.'
	)
WHERE channel = 'email' AND notification_type = 'project_status_approved';
