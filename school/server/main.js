// Chatbot hỏi đáp theo tài liệu của trường – AIEDU365 (bản cài trên máy chủ nội bộ)
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { q1, qa, run, DATA_DIR, vnDate } from "./lib/db.js";
import { getConfig, saveConfig, publicAdminConfig } from "./lib/config.js";
import * as A from "./lib/auth.js";
import { listModels, testChat, embedTarget, embedKey } from "./lib/providers.js";
import { loadIndex, index, listDocuments, publicDocuments, addDocument, updateDocument, deleteDocument, documentFile, documentText, reindexAll, resumeEmbedding } from "./lib/docs.js";
import { handleChat, recentQuestions, saveFeedback, saveLead, savingState, monthUsage, checkRate, hash } from "./lib/chat.js";
import { makeBackup, restoreBackup } from "./lib/backup.js";
import { limits, licenseInfo, activateLicense, removeLicense, FEATURES } from "./lib/license.js";
import { AVAILABLE } from "./lib/features.js";
import * as ADM from "./lib/admissions.js";
import { mailStatus, sendTest, retryFailed, processQueue } from "./lib/mail.js";
import { listBots, resolveBot, botView, publicBots, createBot, updateBot, deleteBot, MAIN } from "./lib/bots.js";

export const VERSION = "1.3.1";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(process.env.AIEDU_WEB || path.join(HERE, "../web"));
const PORT = Number(process.env.PORT || getConfig().server.port || 8787);
const HOST = process.env.HOST || undefined; // mặc định: nghe cả IPv4 và IPv6

// ---------------- tiện ích ----------------
function send(res, code, body, headers = {}) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}
async function readBody(req, max = 64_000) {
  let size = 0;
  const parts = [];
  for await (const p of req) {
    size += p.length;
    if (size > max) throw new Error("Dữ liệu gửi lên quá lớn");
    parts.push(p);
  }
  const t = Buffer.concat(parts).toString("utf8");
  return t ? JSON.parse(t) : {};
}
// Chạy sau proxy (hosting cPanel/Passenger, Nginx…): lấy IP người hỏi từ X-Forwarded-For.
// Chỉ tin tiêu đề này khi thật sự đứng sau proxy, tránh người hỏi tự khai IP giả.
const BEHIND_PROXY = process.env.TRUST_PROXY === "1" || !!process.env.PASSENGER_APP_ENV || typeof globalThis.PhusionPassenger !== "undefined";
const PUBLIC_URL = String(process.env.PUBLIC_URL || "").replace(/\/+$/, "");
const clientIp = (req) => {
  if (BEHIND_PROXY || !req.socket.remoteAddress) {
    const f = String(req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "").split(",")[0].trim();
    if (f) return f.replace(/^::ffff:/, "");
  }
  return req.socket.remoteAddress?.replace(/^::ffff:/, "") || "?";
};
const secure = (req) => req.headers["x-forwarded-proto"] === "https" || PUBLIC_URL.startsWith("https:") || !!req.socket.encrypted;
// Địa chỉ đưa vào email gửi cán bộ: PUBLIC_URL, nếu không có thì lấy từ lần đầu admin mở trang quản trị.
let baseLearned = !!PUBLIC_URL;
function learnBaseUrl(req) {
  if (baseLearned) return;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (!host || /^(localhost|127\.|\[::1\])/i.test(host)) return;
  ADM.setBaseUrl(`${secure(req) ? "https" : "http"}://${host}`);
  baseLearned = true;
}
// Việc định kỳ (báo cáo ngày, cảnh báo phiếu quá hạn, gửi email còn chờ). Gọi từ bộ hẹn giờ và từ
// /api/health – trên hosting, ứng dụng có thể bị tạm dừng khi vắng người; Cron Job gọi /api/health để đánh thức.
let lastTick = 0;
function wake() {
  if (Date.now() - lastTick < 55_000) return;
  lastTick = Date.now();
  try {
    ADM.tick();
  } catch (e) {
    console.error("tick", e.message);
  }
  processQueue().catch((e) => console.error("mail", e.message));
  try {
    resumeEmbedding();
  } catch (e) {
    console.error("embed resume", e.message);
  }
}
const isBotUA = (ua) => /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i.test(String(ua || ""));
function counter() {
  if (getConfig().site.publicCounter === false) return { hidden: true };
  const d = vnDate();
  const v = q1("SELECT views, uniques FROM visits_day WHERE day=?", d) || {};
  const u = q1("SELECT questions FROM usage_day WHERE day=?", d) || {};
  return { date: d, views: v.views || 0, uniques: v.uniques || 0, questions: u.questions || 0 };
}
const small = new Map();
function tooMany(key, max, windowMs = 3600_000) {
  const now = Date.now();
  const arr = (small.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  small.set(key, arr);
  if (small.size > 10000) small.clear();
  return arr.length > max;
}
function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal)
    .map((i) => `http://${i.address}:${PORT}`);
}
const aiReady = () => {
  const a = getConfig().ai;
  return { gemini: !!a.gemini.apiKey, openai: !!(a.openai.apiKey && a.openai.model), anthropic: !!a.anthropic.apiKey, local: !!(a.local.baseUrl && a.local.model) }[a.chatProvider];
};

