package shops

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/errors"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"go.uber.org/zap"
)

// ---------------------------------------------------------------------------
// Editing modes and capability policy
// ---------------------------------------------------------------------------

// EditingMode is the editor mode a user is operating in. Modes are NOT
// authorization boundaries by themselves — the backend enforces restrictions
// regardless of the mode claimed by the client.
type EditingMode string

const (
	ModeVisual   EditingMode = "visual"
	ModeHTMLOnly EditingMode = "html_only"
	ModeCSSOnly  EditingMode = "css_only"
	ModeFullCode EditingMode = "full_code"
)

// CapabilityPolicy defines what each mode is allowed to send to the backend.
// The server validates the payload against the mode before persisting.
type CapabilityPolicy struct {
	AllowCustomJS    bool
	AllowCustomCSS   bool
	AllowRawHTML     bool
	AllowIframe      bool
	AllowExternalURL bool
	AllowDataURI     bool
	MaxHTMLSize      int
	MaxCSSSize       int
	MaxJSSize        int
}

// ModePolicies returns the capability policy for each editing mode.
func ModePolicies() map[EditingMode]*CapabilityPolicy {
	return map[EditingMode]*CapabilityPolicy{
		ModeVisual: {
			AllowCustomJS:    false,
			AllowCustomCSS:   true,
			AllowRawHTML:     false,
			AllowIframe:      false,
			AllowExternalURL: true,
			AllowDataURI:     false,
			MaxHTMLSize:      0,
			MaxCSSSize:       0,
			MaxJSSize:        0,
		},
		ModeHTMLOnly: {
			AllowCustomJS:    false,
			AllowCustomCSS:   false,
			AllowRawHTML:     true,
			AllowIframe:      false,
			AllowExternalURL: true,
			AllowDataURI:     false,
			MaxHTMLSize:      64 * 1024,
			MaxCSSSize:       0,
			MaxJSSize:        0,
		},
		ModeCSSOnly: {
			AllowCustomJS:    false,
			AllowCustomCSS:   true,
			AllowRawHTML:     false,
			AllowIframe:      false,
			AllowExternalURL: false,
			AllowDataURI:     false,
			MaxHTMLSize:      0,
			MaxCSSSize:       64 * 1024,
			MaxJSSize:        0,
		},
		ModeFullCode: {
			AllowCustomJS:    true,
			AllowCustomCSS:   true,
			AllowRawHTML:     true,
			AllowIframe:      true,
			AllowExternalURL: true,
			AllowDataURI:     true,
			MaxHTMLSize:      256 * 1024,
			MaxCSSSize:       64 * 1024,
			MaxJSSize:        64 * 1024,
		},
	}
}

var (
	scriptTagRe     = regexp.MustCompile(`(?is)<script\b[^>]*>.*?</script>`)
	eventHandlerRe  = regexp.MustCompile(`(?i)\bon(click|dblclick|mousedown|mouseup|mouseover|mouseout|mousemove|keydown|keyup|keypress|submit|change|focus|blur|load|error|abort|reset|resize|scroll|unload|beforeunload|contextmenu|drag|drop|cut|copy|paste|input|invalid|select|toggle|show|hide|animationstart|animationiteration|animationend|transitionend|wheel|touchstart|touchmove|touchend|touchcancel|pointerdown|pointerup|pointermove|pointerover|pointerout|pointerenter|pointerleave|gotpointercapture|lostpointercapture)\s*=`)
	javascriptURLRe = regexp.MustCompile(`(?i)javascript\s*:`)
	vbscriptURLRe   = regexp.MustCompile(`(?i)vbscript\s*:`)
	dataURLRe       = regexp.MustCompile(`(?i)data\s*:`)
	importCSSRe     = regexp.MustCompile(`(?is)@import\s+`)
	expressionRe    = regexp.MustCompile(`(?i)expression\s*\(`)
	urlInCSSRe      = regexp.MustCompile(`(?i)url\s*\(`)
)

