// scripts/prod-journey.mjs — task 5.4 production smoke test.
//
// Runs both PRD journeys against the LIVE deployment and the production
// Supabase project, using exactly the operations the app's Server Actions
// use (same tables, RPCs, storage paths and RLS roles — see
// lib/actions/*). The React wiring itself was verified in Wave 4; this
// script proves the production backend + deployed app serve those flows.
//
// Requires SUPA_MGMT_TOKEN (Supabase management token) in the environment
// for the documented admin-promotion step. No secret is stored in this file.
//
// Usage: $env:SUPA_MGMT_TOKEN = '<token>'; node scripts/prod-journey.mjs
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const PROD_URL = "https://yaojttysmayrpjcntgnq.supabase.co";
const PUB = "sb_publishable_QkR_xmUm4JZ-X4SWuEveTQ_ZpSnP50D";
// Primary production host (Netlify auto-deploy); override with JOURNEY_SITE to
// run the same checks against the secondary Vercel deployment.
const SITE = process.env.JOURNEY_SITE ?? "https://clever-chaja-c8237b.netlify.app";
const MGMT = process.env.SUPA_MGMT_TOKEN ?? "";
const PW = "CampusCare#2026";

const STUDENT = {
  email: "aarav.sharma@campuscare.dev",
  full_name: "Aarav Sharma",
  roll_no: "CS2024001",
};
const ADMIN = {
  email: "diya.patel@campuscare.dev",
  full_name: "Diya Patel",
  roll_no: "CS2024002",
};

const results = [];
function check(name, cond, detail = "") {
  results.push({ name, pass: Boolean(cond), detail });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}
function fatal(msg) {
  console.error(`FATAL: ${msg}`);
  process.exit(1);
}

const client = (persist = false) =>
  createClient(PROD_URL, PUB, { auth: { persistSession: persist, autoRefreshToken: false } });

async function register(who) {
  const c = client();
  let { data, error } = await c.auth.signUp({
    email: who.email,
    password: PW,
    options: { data: { full_name: who.full_name, roll_no: who.roll_no } },
  });
  if (error && /already/i.test(error.message)) {
    // Re-run friendly: sign in instead.
    ({ data, error } = await c.auth.signInWithPassword({ email: who.email, password: PW }));
  }
  if (error || !data.session) fatal(`register ${who.email}: ${error?.message ?? "no session"}`);
  return data.session;
}

async function cookieFor(session) {
  const jar = new Map();
  const s = createServerClient(PROD_URL, PUB, {
    cookies: {
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      setAll: (l) => l.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  await s.auth.setSession(session);
  return [...jar.entries()].map(([n, v]) => `${n}=${v}`).join("; ");
}

async function page(path, cookie) {
  const res = await fetch(SITE + path, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
  });
  return { status: res.status, body: await res.text(), loc: res.headers.get("location") };
}

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/yaojttysmayrpjcntgnq/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${MGMT}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) fatal(`management SQL ${res.status}: ${await res.text()}`);
  return res.json();
}

if (!MGMT) fatal("SUPA_MGMT_TOKEN not set (needed for the documented admin promotion).");

console.log("— 5.4 production journey —");

// ── 1. Register both roles (autoconfirm, mirrors registerAction metadata) ──
const OTHER_STUDENT = {
  email: "rohan.verma@campuscare.dev",
  full_name: "Rohan Verma",
  roll_no: "CS2024003",
};
const sessionA = await register(STUDENT);
const sessionB = await register(ADMIN);
const sessionC = await register(OTHER_STUDENT);
check("register students + admin (autoconfirm)", true, `${STUDENT.email}, ${ADMIN.email}, ${OTHER_STUDENT.email}`);

// ── 2. Promote the second account with the documented SQL (README) ──
await sql(`UPDATE profiles SET role = 'admin' WHERE id = '${sessionB.user.id}'`);
const [promo] = await sql(`SELECT role FROM profiles WHERE id = '${sessionB.user.id}'`);
check("admin promotion SQL (documented procedure)", promo.role === "admin", `role=${promo.role}`);

const A = client();
const B = client();
await A.auth.setSession(sessionA);
await B.auth.setSession(sessionB);

// ── 3. Category lookup (seeded data) ──
const { data: cats } = await A.from("categories").select("id, name").eq("is_active", true).limit(1);
const cat = cats?.[0];
check("seeded active category readable", Boolean(cat), cat?.name ?? "none");

// ── 4. Attachment upload + signed URL download (FR-03) ──
const cid = randomUUID();
const pdfName = "hostel-maintenance-receipt.pdf";
const pdfPath = `${sessionA.user.id}/${cid}/${pdfName}`;
const pdfBytes = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
  "utf8"
);
const { error: upErr } = await A.storage
  .from("attachments")
  .upload(pdfPath, pdfBytes, { contentType: "application/pdf" });
check("attachment upload to own folder", !upErr, upErr?.message ?? pdfPath);

const { data: signed, error: signErr } = await A.storage
  .from("attachments")
  .createSignedUrl(pdfPath, 120);
