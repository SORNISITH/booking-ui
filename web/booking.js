const S = JSON.parse(document.getElementById("settings").textContent)
const $ = (id) => document.getElementById(id)
// Numbers stay: Texts {"The file has # pages": "..."} fits every number.
const t = (text) => {
  if (S.texts[text]) return S.texts[text]
  const numbers = text.match(/\d+/g) || [], found = S.texts[text.replace(/\d+/g, "#")]
  return found ? found.replace(/#/g, () => numbers.shift()) : text
}
for (const e of document.querySelectorAll("[data-t]")) e.textContent = t(e.textContent)
const make = (tag, text, name) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (name) e.className = name; return e }
const say = (message) => { const e = document.querySelector("dialog[open] .error") || $("error"); e.textContent = message ? t(message) : ""; if (message) e.scrollIntoView({ block: "center" }) }

async function api(method, path, body) {
  const form = body instanceof FormData
  let r
  try {
    r = await fetch(S.api + path, { method, headers: form ? { Accept: "application/json" } : { "Content-Type": "application/json", Accept: "application/json" }, body: form ? body : body && JSON.stringify(body) })
  } catch { throw new Error("No connection, try again.") }
  if (r.ok && !(r.headers.get("Content-Type") || "").includes("json")) return r.blob()
  const data = await r.json().catch(() => ({}))
  if (r.status == 401) { location.href = S.login; throw new Error("Please sign in.") }
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong, try again."), { status: r.status })
  return data
}

// press: one click, one request; errors go to the page.
const press = (e, fn) => {
  const kind = e.tagName == "FORM" ? "submit" : e.tagName == "INPUT" ? "change" : "click"
  e.addEventListener(kind, async (event) => {
    event.preventDefault()
    const button = e.tagName == "FORM" ? e.querySelector(".main") : e
    if (button.disabled) return
    button.disabled = true
    say("")
    try { await fn() } catch (error) { say(error.message) }
    button.disabled = false
  })
}

const whole = ["KHR", "VND", "JPY", "KRW"].includes(S.currency) ? 1 : 100
const money = (n) => new Intl.NumberFormat(S.lang, { style: "currency", currency: S.currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: whole == 1 ? 0 : 2, maximumFractionDigits: whole == 1 ? 0 : 2 }).format(n / whole)

$("error").onclick = () => say("")
const zone = (() => { try { new Intl.DateTimeFormat("en", { timeZone: S.zone }); return S.zone } catch { return undefined } })() // "Local": the time of this phone
const show = (at, options) => new Date(at).toLocaleString(S.lang, { timeZone: zone, ...options })
const clock = (at) => show(at, { hour: "2-digit", minute: "2-digit" })
const long = (at) => show(at, { weekday: "long", day: "numeric", month: "long" }) + ", " + clock(at)
const today = () => new Date().toLocaleDateString("sv", { timeZone: zone }) // 2026-12-25
const next = (day, n) => new Date(Date.parse(day + "T00:00Z") + n * 864e5).toISOString().slice(0, 10)
const part = (day, options) => new Date(day + "T00:00Z").toLocaleDateString(S.lang, { timeZone: "UTC", ...options })
const cell = (name, ...inside) => { const e = make("td", null, name); e.append(...inside); return e }
const click = (text, name, fn) => { const b = make("button", text, name); b.type = "button"; press(b, fn); return b }
const states = { booked: "Booked", done: "Done", missed: "Did not come", cancelled: "Cancelled" }
const badge = (s) => make("span", t(states[s]), "badge " + ({ done: "ok", missed: "bad", booked: "info" }[s] || ""))
const about = (s) => s.minutes + " " + t("minutes") + (s.cents ? ", " + money(s.cents) : "")

