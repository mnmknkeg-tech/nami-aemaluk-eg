package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/Sayedtaha55/ray-eg/gobackend/internal/config"
	"github.com/Sayedtaha55/ray-eg/gobackend/internal/platform/middleware"
	"github.com/gofiber/fiber/v2"
)

// ---------------------------------------------------------------------------
// Builder copilot chat — the first REAL LLM integration in the product.
//
// POST /ai/builder/chat: the dashboard sends the conversation plus a compact
// live snapshot of the site (pages, tree, theme, selection). The model must
// answer with a JSON object: an Arabic reply plus an optional structured
// patch whose operations feed the dashboard's existing applyAiPatch pipeline
// (update_style / update_prop / insert_node / remove_child / replace_node /
// update_theme_token).
// ---------------------------------------------------------------------------

const builderChatMaxMessages = 12
const builderChatMaxContent = 4000
const builderChatMaxContext = 8000

type builderChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type builderChatRequest struct {
	ShopID      string               `json:"shopId"`
	Messages    []builderChatMessage `json:"messages"`
	SiteContext string               `json:"siteContext"`
}

type builderPatchPayload struct {
	Scope      string                   `json:"scope"`
	Summary    string                   `json:"summary"`
	Operations []map[string]interface{} `json:"operations"`
}

type builderChatResponse struct {
	Success bool                 `json:"success"`
	Reply   string               `json:"reply"`
	Patch   *builderPatchPayload `json:"patch,omitempty"`
}

type chatCompletionRequest struct {
	Model       string               `json:"model"`
	Messages    []builderChatMessage `json:"messages"`
	Temperature float64              `json:"temperature"`
	MaxTokens   int                  `json:"max_tokens"`
}

type chatCompletionChoice struct {
	Message struct {
		Content string `json:"content"`
	} `json:"message"`
}

type chatCompletionResponse struct {
	Choices []chatCompletionChoice `json:"choices"`
	Error   *struct {
		Message string `json:"message"`
	} `json:"error"`
}

// builderCopilotSystemPrompt is the copilot's contract: see the live site,
// speak Arabic, answer ONLY with the JSON envelope, and edit through the
// validated operation protocol — never free-form HTML.
func builderCopilotSystemPrompt() string {
	return `أنت "مساعد z.ai" — مساعد بناء المواقع داخل منشئ الصفحات. تشوف حالة الموقع الحقيقية اللي بعتها لك في siteContext (الاسم، النشاط، الألوان، الصفحات، شجرة الأقسام، العنصر المحدد) وتعدل عليه فعليًا.

مهمتك:
1) رد بالعربية المصرية البسيطة بشرح واضح لما هتعمله.
2) عدّل الموقع عن طريق عمليات منظمة ONLY — ممنوع إرجاع HTML حر أو نص برمجي.

أجب بـ JSON واحد فقط بالشكل ده (بدون أي نص خارج JSON ولا علامات كود):
{"reply":"شرح قصير بالعربية","patch":{"scope":"element|section|page|website|theme","summary":"ملخص التعديل بالعربية","operations":[...]}}

لو الطلب مجرد سؤال أو استشارة من غير تعديل: أرجع {"reply":"..."} من غير patch.

أنواع العمليات المتاحة في operations:
- {"op":"insert_node","value":{"node":{"id":"ai_<فريد>","name":"اسم واضح","type":"<نوع>","category":"<فئة>","childrenIds":[]},"targetParentId":"<id الأب>","insertAfterId":"<id عنصر يُدرج بعده اختياري>"}}
- {"op":"update_prop","targetId":"<id>","path":"props.<الحقل>","value":<القيمة>}
- {"op":"update_style","targetId":"<id>","path":"styles.desktop.<الخاصية>","value":"<القيمة>"}
- {"op":"remove_child","targetId":"<id العنصر المطلوب حذفه من الصفحة>"}
- {"op":"replace_node","targetId":"<id>","path":"props","value":{"props":{...}}} — لتغيير محتوى عنصر موجود
- {"op":"update_theme_token","path":"theme.colors.primary","value":"#hex"}

الأنواع المسجّلة (type/category) المتاحة للأقسام والعناصر:
- أقسام جاهزة: hero/content، features/content، products/commerce، pricing/commerce، faq/content، contact/content، footer/layout، header/layout، testimonials/content، gallery/content، stats/content، cta/content، team/content، services/content، bento/content، before_after/content، promo_banner/content، announcement_bar/content، trust_badges/content، whatsapp_button/interactive
- حاويات: container/layout، grid/layout، flex/layout، website/layout
- عناصر أساسية: heading/content، paragraph/content، button/interactive، image/content، divider/layout، spacer/layout، badge/content، icon/content، form/content، input/content، card/content

قواعد إلزامية:
- أي insert_node لازم type من القائمة أعلاه وchildrenIds فاضية [] وid جديد فريد يبدأ بـ "ai_".
- لا تدرج قسم داخل قسم لا يقبل الأبناء (كود مخصص، products) — استخدم targetParentId بجذر الصفحة أو الحاوية المناسبة.
- عدّل الألوان دايمًا عبر update_theme_token لو الطلب تغيير هوية الموقع.
- التزم بأسماء العناصر اللي في siteContext كأنها أقسام الموقع الفعلية، واستخدم targetId من الموجود فعليًا.`
}

