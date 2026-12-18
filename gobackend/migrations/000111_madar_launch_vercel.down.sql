-- Restore madar's launch to the Cloudflare Workers deployment (the canonical
-- URL) after the worker has been redeployed with the verification fix.
UPDATE apps
SET launch_url = 'https://madar-app.mnmknk-eg.workers.dev/auth/sso',
    updated_at = CURRENT_TIMESTAMP
WHERE key = 'madar';