// ---------------- public ----------------
function publicConfig(slug) {
  const c = getConfig();
  const sv = savingState();
  const v = botView(resolveBot(slug));
  return {
    org: { ...c.org, color: v.color },
    bot: { slug: v.slug, name: v.bot.name, tagline: v.bot.tagline, welcome: v.bot.welcome, addressing: v.bot.addressing },
    bots: publicBots(),
    admissions: ADM.admissionsOn(v.slug) ? { title: getConfig().admissions.title } : null,
    site: v.site,
    leadForm: c.leadForm,
    saving: sv.saving,
    savingMessage: sv.saving ? sv.message : "",
    perHourLimit: c.limits.perHourLimit,
    needsSetup: !A.hasUsers(),
    aiReady: aiReady(),
    hasDocs: index.chunks.length > 0,
    edition: limits().edition,
  };
}

async function handleApi(req, res, url) {
  const p = url.pathname;
  const M = req.method;
  const ip = clientIp(req);

  if (p === "/api/health") {
    wake();
    return send(res, 200, { ok: true, version: VERSION, docs: index.docs.size, chunks: index.chunks.length });
  }
  if (p === "/api/counter" && M === "GET") return send(res, 200, counter());
  if (p === "/api/visit" && M === "POST") {
    if (isBotUA(req.headers["user-agent"]) || tooMany("visit" + ip, 120)) return send(res, 200, counter());
    let b = {};
    try {
      b = await readBody(req, 2000);
    } catch {}
    const src = ["direct", "widget", "other"].includes(b.src) ? b.src : "other";
    run(`INSERT INTO visits_day(day, views, uniques, ${src}) VALUES(?, 1, ?, 1) ON CONFLICT(day) DO UPDATE SET views = views + 1, uniques = uniques + excluded.uniques, ${src} = ${src} + 1`, vnDate(), b.first ? 1 : 0);
    return send(res, 200, counter());
  }
  const qbot = url.searchParams.get("bot");
  if (p === "/api/public-config" && M === "GET") return send(res, 200, publicConfig(qbot));
  if (p === "/api/recent" && M === "GET") return send(res, 200, { items: recentQuestions(12, qbot) });
  if (p === "/api/documents" && M === "GET") {
    const b = resolveBot(qbot);
    return send(res, 200, { items: getConfig().site.showDocuments ? publicDocuments(limits().features.includes("multibot") ? b : null) : [] });
  }
  let m = p.match(/^\/api\/doc\/(\d+)$/);
  if (m && M === "GET") {
    const f = documentFile(Number(m[1]), !!A.currentUser(req));
    if (!f) return send(res, 404, { error: "Tài liệu không công khai hoặc không tồn tại" });
    const type = { ".pdf": "application/pdf", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8" }[f.doc.ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(f.doc.title + f.doc.ext)}` });
    return res.end(f.buf);
  }

  if (p === "/api/chat" && M === "POST") {
    let body;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { error: "Yêu cầu không hợp lệ" });
    }
    const last = (body.messages || []).at(-1);
    if (!last || last.role !== "user" || !String(last.content || "").trim()) return send(res, 400, { error: "Thiếu câu hỏi" });
    if (!aiReady()) return send(res, 503, { error: "Nhà trường chưa cấu hình nguồn AI cho chatbot." });
    const limited = checkRate(body.uid, ip);
    if (limited) return send(res, 429, { error: limited });
    // X-Accel-Buffering / no-transform / gửi ngay phần đầu: để proxy của hosting không gom cả câu trả lời rồi mới gửi
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.socket?.setNoDelay?.(true);
    res.write(`: ${" ".repeat(2048)}\n\n`);
    const ev = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const ac = new AbortController();
    res.on("close", () => ac.abort());
    try {
      await handleChat({ body, ip, send: ev, signal: ac.signal });
    } catch (e) {
      if (!ac.signal.aborted) {
        console.error("chat:", e.message);
        ev("error", { error: "Hệ thống đang bận hoặc nguồn AI báo lỗi. Vui lòng thử lại sau." });
      }
    }
    return res.end();
  }
  if (p === "/api/admissions/form" && M === "GET") {
    const f = ADM.formConfig(qbot);
    return f ? send(res, 200, f) : send(res, 404, { error: "Chatbot này chưa bật phiếu đăng ký tuyển sinh." });
  }
  if (p === "/api/admissions" && M === "POST") {
    if (tooMany("adm" + ip, 30)) return send(res, 429, { error: "Bạn đã gửi nhiều lần, vui lòng thử lại sau." });
    let b;
    try {
      b = await readBody(req);
    } catch {
      return send(res, 400, { error: "Yêu cầu không hợp lệ" });
    }
    if (!ADM.admissionsOn(b.bot)) return send(res, 404, { error: "Chatbot này chưa bật phiếu đăng ký tuyển sinh." });
    if (b.website) return send(res, 200, { ok: true, thanks: getConfig().admissions.thanks }); // ô ẩn bẫy chương trình tự động
    try {
      const r = ADM.submitApplication(b, { uid: hash((typeof b.uid === "string" && b.uid) || ip), page: String(b.page || "").slice(0, 300) });
      return send(res, 200, { ok: true, thanks: r.thanks });
    } catch (e) {
      if (!e.status) console.error("admissions", e);
      return send(res, e.status || 500, { error: e.status ? e.message : "Lỗi máy chủ, vui lòng thử lại." });
    }
  }
  if (p === "/api/feedback" && M === "POST") {
    if (tooMany("fb" + ip, 300)) return send(res, 429, { error: "Quá nhiều" });
    const b = await readBody(req);
    const uid = typeof b.uid === "string" ? b.uid : "";
    return send(res, 200, { ok: saveFeedback(Number(b.qid), Number(b.v), b.comment, hash(uid || ip)) });
  }
  if (p === "/api/lead" && M === "POST") {
    if (tooMany("lead" + ip, 5)) return send(res, 429, { error: "Bạn đã gửi nhiều lần, Nhà trường sẽ liên hệ sớm." });
    const b = await readBody(req);
    try {
      saveLead(b, { uid: hash((typeof b.uid === "string" && b.uid) || ip), qid: b.qid, page: String(b.page || "").slice(0, 300) });
      return send(res, 200, { ok: true });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  // ---------- cài đặt lần đầu ----------
  if (p === "/api/setup/models" && M === "POST") {
    if (A.hasUsers()) return send(res, 403, { error: "Đã cài đặt" });
    const b = await readBody(req);
    try {
      return send(res, 200, { items: await listModels(b.provider, { apiKey: b.apiKey, baseUrl: b.baseUrl }) });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }
  if (p === "/api/setup" && M === "POST") {
    if (A.hasUsers()) return send(res, 403, { error: "Đã cài đặt. Vui lòng đăng nhập trang quản trị." });
    const b = await readBody(req);
    try {
      A.createUser({ ...b.admin, role: "admin" });
      saveConfig({ org: b.org || {}, bot: b.bot || {}, ai: b.ai || {} });
      const token = A.login(b.admin.username, b.admin.password, ip);
      loadIndex();
      return send(res, 200, { ok: true }, { "Set-Cookie": A.sessionCookie(token, secure(req)) });
    } catch (e) {
      return send(res, 400, { error: e.message });
    }
  }

  // ---------- quản trị ----------
  if (!p.startsWith("/api/admin/")) return send(res, 404, { error: "not found" });
  const a = p.slice("/api/admin".length);
  learnBaseUrl(req);
  if (a === "/login" && M === "POST") {
    const b = await readBody(req);
    try {
      const token = A.login(b.username, b.password, ip);
      return send(res, 200, { ok: true }, { "Set-Cookie": A.sessionCookie(token, secure(req)) });
    } catch (e) {
      return send(res, 401, { error: e.message });
    }
  }
  const user = A.currentUser(req);
  if (!user) return send(res, 401, { error: "Chưa đăng nhập" });
  // chống giả mạo yêu cầu từ trang khác (CSRF): thao tác thay đổi phải có header riêng
  if (M !== "GET" && req.headers["x-requested-with"] !== "aiedu") return send(res, 403, { error: "Yêu cầu không hợp lệ" });
  const need = (act) => {
    if (!A.can(user, act)) throw Object.assign(new Error("Tài khoản không có quyền thực hiện thao tác này."), { status: 403 });
  };

  try {
    if (a === "/logout" && M === "POST") return A.logout(user.token), send(res, 200, { ok: true }, { "Set-Cookie": A.sessionCookie("", secure(req)) });
    if (a === "/me" && M === "GET") return send(res, 200, { id: user.id, username: user.username, name: user.name, role: user.role, version: VERSION, edition: limits(), license: licenseInfo(), bots: listBots().map(({ slug, name, main, enabled }) => ({ slug, name, main, enabled })) });

    // bản quyền
    if (a === "/license" && M === "GET") return need("view"), send(res, 200, { license: licenseInfo(), limits: limits(), features: FEATURES, available: AVAILABLE });
    if (a === "/license" && M === "POST") {
      need("admin");
      const b = await readBody(req);
      const info = activateLicense(b.key);
      loadIndex();
      return send(res, 200, { ok: true, license: info, limits: limits() });
    }
    if (a === "/license" && M === "DELETE") return need("admin"), removeLicense(), loadIndex(), send(res, 200, { ok: true, limits: limits() });

    // các chatbot
    if (a === "/bots" && M === "GET") {
      need("view");
      const counts = Object.fromEntries(qa("SELECT bot, COUNT(*) AS n FROM questions WHERE ts >= ? GROUP BY bot", new Date(Date.now() - 30 * 86400000).toISOString()).map((r) => [r.bot, r.n]));
      const docs = qa("SELECT bots FROM documents");
      const items = listBots().map((b) => ({ ...b, questions30: counts[b.slug] || 0, docs: docs.filter((d) => !d.bots || d.bots.split(",").includes(b.slug)).length }));
      return send(res, 200, { items, limits: limits() });
    }
    if (a === "/bots" && M === "POST") {
      need("admin");
      const b = await readBody(req);
      return send(res, 200, { ok: true, slug: createBot(b) });
    }
    m = a.match(/^\/bots\/([a-z0-9-]+)$/);
    if (m && m[1] !== MAIN && M === "PUT") return need("edit"), updateBot(m[1], await readBody(req)), send(res, 200, { ok: true });
    if (m && m[1] !== MAIN && M === "DELETE") return need("admin"), deleteBot(m[1]), loadIndex(), send(res, 200, { ok: true });
    if (a === "/password" && M === "POST") {
      const b = await readBody(req);
      const u = q1("SELECT pass_hash FROM users WHERE id=?", user.id);
      if (!A.verifyPassword(String(b.current || ""), u.pass_hash)) return send(res, 400, { error: "Mật khẩu hiện tại chưa đúng" });
      A.setPassword(user.id, b.password);
      return send(res, 200, { ok: true }, { "Set-Cookie": A.sessionCookie("", secure(req)) });
    }

    if (a === "/stats" && M === "GET") {
      need("view");
      const days = [];
      for (let i = 29; i >= 0; i--) days.push(vnDate(new Date(Date.now() - i * 86400000)));
      const rows = new Map(qa("SELECT * FROM usage_day WHERE day >= ?", days[0]).map((r) => [r.day, r]));
      const vis = new Map(qa("SELECT * FROM visits_day WHERE day >= ?", days[0]).map((r) => [r.day, r]));
      const recent = qa("SELECT ts, docs, unanswered, feedback, ms, page FROM questions WHERE saving=0 ORDER BY id DESC LIMIT 1000");
      const docCount = {};
      const hours = Array(24).fill(0);
      let unanswered = 0, up = 0, down = 0, ms = 0;
      for (const r of recent) {
        for (const d of JSON.parse(r.docs || "[]")) docCount[d] = (docCount[d] || 0) + 1;
        hours[Number(new Date(r.ts).toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })) % 24]++;
        if (r.unanswered) unanswered++;
        if (r.feedback === 1) up++;
        if (r.feedback === -1) down++;
        ms += r.ms || 0;
      }
      const titles = new Map(qa("SELECT id, title FROM documents").map((d) => [d.id, d.title]));
      return send(res, 200, {
        month: vnDate().slice(0, 7),
        monthUsage: monthUsage(),
        limits: getConfig().limits,
        saving: savingState(),
        daily: days.map((d) => ({ date: d, ...(rows.get(d) || {}), views: vis.get(d)?.views || 0, uniques: vis.get(d)?.uniques || 0 })),
        visitSrc: ["direct", "widget", "other"].reduce((o, k) => ((o[k] = [...vis.values()].reduce((n, r) => n + (r[k] || 0), 0)), o), {}),
        topDocs: Object.entries(docCount).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([id, n]) => ({ title: titles.get(Number(id)) || "#" + id, n })),
        hours,
        totals: { sample: recent.length, unanswered, up, down, avgMs: recent.length ? Math.round(ms / recent.length) : 0, leadsNew: q1("SELECT COUNT(*) AS n FROM leads WHERE status='new'").n, docs: index.docs.size },
        ai: { provider: getConfig().ai.chatProvider, ready: aiReady(), embed: embedKey(embedTarget()) || "chỉ tìm theo từ khóa" },
      });
    }

    // cấu hình
    if (a === "/config" && M === "GET") return need("view"), send(res, 200, publicAdminConfig());
    if (a === "/config" && M === "PUT") {
      const b = await readBody(req);
      const onlyContent = Object.keys(b).every((k) => ["site", "bot", "org", "leadForm"].includes(k));
      need(onlyContent ? "edit" : "admin");
      const before = embedKey(embedTarget());
      saveConfig(b);
      const after = embedKey(embedTarget());
      loadIndex();
      return send(res, 200, { ok: true, config: publicAdminConfig(), embedChanged: before !== after });
    }
    if (a === "/ai/models" && M === "POST") {
      need("admin");
      const b = await readBody(req);
      return send(res, 200, { items: await listModels(b.provider, { apiKey: b.apiKey, baseUrl: b.baseUrl }) });
    }
    if (a === "/ai/test" && M === "POST") return need("admin"), send(res, 200, await testChat());

    // tài liệu
    if (a === "/documents" && M === "GET") return need("view"), send(res, 200, { items: listDocuments(), limits: limits(), embed: embedKey(embedTarget()) });
    if (a === "/documents" && M === "POST") {
      need("edit");
      const b = await readBody(req, 45_000_000);
      const r = await addDocument({ fileName: String(b.fileName || ""), buf: Buffer.from(String(b.base64 || ""), "base64"), title: b.title, category: b.category, isPublic: !!b.public, replaceId: b.replaceId ? Number(b.replaceId) : null, bots: b.bots });
      return send(res, 200, r);
    }
    if (a === "/documents/reindex" && M === "POST") {
      need("admin");
      reindexAll().catch((e) => console.error("reindex", e.message));
      return send(res, 200, { ok: true });
    }
    m = a.match(/^\/documents\/(\d+)(\/text)?$/);
    if (m && m[2] && M === "GET") return need("view"), send(res, 200, { text: documentText(Number(m[1])).slice(0, 200000) });
    if (m && M === "PATCH") return need("edit"), updateDocument(Number(m[1]), await readBody(req)), send(res, 200, { ok: true });
    if (m && M === "DELETE") return need("edit"), deleteDocument(Number(m[1])), send(res, 200, { ok: true });

    // hội thoại
    if (a === "/questions" && M === "GET") {
      need("view");
      const f = url.searchParams.get("filter") || "all";
      const where = { all: "1=1", unanswered: "unanswered=1", down: "feedback=-1", up: "feedback=1", pinned: "pinned=1", hidden: "hidden=1", saving: "saving=1" }[f] || "1=1";
      const before = Number(url.searchParams.get("before")) || 1e15;
      const bf = url.searchParams.get("bot") || "";
      return send(res, 200, { items: qa(`SELECT * FROM questions WHERE ${where} AND id < ? AND (?='' OR bot=?) ORDER BY id DESC LIMIT 200`, before, bf, bf) });
    }
    m = a.match(/^\/questions\/(\d+)$/);
    if (m && M === "PATCH") {
      need("edit");
      const b = await readBody(req);
      for (const k of ["hidden", "pinned", "public"]) if (typeof b[k] === "boolean") run(`UPDATE questions SET ${k}=? WHERE id=?`, b[k] ? 1 : 0, Number(m[1]));
      return send(res, 200, { ok: true });
    }

    // tuyển sinh
    if (a.startsWith("/applicants") || a.startsWith("/admissions") || a.startsWith("/mail")) {
      const f = Object.fromEntries(["status", "major", "province", "bot", "from", "to", "q", "assignee"].map((k) => [k, url.searchParams.get(k) || ""]));
      const mask = user.role === "viewer";
      if (a === "/applicants" && M === "GET") return need("view"), send(res, 200, { items: ADM.listApplicants(f, mask), statuses: ADM.STATUSES, masked: mask });
      if (a === "/applicants/export" && M === "GET") {
        need("edit");
        const buf = ADM.exportApplicants(f, user);
        res.writeHead(200, { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="thi-sinh-${vnDate()}.xlsx"`, "Content-Length": buf.length, "Cache-Control": "no-store" });
        return res.end(buf);
      }
      m = a.match(/^\/applicants\/(\d+)$/);
      if (m && M === "GET") {
        need("view");
        const r = ADM.getApplicant(Number(m[1]), mask);
        return r ? send(res, 200, r) : send(res, 404, { error: "Không tìm thấy thí sinh" });
      }
      if (m && M === "PATCH") return need("edit"), ADM.updateApplicant(Number(m[1]), await readBody(req), user), send(res, 200, { ok: true });
      if (m && M === "DELETE") return need("admin"), ADM.deleteApplicant(Number(m[1]), user), send(res, 200, { ok: true });
      if (a === "/admissions/stats" && M === "GET") return need("view"), send(res, 200, ADM.admissionStats());
      if (a === "/admissions/audit" && M === "GET") return need("admin"), send(res, 200, { items: ADM.auditLog(50) });
      if (a === "/admissions/daily-report" && M === "POST") return need("admin"), send(res, 200, { ok: ADM.dailyReport() });
      if (a === "/mail/status" && M === "GET") return need("view"), send(res, 200, mailStatus());
      if (a === "/mail/test" && M === "POST") {
        need("admin");
        const b = await readBody(req);
        return send(res, 200, await sendTest(b.to));
      }
      if (a === "/mail/retry" && M === "POST") return need("admin"), retryFailed(), send(res, 200, { ok: true });
    }

    // người quan tâm
    if (a === "/leads" && M === "GET") return need("view"), send(res, 200, { items: qa("SELECT * FROM leads ORDER BY id DESC LIMIT 2000") });
    m = a.match(/^\/leads\/(\d+)$/);
    if (m && M === "PATCH") {
      need("edit");
      const b = await readBody(req);
      if (["new", "contacted", "done", "closed"].includes(b.status)) run("UPDATE leads SET status=? WHERE id=?", b.status, Number(m[1]));
      if (typeof b.adminNote === "string") run("UPDATE leads SET admin_note=? WHERE id=?", b.adminNote.slice(0, 1000), Number(m[1]));
      return send(res, 200, { ok: true });
    }

    // tài khoản
    if (a === "/users" && M === "GET") return need("admin"), send(res, 200, { items: A.listUsers(), limits: limits() });
    if (a === "/users" && M === "POST") {
      need("admin");
      const lim = limits();
      if (A.listUsers().length >= lim.maxUsers) return send(res, 400, { error: `Bản ${lim.editionName} cho phép tối đa ${lim.maxUsers} tài khoản quản trị.` });
      const b = await readBody(req);
      if (!lim.roles.includes(b.role || "admin")) b.role = "admin";
      A.createUser(b);
      return send(res, 200, { ok: true });
    }
    m = a.match(/^\/users\/(\d+)$/);
    if (m && M === "PATCH") {
      need("admin");
      const b = await readBody(req);
      if (b.password) A.setPassword(Number(m[1]), b.password);
      if (b.role && limits().roles.includes(b.role)) run("UPDATE users SET role=? WHERE id=?", b.role, Number(m[1]));
      return send(res, 200, { ok: true });
    }
    if (m && M === "DELETE") return need("admin"), A.deleteUser(Number(m[1]), user.id), send(res, 200, { ok: true });

    // sao lưu
    if (a === "/backup" && M === "GET") {
      need("admin");
      const zip = makeBackup();
      res.writeHead(200, { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="chatbot-saoluu-${vnDate()}.zip"`, "Content-Length": zip.length });
      return res.end(zip);
    }
    if (a === "/restore" && M === "POST") {
      need("admin");
      const b = await readBody(req, 400_000_000);
      const r = restoreBackup(Buffer.from(String(b.base64 || ""), "base64"));
      return send(res, 200, { ok: true, ...r }, { "Set-Cookie": A.sessionCookie("", secure(req)) });
    }
    if (a === "/system" && M === "GET")
      return need("view"), send(res, 200, { version: VERSION, node: process.version, dataDir: DATA_DIR, port: PORT, lan: lanAddresses(), proxy: BEHIND_PROXY, seenIp: ip, publicUrl: PUBLIC_URL, platform: `${os.type()} ${os.release()}`, edition: limits(), license: licenseInfo(), uptime: Math.round(process.uptime()) });

    return send(res, 404, { error: "not found" });
  } catch (e) {
    if (e.status !== 403) console.error("admin", a, e.message);
    return send(res, e.status || 400, { error: e.message || "Lỗi" });
  }
}