let downloadOk = false;
if (!signErr && signed?.signedUrl) {
  const r = await fetch(signed.signedUrl);
  downloadOk = r.ok && (await r.text()).startsWith("%PDF");
}
check("attachment download via signed URL", downloadOk);

// S6 on production: a *different student* must be denied. An admin MAY sign
// (attachments_select_own_or_admin, Architecture.md §11) — that's the control
// proving the sign path itself works.
const C = client();
await C.auth.setSession(sessionC);
const { error: crossErr } = await C.storage.from("attachments").createSignedUrl(pdfPath, 60);
check("other student cannot sign my file (S6)", Boolean(crossErr), crossErr ? "denied" : "ALLOWED!");
const { error: adminSignErr } = await B.storage.from("attachments").createSignedUrl(pdfPath, 60);
check("admin can sign any attachment (by design, §11 control)", !adminSignErr, adminSignErr?.message ?? "signed");

// ── 5. Submit complaint exactly like createComplaintAction ──
const attachmentMeta = [
  { path: pdfPath, name: pdfName, size: pdfBytes.length, type: "application/pdf" },
];
const { data: created, error: cErr } = await A.from("complaints")
  .insert({
    id: cid,
    student_id: sessionA.user.id,
    category_id: cat.id,
    title: "Hostel Block C water supply interrupted since Friday",
    description:
      "Tap water in Block C has not run since Friday morning. Reported to the caretaker twice; floor 2 and 3 are worst affected and buckets are being carried from the ground floor.",
    priority: "High",
    attachments: attachmentMeta,
  })
  .select("id, complaint_no, status")
  .single();
check("complaint submitted (client UUID + trigger complaint_no)", !cErr && /^CC-/.test(created?.complaint_no ?? ""), cErr?.message ?? created?.complaint_no);

const { data: own } = await A.from("complaints").select("id, status").eq("id", cid);
check("student reads own complaint (RLS)", own?.length === 1, `rows=${own?.length}`);

// ── 6. Student cannot change status directly (S2 re-check on production) ──
const { data: denied } = await A.from("complaints")
  .update({ status: "Resolved" })
  .eq("id", cid)
  .select("id");
check("student status UPDATE denied by RLS (S2 re-check)", denied?.length === 0, `rows=${denied?.length}`);
const { error: rpcDeny } = await A.rpc("set_complaint_status", {
  p_id: cid, p_status: "Resolved", p_note: "self-promotion attempt",
});
check("student set_complaint_status denied", Boolean(rpcDeny), rpcDeny?.code ?? rpcDeny?.message ?? "");

// ── 7. Page-level checks over HTTPS with real sessions ──
const cookieA = await cookieFor(sessionA);
const cookieB = await cookieFor(sessionB);
const dash = await page("/dashboard", cookieA);
check("student dashboard over HTTPS", dash.status === 200 && dash.body.includes("Welcome back, Aarav"), `status=${dash.status}`);
const detail = await page(`/complaints/${cid}`, cookieA);
check("complaint detail (student) over HTTPS", detail.status === 200 && detail.body.includes("Hostel Block C"), `status=${detail.status}`);
const adminDash = await page("/admin", cookieB);
check("admin dashboard renders with stats", adminDash.status === 200 && /Needs attention|Open complaints/.test(adminDash.body), `status=${adminDash.status}`);

// ── 8. Admin lifecycle: Submitted → Under Review → In Progress → Resolved ──
async function move(session, to, note) {
  const c = client();
  await c.auth.setSession(session);
  const { error } = await c.rpc("set_complaint_status", { p_id: cid, p_status: to, p_note: note });
  return error;
}
let err = await move(sessionB, "Under Review", "Triaged — notifying maintenance");
check("admin: Submitted → Under Review", !err, err?.message ?? "");
err = await move(sessionB, "In Progress", "Plumber assigned to Block C");
check("admin: Under Review → In Progress", !err, err?.message ?? "");

// ── 9. Admin response (FR-11), visible to the student ──
const { error: respErr } = await B.from("responses").insert({
  complaint_id: cid,
  author_id: sessionB.user.id,
  body: "Maintenance team dispatched. Temporary supply by tanker scheduled for this evening; permanent repair expected within 48 hours.",
});
const { data: responses } = await A.from("responses").select("body, author_id").eq("complaint_id", cid);
check("admin response saved + student can read it", !respErr && responses?.length === 1, respErr?.message ?? `rows=${responses?.length}`);

err = await move(sessionB, "Resolved", "Pipes repaired, supply restored");
check("admin: In Progress → Resolved", !err, err?.message ?? "");
const { data: resolvedRow } = await A.from("complaints").select("status, resolved_at").eq("id", cid).single();
check("resolved_at set on terminal state", resolvedRow?.status === "Resolved" && Boolean(resolvedRow?.resolved_at), `${resolvedRow?.status}`);

// ── 10. Illegal transition rejected by the DB (transition matrix) ──
err = await move(sessionB, "In Progress", "should be rejected");
check("illegal transition Resolved → In Progress rejected", Boolean(err), err?.message ?? "ALLOWED!");

