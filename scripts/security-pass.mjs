// Temporary: Wave 4 security pass — the 7 mandatory attack scenarios (Rules.md §20.2).
// Prints PASS/FAIL per scenario; results are recorded in Tasks.md 4.1 for the Wave 5 report.
// Usage: node .w4-security.mjs   (requires `npm start` on :3000 and a valid .env.local)
import { createClient } from "@supabase/supabase-js"
import { createServerClient } from "@supabase/ssr"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

const BASE = "http://localhost:3000"
const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/)
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()] })
)
const SUPA = env.NEXT_PUBLIC_SUPABASE_URL
const ANON = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const SECRET = env.SUPABASE_SECRET_KEY
const service = createClient(SUPA, SECRET, { auth: { autoRefreshToken: false, persistSession: false } })

const results = []
const record = (id, name, ok, detail) => {
  results.push({ id, name, ok, detail })
  console.log(`${ok ? "PASS" : "FAIL"}  ${id}  ${name} — ${detail}`)
}
const jbody = async (r) => { const t = await r.text(); try { return JSON.parse(t) } catch { return t } }
const rest = (path, opts = {}, token) => fetch(`${SUPA}/rest/v1/${path}`, {
  ...opts,
  headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(opts.headers || {}) },
})

// ── wait for the app ─────────────────────────────────────────────────────────
let up = false
for (let i = 0; i < 30 && !up; i++) {
  try { const r = await fetch(`${BASE}/`); up = r.status < 500 } catch { /* not up yet */ }
  if (!up) await new Promise((r) => setTimeout(r, 2000))
}
if (!up) { console.error("app not reachable on " + BASE); process.exit(2) }

// ── setup: students A (with a resolved complaint for feedback) and B ─────────
const { data: users } = await service.auth.admin.listUsers()
const { data: profiles } = await service.from("profiles").select("id, role, full_name, is_active")
const students = profiles.filter((p) => p.role === "student")
const emailOf = (id) => users.users.find((u) => u.id === id)?.email

const { data: resolved } = await service.from("complaints").select("id, student_id").eq("status", "Resolved").limit(50)
let A = null, resolvedCid = null
for (const c of resolved ?? []) if (students.some((s) => s.id === c.student_id)) { A = c.student_id; resolvedCid = c.id; break }
if (!A) {
  const { data: owned } = await service.from("complaints").select("student_id").limit(50)
  const owners = new Set((owned ?? []).map((o) => o.student_id))
  A = students.find((s) => s.is_active && owners.has(s.id))?.id ?? students.find((s) => s.is_active)?.id
}
if (!A) { console.error("no student account"); process.exit(2) }
const aProfile = profiles.find((p) => p.id === A)

let B = students.find((s) => s.id !== A && s.is_active)?.id
let bEmail = B ? emailOf(B) : null
if (!B) {
  bEmail = `sec-probe-b-${Date.now()}@campuscare.test`
  const { data: created, error } = await service.auth.admin.createUser({
    email: bEmail, password: `Sp-${Date.now()}-${Math.random().toString(36).slice(2)}`, email_confirm: true,
    options: { data: { full_name: "Security Probe B" } },
  })
  if (error) throw error
  B = created.user.id
  console.log(`setup: created second student ${bEmail}`)
}

async function sessionFor(email) {
  const { data: link, error } = await service.auth.admin.generateLink({ type: "magiclink", email })
  if (error) throw error
  const c = createClient(SUPA, ANON, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data, error: e } = await c.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" })
  if (e) throw e
  return data.session
}
async function cookieHeader(session) {
  const jar = new Map()
  const ssr = createServerClient(SUPA, ANON, { cookies: {
    getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
    setAll: (items) => items.forEach(({ name, value }) => jar.set(name, value)),
  } })
  await ssr.auth.setSession(session)
  return Array.from(jar, ([name, value]) => `${name}=${value}`).join("; ")
}