// ---------------- file tĩnh ----------------
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webp": "image/webp", ".woff2": "font/woff2" };
async function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(WEB_DIR, path.normalize(p).replace(/^(\.\.[/\\])+/, ""));
  if (!file.startsWith(WEB_DIR)) return send(res, 403, { error: "forbidden" });
  try {
    const data = await readFile(file);
    const headers = { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control": p.endsWith(".html") ? "no-cache" : "public, max-age=300" };
    if (p.startsWith("/admin")) headers["X-Frame-Options"] = "DENY";
    res.writeHead(200, headers);
    res.end(data);
  } catch {
    if (!path.extname(p)) return serveStatic(req, res, new URL(p.replace(/\/?$/, "/"), "http://x"));
    send(res, 404, { error: "not found" });
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname.startsWith("/api/")) return await handleApi(req, res, url);
    if (req.method === "GET") return await serveStatic(req, res, url);
    send(res, 405, { error: "method not allowed" });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: "Lỗi máy chủ" });
  }
});

// Đặt lại mật khẩu từ dòng lệnh:  node server/main.js --reset-password <tên đăng nhập>
const ri = process.argv.indexOf("--reset-password");
if (ri > 0) {
  const { randomBytes } = await import("node:crypto");
  const name = String(process.argv[ri + 1] || "").toLowerCase();
  const u = name ? q1("SELECT id FROM users WHERE username=?", name) : q1("SELECT id, username FROM users WHERE role='admin' ORDER BY id LIMIT 1");
  if (!u) {
    console.log("Không tìm thấy tài khoản. Các tài khoản: " + A.listUsers().map((x) => x.username).join(", "));
    process.exit(1);
  }
  const pw = "Aiedu" + randomBytes(5).toString("hex");
  A.setPassword(u.id, pw);
  console.log(`Đã đặt lại mật khẩu cho "${name || u.username}". Mật khẩu mới: ${pw}`);
  console.log("Đăng nhập rồi đổi mật khẩu ở mục Tài khoản.");
  process.exit(0);
}

loadIndex();
server.on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `Cổng ${PORT} đang được phần mềm khác dùng. Đổi cổng khi cài đặt hoặc tắt phần mềm đó.` : e);
  process.exit(1);
});
ADM.setBaseUrl(PUBLIC_URL || lanAddresses()[0] || `http://localhost:${PORT}`);
setInterval(wake, 60000).unref();
setTimeout(wake, 5000).unref();
server.listen(PORT, HOST, () => {
  console.log(`Chatbot AIEDU365 v${VERSION} – dữ liệu: ${DATA_DIR}`);
  console.log(`Mở trên máy này: http://localhost:${PORT}   Quản trị: http://localhost:${PORT}/admin/`);
  for (const u of lanAddresses()) console.log(`Trong mạng nội bộ: ${u}`);
});
