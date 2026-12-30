// Demo of booking-ui: go run ./example, then open http://127.0.0.1:8117
package main

import (
	_ "embed"
	"html/template"
	"log"
	"net/http"
	"sync"
	"time"

	bookingui "github.com/SORNISITH/booking-ui"
	themeui "github.com/SORNISITH/theme-ui"
	"github.com/gin-gonic/gin"
)

//go:embed index.html
var pageText string

var page = template.Must(template.New("page").Parse(pageText))

// check [Private]: stops the demo on a setup error.
func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func main() {
	var mu sync.Mutex
	services := []gin.H{
		{"id": "s1", "name": "Haircut", "minutes": 30, "cents": 500, "staff": ""},
		{"id": "s2", "name": "Color", "minutes": 60, "cents": 1500, "staff": "Dara"},
	}
	day := time.Now().AddDate(0, 0, 1)
	slot := time.Date(day.Year(), day.Month(), day.Day(), 9, 0, 0, 0, time.UTC).UnixMilli()
	bookings := []gin.H{
		{"id": "b1", "service": "Haircut", "starts_at": slot, "staff": "Sophea", "name": "Demo User", "phone": "012 345 678", "status": "booked"},
	}

	r := gin.New()
	check(themeui.New(themeui.Config{Router: r, Pick: func(c *gin.Context) themeui.Theme {
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		return theme
	}}).Init())
	r.GET("/", func(c *gin.Context) {
		if name, set := c.GetQuery("theme"); set {
			if theme, ok := themeui.Find(name); ok {
				c.SetCookie("theme", theme.Name, 0, "/", "", false, true)
			} else {
				c.SetCookie("theme", "", -1, "/", "", false, true)
			}
			c.Redirect(http.StatusSeeOther, "/")
			return
		}
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		c.Header("Content-Type", "text/html; charset=utf-8")
		if err := page.Execute(c.Writer, gin.H{"Themes": themeui.Themes, "Theme": theme}); err != nil {
			log.Print(err)
		}
	})

	api := r.Group("/api/booking")
	api.GET("/services", func(c *gin.Context) { c.JSON(http.StatusOK, services) })
	api.GET("/admin/services", func(c *gin.Context) { c.JSON(http.StatusOK, services) })
	api.GET("/free", func(c *gin.Context) { c.JSON(http.StatusOK, []int64{slot, slot + 3600000}) })
	api.GET("/admin/free", func(c *gin.Context) { c.JSON(http.StatusOK, []int64{slot, slot + 3600000}) })
	api.GET("/mine", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, bookings)
	})
	api.GET("/admin/bookings", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, bookings)
	})
	api.GET("/admin/off", func(c *gin.Context) { c.JSON(http.StatusOK, []any{}) })
	api.POST("", func(c *gin.Context) {
		var in map[string]any
		_ = c.ShouldBindJSON(&in)
		in["id"] = "b-new"
		in["status"] = "booked"
		mu.Lock()
		bookings = append(bookings, in)
		mu.Unlock()
		c.JSON(http.StatusCreated, in)
	})

	check(bookingui.New(bookingui.Config{Prefix: "/booking", Title: "Sok Salon"}).Mount(r, "/api/booking", []string{"Sophea", "Dara"}, 14, "UTC"))
	check(r.Run("127.0.0.1:8117"))
}
