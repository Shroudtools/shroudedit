UPDATE loaders
SET icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m13 14-3-3"/><path d="m18 15 4-4"/><path d="m21.5 11.5-2.207-2.207A1 1 0 0 1 19 8.586V8a4 4 0 0 0-4-4h-.586a1 1 0 0 1-.707-.293l-1.086-1.086a1 1 0 1 0-3 3l1.086 1.086a1 1 0 0 1 .293.707v2.172a1 1 0 0 1-.293.707l-8.086 8.086a1 1 0 0 0 3 3.002l9.027-9.028a1.205 1.205 0 0 1 1.704 0L18.5 14.5"/></svg>'
WHERE loader IN ('shroudforge', 'sfpack');

UPDATE loaders
SET icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 2.5c.7 4.2-2 5.5-3.4 8.1-.7-1.4-1.1-2.7-.8-4.3-3.1 2.4-4.8 5-4.8 8.1A7.5 7.5 0 0 0 12 22a7.5 7.5 0 0 0 7.5-7.6c0-4.2-2.6-7.3-6-11.9Z"/><path d="M12.2 12.1c1.5 2.1 2.4 3.5 2.4 5.1A2.6 2.6 0 0 1 12 19.8a2.6 2.6 0 0 1-2.6-2.6c0-1.5.9-3.1 2.8-5.1Z" fill="currentColor" stroke="none"/></svg>'
WHERE loader = 'kiln';
