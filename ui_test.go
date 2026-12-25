package bookingui

import (
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestPages(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	if err := New(Config{Title: "<b>Sok", Texts: map[string]string{"Search": "</script>"}}).Mount(r.Group("/x"), "/api/booking", []string{""}, 60, "Asia/Phnom_Penh"); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{"/x/booking": `Book a time`, "/x/booking/admin": `id="s_rows"`, "/x/booking/web/booking.js": "fetch(", "/x/booking/web/booking.css": ":root"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", path, nil))
		if body := w.Body.String(); w.Code != 200 || !strings.Contains(body, want) || strings.Contains(body, "<b>Sok") || strings.Contains(body, `"</script>`) {
			t.Error(path, w.Code, body[:min(len(body), 300)])
		}
	}
	for _, wrong := range []Config{{Theme: "pink"}, {Scale: 9}} {
		if New(wrong).Mount(gin.New(), "/api/booking", []string{""}, 60, "Asia/Phnom_Penh") == nil {
			t.Error("accepted: ", wrong)
		}
	}
}
