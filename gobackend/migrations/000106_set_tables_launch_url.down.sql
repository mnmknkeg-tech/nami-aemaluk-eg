UPDATE apps
SET launch_url = NULL,
    updated_at = CURRENT_TIMESTAMP
WHERE key = 'tables';
