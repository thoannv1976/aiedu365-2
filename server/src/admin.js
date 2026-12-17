// API trang quản trị. Mọi route /api/admin/* cần đăng nhập Google (Firebase Auth) bằng email trong danh sách admin.
import { auth, db, vnDate, vnMonth } from "./db.js";
import { getSettings, saveSettings } from "./settings.js";
import { monthUsage, savingState } from "./usage.js";
import { listQuestions, updateQuestion, listLeads, updateLead } from "./store.js";
import { kb, adminCourses, ingestLetter, updateCourse, deleteCourse } from "./kb.js";
import { visitsDaily } from "./visits.js";
import { listSoftwareRequests, updateSoftwareRequest, deleteSoftwareRequest, countNewSoftware, SR_LABELS } from "./software.js";

const BOOT_ADMINS = (process.env.ADMIN_EMAILS || "mbasim.ferris@gmail.com").split(",").map((s) => s.trim().toLowerCase());

/** Xác thực admin từ header Authorization: Bearer <Firebase ID token>. */
export async function requireAdmin(req) {
  if (!auth) return process.env.DEV_ADMIN === "1" ? { email: "dev@localhost" } : null;
  const m = (req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!m) return null;
  try {
    const t = await auth.verifyIdToken(m[1], true);
    const email = (t.email || "").toLowerCase();
    if (!t.email_verified) return null;
    const s = await getSettings();
    if (s.admins.includes(email) || BOOT_ADMINS.includes(email)) return { email, name: t.name || "", picture: t.picture || "" };
  } catch (e) {
    console.warn("verifyIdToken", e.message);
  }
  return null;
}

// ---------------- thống kê ----------------
async function stats(days = 30) {
  const s = await getSettings();
  const month = await monthUsage();
  const saving = await savingState();
  const out = { month: vnMonth(), monthUsage: month, settings: { monthlyCapVnd: s.monthlyCapVnd, warnPct: s.warnPct }, saving, daily: [], visits: [], courses: {}, hours: Array(24).fill(0), pages: {}, totals: {} };
  const today = new Date();
  const keys = [];
  for (let i = days - 1; i >= 0; i--) keys.push(vnDate(new Date(today.getTime() - i * 86400000)));
  out.visits = await visitsDaily(keys);
  out.totals.softwareNew = await countNewSoftware();
  if (!db) return out;
  const refs = keys.map((k) => db.doc(`usage_day/${k}`));
  const snaps = await db.getAll(...refs);
  out.daily = snaps.map((sn, i) => ({ date: keys[i], ...(sn.exists ? sn.data() : {}), updatedAt: undefined }));

  // phân tích 1.000 câu hỏi gần nhất
  const qs = await db.collection("questions").orderBy("ts", "desc").limit(1000).get();
  let unanswered = 0, up = 0, down = 0, ms = 0;
  for (const d of qs.docs) {
    const x = d.data();
    for (const c of x.codes || []) out.courses[c] = (out.courses[c] || 0) + 1;
    const ts = x.ts?.toDate?.();
    if (ts) out.hours[Number(ts.toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })) % 24]++;
    let page = "Truy cập trực tiếp";
    try {
      if (x.page) page = new URL(x.page).hostname + new URL(x.page).pathname.replace(/\/$/, "");
    } catch {}
    out.pages[page] = (out.pages[page] || 0) + 1;
    if (x.unanswered) unanswered++;
    if (x.feedback === 1) up++;
    if (x.feedback === -1) down++;
    ms += x.ms || 0;
  }
  const leadsNew = await db.collection("leads").where("status", "==", "new").count().get();
  out.totals = { ...out.totals, sample: qs.size, unanswered, up, down, avgMs: qs.size ? Math.round(ms / qs.size) : 0, leadsNew: leadsNew.data().count };
  return out;
}

// ---------------- nội dung trang (câu hỏi thường gặp, ưu đãi…) ----------------
export async function getSiteContent() {
  if (!db) return null;
  const s = await db.doc("config/site").get();
  return s.exists ? s.get("data") : null;
}