func dangerousHTMLError(html string, mode EditingMode) error {
	policy, ok := ModePolicies()[mode]
	if !ok {
		return errors.Validation("invalid_mode", "unsupported editing mode")
	}
	if !policy.AllowRawHTML || !policy.AllowCustomJS {
		if scriptTagRe.MatchString(html) {
			return errors.Validation("script_tag_not_allowed", "script tags not allowed in this mode")
		}
		if eventHandlerRe.MatchString(html) {
			return errors.Validation("event_handler_not_allowed", "inline event handlers not allowed in this mode")
		}
		if javascriptURLRe.MatchString(html) {
			return errors.Validation("javascript_url_not_allowed", "javascript: URLs not allowed")
		}
		if vbscriptURLRe.MatchString(html) {
			return errors.Validation("vbscript_url_not_allowed", "vbscript: URLs not allowed")
		}
	}
	if !policy.AllowIframe && strings.Contains(strings.ToLower(html), "<iframe") {
		return errors.Validation("iframe_not_allowed", "iframe elements not allowed in this mode")
	}
	if !policy.AllowDataURI && dataURLRe.MatchString(html) {
		return errors.Validation("data_uri_not_allowed", "data: URLs not allowed")
	}
	if len(html) > policy.MaxHTMLSize && policy.MaxHTMLSize > 0 {
		return errors.Validation("html_too_large", fmt.Sprintf("HTML exceeds %d bytes", policy.MaxHTMLSize))
	}
	return nil
}

func dangerousCSSError(css string, mode EditingMode) error {
	policy, ok := ModePolicies()[mode]
	if !ok {
		return errors.Validation("invalid_mode", "unsupported editing mode")
	}
	if !policy.AllowCustomCSS {
		return errors.Validation("css_not_allowed", "CSS editing not allowed in this mode")
	}
	if importCSSRe.MatchString(css) {
		return errors.Validation("css_import_not_allowed", "@import not allowed for security")
	}
	if expressionRe.MatchString(css) {
		return errors.Validation("css_expression_not_allowed", "CSS expression() not allowed")
	}
	if !policy.AllowExternalURL && urlInCSSRe.MatchString(css) {
		return errors.Validation("css_url_not_allowed", "CSS url() external resources not allowed in this mode")
	}
	if len(css) > policy.MaxCSSSize && policy.MaxCSSSize > 0 {
		return errors.Validation("css_too_large", fmt.Sprintf("CSS exceeds %d bytes", policy.MaxCSSSize))
	}
	return nil
}

func dangerousJSError(js string, mode EditingMode) error {
	policy, ok := ModePolicies()[mode]
	if !ok {
		return errors.Validation("invalid_mode", "unsupported editing mode")
	}
	if !policy.AllowCustomJS {
		if scriptTagRe.MatchString(js) {
			return errors.Validation("script_not_allowed", "JavaScript not allowed in this mode")
		}
		if eventHandlerRe.MatchString(js) {
			return errors.Validation("event_handler_not_allowed", "event handlers not allowed in this mode")
		}
	}
	dangerousPatterns := []struct {
		re   *regexp.Regexp
		code string
		msg  string
	}{
		{regexp.MustCompile(`(?i)\bparent\s*\.`), "parent_access", "parent window access not allowed"},
		{regexp.MustCompile(`(?i)\btop\s*\.`), "top_access", "top window access not allowed"},
		{regexp.MustCompile(`(?i)\bopener\s*\.`), "opener_access", "opener access not allowed"},
		{regexp.MustCompile(`(?i)\bfetch\s*\(|XMLHttpRequest|ActiveXObject`), "network_access", "network requests not allowed outside preview sandbox"},
		{regexp.MustCompile(`(?i)\blocalStorage|sessionStorage`), "storage_access", "storage access not allowed"},
		{regexp.MustCompile(`(?i)\bdocument\.cookie`), "cookie_access", "cookie access not allowed"},
		{regexp.MustCompile(`(?i)\beval\s*\(|Function\s*\(|setTimeout\s*\(.*["']|setInterval\s*\(.*["']`), "code_injection", "dynamic code execution not allowed"},
	}
	for _, p := range dangerousPatterns {
		if p.re.MatchString(js) {
			return errors.Validation(p.code, p.msg)
		}
	}
	if len(js) > policy.MaxJSSize && policy.MaxJSSize > 0 {
		return errors.Validation("js_too_large", fmt.Sprintf("JS exceeds %d bytes", policy.MaxJSSize))
	}
	return nil
}

func configChecksum(config []byte) string {
	sum := sha256.Sum256(config)
	return hex.EncodeToString(sum[:])
}

// draftVersionMatches intentionally requires exact equality, including zero;
// missing/legacy client tokens must not bypass stale-write protection.
func draftVersionMatches(serverVersion, clientVersion int64) bool {
	return serverVersion == clientVersion
}

