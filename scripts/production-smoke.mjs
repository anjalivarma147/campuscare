// Wave 5 / task 5.4 — production smoke test: PRD Journeys 1 and 2 driven through the
// real production UI in a headless browser.
//
// Tooling: Playwright is a local-only convenience, NOT a project dependency
//   npm i --no-save playwright && npx playwright install chromium
//
// The script needs no Supabase secrets for the journeys themselves — every user-facing
// step goes through the production app (https://clever-chaja-c8237b.netlify.app).
// Two things do need server-side rights, so they run through the Supabase management API
// with a token supplied by the caller via env and never printed or committed:
//
//   PowerShell (reads the CLI credential from Windows Credential Manager, does not echo it):
//     $env:SUPA_MGMT_TOKEN = <token>; $env:SMOKE_RUN_ID = <epoch>; node scripts/production-smoke.mjs
//
//   SUPA_MGMT_TOKEN is used for exactly three things:
//     1. the documented one-time admin promotion (README "Creating the first admin")
//     2. read-only assertions the UI cannot show (resolved_at, history/notification counts)
//     3. re-running with the same SMOKE_RUN_ID (accounts are reused, complaints accumulate)
//
// Prints PASS/FAIL per check and exits non-zero on any failure. Results are recorded in
// Tasks.md 5.4 and reused by the Wave 5 report (REPORT.md).
import { chromium } from "playwright"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const BASE = "https://clever-chaja-c8237b.netlify.app"
const REF = "wueleqmlekhxdlzilsnc" // Supabase project used by the live Netlify site

// Stable per run so a failed run can be re-run without creating duplicate accounts.
const runAt = Number(process.env.SMOKE_RUN_ID || Date.now())
const studentEmail = `smoke-student-${runAt}@campuscare.test`
const adminEmail = `smoke-admin-${runAt}@campuscare.test`
// profiles.roll_no is UNIQUE, so the roll must be as unique as the email —
// a fixed value collides with any profile seeded by an earlier run.
const studentRoll = `CSE-${runAt}`
const adminRoll = `ADM-${runAt}`
const studentName = "Asha Nair"
const adminName = "Rohan Menon"
// Satisfies the shared Zod rule: >= 8 chars, >= 1 letter, >= 1 digit.
const password = `Smoke${runAt}9a`
// Contains a comma on purpose: the CSV export must quote it correctly (PRD §19 / 3.17).
const complaintTitle = "Water supply cut off in Block C, after 10 pm"
const complaintDescription =
  "The hot and cold water supply in Block C is switched off every night around 10 pm. " +
  "It has been happening for two weeks and affects first-year students who have 8 am classes. " +
  "Requesting a maintenance check on the overhead tank valve."
const adminNote = "Checked with the hostel warden - tank valve inspection pending."
const adminResponse = "Plumber scheduled for Friday"
const reopenReason = "The plumber visited but the supply was still off the same night."
// Changed through Settings during the run: a comma-bearing value that the CSV export
// must quote correctly (PRD §19 / 3.17), and it exercises the profile-edit path live.
const renamedStudent = "Nair, Asha"

let complaintId = null
let complaintNo = null
let studentUid = null
let adminUid = null
let attachmentPath = null
let baselineNotifications = 0
const workDir = mkdtempSync(join(tmpdir(), "campuscare-smoke-"))

// ── result recording ─────────────────────────────────────────────────────────
const results = []
const record = (id, name, ok, detail) => {
  results.push({ id, name, ok, detail })
  console.log(`${ok ? "PASS" : "FAIL"}  ${id}  ${name} — ${detail}`)
}
const fail = (id, name, detail) => record(id, name, false, detail)