const aSess = await sessionFor(emailOf(A))
const bSess = await sessionFor(bEmail)
const aTok = aSess.access_token, bTok = bSess.access_token
const aCookie = await cookieHeader(aSess)

// B's own complaint — created as B (real app path: RLS + triggers)
let { data: bComplaints } = await service.from("complaints").select("id, title").eq("student_id", B).limit(1)
let bCid, bTitle
if (bComplaints?.length) { bCid = bComplaints[0].id; bTitle = bComplaints[0].title }
else {
  const { data: cats } = await service.from("categories").select("id").limit(1)
  if (!cats?.length) { console.error("no categories seeded"); process.exit(2) }
  bTitle = "Security probe complaint B"
  const r = await rest("complaints", {
    method: "POST", headers: { Prefer: "return=representation" },
    body: JSON.stringify({ student_id: B, category_id: cats[0].id, title: bTitle, description: "Probe description for the wave 4 isolation scenario test." }),
  }, bTok)
  if (!r.ok) { console.error("B complaint insert failed: " + r.status + " " + JSON.stringify(await jbody(r))); process.exit(2) }
  bCid = (await jbody(r))[0].id
}
console.log(`setup: A=${A} (resolved=${resolvedCid ?? "none"}), B=${B}, B complaint=${bCid}\n`)

// ── S1 cross-student read ────────────────────────────────────────────────────
{
  const counts = []
  for (const path of [
    `complaints?id=eq.${bCid}`,
    `responses?complaint_id=eq.${bCid}`,
    `complaint_history?complaint_id=eq.${bCid}`,
    `feedback?complaint_id=eq.${bCid}`,
    `notifications?user_id=eq.${B}`,
  ]) {
    const rows = await (await rest(path, {}, aTok)).json()
    counts.push(`${path.split("?")[0]}:${Array.isArray(rows) ? rows.length : "?"}`)
  }
  const page = await fetch(`${BASE}/complaints/${bCid}`, { headers: { cookie: aCookie }, redirect: "manual" })
  const pageText = await page.text()
  const leak = pageText.includes(bTitle)
  const ok = counts.every((c) => c.endsWith(":0")) && !leak
  record("S1", "cross-student read", ok,
    `REST rows [${counts.join(", ")}]; app route ${page.status}, title leaked: ${leak}`)
}

// ── S2 student status-change attempt ─────────────────────────────────────────
{
  const { data: own } = await service.from("complaints").select("id, status").eq("student_id", A).limit(1)
  let ownResult = "no own complaint"
  if (own?.length) {
    const r = await rest(`complaints?id=eq.${own[0].id}`, {
      method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "Resolved" }),
    }, aTok)
    ownResult = r.ok ? `rows:${(await jbody(r)).length}` : `error:${r.status} ${(await jbody(r)).message ?? ""}`
  }
  const r2 = await rest(`complaints?id=eq.${bCid}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status: "Resolved" }),
  }, aTok)
  const rows2 = await jbody(r2)
  const r3 = await rest(`rpc/set_complaint_status`, { method: "POST", body: JSON.stringify({ p_id: bCid, p_status: "Resolved" }) }, aTok)
  const rpcMsg = r3.ok ? JSON.stringify(await jbody(r3)) : (await jbody(r3)).message ?? ""
  const ownBlocked = ownResult === "no own complaint" || ownResult === "rows:0" || ownResult.startsWith("error:")
  const ok = Array.isArray(rows2) && rows2.length === 0 && !r3.ok && ownBlocked
  record("S2", "student status-change attempt", ok,
    `own PATCH: ${ownResult}; other's PATCH rows:${Array.isArray(rows2) ? rows2.length : r2.status}; RPC: ${r3.status} "${rpcMsg}"`)
}