// rejectStaleReplay blocks draft saves whose content is byte-identical to an
// older version while differing from the current draft — the signature of a
// stale editor replaying old state with a fresh version stamp. A legitimate
// unchanged save matches the CURRENT draft (not an older version) and passes.
func rejectStaleReplay(ctx context.Context, tx pgx.Tx, shopID string, currentVersion int64, checksum string) error {
	rows, err := tx.Query(ctx,
		`SELECT version_number FROM builder_versions
		 WHERE shop_id = $1 AND version_number < $2 AND checksum = $3
		 ORDER BY version_number DESC LIMIT 1`,
		shopID, currentVersion, checksum)
	if err != nil {
		return err
	}
	defer rows.Close()
	var olderVersion int64
	found := false
	for rows.Next() {
		if err := rows.Scan(&olderVersion); err != nil {
			return err
		}
		found = true
	}
	if err := rows.Err(); err != nil {
		return err
	}
	if found {
		return errors.Conflict("stale_replay_rejected",
			fmt.Sprintf("النسخة المرسلة مطابقة لإصدار أقدم (%d) والمسودة الحالية أحدث منها — المحرر يحمل نسخة قديمة؛ حدّث صفحة المحرر ثم أعد التطبيق.", olderVersion))
	}
	return nil
}


// ---------------------------------------------------------------------------
// builder_config merge — onboarding data protection
//
// shops.builder_config is one column carrying TWO payloads: the onboarding
// module config ({enabledModules, specialties, moduleFeatures} written at
// signup) and the builder config ({activityType, website} written on every
// editor save). The dashboard only ever sends the builder shape, so a
// wholesale replace silently wiped the merchant's onboarding selections.
// Merge instead: carry forward any module-config keys the payload omits.
// ---------------------------------------------------------------------------
func mergeBuilderConfig(newJSON []byte, previousJSON []byte) []byte {
	if len(previousJSON) == 0 {
		return newJSON
	}
	var previous map[string]json.RawMessage
	if err := json.Unmarshal(previousJSON, &previous); err != nil || len(previous) == 0 {
		return newJSON
	}
	var next map[string]json.RawMessage
	if err := json.Unmarshal(newJSON, &next); err != nil || len(next) == 0 {
		return newJSON
	}
	preserved := 0
	for _, key := range []string{"enabledModules", "specialties", "moduleFeatures"} {
		if _, exists := next[key]; exists {
			continue
		}
		raw, ok := previous[key]
		if !ok || len(raw) == 0 || string(raw) == "null" {
			continue
		}
		next[key] = raw
		preserved++
	}
	if preserved == 0 {
		return newJSON
	}
	merged, err := json.Marshal(next)
	if err != nil {
		return newJSON
	}
	return merged
}

