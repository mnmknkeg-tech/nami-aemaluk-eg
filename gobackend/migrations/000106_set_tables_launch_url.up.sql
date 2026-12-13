-- Point the tables app at the deployed Tables (SooVoice) edge app so the
-- dashboard "فتح التطبيق" button works with the SSO handoff flow.
UPDATE apps
SET launch_url = 'https://soovoice-app.soovoice.workers.dev/',
    updated_at = CURRENT_TIMESTAMP
WHERE key = 'tables';
