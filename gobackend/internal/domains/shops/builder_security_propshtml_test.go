package shops

import "testing"

// props.html mirrors customCode.tsxSnippet (the node-code sync convention), so
// it must follow the same round-trip passthrough: a full-code site whose
// declared editing mode later downgrades (deleting the full-site code node
// flips hasFullSiteCodeNodes → visual) must keep saving its UNCHANGED html —
// otherwise every save fails with script_tag_not_allowed and the merchant is
// bricked. Changed or new html still re-validates under the current mode.
func TestPropsHTMLRoundTripPassthrough(t *testing.T) {
	storedHTML := `<div class="topband">توصيل سريع</div><script>router();</script>`
	website := func(html string) map[string]any {
		return map[string]any{"components": map[string]any{
			"site_code_1": map[string]any{
				"type": "custom-code",
				"props": map[string]any{
					"html": html,
				},
			},
		}}
	}
	oldComponents := map[string]any{
		"site_code_1": map[string]any{
			"props": map[string]any{"html": storedHTML},
		},
	}

	// 1) Byte-identical stored html passes even in visual mode.
	if err := validateWebsiteTreeByMode(website(storedHTML), ModeVisual, oldComponents, nil); err != nil {
		t.Fatalf("unchanged props.html must pass through, got: %v", err)
	}

	// 2) The same html with NO stored copy (new node) is rejected in visual mode.
	if err := validateWebsiteTreeByMode(website(storedHTML), ModeVisual, nil, nil); err == nil {
		t.Fatal("new script-bearing props.html must be rejected in visual mode")
	}

	// 3) Edited html re-enables the mode policy.
	if err := validateWebsiteTreeByMode(website(storedHTML+"<script>evil()</script>"), ModeVisual, oldComponents, nil); err == nil {
		t.Fatal("changed props.html must re-validate in visual mode")
	}

	// 4) full_code mode accepts changed script-bearing html.
	if err := validateWebsiteTreeByMode(website(storedHTML+"<script>evil()</script>"), ModeFullCode, oldComponents, nil); err != nil {
		t.Fatalf("full_code mode must accept script-bearing html, got: %v", err)
	}
}