// picker: service, day and time; both pages use it.
function picker(admin) {
  let service = null, day = today(), time = 0, turn = 0, services = []
  const mark = (box, on) => { for (const b of box.children) b.setAttribute("aria-pressed", b == on) }
  const pick = (one) => {
    time = one ? one.starts_at : 0
    $("book").hidden = !time
    if (!time) return
    $("when").textContent = service.name + ", " + long(time)
    $("staff").replaceChildren(...["", ...one.staff.filter(Boolean)].map((name) => { const o = make("option", name || t("Anyone")); o.value = name; return o }))
    $("staff").closest("label").hidden = one.staff.filter(Boolean).length < 2
  }
  const times = async () => {
    const mine = ++turn
    pick(null)
    if (!service) return
    const list = await api("GET", (admin ? "/admin/free?" : "/free?") + new URLSearchParams({ service: service.id, day }))
    if (mine != turn) return
    $("times").replaceChildren(...list.map((one) => { const b = make("button", clock(one.starts_at)); b.type = "button"; b.setAttribute("aria-pressed", false); b.onclick = () => { mark($("times"), b); pick(one) }; return b }))
    if (!list.length) $("times").append(make("p", t("No free time on this day. Choose another day."), "empty"))
  }
  const load = async () => {
    services = await api("GET", "/services")
    $("services").replaceChildren(...services.map((s) => {
      const b = click(null, "", async () => { service = s; mark($("services"), b); await times() })
      b.append(make("span", s.name), make("small", about(s)))
      b.setAttribute("aria-pressed", false)
      return b
    }))
    if (!services.length) return $("services").append(make("p", t("There is nothing to book yet."), "empty"))
    service = services.find((s) => s.id == service?.id) || services[0]
    mark($("services"), $("services").children[services.indexOf(service)])
    await times()
  }
  for (let i = 0; i <= Math.min(S.days, 365); i++) {
    const at = next(day, i), b = click(null, "", async () => { day = at; mark($("days"), b); await times() })
    b.append(make("span", part(at, { weekday: "short" })), make("b", part(at, { day: "numeric" })), make("span", part(at, { month: "short" })))
    b.setAttribute("aria-pressed", !i)
    $("days").append(b)
  }
  press($("book"), async () => {
    try {
      const b = await api("POST", admin ? "/admin/bookings" : "", { service: service.id, starts_at: time, staff: $("staff").value, name: $("name").value, phone: $("phone").value, note: $("note").value })
      $("said").textContent = t("Booked:") + " " + b.service + ", " + long(b.starts_at) + (b.staff ? ", " + b.staff : "")
      $("said").scrollIntoView({ block: "center" })
      if (admin) $("book").reset()
    } finally { await times() }
    await after()
  })
  let after = async () => {}
  return { load, then: (fn) => { after = fn } }
}

