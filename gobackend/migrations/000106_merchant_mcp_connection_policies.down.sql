DROP INDEX IF EXISTS idx_merchant_mcp_tokens_active_expiry;
ALTER TABLE merchant_mcp_tokens
  DROP CONSTRAINT IF EXISTS merchant_mcp_tokens_request_count_nonnegative,
  DROP CONSTRAINT IF EXISTS merchant_mcp_tokens_max_requests_nonnegative,
  DROP COLUMN IF EXISTS updated_at,
  DROP COLUMN IF EXISTS request_count,
  DROP COLUMN IF EXISTS max_requests,
  DROP COLUMN IF EXISTS expires_at,
  DROP COLUMN IF EXISTS scopes;