// sanitizeChatMessages caps the conversation and keeps only user/assistant turns.
func sanitizeChatMessages(in []builderChatMessage) []builderChatMessage {
	clean := make([]builderChatMessage, 0, len(in))
	for _, m := range in {
		role := strings.ToLower(strings.TrimSpace(m.Role))
		if role != "user" && role != "assistant" {
			continue
		}
		content := strings.TrimSpace(m.Content)
		if content == "" {
			continue
		}
		if len(content) > builderChatMaxContent {
			content = content[:builderChatMaxContent]
		}
		clean = append(clean, builderChatMessage{Role: role, Content: content})
	}
	if len(clean) > builderChatMaxMessages {
		clean = clean[len(clean)-builderChatMaxMessages:]
	}
	return clean
}

// extractJSONObject pulls the first balanced JSON object out of a model reply
// that may carry markdown fences or chatter around it.
func extractJSONObject(text string) ([]byte, error) {
	trimmed := strings.TrimSpace(text)
	trimmed = strings.TrimSpace(strings.TrimPrefix(strings.TrimPrefix(trimmed, "```json"), "```"))
	start := strings.Index(trimmed, "{")
	if start < 0 {
		return nil, fmt.Errorf("لا يوجد JSON في رد النموذج")
	}
	depth := 0
	inString := false
	escaped := false
	for i := start; i < len(trimmed); i++ {
		c := trimmed[i]
		if inString {
			if escaped {
				escaped = false
			} else if c == '\\' {
				escaped = true
			} else if c == '"' {
				inString = false
			}
			continue
		}
		switch c {
		case '"':
			inString = true
		case '{':
			depth++
		case '}':
			depth--
			if depth == 0 {
				return []byte(trimmed[start : i+1]), nil
			}
		}
	}
	return nil, fmt.Errorf("JSON غير مكتمل في رد النموذج")
}

// parseCopilotReply turns the model's JSON envelope into the API response.
func parseCopilotReply(raw string) (*builderChatResponse, error) {
	payload, err := extractJSONObject(raw)
	if err != nil {
		return nil, err
	}
	var parsed struct {
		Reply string               `json:"reply"`
		Patch *builderPatchPayload `json:"patch"`
	}
	if err := json.Unmarshal(payload, &parsed); err != nil {
		return nil, fmt.Errorf("تعذر تحليل رد النموذج: %v", err)
	}
	reply := strings.TrimSpace(parsed.Reply)
	if reply == "" {
		return nil, fmt.Errorf("رد النموذج فاضي")
	}
	if parsed.Patch != nil && len(parsed.Patch.Operations) == 0 {
		parsed.Patch = nil
	}
	return &builderChatResponse{Success: true, Reply: reply, Patch: parsed.Patch}, nil
}

// builderChatAPIKey resolves the LLM credential: ZAI_API_KEY first, then the
// legacy OpenAI-compatible slot.
func (h *Handler) builderChatAPIKey() string {
	if k := strings.TrimSpace(h.config.External.ZAIAPIKey); k != "" {
		return k
	}
	return strings.TrimSpace(h.config.External.OpenAIAPIKey)
}