if (S.mode == "customer") {
  const p = picker(false)
  const mine = async () => {
    let list
    try {
      const r = await fetch(S.api + "/mine", { headers: { Accept: "application/json" } })
      if (r.status == 401) { $("enter").hidden = false; return }
      if (!r.ok) throw 0
      list = await r.json()
    } catch { return say("No connection, try again.") }
    if (!list.length) return
    const last = list[0]
    $("name").value ||= last.name
    $("phone").value ||= last.phone
    $("own").hidden = false
    $("mine").replaceChildren(...list.map((b) => {
      const tr = make("tr", null, b.status == "cancelled" ? "gone" : "")
      const open = b.status == "booked" && b.starts_at > Date.now()
      tr.append(cell("wrap", long(b.starts_at)), cell("wrap", b.service), cell("ph-hide", b.staff || "—"), cell("", open ? click(t("Cancel"), "stop", async () => { if (confirm(t("Cancel this booking?"))) { await api("POST", "/" + b.id + "/cancel"); await Promise.all([mine(), p.load()]) } }) : badge(b.status)))
      return tr
    }))
  }
  p.then(mine)
  Promise.all([p.load(), mine()]).catch((error) => say(error.message)).finally(() => { document.querySelector("main").hidden = false })
} else {
  const p = picker(true)
  let day = today()
  const plan = async () => {
    $("day").value = day
    $("title").textContent = part(day, { weekday: "long", day: "numeric", month: "long" })
    const list = await api("GET", "/admin/bookings?day=" + day), set = (b, status) => async () => { await api("PUT", "/admin/bookings/" + b.id, { status }); await Promise.all([plan(), p.load()]) }
    $("rows").replaceChildren(...list.map((b) => {
      const tr = make("tr", null, b.status == "cancelled" ? "gone" : ""), who = cell("wrap", b.name || "—"), act = cell("")
      who.append(make("small", b.phone))
      if (b.note) who.append(make("small", b.note))
      if (b.status == "booked") { const row = make("div", null, "row"); row.append(click(t("Done"), "go", set(b, "done")), click(t("Did not come"), "", set(b, "missed")), click(t("Cancel"), "stop", async () => { if (confirm(t("Cancel this booking?"))) await set(b, "cancelled")() })); act.append(row) } else act.append(badge(b.status))
      tr.append(cell("num", clock(b.starts_at) + "–" + clock(b.ends_at)), cell("", b.staff || "—"), who, cell("wrap", b.service), act)
      return tr
    }))
    $("nothing").hidden = list.length > 0
  }
  $("day").onchange = () => { if ($("day").value) { day = $("day").value; plan().catch((e) => say(e.message)) } }
  press($("before"), async () => { day = next(day, -1); await plan() })
  press($("after"), async () => { day = next(day, 1); await plan() })
  const services = async () => {
    const list = await api("GET", "/admin/services")
    $("s_rows").replaceChildren(...list.map((s) => {
      const tr = make("tr")
      tr.append(cell("wrap", click(s.name, "link", async () => { $("s_id").value = s.id; $("s_name").value = s.name; $("s_minutes").value = s.minutes; $("s_price").value = s.cents / whole || ""; $("s_staff").value = s.staff; $("s_hidden").checked = s.hidden; $("s_name").focus() })), cell("num", String(s.minutes)), cell("num", s.cents ? money(s.cents) : "—"), cell("ph-hide", s.staff || t("Everyone")), cell("", s.hidden ? make("span", t("Hidden"), "badge") : "",
        click(t("Delete"), "stop", async () => { if (confirm(t("Delete this service?"))) { await api("DELETE", "/admin/services/" + s.id); await Promise.all([services(), p.load()]) } })))
      return tr
    }))
  }
  press($("service"), async () => {
    await api("POST", "/admin/services", { id: $("s_id").value, name: $("s_name").value, minutes: Number($("s_minutes").value), cents: Math.round($("s_price").value * whole), staff: $("s_staff").value, hidden: $("s_hidden").checked })
    $("service").reset(); $("s_id").value = ""
    await Promise.all([services(), p.load()])
  })
  const off = async () => {
    const list = await api("GET", "/admin/off")
    $("o_rows").replaceChildren(...list.map((o) => { const tr = make("tr"); tr.append(cell("", part(o.day, { dateStyle: "full" })), cell("", o.staff || t("Everyone")), cell("", click(t("Open again"), "", async () => { await api("DELETE", "/admin/off", o); await Promise.all([off(), p.load()]) }))); return tr }))
    $("o_none").hidden = list.length > 0
  }
  for (const name of ["", ...S.staff.filter(Boolean)]) { const o = make("option", name || t("Everyone")); o.value = name; $("o_staff").append(o) }
  press($("off"), async () => { await api("PUT", "/admin/off", { day: $("o_day").value, staff: $("o_staff").value }); $("off").reset(); await Promise.all([off(), p.load()]) })
  p.then(plan)
  Promise.all([p.load(), plan(), services(), off()]).catch((error) => say(error.message)).finally(() => { document.querySelector("main").hidden = false })
}