func (s *BuilderService) SaveDraftVersion(
	ctx context.Context,
	shopID string,
	mode EditingMode,
	config *BuilderConfig,
	clientVersion int64,
) (*BuilderConfig, int64, string, error) {
	tx, err := s.repo.pool.Begin(ctx)
	if err != nil {
		return nil, 0, "", err
	}
	defer tx.Rollback(ctx)
	var lockedShopID string
	var oldConfigRaw []byte
	err = tx.QueryRow(ctx, `SELECT id, builder_config FROM shops WHERE id = $1 FOR UPDATE`, shopID).Scan(&lockedShopID, &oldConfigRaw)
	if err == pgx.ErrNoRows {
		return nil, 0, "", errors.NotFound("shop_not_found", "المتجر غير موجود")
	}
	if err != nil {
		return nil, 0, "", err
	}
	// The previously stored components and page-level code power the
	// round-trip passthrough in validateWebsiteTreeByMode: legacy content
	// keeps saving, new content must satisfy the current mode's policy.
	var oldComponents map[string]any
	var oldPageCode map[string][2]string
	if len(oldConfigRaw) > 0 {
		var oldConfig map[string]any
		if json.Unmarshal(oldConfigRaw, &oldConfig) == nil {
			if oldWebsite, ok := oldConfig["website"].(map[string]any); ok {
				oldComponents, _ = oldWebsite["components"].(map[string]any)
				oldPageCode = oldPageCodeMap(oldWebsite["pages"])
			}
		}
	}
	if config.Website != nil {
		if err := validateWebsiteTreeByMode(config.Website, mode, oldComponents, oldPageCode); err != nil {
			return nil, 0, "", err
		}
	}
	configJSON, err := json.Marshal(config)
	if err != nil {
		return nil, 0, "", errors.Internal("marshal_failed", err)
	}
	configJSON = mergeBuilderConfig(configJSON, oldConfigRaw)
	checksum := configChecksum(configJSON)
	var currentVersion int64
	err = tx.QueryRow(ctx, `SELECT COALESCE(MAX(version_number), 0) FROM builder_versions WHERE shop_id = $1`, shopID).Scan(&currentVersion)
	if err != nil {
		return nil, 0, "", err
	}
	if !draftVersionMatches(currentVersion, clientVersion) {
		return nil, currentVersion, checksum, errors.Conflict("version_conflict",
			fmt.Sprintf("المسودة الحالية إصدارها (%d)، بينما يستند التعديل إلى الإصدار (%d).", currentVersion, clientVersion))
	}
	// Defense in depth: a client that lost track of the server state (a stale
	// editor tab re-syncing only the version number) can submit a byte-identical
	// copy of an OLDER version stamped with the current version number. That
	// silently reverts newer work (MCP edits, another device). Reject it.
	if err := rejectStaleReplay(ctx, tx, shopID, currentVersion, checksum); err != nil {
		return nil, currentVersion, checksum, err
	}
	newVersion := currentVersion + 1
	versionID := uuid.New()
	_, err = tx.Exec(ctx, `INSERT INTO builder_versions
		(id, shop_id, version_number, version_kind, label, description, author_id, author_role, config, checksum, created_at)
		VALUES ($1, $2, $3, 'draft', $4, $5, $6, $7, $8, $9, NOW())`,
		versionID, shopID, newVersion, "حفظ تلقائي", "مسودة محفوظة من المحرر", nil, nil, configJSON, checksum)
	if err != nil {
		s.logger.Error("Failed to insert builder draft version", zap.Error(err), zap.String("shopId", shopID))
		return nil, 0, "", errors.Internal("version_insert_failed", err)
	}
	var updatedAt time.Time
	err = tx.QueryRow(ctx, `UPDATE shops SET builder_config = $1, updated_at = NOW() WHERE id = $2 RETURNING updated_at`, configJSON, shopID).Scan(&updatedAt)
	if err != nil {
		return nil, 0, "", err
	}
	config.UpdatedAt = updatedAt
	if err := tx.Commit(ctx); err != nil {
		return nil, 0, "", err
	}
	return config, newVersion, checksum, nil
}

