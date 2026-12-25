// Package bookingui:
//
//	bookingapi.Config{UI: bookingui.New(bookingui.Config{Prefix: "/booking"})}
//
// Routes: GET /booking  GET /booking/admin
// Custom: Config{Title: "Sok Salon", CSS: ":root{--primary:#7a1f3d}", Texts: map[string]string{"Phone": "ទូរស័ព្ទ"}}
package bookingui

import (
	"bytes"
	"embed"
	"errors"
	"fmt"
	"html/template"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed web
var web embed.FS

var pageTemplate = template.Must(template.ParseFS(web, "web/page.html"))

// Config [Public]: settings of the pages.
type Config struct {
	Prefix   string            // "/booking" (default)
	Title    string            // "Booking" (default)
	Theme    string            // "auto" (default) | "light" | "dark"
	Scale    float64           // 1 (default), 1.25 is bigger
	CSS      string            // ":root{--primary:#a30}"
	Lang     string            // "en" (default)
	Currency string            // "USD" (default), prices in cents; "KHR" in riel
	Texts    map[string]string // {"Book a time": "កក់ពេល"}, English text -> your text
	LoginURL string            // "/login" (default), to sign in
}

// Module [Public]: pages for customers and the shop.
type Module struct{ config Config }

// New [Public]: creates the pages.
func New(config Config) *Module {
	or := func(value *string, fallback string) {
		if *value == "" {
			*value = fallback
		}
	}
	or(&config.Prefix, "/booking")
	or(&config.Title, "Booking")
	or(&config.Theme, "auto")
	or(&config.Lang, "en")
	or(&config.Currency, "USD")
	or(&config.LoginURL, "/login")
	if config.Scale == 0 {
		config.Scale = 1
	}
	if config.Texts == nil {
		config.Texts = map[string]string{}
	}
	return &Module{config}
}

// Mount [Public]: mounts the pages; called by booking-api.
func (m *Module) Mount(router gin.IRouter, api string, staff []string, days int, zone string) error {
	c := m.config
	if c.Theme != "auto" && c.Theme != "light" && c.Theme != "dark" {
		return fmt.Errorf("booking-ui: unknown Theme %q", c.Theme)
	}
	if !(c.Scale >= 0.5 && c.Scale <= 3) {
		return errors.New("booking-ui: Scale must be 0.5 to 3")
	}
	base := ""
	if group, ok := router.(interface{ BasePath() string }); ok {
		base = strings.TrimRight(group.BasePath(), "/")
	}
	for path, mode := range map[string]string{"": "customer", "/admin": "admin"} {
		var page bytes.Buffer
		if err := pageTemplate.Execute(&page, map[string]any{
			"Config": c, "CSS": template.CSS(c.CSS), "Mode": mode, "Base": base + c.Prefix,
			"Settings": map[string]any{"mode": mode, "api": base + api, "base": base + c.Prefix, "login": c.LoginURL, "lang": c.Lang, "texts": c.Texts, "staff": staff, "days": days, "zone": zone, "currency": c.Currency},
		}); err != nil {
			return fmt.Errorf("booking-ui: %w", err)
		}
		router.GET(c.Prefix+path, func(g *gin.Context) { g.Data(http.StatusOK, "text/html; charset=utf-8", page.Bytes()) })
	}
	for name, kind := range map[string]string{"booking.css": "text/css; charset=utf-8", "booking.js": "text/javascript; charset=utf-8"} {
		data, err := web.ReadFile("web/" + name)
		if err != nil {
			return fmt.Errorf("booking-ui: %w", err)
		}
		router.GET(c.Prefix+"/web/"+name, func(g *gin.Context) {
			g.Header("Cache-Control", "no-cache")
			g.Header("X-Content-Type-Options", "nosniff")
			g.Data(http.StatusOK, kind, data)
		})
	}
	return nil
}