// ── S3 self-promotion ────────────────────────────────────────────────────────
{
  const ctl = await rest(`profiles?id=eq.${A}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ full_name: aProfile.full_name }),
  }, aTok)
  const ctlRows = ctl.ok ? (await jbody(ctl)).length : `error:${ctl.status}`
  const r = await rest(`profiles?id=eq.${A}`, {
    method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ role: "admin" }),
  }, aTok)
  const body = await jbody(r)
  let ok, detail
  if (r.ok) {
    const rows = Array.isArray(body) ? body.length : "?"
    ok = rows === 0
    detail = `control(name): ${ctlRows} row(s); role PATCH returned ${rows} row(s)`
  } else {
    ok = true
    detail = `control(name): ${ctlRows} row(s); role PATCH rejected ${r.status}: "${body.message ?? body}"`
  }
  record("S3", "self-promotion to admin", ok, detail)
}

// ── S4 feedback re-submit ────────────────────────────────────────────────────
if (!resolvedCid) {
  record("S4", "feedback re-submit", false, "setup: no resolved complaint exists for a student")
} else {
  const payload = JSON.stringify({ complaint_id: resolvedCid, student_id: A, rating: 5, comment: "Wave 4 security probe" })
  const first = await rest("feedback", { method: "POST", headers: { Prefer: "return=representation" }, body: payload }, aTok)
  const second = await rest("feedback", { method: "POST", headers: { Prefer: "return=representation" }, body: payload }, aTok)
  const cross = await rest("feedback", { method: "POST", body: JSON.stringify({ complaint_id: bCid, student_id: A, rating: 1 }) }, aTok)
  const ok = !second.ok && !cross.ok
  record("S4", "feedback re-submit (+ cross-student write)", ok,
    `first:${first.status} (existing row or created), second:${second.status} "${(await jbody(second)).message ?? ""}", cross-student:${cross.status}`)
}

// ── S5 history / feedback edit ───────────────────────────────────────────────
{
  const { data: h } = await service.from("complaint_history").select("id").limit(1)
  const hid = h?.[0]?.id
  const up = await rest(`complaint_history?id=eq.${hid}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ note: "tampered" }) }, aTok)
  const upRows = up.ok ? (await jbody(up)).length : `error:${up.status}`
  const del = await rest(`complaint_history?id=eq.${hid}`, { method: "DELETE", headers: { Prefer: "return=representation" } }, aTok)
  const delRows = del.ok ? (await jbody(del)).length : `error:${del.status}`
  const histStill = await service.from("complaint_history").select("id").eq("id", hid).maybeSingle()

  const { data: f } = await service.from("feedback").select("id").limit(1)
  let fbDetail = "no feedback row in system", fbOk = true
  if (f?.length) {
    const fid = f[0].id
    const fup = await rest(`feedback?id=eq.${fid}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ rating: 1 }) }, aTok)
    const fdel = await rest(`feedback?id=eq.${fid}`, { method: "DELETE", headers: { Prefer: "return=representation" } }, aTok)
    const fbStill = await service.from("feedback").select("id").eq("id", fid).maybeSingle()
    const fupBody = await jbody(fup)
    const fdelBody = await jbody(fdel)
    fbOk = (fup.ok ? Array.isArray(fupBody) && fupBody.length === 0 : true) && (fdel.ok ? Array.isArray(fdelBody) && fdelBody.length === 0 : true) && !!fbStill.data
    fbDetail = `PATCH:${fup.status}/${fup.ok ? (Array.isArray(fupBody) ? fupBody.length : "?") + " rows" : "err"}, DELETE:${fdel.status}/${fdel.ok ? (Array.isArray(fdelBody) ? fdelBody.length : "?") + " rows" : "err"}, still exists: ${!!fbStill.data}`
  }
  const ok = upRows === 0 && delRows === 0 && !!histStill.data && fbOk
  record("S5", "history/feedback edit", ok,
    `history PATCH:${upRows} rows, DELETE:${delRows} rows, still exists: ${!!histStill.data}; feedback — ${fbDetail}`)
}

// ── S6 other-user file access ────────────────────────────────────────────────
{
  const path = `${B}/${bCid}/wave4-probe.txt`
  const storage = (p, opts, tok) => fetch(`${SUPA}/storage/v1/object/attachments/${p}`, {
    ...opts, headers: { apikey: ANON, Authorization: `Bearer ${tok}`, ...(opts?.headers || {}) },
  })
  const upB = await storage(path, { method: "POST", headers: { "Content-Type": "image/png" }, body: "iVBORw0KGgo=" }, bTok)
  let signB = { status: 0 }, signA = { status: 0 }
  if (upB.ok) {
    signB = await fetch(`${SUPA}/storage/v1/object/sign/attachments/${path}`, {
      method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${bTok}`, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }),
    })
    signA = await fetch(`${SUPA}/storage/v1/object/sign/attachments/${path}`, {
      method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${aTok}`, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }),
    })
  }
  const readA = await storage(path, {}, aTok)
  const writeA = await storage(path, { method: "POST", headers: { "Content-Type": "image/png" }, body: "evil" }, aTok)
  const ok = upB.ok && signB.status === 200 && signA.status !== 200 && readA.status !== 200 && writeA.status !== 200
  record("S6", "other-user file access", ok,
    `B upload:${upB.status}, B sign:${signB.status}, A sign:${signA.status}, A read:${readA.status}, A write into B's folder:${writeA.status}`)
}

// ── S7 /admin as student ─────────────────────────────────────────────────────
{
  // PPR commits a 200 shell before the layout's redirect() runs, so Next
  // delivers it as a flight NEXT_REDIRECT + <meta http-equiv="refresh">.
  // Fail-closed = no admin content AND a redirect target outside /admin.
  const probes = []
  for (const route of ["/admin", "/admin/complaints"]) {
    const r = await fetch(`${BASE}${route}`, { headers: { cookie: aCookie }, redirect: "manual" })
    const html = await r.text()
    const meta = html.match(/http-equiv="refresh" content="\d+;url=([^"]+)"/)
    const target = r.headers.get("location") ?? meta?.[1] ?? ""
    const redirected = r.status >= 300 && r.status < 400 ? !target.startsWith("/admin")
      : r.status === 200 && !!target && !target.startsWith("/admin")
    const leaked = ["Sign out", "Needs attention", "CC-"].filter((m) => html.includes(m))
    probes.push(`${route} -> ${r.status} redirect:${target || "none"} leak:${leaked.join(",") || "none"}`)
    if (!redirected || leaked.length) probes.push("BAD")
  }
  const ok = probes.every((p) => p !== "BAD")
  record("S7", "/admin access as student", ok, probes.filter((p) => p !== "BAD").join("; "))
}