// ── 11. Realtime bell: student channel receives the next status change ──
// Mirrors the app (notifications-menu.tsx): session wired into the client
// first, then subscribe and hold SUBSCRIBED until the server confirms the
// postgres_changes binding (system extension status=ok).
const rt = client();
await rt.auth.setSession(sessionA);
const events = [];
const bindingStatus = [];
const channel = rt
  .channel(`notifications:${sessionA.user.id}`, {
    config: { postgres_changes_options: { wait: true, timeout: 6000 } },
  })
  .on(
    "postgres_changes",
    { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${sessionA.user.id}` },
    (payload) => events.push(payload)
  )
  .on("system", {}, (payload) => {
    if (payload.extension === "postgres_changes") bindingStatus.push(payload.status);
  });
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error("subscribe timeout")), 12000);
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") { clearTimeout(t); resolve(); }
    if (status === "CHANNEL_ERROR") { clearTimeout(t); reject(new Error("channel error")); }
    if (status === "TIMED_OUT") { clearTimeout(t); reject(new Error("binding confirmation timed out")); }
  });
}).catch((e) => fatal(`realtime subscribe: ${e.message}`));
check("realtime postgres_changes binding confirmed by server", bindingStatus.includes("ok"), bindingStatus.join(",") || "no status");

// Student's own move: Resolved → Reopened (FR-05).
err = await move(sessionA, "Reopened", "Water stopped again on Sunday night");
check("student reopen Resolved → Reopened with reason", !err, err?.message ?? "");

// Admin's reply move notifies the student — this must arrive on the bell channel.
err = await move(sessionB, "Under Review", "Reopened case re-triaged");
check("admin: Reopened → Under Review", !err, err?.message ?? "");
const event = await new Promise((resolve) => {
  const t = setTimeout(() => resolve(null), 8000);
  const poll = setInterval(() => {
    if (events.length) { clearInterval(poll); clearTimeout(t); resolve(events[0]); }
  }, 250);
});
check(
  "realtime bell event received on student channel",
  Boolean(event) && event?.new?.user_id === sessionA.user.id,
  event ? `new.user_id ${event?.new?.user_id === sessionA.user.id ? "matches student" : `mismatch: ${event?.new?.user_id}`}` : "no event in 8s"
);
await rt.removeChannel(channel);

const { data: notifs } = await A.from("notifications")
  .select("type, is_read")
  .order("created_at", { ascending: false })
  .limit(5);
check(
  "notifications rows written for the student",
  (notifs ?? []).some((n) => n.type === "status_changed" && !n.is_read),
  (notifs ?? []).map((n) => `${n.type}${n.is_read ? "(read)" : "(unread)"}`).join(", ") || "none"
);

// ── 12. Finish the lifecycle, then feedback (FR-06) ──
err = await move(sessionB, "In Progress", "Second repair underway");
check("admin: Under Review → In Progress (post-reopen)", !err, err?.message ?? "");
err = await move(sessionB, "Resolved", "Repair verified, supply stable");
check("admin: In Progress → Resolved (final)", !err, err?.message ?? "");

const { error: fbErr } = await A.from("feedback").insert({
  complaint_id: cid,
  student_id: sessionA.user.id,
  rating: 4,
  comment: "Fixed after the reopen — faster the second time.",
});
check("feedback submitted on terminal complaint", !fbErr, fbErr?.message ?? "");
const { error: fbDup } = await A.from("feedback").insert({
  complaint_id: cid,
  student_id: sessionA.user.id,
  rating: 5,
  comment: "",
});
check("duplicate feedback blocked by unique constraint", fbDup?.code === "23505", fbDup?.code ?? "ALLOWED!");

// ── 13. CSV export data path (PRD §19, ADR-10: rows from server, CSV in browser) ──
const exportPage = await page("/admin/complaints", cookieB);
check(
  "admin complaints page (CSV source) renders rows",
  exportPage.status === 200 && exportPage.body.includes(created.complaint_no),
  `status=${exportPage.status}`
);
const { data: exportRows, error: expErr } = await B.from("complaints")
  .select("complaint_no, created_at, priority, status, resolved_at, student:profiles(full_name), category:categories(name)")
  .order("created_at", { ascending: false })
  .limit(5000);
const row = (exportRows ?? []).find((r) => r.complaint_no === created.complaint_no);
check(
  "export row has every PRD §19 column",
  !expErr && Boolean(row) && Boolean(row.student?.full_name && row.category?.name && row.resolved_at),
  row ? `${row.complaint_no} | ${row.student?.full_name} | ${row.category?.name} | ${row.status}` : expErr?.message ?? "row missing"
);

// ── Summary ──
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log("FAILED:");
  failed.forEach((f) => console.log(`  - ${f.name} ${f.detail}`));
  process.exit(1);
}
console.log("JOURNEY PASS — both PRD journeys completed on production.");
console.log(`Demo login (for screenshots/viva): ${STUDENT.email} / ${PW} (student), ${ADMIN.email} / ${PW} (admin)`);
console.log(`Complaint: ${created.complaint_no}`);
