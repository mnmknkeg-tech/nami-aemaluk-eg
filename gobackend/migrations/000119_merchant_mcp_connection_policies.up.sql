-- Extend existing merchant MCP credentials with per-connection policy.
-- Existing credentials retain only the builder permissions they already had;
-- new credentials can be provisioned with narrower scopes by the next API layer.
ALTER TABLE merchant_mcp_tokens
  ADD COLUMN IF NOT EXISTS scopes JSONB NOT NULL DEFAULT '["site.read","site.write","site.publish"]'::jsonb,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS max_requests BIGINT,
  ADD COLUMN IF NOT EXISTS request_count BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE merchant_mcp_tokens
  ADD CONSTRAINT merchant_mcp_tokens_max_requests_nonnegative
  CHECK (max_requests IS NULL OR max_requests >= 0);

ALTER TABLE merchant_mcp_tokens
  ADD CONSTRAINT merchant_mcp_tokens_request_count_nonnegative
  CHECK (request_count >= 0);

CREATE INDEX IF NOT EXISTS idx_merchant_mcp_tokens_active_expiry
  ON merchant_mcp_tokens (shop_id, expires_at)
  WHERE revoked_at IS NULL;
