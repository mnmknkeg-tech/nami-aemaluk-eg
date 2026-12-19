# Merchant Platform — Repository Audit & Delivery Plan

Date: 2026-12-19
Base branch: main
Working branch: feature/merchant-platform-foundation

## Product boundary

This work extends the existing Nami Aemaluk merchant account, shop, catalog, storefront builder, orders, customers, analytics and app-installation system. It must not create a second store, product database, catalog, or storefront. All tools must operate on the authenticated merchant's existing shop and call the existing domain services/repositories.

The legacy AI pages are not the foundation of this platform. Keep them untouched unless a specific reusable component/service is proven useful. The new Merchant Platform has its own integration/tool/automation architecture.

## Findings from main

### Existing MCP

- `gobackend/internal/domains/shops/merchant_mcp.go` already implements a merchant MCP endpoint and token management.
- Migration `000103_merchant_mcp_tokens.up.sql` stores a SHA-256 token hash, hint, label, timestamps, and revocation state.
- The token is shop-scoped and shown once, which is a good starting point.
- Current implementation permits one active token per shop: creating a new token revokes all previous active tokens.
- Current MCP toolset contains five site-builder tools: `site_overview`, `get_site`, `save_site`, `publish_site`, and `list_versions`.
- Current token does not carry granular scopes, expiration, per-connection usage limits, or approval policy.
- Current `save_site` can publish immediately when `publish=true`; `publish_site` publishes directly. The token is therefore effectively an owner-level site credential, not a least-privilege integration credential.
- Current MCP transport is single-shot POST JSON-RPC; GET explicitly returns 405 and does not provide SSE streaming. Compatibility must be tested against actual clients before claiming universal MCP support.
- Existing management routes are `GET/POST/DELETE /api/v1/shops/me/mcp/token`; public MCP routes are `POST /api/v1/mcp` and `POST /api/v1/mcp/:token`.

### Existing store and business capabilities

- The current shop and builder configuration are persisted by the Go backend and are already used by the public storefront.
- Existing products, inventory, orders, customers, analytics, media and builder domains must be reused through server-side services.
- Existing external-app architecture is in place: app catalog, per-shop installation/activation, external SSO launch, and server-to-server endpoints. Migration `000105_external_apps.up.sql` establishes `kind` and `launch_url`; the external domain checks installation and activity before serving catalog/order operations.
- The dashboard already has a settings shell with an Apps tab and a store of installable apps. Extend this ecosystem rather than introducing an unrelated app installer.

### Existing AI surfaces

- The tracked dashboard contains AI routes for images, analysis, data analysis, page builder, design assistant, and automations.
- The AI route group is hidden behind `NEXT_PUBLIC_AI_ENABLED=true`; this must not be switched on as a side effect of the Merchant Platform work.
- The page-builder and design-assistant AI routes are currently placeholders.
- The automations screen requests `/ai/automations/shop/:shopId` and currently handles missing backend support as a feature-unavailable state; do not mistake the screen for a working automation engine.
- The business-site `/ai-chat` implementation documents that its response workspace is simulated with local timeouts and is not a live backend agent.
- User reports additional AI pages exist locally and are not published. Those unpushed local files are not available through this GitHub repository connection. Do not overwrite, delete, or integrate them blindly. The user can provide a local diff/archive when a direct comparison is needed.

## Target architecture

```
External AI client (MCP) / REST API / Nami dashboard
                     |
          Integration authentication
                     |
      Token + shop binding + scopes + limits
                     |
            Merchant Tool Registry
                     |
       Permission / approval / audit layer
                     |
       Existing Go domain services and data
       (store, products, media, orders, CRM,
             analytics, customers, etc.)
                     |
          Optional automation engine
             (n8n adapter)
                     |
     Official external channels (Meta APIs)
```

MCP and REST must invoke the same tool registry and authorization pipeline. Never implement business logic twice for separate transports.

## Security requirements