func (s *BuilderService) PublishDraft(
	ctx context.Context,
	shopID string,
	clientVersion int64,
) (*PublishResult, error) {
	tx, err := s.repo.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback(ctx)
	var configJSON []byte
	var updatedAt time.Time
	var shopStatus string
	err = tx.QueryRow(ctx, `SELECT builder_config, updated_at, status FROM shops WHERE id = $1 FOR UPDATE`, shopID).Scan(&configJSON, &updatedAt, &shopStatus)
	if err == pgx.ErrNoRows {
		return nil, errors.NotFound("config_not_found", "المتجر غير موجود")
	}
	if err != nil {
		return nil, err
	}
	// Publish gate: only approved shops may publish. PENDING, REJECTED and
	// SUSPENDED merchants must not push builder content to their public site.
	if shopStatus != "APPROVED" {
		return nil, errors.Forbidden("shop_not_approved", "لا يمكن نشر الموقع إلا بعد اعتماد المتجر من الإدارة")
	}
	if len(configJSON) == 0 {
		return nil, errors.NotFound("config_not_found", "لا توجد مسودة لنشرها")
	}
	var currentVersion int64
	err = tx.QueryRow(ctx, `SELECT COALESCE(MAX(version_number), 0) FROM builder_versions WHERE shop_id = $1`, shopID).Scan(&currentVersion)
	if err != nil {
		return nil, err
	}
	if !draftVersionMatches(currentVersion, clientVersion) {
		return nil, errors.Conflict("version_conflict", fmt.Sprintf("المسودة الحالية إصدارها (%d)، بينما طلب النشر يستند إلى الإصدار (%d).", currentVersion, clientVersion))
	}
	var config BuilderConfig
	if err := json.Unmarshal(configJSON, &config); err != nil {
		return nil, errors.Internal("invalid_config", err)
	}
	newVersion := currentVersion + 1
	versionID := uuid.New()
	checksum := configChecksum(configJSON)
	_, err = tx.Exec(ctx, `INSERT INTO builder_versions
		(id, shop_id, version_number, version_kind, label, description, author_id, author_role, config, checksum, created_at)
		VALUES ($1, $2, $3, 'published', $4, $5, $6, $7, $8, $9, NOW())`,
		versionID, shopID, newVersion, "نشر", "نسخة منشورة", nil, nil, configJSON, checksum)
	if err != nil {
		s.logger.Error("Failed to insert builder published version", zap.Error(err), zap.String("shopId", shopID))
		return nil, errors.Internal("publish_version_failed", err)
	}
	var publishedAt time.Time
	tag, err := tx.Exec(ctx, `UPDATE shops SET builder_published_config = $1, builder_published_at = NOW(), builder_published_version_id = $2, updated_at = NOW() WHERE id = $3`, configJSON, versionID, shopID)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() != 1 {
		return nil, errors.Conflict("publish_conflict", "تغير المتجر أثناء النشر")
	}
	err = tx.QueryRow(ctx, `SELECT builder_published_at FROM shops WHERE id = $1`, shopID).Scan(&publishedAt)
	if err != nil {
		return nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &PublishResult{VersionID: versionID.String(), VersionNumber: newVersion, Checksum: checksum, PublishedAt: publishedAt}, nil
}

// detectEditingMode infers the editing mode a saved config was authored under.
// Rollbacks previously restored snapshots with ModeVisual, which made the
// capability policy reject configs carrying custom JS/full-site code even
// though that code came from an earlier validated version. A version whose
// tree contains custom code (or a full-site node) is restored as full_code.
func detectEditingMode(configJSON []byte) EditingMode {
	var probe struct {
		Website struct {
			Components map[string]struct {
				CustomCode struct {
					FullSite   bool   `json:"fullSite"`
					TsxSnippet string `json:"tsxSnippet"`
					Tsx        string `json:"tsx"`
					JsSnippet  string `json:"jsSnippet"`
					Js         string `json:"js"`
				} `json:"customCode"`
			} `json:"components"`
		} `json:"website"`
	}
	if err := json.Unmarshal(configJSON, &probe); err != nil {
		return ModeVisual
	}
	for _, node := range probe.Website.Components {
		if node.CustomCode.FullSite ||
			strings.TrimSpace(node.CustomCode.TsxSnippet) != "" ||
			strings.TrimSpace(node.CustomCode.Tsx) != "" ||
			strings.TrimSpace(node.CustomCode.JsSnippet) != "" ||
			strings.TrimSpace(node.CustomCode.Js) != "" {
			return ModeFullCode
		}
	}
	return ModeVisual
}

func (s *BuilderService) RollbackToVersion(
	ctx context.Context,
	shopID string,
	versionID string,
) (*BuilderConfig, error) {
	uid, err := uuid.Parse(versionID)
	if err != nil {
		return nil, errors.Validation("invalid_version_id", "معرّف الإصدار غير صالح")
	}
	var configJSON []byte
	var versionKind string
	err = s.repo.pool.QueryRow(ctx,
		`SELECT config, version_kind FROM builder_versions WHERE id = $1 AND shop_id = $2`,
		uid, shopID).Scan(&configJSON, &versionKind)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, errors.NotFound("version_not_found", "الإصدار غير موجود")
		}
		return nil, err
	}
	var config BuilderConfig
	if err := json.Unmarshal(configJSON, &config); err != nil {
		return nil, errors.Internal("invalid_config", err)
	}
	var currentVersion int64
	err = s.repo.pool.QueryRow(ctx,
		`SELECT COALESCE(MAX(version_number), 0) FROM builder_versions WHERE shop_id = $1`, shopID,
	).Scan(&currentVersion)
	if err != nil {
		return nil, err
	}
	// Restore under the mode the snapshot actually needs (see detectEditingMode):
	// a full-code snapshot must not fail visual-mode validation.
	savedConfig, _, _, err := s.SaveDraftVersion(ctx, shopID, detectEditingMode(configJSON), &config, currentVersion)
	if err != nil {
		return nil, err
	}
	return savedConfig, nil
}

