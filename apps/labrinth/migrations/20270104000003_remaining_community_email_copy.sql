WITH
	email_copy(notification_type, subject_line, plaintext_fallback) AS (
		VALUES
			(
				'team_invite',
				'You’re invited to join {teaminvite.project.name}!',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'{teaminvite.inviter.name} has invited you to join {teaminvite.project.name} on ShroudEdit as {teaminvite.role.name}.',
					'Take a look at the invitation to get started. What you can manage depends on the permissions assigned to you.',
					'Turns out “just a small project” can become a team sport.',
					'Not expecting an invite? You can decline it from your notifications.',
					'View invitation: https://shroudedit.com/dashboard/notifications',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'organization_invite',
				'You’re invited to {organizationinvite.organization.name}!',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'{organizationinvite.inviter.name} has invited you to join {organizationinvite.organization.name} on ShroudEdit as {organizationinvite.role.name}.',
					'Your permissions determine which projects, members and settings you can manage.',
					'More people, more ideas. Someone’s definitely going to say “what if…”',
					'If this invitation wasn’t meant for you, you can decline it from your notifications.',
					'View invitation: https://shroudedit.com/dashboard/notifications',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'project_transferred',
				'{project.name} has a new owner',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Ownership of {project.name} has been transferred to {new_owner.name}.',
					'You can head over to the project page to view it.',
					'If this transfer doesn’t look right, contact us straight away at support@shroudedit.com.',
					'View project: https://shroudedit.com/project/{project.id}',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'project_status_neutral',
				'An update on {project.name}',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'The status of {project.name} has changed from {project.oldstatus} to {project.newstatus}.',
					'Check your moderation thread for any notes from our team. If something doesn’t look right or you have a question, reply there so we can work through it together.',
					'Open moderation thread: https://shroudedit.com/project/{project.id}/moderation',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'moderation_message_received',
				'We’ve left you a message about {project.name}',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'There’s a new message from our moderation team in your project’s moderation thread.',
					'Take a look when you can, and drop us a reply if we’ve asked you a question.',
					'Thanks for working with us. A little context from the person who made it can save a lot of guesswork.',
					'Read the message: https://shroudedit.com/project/{project.id}/moderation',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'report_submitted',
				'We’ve received your report about {report.title}',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Thanks for letting us know about {report.title}. Our moderation team will review your report against our Community Guidelines, Terms of Service and Copyright Policy.',
					'We’ll email you when the review is complete. If you have another useful detail to share, add it to your report thread so the team can see it.',
					'Thanks for looking out for fellow Enshrouded players.',
					'View your report: https://shroudedit.com/dashboard/report/{newreport.id}',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'report_status_updated',
				'There’s an update on your report',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Our moderation team has updated your report about {report.title}, submitted on {report.date}.',
					'Open your report thread to see what’s new. If you have anything else to add, you can reply there too.',
					'Thanks for taking the time to help keep the Enshrouded community welcoming.',
					'Read the update: https://shroudedit.com/dashboard/report/{report.id}',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'discord_role_creator_club',
				'20,000 downloads! Come join the Creator Club 🎉',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Your projects have passed 20,000 total downloads. That’s a lot of “I’ll just download one more thing.”',
					'We’d love to welcome you to ShroudEdit’s Creator Club on Discord. Meet other creators, swap ideas and share feedback with our team.',
					'Link your Discord account through ShroudEdit to get started.',
					'Thanks for giving the Enshrouded community more things to discover, build with and occasionally lose an entire weekend to.',
					'Join the Creator Club: {discord.link_url}',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'verify_email',
				'One quick click to confirm your email',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Please confirm your email address using the button below. The link is valid for 24 hours.',
					'One quick click, then back to the good stuff.',
					'If the button doesn’t work, copy the link below it into your browser.',
					'Confirm email address: {verifyemail.url}',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'reset_password',
				'Choose a new ShroudEdit password',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Use the button below to choose a new password for your ShroudEdit account. The link is valid for 24 hours.',
					'If you didn’t request a password reset, you can ignore this email.',
					'Reset password: {resetpassword.url}',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'auth_provider_added',
				'You can now sign in with {authprovider.name}',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Your {authprovider.name} account is now connected to ShroudEdit. You can use it the next time you sign in.',
					'If you didn’t connect this account, contact us straight away at support@shroudedit.com.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'auth_provider_removed',
				'{authprovider.name} has been disconnected',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Your {authprovider.name} account has been disconnected from ShroudEdit. You can no longer use it to sign in.',
					'You’ll need to use another sign-in method linked to your account.',
					'If you didn’t make this change, contact support@shroudedit.com right away.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'email_changed',
				'Your ShroudEdit email address has changed',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'The email address on your ShroudEdit account has been changed to {emailchanged.new_email}.',
					'If you didn’t make this change, contact us immediately at support@shroudedit.com so we can help.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'password_changed',
				'Your ShroudEdit password has changed',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Your ShroudEdit password has been updated. You can use your new password the next time you sign in.',
					'If you didn’t change it, contact support@shroudedit.com immediately.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'password_removed',
				'Password sign-in has been removed',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'The password on your ShroudEdit account has been removed. You’ll now need to sign in using a linked account.',
					'If you didn’t make this change, contact us immediately at support@shroudedit.com.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'two_factor_enabled',
				'Two-factor authentication is now on',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'You’ve enabled two-factor authentication for your ShroudEdit account. Keep your authenticator app handy when you sign in.',
					'An extra lock on the door. Nicely done.',
					'If you didn’t enable this, contact support@shroudedit.com immediately.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'two_factor_removed',
				'Two-factor authentication has been turned off',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Two-factor authentication has been disabled on your ShroudEdit account.',
					'If you made this change, this is your confirmation. If you didn’t, contact support@shroudedit.com immediately.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'pat_created',
				'A new access token was created',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'A new personal access token named {newpat.token_name} has been created for your ShroudEdit account.',
					'If you created it, this is your confirmation. If you didn’t, contact support@shroudedit.com immediately.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'payment_failed',
				'We couldn’t process your payment',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'We couldn’t collect {paymentfailed.amount} for {paymentfailed.service}.',
					'Please check your billing details to help keep your subscription running.',
					'If you need help sorting it out, reach us at support@shroudedit.com.',
					'Check billing details: {billing.url}',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'payout_available',
				'Your earnings are ready to withdraw 🎉',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'Your {payout.amount} in earnings from {payout.period} has been processed and is ready to withdraw.',
					'Thanks for sharing your creations with the Enshrouded community. Looks like all that tinkering paid off.',
					'View your earnings: https://shroudedit.com/dashboard/revenue',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'subscription_credited',
				'We’ve added time to your subscription',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'{credit.header_message}',
					'We’ve added {credit.days_formatted} to your {credit.subscription.type} subscription.',
					'Your next payment has moved from {credit.previous_due} to {credit.next_due}.',
					'Thanks for helping keep ShroudEdit going. We’re glad to have you with us.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			),
			(
				'tax_notification',
				'An update to the tax on your subscription',
				CONCAT_WS(
					CHR(10) || CHR(10),
					'Hi {user.name},',
					'The tax amount for your {taxnotification.service} subscription is changing. Here’s the breakdown for your next {taxnotification.billing_interval} payment, due on {taxnotification.due}:',
					'Current → New
Before tax: {taxnotification.old_amount} → {taxnotification.new_amount}
Tax: {taxnotification.old_tax_amount} → {taxnotification.new_tax_amount}
Total: {taxnotification.old_total_amount} → {taxnotification.new_total_amount}',
					'Your subscription price before tax stays the same. Only the tax amount is changing.',
					'If you’d like help understanding the update, contact us at support@shroudedit.com.',
					'See you in-game or on Discord (https://discord.gg/XM3TbqM5GB),' || CHR(
						10
					) || 'The ShroudEdit team',
					'Need a hand? We’re here at support@shroudedit.com.'
				)
			)
	)
UPDATE notifications_templates AS template
SET
	subject_line = email_copy.subject_line,
	plaintext_fallback = email_copy.plaintext_fallback
FROM email_copy
WHERE template.channel = 'email' AND template.notification_type = email_copy.notification_type;