// ── production DB access (management API, role `postgres`) ───────────────────
// The endpoint takes plain SQL (no bind parameters) and answers a single row as an
// object, multiple rows as an array — every result is normalised to an array here.
// It is the same endpoint/role the documented admin promotion runs through.
const MGMT = process.env.SUPA_MGMT_TOKEN
async function sql(query) {
  if (!MGMT) throw new Error("SUPA_MGMT_TOKEN is not set")
  const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${MGMT}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  })
  if (!r.ok) throw new Error(`management query failed: ${r.status} ${await r.text()}`)
  const j = await r.json()
  return Array.isArray(j) ? j : [j]
}
const q1 = async (query) => (await sql(query))[0] ?? null
/** Single quoted literal for the SQL above (emails/titles are script-generated). */
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`

// ── small helpers ────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function waitUntil(fn, { timeout = 45000, interval = 300, label = "condition" } = {}) {
  const deadline = Date.now() + timeout
  let last
  while (Date.now() < deadline) {
    try {
      last = await fn()
      if (last) return last
    } catch (e) {
      last = e
    }
    await sleep(interval)
  }
  throw new Error(`timed out waiting for ${label}: ${last instanceof Error ? last.message : last}`)
}

/** Run a stage; a failure is recorded but does not abort the remaining stages. */
async function stage(id, name, fn) {
  try {
    await fn()
  } catch (e) {
    fail(id, name, `aborted: ${e.message}`)
  }
}

/**
 * Wait for hydration before interacting. Production pages are static shells until the
 * client bundle runs; acting earlier either no-ops (filters) or submits the form natively
 * as a GET (auth forms render without method/action, so credentials would land in the URL).
 */
async function settle(page) {
  await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {})
  // 1 s after network idle: PPR shells hydrate later than their HTML arrives, and the
  // filter Selects silently no-op until the client bundle has attached (verified against
  // production: 400 ms was too short, 1 s works).
  await page.waitForTimeout(1000)
}
/**
 * Navigate with retries. Production occasionally stalls a navigation or an RSC fetch for
 * tens of seconds (edge/network flakiness observed during the 5.4 run — DB was healthy,
 * plain fetches were fast), so a single attempt is not enough for a reliable pass.
 */
async function go(page, path, attempts = 3) {
  let lastErr
  for (let i = 0; i < attempts; i++) {
    try {
      await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 45000 })
      await settle(page)
      return
    } catch (e) {
      lastErr = e
      console.log(`  [retry] ${path} attempt ${i + 1}/${attempts} failed: ${e.message.split("\n")[0]}`)
      await sleep(1500)
    }
  }
  throw lastErr
}

/** Registers the account, or logs in if this email already exists (re-run support). */
async function ensureAccount(page, { name, email, rollNo }) {
  const settle = async () => {
    // The destination h1 is only readable once the route has rendered (the URL changes
    // first), and the target differs per role: /dashboard → "Welcome back, X",
    // /admin (already-promoted re-run) → "Dashboard".
    await waitUntil(() => /\/(dashboard|admin)\/?$/.test(new URL(page.url()).pathname), {
      label: "post-auth redirect",
    })
    const target = /\/admin/.test(new URL(page.url()).pathname)
      ? page.getByRole("heading", { level: 1, name: "Dashboard" })
      : page.getByRole("heading", { level: 1, name: /^Welcome back/ })
    await target.waitFor({ timeout: 30000 })
    return new URL(page.url()).pathname
  }

  await go(page, "/register")
  await page.getByLabel("Full name").fill(name)
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Roll number (optional)").fill(rollNo)
  await page.getByLabel("Password", { exact: true }).fill(password)
  await page.getByLabel("Confirm password").fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  const how = await waitUntil(
    async () => {
      if (/\/(dashboard|admin)\/?$/.test(new URL(page.url()).pathname)) return "registered"
      const banner = await page.getByRole("alert").allInnerTexts()
      if (banner.some((t) => t.includes("Could not create the account"))) {
        const existing = await q1(`select 1 from auth.users where email = ${lit(email)}`)
        // The register action uses one generic message for every failure, so the
        // banner alone cannot distinguish "already registered" from a real error.
        if (existing) return "exists"
        throw new Error(`registration failed: ${banner.join(" | ")}`)
      }
      return null
    },
    { timeout: 25000, label: "registration result" }
  )
  if (how === "exists") {
    await go(page, "/login")
    await page.getByLabel("Email").fill(email)
    await page.getByLabel("Password", { exact: true }).fill(password)
    await page.getByRole("button", { name: "Sign in" }).click()
    const landed = await settle()
    return { how: "logged-in", landed }
  }
  const landed = await settle()
  return { how: "registered", landed }
}

async function signOut(page) {
  await page.getByRole("button", { name: "Sign out" }).first().click()
  await waitUntil(() => page.url().includes("/login"), { label: "logout redirect" })
}

/** Fills and submits the complaint form, returns the new complaint id + CC number. */
async function fileComplaint(page) {
  await go(page, "/complaints/new")
  await page.getByLabel("Title").fill(complaintTitle)
  await page.getByRole("combobox", { name: "Category" }).click()
  await page.getByRole("option", { name: "Hostel", exact: true }).click()
  await page.getByRole("radio", { name: "High", exact: true }).check({ force: true })
  await page.getByLabel("Description").fill(complaintDescription)
  await page.locator('input[type="file"]').setInputFiles(attachmentPath)
  await waitUntil(() => page.getByText(/attached/).first().isVisible(), { label: "attachment uploaded" })
  await page.getByRole("button", { name: "Submit complaint" }).click()
  // The toast lives for 4 s and the redirect races it — start watching before waiting
  // for the navigation, otherwise the confirmation can expire unread. The Copy ID
  // action must be counted while the toast is still on screen too: the redirect on
  // Netlify routinely outlasts the toast, so counting afterwards always misses it.
  let copyIdSeen = false
  const toastSeen = page
    .getByText(/Complaint submitted/)
    .first()
    .waitFor({ timeout: 30000 })
    .then(async () => {
      // The action button can render a frame after the toast text; poll briefly
      // (the toast only lives 4 s, so don't wait long).
      copyIdSeen = await waitUntil(
        async () => (await page.getByRole("button", { name: "Copy ID" }).count()) > 0,
        { timeout: 3000, interval: 200, label: "Copy ID action on the toast" }
      )
        .then(() => true)
        .catch(() => false)
      return true
    })
    .catch(() => false)
  await waitUntil(() => /\/complaints\/[0-9a-f-]{36}$/.test(page.url()), {
    timeout: 30000,
    label: "redirect to complaint detail",
  })
  const id = page.url().split("/complaints/")[1]
  const no = await page.getByText(/^CC-\d{4}-\d{6}$/).first().innerText()
  return { id, no, toastSeen: await toastSeen, copyIdSeen }
}

/** Admin status change through the real control: select → confirm dialog → toast.
 *  Returns which confirmation signal was observed: the toast lives 4 s, so under a
 *  stalled action response it can expire before we look — the status badge is the
 *  fallback evidence (the timeline/DB assertions downstream verify the change itself). */
async function changeStatus(page, from, to, note) {
  await page.getByLabel("Change status").click()
  await page.getByRole("option", { name: to, exact: true }).click()
  await page.getByRole("button", { name: `Update to ${to}` }).click()
  const dialog = page.getByRole("dialog")
  await dialog.waitFor()
  if (note) await dialog.getByLabel("Note (optional)").fill(note)
  await dialog.getByRole("button", { name: "Confirm update" }).click()
  await dialog.waitFor({ state: "hidden", timeout: 45000 })
  try {
    await page.getByText(`Status changed to ${to}`).first().waitFor({ timeout: 8000 })
    return "toast"
  } catch {
    await page.getByText(to, { exact: true }).first().waitFor({ timeout: 15000 })
    return "status badge (toast expired while the action response was stalled)"
  }
}

// Minimal RFC-4180-ish CSV parser (quotes, escaped quotes, CRLF) — the export claims to
// honour quotes/commas (3.17), so the assertions must parse rather than split.
function parseCsv(text) {
  const rows = []
  let row = []
  let cell = ""
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else inQuotes = false
      } else cell += c
    } else if (c === '"') inQuotes = true
    else if (c === ",") {
      row.push(cell)
      cell = ""
    } else if (c === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else if (c !== "\r") cell += c
  }
  if (cell.length || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.map((r, i) => (i === 0 ? r.map((c) => c.replace(/^\uFEFF/, "")) : r))
}

const localDate = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

// ── stages ───────────────────────────────────────────────────────────────────

/** Journey 1 start: anonymous guard, landing page, registration. */
async function journey1Registration(ctx) {
  const { student } = ctx

  await go(student, "/dashboard")
  await waitUntil(() => /\/login/.test(student.url()), { label: "anonymous guard redirect" })
  const next = new URL(student.url()).searchParams.get("next")
  record("G1", "anonymous → /login?next=… for protected routes", next === "/dashboard", `final ${student.url()}`)

  await go(student, "/")
  const h1 = await student.locator("h1").first().innerText()
  attachmentPath = join(workDir, "attachment.png")
  await student.screenshot({ path: attachmentPath }) // real image for the upload step
  record("G2", "landing page renders", h1.includes("Every complaint, accounted for."), `h1 = "${h1}"`)

  const reg = await ensureAccount(student, { name: studentName, email: studentEmail, rollNo: studentRoll })
  const dashH1 = await student.locator("h1").first().innerText()
  // Exact first name varies on re-runs (the run renames the student), so assert the
  // greeting shape plus the landing route rather than a hard-coded name.
  record(
    "J1.1",
    "Journey 1 — register lands the student on /dashboard",
    reg.landed === "/dashboard" && /^Welcome back, \S/.test(dashH1),
    `${reg.how}; landed=${reg.landed}; h1="${dashH1}"`
  )

  const u = await q1(`select id from auth.users where email = ${lit(studentEmail)}`)
  studentUid = u?.id ?? null
  const prof = studentUid ? await q1(`select role from public.profiles where id = ${lit(studentUid)}`) : null
  record(
    "J1.2",
    "signup auto-created profiles(role='student') — no role selector exists",
    prof?.role === "student",
    `profiles.role = ${prof?.role}`
  )
}

/** Journey 1 body: submit with attachment, timeline, signed-URL download. */
async function journey1Submission(ctx) {
  const { student } = ctx

  const { id, no, toastSeen, copyIdSeen } = await fileComplaint(student)
  complaintId = id
  complaintNo = no
  record("J1.3", "complaint submitted → detail page with CC- id", /^CC-\d{4}-\d{6}$/.test(no), `${no} (${id})`)

  record(
    "J1.4",
    "confirmation toast with copyable ID",
    toastSeen && copyIdSeen,
    `toast seen during redirect=${toastSeen}, Copy ID action on the toast=${copyIdSeen}`
  )

  const row = await q1(
    `select status, student_id, priority, attachments from public.complaints where id = ${lit(id)}`
  )
  const created = await q1(
    `select count(*)::int as n from public.complaint_history where complaint_id = ${lit(id)} and to_status = 'Submitted'`
  )
  const hasAttachment = Array.isArray(row?.attachments) && row.attachments.length >= 1
  record(
    "J1.5",
    "insert path: status=Submitted, own student_id, creation history row, attachment stored",
    row?.status === "Submitted" && row?.student_id === studentUid && created?.n === 1 && hasAttachment,
    `status=${row?.status}, student matches=${row?.student_id === studentUid}, history rows=${created?.n}, attachments=${row?.attachments?.length}`
  )

  await student.getByRole("tab", { name: "Timeline" }).click()
  const timeline = await student.getByRole("list", { name: "Complaint timeline" }).innerText()
  record("J1.6", "timeline shows the creation entry", timeline.includes("Complaint created"), `timeline: ${timeline.replace(/\s+/g, " ").slice(0, 120)}`)

  // The attachment link lives on the Overview tab — go back to it first.
  await student.getByRole("tab", { name: "Overview" }).click()
  const link = student.locator("a", { hasText: /opens for 15 minutes/ }).first()
  await link.waitFor({ timeout: 10000 })
  const href = await link.getAttribute("href")
  const res = await fetch(href)
  const buf = Buffer.from(await res.arrayBuffer())
  record(
    "J1.7",
    "attachment downloadable via short-lived signed URL",
    res.status === 200 && buf.length > 0 && /token=/.test(href ?? ""),
    `HTTP ${res.status}, ${buf.length} bytes, expires-in-token present=${/token=/.test(href ?? "")}`
  )

  // Baseline for the realtime check: the student sits on /notifications and never
  // reloads it again — every later arrival must arrive live. A re-run already has
  // notifications from earlier runs, so capture the count instead of requiring empty.
  await go(student, "/notifications")
  await waitUntil(
    async () => (await student.locator("main li").count()) > 0 ||
      (await student.getByText("You're all caught up.").isVisible()),
    { label: "notifications page rendered" }
  )
  baselineNotifications = await student.locator("main li").count()
  record(
    "J1.8",
    "notifications page ready as the never-reloaded realtime baseline",
    true,
    `${baselineNotifications} rows already on the page (unread from earlier runs may exist)`
  )
}

/** Journey 2 precondition: register a second account, promote it with the documented SQL. */
async function adminSetup(ctx) {
  const { admin } = ctx

  await go(admin, "/admin")
  await waitUntil(() => /\/login/.test(admin.url()), { label: "anonymous admin guard" })
  record("G3", "anonymous → /login for /admin", new URL(admin.url()).searchParams.get("next") === "/admin", admin.url())

  const reg = await ensureAccount(admin, { name: adminName, email: adminEmail, rollNo: adminRoll })
  const h1 = await admin.locator("h1").first().innerText()
  // Fresh run: registration must land on the student dashboard. Re-run with an already
  // promoted account: the login path goes straight to /admin (noted in the detail).
  const ok = reg.landed === "/dashboard" ? h1.includes("Welcome back") : reg.landed === "/admin"
  record(
    "J2.1",
    "admin candidate registers as a student (no self-service role path)",
    ok,
    `${reg.how}; landed=${reg.landed}; h1="${h1}"`
  )
  await signOut(admin)
}

async function promoteAdmin() {
  try {
    const u = await q1(`select id from auth.users where email = ${lit(adminEmail)}`)
    if (!u?.id) return fail("J2.2", "one-time admin promotion (documented SQL)", "no auth user for " + adminEmail)
    adminUid = u.id
    await sql(`update public.profiles set role = 'admin' where id = ${lit(u.id)}`)
    const p = await q1(`select role from public.profiles where id = ${lit(u.id)}`)
    record("J2.2", "one-time admin promotion (documented SQL)", p?.role === "admin", `profiles.role = ${p?.role}`)
  } catch (e) {
    fail("J2.2", "one-time admin promotion (documented SQL)", e.message)
  }
}

/** Journey 2: admin sign-in, dashboard, filter → open → status changes → response. */
async function adminTriage(ctx) {
  const { admin } = ctx

  await go(admin, "/admin")
  await waitUntil(() => /\/login/.test(admin.url()), { label: "promoted admin is signed out" })
  await admin.getByLabel("Email").fill(adminEmail)
  await admin.getByLabel("Password", { exact: true }).fill(password)
  await admin.getByRole("button", { name: "Sign in" }).click()
  await waitUntil(() => /\/admin/.test(admin.url()) && !/\/login/.test(admin.url()), {
    timeout: 20000,
    label: "admin login redirect",
  })
  record("J2.3", "promoted admin lands on /admin after sign-in", true, admin.url())

  await admin.getByRole("heading", { name: "Needs attention" }).waitFor({ timeout: 30000 })
  const stats = await admin.locator('section[aria-label="Key figures"]').innerText()
  const needs = await admin.getByRole("heading", { name: "Needs attention" }).locator("xpath=ancestor::section").innerText()
  // Needs attention deliberately shows the 5 OLDEST open complaints (longest-waiting
  // first — getNeedsAttention, created_at ASC), so a brand-new complaint is only in
  // the list while fewer than 5 older open ones exist. Assert the real contract:
  // the section shows exactly the five oldest open complaint numbers from the DB.
  const oldestOpen = await sql(
    `select complaint_no from public.complaints
     where status in ('Submitted', 'Under Review', 'In Progress', 'Reopened')
     order by created_at asc limit 5`
  )
  const expectedNos = oldestOpen.map((r) => r.complaint_no)
  const shownNos = [...needs.matchAll(/CC-\d{4}-\d{6}/g)].map((m) => m[0])
  const sameSet =
    shownNos.length === expectedNos.length && expectedNos.every((no) => shownNos.includes(no))
  record(
    "J2.4",
    "dashboard shows live stats + Needs attention lists the oldest open complaints",
    /Open complaints/.test(stats) && sameSet,
    `stats: ${stats.replace(/\s+/g, " ").slice(0, 80)}; shown=[${shownNos.join(", ")}] expected oldest 5=[${expectedNos.join(", ")}]`
  )

  await go(admin, "/admin/complaints")
  // Apply the filters ONE AT A TIME and wait for each URL push to commit before
  // clicking the next: a filter click starts an RSC navigation that takes ~2 s to
  // land, and firing the second click while the first is in flight makes the router
  // cancel the pending push — with the old 1.5 s re-apply loop every push was
  // aborted before it could commit, so neither param ever reached the URL
  // (reproduced directly against production).
  await waitUntil(
    async () => {
      if (admin.url().includes("status=Submitted") && admin.url().includes("priority=High")) return true
      if (!admin.url().includes("status=Submitted")) {
        await admin.getByRole("combobox", { name: "Filter by status" }).click()
        await admin.getByRole("option", { name: "Submitted", exact: true }).click()
        await waitUntil(() => admin.url().includes("status=Submitted"), {
          timeout: 8000,
          interval: 250,
        }).catch(() => {})
      } else if (!admin.url().includes("priority=High")) {
        await admin.getByRole("combobox", { name: "Filter by priority" }).click()
        await admin.getByRole("option", { name: "High", exact: true }).click()
        await waitUntil(() => admin.url().includes("priority=High"), {
          timeout: 8000,
          interval: 250,
        }).catch(() => {})
      }
      return admin.url().includes("status=Submitted") && admin.url().includes("priority=High")
    },
    { timeout: 60000, interval: 2000, label: "filters pushed to URL" }
  )
  const rowLink = admin.getByRole("link", { name: complaintNo })
  await rowLink.waitFor({ timeout: 30000 })
  const rows = await admin.locator("tbody tr").count()
  // The table must show exactly the rows matching BOTH filters — compare against the
  // DB rather than hard-coding, since earlier runs of this script add complaints.
  const expected = await q1(
    `select count(*)::int as n from public.complaints where status = 'Submitted' and priority = 'High'`
  )
  record(
    "J2.5",
    "filters compose with AND, are bookmarkable, and find the complaint",
    admin.url().includes("status=Submitted") && admin.url().includes("priority=High") &&
      rows === expected?.n && (await rowLink.count()) === 1,
    `url=${admin.url().replace(BASE, "")}; rows=${rows}, DB matches=${expected?.n}`
  )

  await rowLink.click()
  await waitUntil(() => admin.url().includes("/admin/complaints/"), { label: "open complaint detail" })

  const signal1 = await changeStatus(admin, "Submitted", "Under Review", adminNote)
  await admin.getByRole("tab", { name: "Timeline" }).click()
  const timeline = await admin.getByRole("list", { name: "Complaint timeline" }).innerText()
  record(
    "J2.6",
    "Submitted → Under Review with a history note",
    timeline.includes("Under Review") && timeline.includes(adminNote),
    `confirmed via ${signal1}; timeline contains Under Review=${timeline.includes("Under Review")}, note=${timeline.includes(adminNote)}`
  )

  await admin.getByRole("tab", { name: "Overview" }).click()
  await admin.locator("#admin-response").fill(adminResponse)
  await admin.getByRole("button", { name: "Send response" }).click()
  await admin.getByText("Response sent to the student").waitFor({ timeout: 30000 })
  const thread = await admin
    .locator("h2", { hasText: "Response thread" })
    .locator("xpath=ancestor::section")
    .innerText()
  record(
    "J2.7",
    "response sent and attributed to the acting admin",
    thread.includes(adminResponse) && thread.includes(adminName),
    `thread shows response=${thread.includes(adminResponse)}, author=${thread.includes(adminName)}`
  )

  await changeStatus(admin, "Under Review", "In Progress")
  await changeStatus(admin, "In Progress", "Resolved")
  const panel = await admin.getByLabel("Change status").count()
  const noMore = await admin.getByText("No further transitions available.").count()
  record(
    "J2.8",
    "In Progress → Resolved; disallowed transitions no longer offered",
    panel === 0 && noMore > 0,
    `status select present=${panel}, "No further transitions available"=${noMore}`
  )

  const c = await q1(`select status, resolved_at from public.complaints where id = ${lit(complaintId)}`)
  const hist = await q1(`select count(*)::int as n from public.complaint_history where complaint_id = ${lit(complaintId)}`)
  const resp = await q1(
    `select count(*)::int as n from public.responses where complaint_id = ${lit(complaintId)} and author_id = ${lit(adminUid)}`
  )
  const notif = await sql(
    `select type, count(*)::int as n from public.notifications where complaint_id = ${lit(complaintId)} and user_id = ${lit(
      studentUid
    )} group by type order by type`
  )
  const nMap = Object.fromEntries(notif.map((r) => [r.type, r.n]))
  record(
    "J2.9",
    "DB: Resolved + resolved_at set, 4 history rows, response author = admin, student notified",
    c?.status === "Resolved" && !!c?.resolved_at && hist?.n === 4 && resp?.n === 1 &&
      nMap.status_changed === 3 && nMap.admin_response === 1 && nMap.feedback_request === 1,
    `status=${c?.status}, resolved_at=${!!c?.resolved_at}, history=${hist?.n}, responses=${resp?.n}, student notifications=${JSON.stringify(nMap)}`
  )
}

/** Realtime bell + student-side loop: live notifications, feedback, reopen, admin loop-back. */
async function realtimeAndStudentLoop(ctx) {
  const { student, admin } = ctx

  // student has been sitting on /notifications since before the first status change.
  await waitUntil(
    async () =>
      /\/notifications/.test(new URL(student.url()).pathname) &&
      (await student.locator("main li").count()) > baselineNotifications,
    { timeout: 25000, label: "notifications arriving live (no reload)" }
  )
  const items = await student.locator("main li").count()
  const bell = await student.locator('button[aria-label^="Notifications"]').count()
  record(
    "R1",
    "realtime: student sees status/response notifications without reloading",
    items > baselineNotifications && bell >= 1,
    `${baselineNotifications} → ${items} rows on the never-reloaded page; bell present=${bell >= 1}`
  )

  await go(student, `/complaints/${complaintId}`)
  const overview = await student
    .locator("h2", { hasText: "Administrator responses" })
    .locator("xpath=ancestor::section")
    .innerText()
  const badge = await student.getByText("Resolved").first().isVisible()
  record(
    "J1.9",
    "student sees the admin response + Resolved status on the detail page",
    overview.includes(adminResponse) && overview.includes(adminName) && badge,
    `response=${overview.includes(adminResponse)}, author=${overview.includes(adminName)}, Resolved badge=${badge}`
  )

  await student.getByRole("tab", { name: "Feedback" }).click()
  await student.getByRole("radio", { name: "4 stars" }).click()
  await student.locator("#feedback-comment").fill("Valve was replaced the next morning, supply is back to normal.")
  await student.getByRole("button", { name: "Submit feedback" }).click()
  await student.getByText(/feedback is on record/).waitFor({ timeout: 30000 })
  const locked = await student.getByText("Your feedback is on record and cannot be edited.").isVisible()
  const submitLeft = await student.getByRole("button", { name: "Submit feedback" }).count()
  record(
    "J1.10",
    "feedback 4/5 saved once, then read-only (no re-submit path)",
    locked && submitLeft === 0,
    `read-only summary=${locked}, submit button remaining=${submitLeft}`
  )
  const fb = await q1(`select count(*)::int as n from public.feedback where complaint_id = ${lit(complaintId)}`)
  record("J1.11", "exactly one feedback row ever (DB)", fb?.n === 1, `feedback rows = ${fb?.n}`)

  await student.getByRole("tab", { name: "Overview" }).click()
  await student.getByRole("button", { name: "Reopen complaint" }).click()
  const dialog = student.getByRole("dialog")
  await dialog.waitFor()
  await student.locator("#reason").fill(reopenReason)
  await dialog.getByRole("button", { name: "Reopen", exact: true }).click()
  // The toast only lives 4 s and can expire while the action response stalls;
  // the status badge (and the DB assertions below) are the reliable evidence.
  await dialog.waitFor({ state: "hidden", timeout: 45000 })
  const reopenToast = await student
    .getByText("Complaint reopened")
    .first()
    .waitFor({ timeout: 5000 })
    .then(() => true)
    .catch(() => false)
  const reopened = await waitUntil(
    async () => (await student.getByText("Reopened").first().isVisible()) ? true : null,
    { timeout: 15000, label: "reopened badge" }
  )
    .then(() => true)
    .catch(() => false)
  const c = await q1(`select status, resolved_at from public.complaints where id = ${lit(complaintId)}`)
  const adminNotif = await q1(
    `select count(*)::int as n from public.notifications where complaint_id = ${lit(
      complaintId
    )} and user_id = ${lit(adminUid)} and type = 'reopen'`
  )
  record(
    "J1.12",
    "reopen flow: status=Reopened, resolved_at cleared, admin notified",
    reopened && c?.status === "Reopened" && !c?.resolved_at && adminNotif?.n >= 1,
    `badge=${reopened}, toast=${reopenToast}, status=${c?.status}, resolved_at cleared=${!c?.resolved_at}, admin reopen notifications=${adminNotif?.n}`
  )

  // Journey 2 loop-back: Reopened → Under Review.
  await admin.reload({ waitUntil: "domcontentloaded" })
  await changeStatus(admin, "Reopened", "Under Review")
  const hist = await q1(`select count(*)::int as n from public.complaint_history where complaint_id = ${lit(complaintId)}`)
  const after = await q1(`select status from public.complaints where id = ${lit(complaintId)}`)
  record(
    "J2.10",
    "Journey 2 loop-back: Reopened → Under Review (allowed transition)",
    after?.status === "Under Review" && hist?.n === 6,
    `status=${after?.status}, history rows=${hist?.n} (creation + 5 transitions)`
  )
}

/** Student settings: edit the profile name (PRD 3.10) — also makes the CSV quote a comma. */
async function studentSettings(ctx) {
  const { student } = ctx

  await go(student, "/settings")
  await student.locator("#fullName").waitFor()
  await student.locator("#fullName").fill(renamedStudent)
  await student.getByRole("button", { name: "Save profile" }).click()
  await student.getByText("Your profile was updated.").first().waitFor({ timeout: 30000 })

  const shell = await student.locator('button:has-text("Nair")').count()
  const db = await q1(`select full_name from public.profiles where id = ${lit(studentUid)}`)
  record(
    "SET1",
    "profile name edit persists and reflects in the shell",
    db?.full_name === renamedStudent && shell >= 1,
    `db=${db?.full_name}, shell shows "Nair"=${shell >= 1}`
  )
}

/** Reports: period selector + CSV export honouring the active filters (PRD §19). */
async function reportsExport(ctx) {
  const { admin } = ctx

  await go(admin, "/admin/complaints")
  await admin.getByRole("combobox", { name: "Filter by priority" }).click()
  await admin.getByRole("option", { name: "High", exact: true }).click()
  // Read the export label and table only after the filter's URL push commits —
  // otherwise the count on the button and the rows on screen can disagree with
  // the CSV the server produces from the URL (same race as S5).
  await waitUntil(() => admin.url().includes("priority=High"), {
    timeout: 15000,
    interval: 250,
    label: "priority filter pushed to URL (export)",
  })
  await admin.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {})
  const exportBtn = admin.getByRole("button", { name: /Export CSV/ })
  await exportBtn.waitFor()
  const label = (await exportBtn.innerText()).trim()
  const claimed = Number(label.match(/\((\d+)\)/)?.[1] ?? -1)
  const tableRows = await admin.locator("tbody tr").count()

  const [download] = await Promise.all([admin.waitForEvent("download"), exportBtn.click()])
  const suggested = download.suggestedFilename()
  const expected = `campuscare-complaints-${localDate()}.csv`
  const csvPath = join(workDir, suggested)
  await download.saveAs(csvPath)
  const csvText = readFileSync(csvPath, "utf8")
  const rows = parseCsv(csvText)
  const header = rows[0]
  const data = rows.slice(1)
  const ours = data.find((r) => r[0] === complaintNo)
  // The student was renamed to a comma-bearing value earlier in the run, so the export
  // must quote it: raw file contains "Nair, Asha" and the parsed field round-trips.
  const quotedComma = csvText.includes('"Nair, Asha"')
  const studentRoundTrip = ours ? ours[2] === renamedStudent : false
  // The complaint is Reopened by this point in the journey; compare against the
  // live DB rather than a status hardcoded for an earlier stage of the script.
  const dbStatus = await q1(
    `select status from public.complaints where complaint_no = ${lit(complaintNo)}`
  )
  const statusOk = ours && dbStatus ? ours[5] === dbStatus.status : false

  record(
    "E1",
    "CSV export: filename, row count = filtered table count, quotes/commas handled",
    suggested === expected && claimed === tableRows && data.length === claimed && header.length === 8 &&
      quotedComma && studentRoundTrip && statusOk,
    `file=${suggested} (expected ${expected}); label=${claimed}, table rows=${tableRows}, csv rows=${data.length}, ` +
      `columns=${header.length}, quoted comma=${quotedComma}, name round-trip=${studentRoundTrip}, status=${ours?.[5]}`
  )

  await go(admin, "/admin/reports")
  const h1 = await admin.locator("h1").first().innerText()
  const charts = await admin.locator("h2").count()
  record("E2", "reports page renders with its chart set", h1 === "Reports & analytics" && charts >= 4, `h1="${h1}", h2 count=${charts}`)
}

/** Security spot-check on production: a student session must never reach /admin (S7). */
async function securitySpotCheck(ctx) {
  const { student } = ctx

  await go(student, "/admin")
  await waitUntil(() => !/\/admin/.test(new URL(student.url()).pathname), { label: "student redirected off /admin" })
  const html = await student.content()
  const leaks = ["Needs attention", "Export CSV", "Key figures", "Back to queue"].filter((m) => html.includes(m))
  record(
    "SEC1",
    "production S7: student session on /admin → /dashboard, zero admin content",
    student.url().endsWith("/dashboard") && leaks.length === 0,
    `final=${student.url().replace(BASE, "")}, leaked markers: ${leaks.join(", ") || "none"}`
  )

  const anon = await ctx.browser.newContext()
  const p = await anon.newPage()
  await go(p, "/admin")
  await waitUntil(() => /\/login/.test(p.url()), { label: "anon admin guard" })
  record(
    "SEC2",
    "production: anonymous /admin and /dashboard both redirect to /login",
    p.url().includes("/login"),
    new URL(p.url()).pathname + new URL(p.url()).search
  )
  await anon.close()
}

// ── runner ───────────────────────────────────────────────────────────────────
async function main() {
  if (!MGMT) {
    console.error("SUPA_MGMT_TOKEN missing — see the header comment of this file.")
    process.exit(2)
  }
  console.log(`production smoke test — run ${runAt}, accounts: ${studentEmail} / ${adminEmail}\n`)

  const browser = await chromium.launch({ headless: true })
  const studentCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const student = await studentCtx.newPage()
  const admin = await adminCtx.newPage()
  student.setDefaultTimeout(45000)
  admin.setDefaultTimeout(45000)
  for (const p of [student, admin]) p.on("pageerror", (e) => console.log(`  [pageerror] ${e.message}`))
  const ctx = { browser, student, admin, studentCtx, adminCtx }

  try {
    await stage("S1", "Journey 1 — registration", () => journey1Registration(ctx))
    await stage("S2", "Journey 1 — complaint submission", () => journey1Submission(ctx))
    await stage("S3", "Journey 2 — admin account setup", () => adminSetup(ctx))
    await stage("S4", "Journey 2 — admin promotion", () => promoteAdmin())
    await stage("S5", "Journey 2 — admin triage", () => adminTriage(ctx))
    await stage("S6", "realtime + student loop (feedback, reopen)", () => realtimeAndStudentLoop(ctx))
    await stage("S6b", "student settings (profile edit)", () => studentSettings(ctx))
    await stage("S7", "reports + CSV export", () => reportsExport(ctx))
    await stage("S8", "security spot-check", () => securitySpotCheck(ctx))
  } finally {
    await browser.close().catch(() => {})
    rmSync(workDir, { recursive: true, force: true })
  }

  const fails = results.filter((r) => !r.ok)
  console.log(
    `\n${results.length - fails.length}/${results.length} checks passed` +
      (fails.length ? ` — FAILED: ${fails.map((f) => f.id).join(", ")}` : " — ALL PRODUCTION SMOKE CHECKS PASS")
  )
  process.exitCode = fails.length ? 1 : 0
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