let siteCache = { at: 0, v: null };
export async function siteContentCached() {
  if (Date.now() - siteCache.at < 60_000) return siteCache.v;
  try {
    siteCache = { at: Date.now(), v: await getSiteContent() };
  } catch (e) {
    console.error("site", e.message);
  }
  return siteCache.v;
}

async function saveSiteContent(data, email) {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Nội dung không hợp lệ");
  const size = JSON.stringify(data).length;
  if (size > 200_000) throw new Error("Nội dung quá lớn");
  await db.doc("config/site").set({ data, updatedBy: email, updatedAt: new Date() });
  siteCache.at = 0;
}

// ---------------- định tuyến ----------------
/** Trả về true nếu đã xử lý request. */
export async function handleAdmin(req, res, url, { json, readBody }) {
  if (!url.pathname.startsWith("/api/admin/")) return false;
  const admin = await requireAdmin(req);
  if (!admin) {
    json(res, 401, { error: "Chưa đăng nhập hoặc tài khoản không có quyền quản trị." });
    return true;
  }
  const p = url.pathname.slice("/api/admin".length);
  const M = req.method;
  try {
    if (p === "/me" && M === "GET") return json(res, 200, { ...admin, kbVersion: kb.version }), true;
    if (p === "/stats" && M === "GET") return json(res, 200, await stats(Math.min(Number(url.searchParams.get("days")) || 30, 90))), true;

    if (p === "/settings" && M === "GET") return json(res, 200, await getSettings(true)), true;
    if (p === "/settings" && M === "PUT") return json(res, 200, await saveSettings(await readBody(req))), true;

    if (p === "/questions" && M === "GET")
      return json(res, 200, { items: await listQuestions({ filter: url.searchParams.get("filter") || "all", limit: url.searchParams.get("limit"), before: url.searchParams.get("before") }) }), true;
    let m = p.match(/^\/questions\/([A-Za-z0-9]+)$/);
    if (m && M === "PATCH") return await updateQuestion(m[1], await readBody(req)), json(res, 200, { ok: true }), true;

    if (p === "/leads" && M === "GET") return json(res, 200, { items: await listLeads() }), true;
    m = p.match(/^\/leads\/([A-Za-z0-9]+)$/);
    if (m && M === "PATCH") return await updateLead(m[1], await readBody(req)), json(res, 200, { ok: true }), true;

    if (p === "/software" && M === "GET") return json(res, 200, { items: await listSoftwareRequests(), labels: SR_LABELS }), true;
    m = p.match(/^\/software\/(sr_[a-f0-9]{16})$/);
    if (m && M === "PATCH") return await updateSoftwareRequest(m[1], await readBody(req), admin.email), json(res, 200, { ok: true }), true;
    if (m && M === "DELETE") return await deleteSoftwareRequest(m[1]), json(res, 200, { ok: true }), true;

    if (p === "/site" && M === "GET") return json(res, 200, { data: await getSiteContent() }), true;
    if (p === "/site" && M === "PUT") return await saveSiteContent((await readBody(req)).data, admin.email), json(res, 200, { ok: true }), true;

    if (p === "/courses" && M === "GET") return json(res, 200, { items: await adminCourses(), schools: kb.schools.length }), true;
    if (p === "/courses" && M === "POST") {
      const body = await readBody(req, 30_000_000);
      if (!body.docxBase64) return json(res, 400, { error: "Cần file thư mời .docx" }), true;
      const r = await ingestLetter(body);
      console.log(`admin ${admin.email} cập nhật thư mời ${r.course.code}: ${r.chunks} đoạn`);
      return json(res, 200, r), true;
    }
    m = p.match(/^\/courses\/(K\d{2,3})$/);
    if (m && M === "PATCH") return await updateCourse(m[1], await readBody(req)), json(res, 200, { ok: true }), true;
    if (m && M === "DELETE") return await deleteCourse(m[1]), json(res, 200, { ok: true }), true;

    json(res, 404, { error: "not found" });
  } catch (e) {
    console.error("admin", p, e);
    json(res, 400, { error: e.message || "Lỗi" });
  }
  return true;
}