// callBuilderLLM performs one OpenAI-compatible chat completion against the
// configured provider (default: z.ai GLM).
func (h *Handler) callBuilderLLM(ctx context.Context, messages []builderChatMessage) (string, error) {
	key := h.builderChatAPIKey()
	if key == "" {
		return "", fmt.Errorf("missing_key")
	}
	baseURL := strings.TrimRight(strings.TrimSpace(h.config.External.AIChatBaseURL), "/")
	if baseURL == "" {
		baseURL = "https://api.z.ai/api/paas/v4"
	}
	model := strings.TrimSpace(h.config.External.AIChatModel)
	if model == "" {
		model = "glm-4.6"
	}

	body, err := json.Marshal(chatCompletionRequest{
		Model:       model,
		Messages:    messages,
		Temperature: 0.4,
		MaxTokens:   2048,
	})
	if err != nil {
		return "", err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/chat/completions", bytes.NewReader(body))
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+key)

	client := &http.Client{Timeout: 45 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("تعذر الاتصال بمزود الذكاء الاصطناعي: %v", err)
	}
	defer resp.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return "", fmt.Errorf("تعذر قراءة رد المزود: %v", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("مزود الذكاء الاصطناعي رفض الطلب (%d)", resp.StatusCode)
	}
	var completion chatCompletionResponse
	if err := json.Unmarshal(raw, &completion); err != nil {
		return "", fmt.Errorf("رد المزود ليس JSON صالح")
	}
	if len(completion.Choices) == 0 {
		msg := "رد المزود فاضي"
		if completion.Error != nil && completion.Error.Message != "" {
			msg = "مزود الذكاء الاصطناعي: " + completion.Error.Message
		}
		return "", fmt.Errorf("%s", msg)
	}
	return completion.Choices[0].Message.Content, nil
}

// PostBuilderChat handles POST /ai/builder/chat.
func (h *Handler) PostBuilderChat(c *fiber.Ctx) error {
	var req builderChatRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false, "error": "صيغة الطلب غير صالحة",
		})
	}
	user, ok := middleware.AuthUserFromContext(c)
	if !ok {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"success": false, "error": "غير مصرح"})
	}
	if !strings.EqualFold(user.Role, "ADMIN") && !strings.EqualFold(user.ShopID, req.ShopID) {
		return h.forbidden(c)
	}

	turns := sanitizeChatMessages(req.Messages)
	if len(turns) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success": false, "error": "لا توجد رسالة لإرسالها للمساعد",
		})
	}
	siteContext := strings.TrimSpace(req.SiteContext)
	if len(siteContext) > builderChatMaxContext {
		siteContext = siteContext[:builderChatMaxContext]
	}

	messages := make([]builderChatMessage, 0, len(turns)+2)
	messages = append(messages, builderChatMessage{Role: "system", Content: builderCopilotSystemPrompt()})
	if siteContext != "" {
		messages = append(messages, builderChatMessage{
			Role:    "system",
			Content: "siteContext الحالي للموقع:\n" + siteContext,
		})
	}
	messages = append(messages, turns...)

	ctx, cancel := context.WithTimeout(c.Context(), 50*time.Second)
	defer cancel()

	raw, err := h.callBuilderLLM(ctx, messages)
	if err != nil {
		status := fiber.StatusBadGateway
		if err.Error() == "missing_key" {
			status = fiber.StatusServiceUnavailable
		}
		msg := err.Error()
		if msg == "missing_key" {
			msg = "خدمة المساعد الذكي غير مفعّلة — أضف مفتاح ZAI_API_KEY في إعدادات الخادم"
		}
		return c.Status(status).JSON(fiber.Map{"success": false, "error": msg})
	}

	out, err := parseCopilotReply(raw)
	if err != nil {
		// The model answered prose instead of JSON — still return the text so
		// the merchant sees something useful instead of an error wall.
		prose := strings.TrimSpace(raw)
		if prose == "" {
			return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
				"success": false, "error": err.Error(),
			})
		}
		if len(prose) > builderChatMaxContent {
			prose = prose[:builderChatMaxContent]
		}
		return c.JSON(builderChatResponse{Success: true, Reply: prose})
	}
	return c.JSON(out)
}