1. Tenant isolation is derived from the verified credential; never accept a caller-supplied shop ID as authority.
2. Use multiple named, independently revocable connection credentials instead of one shared owner key.
3. Store only a cryptographic hash of high-entropy raw tokens; show raw credentials once.
4. Give each credential explicit scopes, expiry, rate/usage limits and last-used metadata.
5. Default to least privilege. Reading is separate from writing; publish, delete, sending customer messages, changing order state, and enabling automations require explicit scopes and/or merchant approval.
6. Never let a model directly publish or perform irreversible actions by default. Support preview/draft/approval/commit.
7. Audit actor, connection, tool, shop, resource, decision, outcome, idempotency key and timestamp without logging raw tokens or unnecessary customer PII.
8. Validate every tool input server-side and reuse existing domain validation, stock, price, shop ownership and builder security checks.
9. Add idempotency and bounded retries for writes and automation triggers.
10. External provider secrets are encrypted and never returned to the browser or MCP client.

## Delivery sequence

### Phase 0 — audit and contracts
- Complete route, data-model and service audit.
- Record current behavior and compatibility constraints.
- Preserve the existing store and existing app installation system.

### Phase 1 — integration foundation
- Named connections and scoped credentials.
- Scopes, expiry, revocation, last-used and usage metadata.
- Approval records and immutable audit events.
- Merchant UI for connections and permission selection.
- Keep existing legacy MCP credentials working during migration; provide a safe migration path rather than silently invalidating them.

### Phase 2 — shared Merchant Tool Engine
- Registry with schemas, validation, authorization, approval mode and audit policy.
- First tools: shop overview, catalog read/search, product create/update, inventory read/update, media attach, builder read/preview/save.
- Reuse existing Go domains and the current storefront builder.
- Publishing remains a separate explicit action.

### Phase 3 — MCP and REST
- Upgrade MCP compatibility and expose tools from the shared registry.
- REST endpoints use the same authorization and dispatch layer.
- Publish a connection guide and test with at least two real MCP clients and a REST client.
- Never claim support for every chat; only clients that support the chosen transport/auth method can connect directly.

### Phase 4 — in-dashboard tools catalog
- Extend the current Apps tab/app catalog model.
- Distinguish internal capabilities, external connected apps, and automation templates.
- Installation/activation must not create duplicate store data.

### Phase 5 — AI content capabilities
- Product copy and SEO suggestions.
- Image generation/editing through a configured provider.
- Excel import analysis and product cleanup.
- Preview before writing to the merchant's existing catalog or builder.

### Phase 6 — automation
- Merchant-facing visual automation builder and run history.
- Start with native event/trigger contracts; integrate n8n behind an adapter rather than exposing its raw technical UI.
- Support test/dry-run, pause, retry, failure logs, rate limits and per-shop isolation.

### Phase 7 — WhatsApp and Messenger
- Official Meta integrations only, with business ownership/authorization, webhook verification, approved templates where required, opt-in/consent and delivery status.
- Keep channel credentials encrypted and separate from MCP tokens.

## External dependencies to provision only when needed

- AI model provider: API account/key, selected model, spending limits and data-retention policy.
- Image provider: API account/key and cost/quota limits if the chosen model does not cover image generation.
- Meta WhatsApp/Messenger: Meta developer app, business portfolio, WhatsApp Business Account/phone number as applicable, app review/permissions, webhook URL and verify token. Production messaging may require business verification and template approval.
- n8n: a reachable deployment with HTTPS, persistent storage, encryption key, queue/worker capacity and per-merchant execution isolation. A low-cost/self-hosted deployment is possible but still needs a stable host and operational monitoring.
- Public backend URL with HTTPS for MCP/REST and webhooks.
- Existing database, Redis and media storage remain the platform's dependencies; no second shop database is needed.

Do not commit any provider secret, Meta token, n8n key, or production credential to Git.

## Acceptance criteria for the first end-to-end milestone

A merchant creates a named connection, selects read-only product permissions, copies a one-time credential, connects a compatible MCP client, asks it to list products, and receives only products belonging to that merchant. A second credential with no product scope must be denied. Revocation must invalidate the first credential immediately. All attempts must be auditable, with no raw secret in logs.
