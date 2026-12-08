package ai

import (
	"testing"
)

// The copilot contract: the model may wrap its JSON in chatter or fences —
// the parser must find the balanced object anyway.
func TestExtractJSONObjectWithFences(t *testing.T) {
	raw := "```json\n{\"reply\":\"تمام، هعملها\",\"patch\":{\"scope\":\"page\",\"summary\":\"إضافة قسم\",\"operations\":[{\"op\":\"insert_node\"}]}}\n```"
	got, err := extractJSONObject(raw)
	if err != nil {
		t.Fatalf("extractJSONObject returned error: %v", err)
	}
	out, err := parseCopilotReply(string(got))
	if err != nil {
		t.Fatalf("parseCopilotReply returned error: %v", err)
	}
	if out.Reply != "تمام، هعملها" {
		t.Fatalf("reply mismatch: %q", out.Reply)
	}
	if out.Patch == nil || len(out.Patch.Operations) != 1 {
		t.Fatalf("patch operations missing: %+v", out.Patch)
	}
	if out.Patch.Summary != "إضافة قسم" {
		t.Fatalf("summary mismatch: %q", out.Patch.Summary)
	}
}

func TestParseCopilotReplyRejectsProseOnly(t *testing.T) {
	if _, err := parseCopilotReply("أهلاً بيك في منشئ الصفحات!"); err == nil {
		t.Fatal("expected error for prose-only reply")
	}
}

// Empty operations arrays must not surface as a patch.
func TestParseCopilotReplyDropsEmptyPatch(t *testing.T) {
	out, err := parseCopilotReply(`{"reply":"سؤال جيد — الألوان في إعدادات الثيم","patch":{"scope":"theme","summary":"","operations":[]}}`)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if out.Patch != nil {
		t.Fatalf("empty patch must be dropped, got %+v", out.Patch)
	}
}

func TestSanitizeChatMessagesCapsAndFilters(t *testing.T) {
	turns := make([]builderChatMessage, 0, builderChatMaxMessages+3)
	turns = append(turns, builderChatMessage{Role: "system", Content: "يجب استبعاد رسائل النظام"})
	for i := 0; i < builderChatMaxMessages+2; i++ {
		turns = append(turns, builderChatMessage{Role: "user", Content: "زود القسم"})
	}
	got := sanitizeChatMessages(turns)
	if len(got) != builderChatMaxMessages {
		t.Fatalf("expected %d turns, got %d", builderChatMaxMessages, len(got))
	}
	for _, m := range got {
		if m.Role == "system" {
			t.Fatal("system turns must be filtered out")
		}
	}
}
