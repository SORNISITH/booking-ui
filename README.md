# booking-ui: Pages for booking-api

**[Example](https://sornisith.github.io/example/booking-ui)**

Two pages for `booking-api`. The customer picks service, day and time on one page. The shop sees the plan of a day, services and days off.

![Book a time](screenshot.png)

## Configuration

```go
bookingapi.Config{UI: bookingui.New(bookingui.Config{Prefix: "/booking", Title: "Sok Salon"})}
```

### Config

| Field | Type | Default |
| --- | --- | --- |
| `Prefix` | `string` | `"/booking"` |
| `Title` | `string` | `"Booking"` |
| `Theme` | `string` | `"auto"`, `"light"`, `"dark"` |
| `Scale` | `float64` | `1` |
| `CSS` | `string` | none |
| `Lang` | `string` | `"en"` |
| `Texts` | `map[string]string` | English |
| `Currency` | `string` | `"USD"`, prices in cents; `"KHR"` in riel |
| `LoginURL` | `string` | `"/login"` |

## Custom

```go
bookingui.Config{
	CSS:   ":root{--primary:#7a1f3d}",
	Texts: map[string]string{"Book a time": "កក់ពេល"}, // all texts: web/page.html, web/booking.js
}
```

## API

- `bookingui.New(config Config) *Module`
- `(m *Module) Mount(router gin.IRouter, api string, staff []string, days int, zone string) error`: called by `booking-api`

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/booking` | page of the customer |
| `GET` | `/booking/admin` | page of the shop, needs `bookingapi.Config{Admin}` |
| `GET` | `/booking/web/booking.css` `/booking/web/booking.js` | style and script |

## Theme

Colors, font, gap, corners, borders and shadows come from [theme-ui](https://github.com/SORNISITH/theme-ui). Without it: the default look, light or dark.

```go
themeui.New(themeui.Config{Router: router, Theme: themeui.Nord}).Init() // all UI modules
bookingui.Config{CSS: themeui.Dracula.CSS()}   // only this one
```

## Limits

- Booking needs a login, looking at free times does not.