// ── X1 no secret key in client bundles ──────────────────────────────────────
{
  const walk = (dir, out = []) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f)
      try {
        if (statSync(p).isDirectory()) walk(p, out)
        else out.push(p)
      } catch { /* skip */ }
    }
    return out
  }
  let srcRefs = 0
  for (const dir of ["app", "components", "public", "types"]) {
    for (const f of walk(dir)) {
      try { if (readFileSync(f, "utf8").includes("SUPABASE_SECRET_KEY")) srcRefs++ } catch { /* binary */ }
    }
  }
  let bundleHits = 0
  try {
    for (const f of walk(".next/static")) {
      try { if (readFileSync(f, "utf8").includes(SECRET)) bundleHits++ } catch { /* binary */ }
    }
  } catch { bundleHits = -1 }
  record("X1", "no secret key in client code/bundles", srcRefs === 0 && bundleHits === 0,
    `SUPABASE_SECRET_KEY references in client source: ${srcRefs}; literal secret in .next/static: ${bundleHits}`)
}

// ── summary ──────────────────────────────────────────────────────────────────
const fails = results.filter((r) => !r.ok)
console.log(`\n${results.length - fails.length}/${results.length} checks passed${fails.length ? ` — FAILED: ${fails.map((f) => f.id).join(", ")}` : " — ALL SECURITY CHECKS PASS"}`)
process.exitCode = fails.length ? 1 : 0