func (s *BuilderService) ListVersions(
	ctx context.Context,
	shopID string,
	limit int,
) ([]VersionInfo, error) {
	if limit <= 0 || limit > 100 {
		limit = 50
	}
	rows, err := s.repo.pool.Query(ctx,
		`SELECT id, version_number, version_kind, label, description,
			author_role, checksum, created_at
		 FROM builder_versions
		 WHERE shop_id = $1
		 ORDER BY version_number DESC
		 LIMIT $2`, shopID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var versions []VersionInfo
	for rows.Next() {
		var v VersionInfo
		var id uuid.UUID
		// label/description/author_role are NULL for auto-saved drafts
		// (author columns written as nil) — scanning them straight into
		// *string crashed list_versions with "cannot scan NULL into
		// *string", leaving the merchant unable to see or roll back.
		var label, description, authorRole *string
		if err := rows.Scan(&id, &v.VersionNumber, &v.VersionKind, &label,
			&description, &authorRole, &v.Checksum, &v.CreatedAt); err != nil {
			return nil, err
		}
		v.ID = id.String()
		v.Label = derefString(label)
		v.Description = derefString(description)
		v.AuthorRole = derefString(authorRole)
		versions = append(versions, v)
	}
	return versions, rows.Err()
}

func derefString(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

func (s *BuilderService) GetVersion(
	ctx context.Context,
	shopID string,
	versionID string,
) (*BuilderConfig, error) {
	uid, err := uuid.Parse(versionID)
	if err != nil {
		return nil, errors.Validation("invalid_version_id", "معرّف الإصدار غير صالح")
	}
	var configJSON []byte
	err = s.repo.pool.QueryRow(ctx,
		`SELECT config FROM builder_versions WHERE id = $1 AND shop_id = $2`,
		uid, shopID).Scan(&configJSON)
	if err != nil {
		if err == pgx.ErrNoRows {
			return nil, errors.NotFound("version_not_found", "الإصدار غير موجود")
		}
		return nil, err
	}
	var config BuilderConfig
	if err := json.Unmarshal(configJSON, &config); err != nil {
		return nil, errors.Internal("invalid_config", err)
	}
	return &config, nil
}

type PublishResult struct {
	VersionID     string    `json:"versionId"`
	VersionNumber int64     `json:"versionNumber"`
	Checksum      string    `json:"checksum"`
	PublishedAt   time.Time `json:"publishedAt"`
}

type VersionInfo struct {
	ID            string    `json:"id"`
	VersionNumber int64     `json:"versionNumber"`
	VersionKind   string    `json:"versionKind"`
	Label         string    `json:"label"`
	Description   string    `json:"description"`
	AuthorRole    string    `json:"authorRole"`
	Checksum      string    `json:"checksum"`
	CreatedAt     time.Time `json:"createdAt"`
}

// customCodeUnchanged reports whether the incoming customCode payload is
// byte-identical to the stored component's validated fields. Unchanged
// content is a passthrough; any edit re-enables policy enforcement.
func customCodeUnchanged(incoming map[string]any, old any) bool {
	if old == nil {
		return false
	}
	oldNode, ok := old.(map[string]any)
	if !ok {
		return false
	}
	oldCC, ok := oldNode["customCode"].(map[string]any)
	if !ok {
		return false
	}
	for _, field := range []string{"tsxSnippet", "css", "js"} {
		inStr, _ := incoming[field].(string)
		oldStr, _ := oldCC[field].(string)
		if inStr != oldStr {
			return false
		}
	}
	return true
}

// propsHTMLUnchanged reports whether the incoming props.html is byte-identical
// to the stored component's props.html (same round-trip rule as
// customCodeUnchanged, for the mirrored field).
func propsHTMLUnchanged(incoming map[string]any, old any) bool {
	oldNode, ok := old.(map[string]any)
	if !ok {
		return false
	}
	oldProps, ok := oldNode["props"].(map[string]any)
	if !ok {
		return false
	}
	inHTML, _ := incoming["html"].(string)
	oldHTML, _ := oldProps["html"].(string)
	return inHTML == oldHTML
}

func validateWebsiteTreeByMode(
	website map[string]any,
	mode EditingMode,
	oldComponents map[string]any,
	oldPageCode map[string][2]string,
) error {
	if website == nil {
		return nil
	}
	// components may be absent — the page-level code pass below still applies
	// (iterating a nil map is a no-op).
	var components map[string]any
	if rawComponents, hasComponents := website["components"]; hasComponents {
		var ok bool
		if components, ok = rawComponents.(map[string]any); !ok {
			return errors.Validation("invalid_components", "components يجب أن يكون كائناً")
		}
	}
	for cid, c := range components {
		node, ok := c.(map[string]any)
		if !ok {
			continue
		}
		if customCode, ok := node["customCode"].(map[string]any); ok {
			// Round-trip passthrough: content byte-identical to what is
			// already stored was accepted by an earlier mode (seed, full-code
			// editor, import). Re-validating it on every save would brick the
			// builder for any site that ever contained custom code — the
			// merchant could never save anything again. Only new or changed
			// content must satisfy the current mode's policy.
			if customCodeUnchanged(customCode, oldComponents[cid]) {
				continue
			}
			if html, ok := customCode["tsxSnippet"].(string); ok && html != "" {
				if err := dangerousHTMLError(html, mode); err != nil {
					return errors.Validation("custom_code_html_"+cid, err.Error())
				}
			}
			if css, ok := customCode["css"].(string); ok && css != "" {
				if err := dangerousCSSError(css, mode); err != nil {
					return errors.Validation("custom_code_css_"+cid, err.Error())
				}
			}
			if js, ok := customCode["js"].(string); ok && js != "" {
				if err := dangerousJSError(js, mode); err != nil {
					return errors.Validation("custom_code_js_"+cid, err.Error())
				}
			}
			if tsx, ok := customCode["tsx"].(string); ok && tsx != "" {
				if err := dangerousHTMLError(tsx, mode); err != nil {
					return errors.Validation("custom_code_tsx_"+cid, err.Error())
				}
			}
		}
		if props, ok := node["props"].(map[string]any); ok {
			// props.html mirrors customCode.tsxSnippet (the node-code sync
			// convention), so it needs the same round-trip passthrough: a
			// full-code site whose declared mode later downgrades (e.g. after
			// the code node is deleted) must not fail every save on content an
			// earlier mode already accepted. Changed html still re-validates.
			if html, ok := props["html"].(string); ok && html != "" && !propsHTMLUnchanged(props, oldComponents[cid]) {
				if err := dangerousHTMLError(html, mode); err != nil {
					return errors.Validation("props_html_"+cid, err.Error())
				}
			}
		}
	}
	// Page-level head/body code follows the same policy as component custom
	// code: unchanged legacy content is a passthrough; any new or edited code
	// must satisfy the current mode. Without this check, script-bearing
	// full-site code could be saved through pages[].customBodyCode on a
	// visual-mode path (e.g. the merchant MCP) and served raw by the
	// standalone /{slug}/app document route.
	rawPages, _ := website["pages"].([]any)
	for _, rp := range rawPages {
		pm, ok := rp.(map[string]any)
		if !ok {
			continue
		}
		key := pageCodeKey(pm)
		var old [2]string
		if key != "" {
			old = oldPageCode[key]
		}
		if head := stringOf(pm["customHeadCode"]); head != "" && head != old[0] {
			if err := dangerousHTMLError(head, mode); err != nil {
				return errors.Validation("custom_head_code_"+key, err.Error())
			}
		}
		if body := stringOf(pm["customBodyCode"]); body != "" && body != old[1] {
			if err := dangerousHTMLError(body, mode); err != nil {
				return errors.Validation("custom_body_code_"+key, err.Error())
			}
		}
	}
	return nil
}

// oldPageCodeMap indexes stored page head/body code by id (slug fallback) so
// the validator can grant page-level code the same round-trip passthrough that
// component customCode gets: legacy full-site body code keeps saving, while
// any new or edited code re-enables the current mode's policy.
func oldPageCodeMap(rawPages any) map[string][2]string {
	out := map[string][2]string{}
	pages, ok := rawPages.([]any)
	if !ok {
		return out
	}
	for _, rp := range pages {
		pm, ok := rp.(map[string]any)
		if !ok {
			continue
		}
		if key := pageCodeKey(pm); key != "" {
			out[key] = [2]string{
				stringOf(pm["customHeadCode"]),
				stringOf(pm["customBodyCode"]),
			}
		}
	}
	return out
}

// pageCodeKey prefers the stable page id and falls back to the slug — both
// identify the page across saves.
func pageCodeKey(pm map[string]any) string {
	if key := stringOf(pm["id"]); key != "" {
		return key
	}
	return stringOf(pm["slug"])
}

func stringOf(v any) string {
	s, _ := v.(string)
	return s
}
