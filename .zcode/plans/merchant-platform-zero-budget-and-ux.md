# Zero-budget rollout and UX rules

## Non-negotiable UX decisions

- No floating assistant bubble, global overlay, or always-on AI launcher.
- Capabilities appear only in their relevant screens:
  - Product actions inside Products (import, descriptions, image status, bulk cleanup).
  - Store design actions inside the existing Builder (read, edit draft, preview, request publish approval).
  - Order/customer actions inside their existing pages.
  - Connections and credentials inside Settings > Apps & Integrations.
  - Automation inside its own Automation page.
- The current storefront, product catalog, order system, and builder remain the source of truth. Never create a second shop/catalog/storefront.
- The existing Apps marketplace remains the installation/activation surface. MCP connections are configured in Settings > Apps & Integrations, not represented as a fake installable app.
- Keep legacy AI pages and local-only unpublished files untouched. Reuse only after explicit review; do not enable hidden AI routes as a side effect.

## Zero-budget product mode

### Available without our own paid model API
- MCP server and REST endpoints: expose deterministic business tools; the merchant connects from a third-party AI chat that they already have access to. The external AI provider's subscription/usage is the merchant's responsibility, not our platform's API bill.
- Store/catalog read tools, CSV/Excel parsing where supported by existing libraries, product validation, duplicate detection, missing-field reports, inventory checks, order lookup, and existing builder preview/save can be deterministic.
- Templates, rule-based product descriptions, CSV cleanup, SEO field checks, and workflow templates can start as free/basic functionality. Be transparent that generated copy without an LLM is template/rule-based.
- Use the user's existing image upload/media library; do not promise AI image generation until a provider or a genuinely free local model is available.
- In-dashboard operations must be explicit buttons in the relevant page. No floating assistant.

### External service costs and licensing
- No paid OpenAI/Anthropic API key is required for MCP tool execution itself. MCP is the connection protocol; the connected chat/model performs the reasoning under its own plan and limits.
- Meta WhatsApp/Messenger require official Meta app/business setup and may incur message/platform charges depending on message category, destination, and current Meta pricing. Keep this integration disabled until merchant credentials and compliance are ready.
- n8n Community can be self-hosted for free, but its Sustainable Use License does not permit a SaaS where external merchants configure/build their own workflows through our UI/API/MCP/AI agent. It can be used internally for workflows authored and operated by our team, where merchants only trigger them/receive outputs, subject to license terms. Do not build customer-facing workflow authoring on n8n Community; use a separately licensed option or build our own minimal native automation engine.
- Self-hosting still requires a machine/server, persistent storage, backups, HTTPS, monitoring, and operational time. Free software does not mean free production hosting.

## Suggested staged launch

1. Deliver scoped connections and safe MCP access for read-only catalog/site information.
2. Add contextual free tools in Products and Builder: inspect, validate, prepare drafts, preview, and require approval for writes/publishing.
3. Add CSV/Excel import and deterministic cleanup using existing catalog APIs.
4. Add basic native automation templates (order-created -> internal notification; low-stock -> dashboard alert) without exposing an n8n editor.
5. Add Meta channels only after merchant-owned credentials and opt-in/consent are configured.
6. Add optional model/image providers later, paid by platform only when revenue supports it or merchant BYOK is explicitly supported.

## Acceptance checks
- No floating assistant UI is introduced.
- No duplicate shop/catalog/storefront tables or services are introduced.
- External MCP connections are least-privilege, independently revocable, expiry/usage-aware, and auditable.
- A read-only credential cannot call write/publish tools.
- An expired, revoked, or over-limit credential is rejected.
- All write/publish operations use existing domain validation and approval gates.
