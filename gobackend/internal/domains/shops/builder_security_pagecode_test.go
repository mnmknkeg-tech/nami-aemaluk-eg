package shops

import "testing"

// Page-level head/body code must follow the same mode policy as component
// custom code: unchanged legacy content passes through, edited or new code is
// held to the current mode. This closes the visual-mode bypass where
// script-bearing full-site code could be saved via pages[].customBodyCode and
// served raw by the standalone /{slug}/app document route.
func TestPageBodyCodePolicy(t *testing.T) {
	legacyBody := "<html><body><h1>بيت المشويات</h1><script>console.log('ok')</script></body></html>"
	page := func(body string) map[string]any {
		return map[string]any{
			"pages": []any{map[string]any{
				"id":             "p1",
				"customBodyCode": body,
			}},
		}
	}
	oldPageCode := map[string][2]string{"p1": {"", legacyBody}}

	// 1) Byte-identical legacy page code → passthrough (legacy sites keep saving).
	if err := validateWebsiteTreeByMode(page(legacyBody), ModeVisual, nil, oldPageCode); err != nil {
		t.Fatalf("unchanged page body code must pass through, got: %v", err)
	}

	// 2) Edited page body code with a script → rejected in visual mode.
	if err := validateWebsiteTreeByMode(page("<script>alert(2)</script>"), ModeVisual, nil, oldPageCode); err == nil {
		t.Fatal("edited page body code with a script must be rejected in visual mode")
	}

	// 3) The same content is allowed in full-code mode (dashboard code editor).
	if err := validateWebsiteTreeByMode(page("<script>alert(2)</script>"), ModeFullCode, nil, oldPageCode); err != nil {
		t.Fatalf("edited page body code must be allowed in full-code mode, got: %v", err)
	}

	// 4) First save (no stored state) → full validation applies.
	if err := validateWebsiteTreeByMode(page("<script>alert(1)</script>"), ModeVisual, nil, nil); err == nil {
		t.Fatal("without stored state, script-bearing page code must be rejected")
	}

	// 5) Clearing the code (the canonical unified state) → always allowed.
	if err := validateWebsiteTreeByMode(page(""), ModeVisual, nil, oldPageCode); err != nil {
		t.Fatalf("clearing page body code must be allowed, got: %v", err)
	}
}

// Slug fallback: a page stored without an id still gets its round-trip
// passthrough via the slug key.
func TestPageBodyCodeSlugFallback(t *testing.T) {
	body := "<div>حلو</div>"
	oldPageCode := map[string][2]string{"home": {"", body}}
	website := map[string]any{
		"pages": []any{map[string]any{
			"slug":           "home",
			"customBodyCode": body,
		}},
	}
	if err := validateWebsiteTreeByMode(website, ModeVisual, nil, oldPageCode); err != nil {
		t.Fatalf("unchanged page code keyed by slug must pass through, got: %v", err)
	}
}
