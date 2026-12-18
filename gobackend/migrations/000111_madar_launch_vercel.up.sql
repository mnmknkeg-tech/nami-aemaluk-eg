-- Point the madar app launch at the Vercel deployment, which already runs the
-- verification-lockout fix, while the Cloudflare worker still serves the old
-- bundle (a valid CLOUDFLARE_API_TOKEN was unavailable to redeploy it).
-- Revert to the Workers URL once the worker is redeployed (see the down).
UPDATE apps
SET launch_url = 'https://madar-app-psi.vercel.app/auth/sso',
    updated_at = CURRENT_TIMESTAMP
WHERE key = 'madar';
