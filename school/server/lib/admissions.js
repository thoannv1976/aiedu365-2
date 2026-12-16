// Tuyển sinh (bản Advanced, chức năng "admissions"): phiếu đăng ký xét tuyển / tư vấn trong khung chat,
// danh sách thí sinh, phân công, nhật ký liên hệ, thống kê, xuất Excel, email báo cán bộ, tự xóa theo thời gian lưu.
import { q1, qa, run, tx, nowIso, vnDate } from "./db.js";
import { getConfig, getSetting, setSetting } from "./config.js";
import { hasFeature } from "./license.js";
import { resolveBot } from "./bots.js";
import { queueMail, splitEmails } from "./mail.js";
import { makeXlsx } from "./xlsx.js";

export const STATUSES = { new: "Mới", contacted: "Đã liên hệ", submitted: "Đã nộp hồ sơ", admitted: "Trúng tuyển", enrolled: "Nhập học", dropped: "Không theo học" };
const FIELD_LABELS = { dob: "Ngày sinh", email: "Email", province: "Tỉnh/thành", school: "Trường THPT", gradYear: "Năm tốt nghiệp THPT", method: "Phương thức xét tuyển", combo: "Tổ hợp xét tuyển", score: "Điểm dự kiến", note: "Ghi chú" };

let baseUrl = "";
export const setBaseUrl = (u) => (baseUrl = u);

export const admissionsOn = (bot) => hasFeature("admissions") && getConfig().admissions.bots.includes(resolveBot(bot));

const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

export function normPhone(p) {
  let d = String(p || "").replace(/[^\d+]/g, "");
  if (d.startsWith("+84")) d = "0" + d.slice(3);
  else if (d.startsWith("84") && d.length === 11) d = "0" + d.slice(2);
  return d.replace(/\D/g, "");
}

const majorsCfg = () => getConfig().admissions.majors.filter((m) => m && (m.name || m.code));
export function majorLabel(code) {
  const m = majorsCfg().find((x) => x.code === code || x.name === code);
  return m ? `${m.name}${m.code ? ` (${m.code})` : ""}` : code;
}

/** Cấu hình phiếu gửi cho trang chat. */
export function formConfig(bot) {
  if (!admissionsOn(bot)) return null;
  const a = getConfig().admissions;
  return {
    title: a.title,
    intro: a.intro,
    fields: a.fields,
    majors: majorsCfg().map((m) => ({ code: m.code || m.name, name: m.name || m.code })),
    methods: a.methods,
    provinces: a.provinces,
    consent: a.consent.replace(/\{thang\}/g, String(a.retentionMonths)),
    thanks: a.thanks,
  };
}

// ---------------- gửi phiếu ----------------
export function submitApplication(b, meta) {
  const a = getConfig().admissions;
  const s = (v, n) => String(v ?? "").trim().slice(0, n);
  const f = a.fields;
  const app = {
    name: s(b.name, 100),
    phone: s(b.phone, 20),
    dob: f.dob.on ? s(b.dob, 10) : "",
    email: f.email.on ? s(b.email, 120) : "",
    province: f.province.on ? s(b.province, 60) : "",
    school: f.school.on ? s(b.school, 150) : "",
    gradYear: f.gradYear.on ? s(b.gradYear, 4) : "",
    method: f.method.on ? s(b.method, 120) : "",
    combo: f.combo.on ? s(b.combo, 30) : "",
    score: f.score.on ? s(b.score, 10) : "",
    note: f.note.on ? s(b.note, 1000) : "",
  };
  let majors = (Array.isArray(b.majors) ? b.majors : [b.majors]).map((x) => s(x, 120)).filter(Boolean);
  const valid = majorsCfg().map((m) => m.code || m.name);
  if (valid.length) majors = majors.filter((x) => valid.includes(x));
  majors = [...new Set(majors)].slice(0, 3);

  const err = (m) => Object.assign(new Error(m), { status: 400 });
  if (!b.consent) throw err("Vui lòng đánh dấu đồng ý xử lý dữ liệu cá nhân.");
  if (app.name.length < 2) throw err("Vui lòng nhập họ và tên.");
  const phoneNorm = normPhone(app.phone);
  if (!/^0\d{9,10}$/.test(phoneNorm)) throw err("Số điện thoại chưa đúng (10 – 11 chữ số).");
  app.phone = app.phone.replace(/^\+?\s*84[\s.-]*/, "0"); // +84 912… → 0912…
  if (!majors.length) throw err("Vui lòng chọn ngành quan tâm.");
  if (app.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(app.email)) throw err("Email chưa đúng.");
  if (app.dob && !/^\d{4}-\d{2}-\d{2}$/.test(app.dob)) throw err("Ngày sinh chưa đúng.");
  if (app.gradYear && !/^(19|20)\d{2}$/.test(app.gradYear)) throw err("Năm tốt nghiệp chưa đúng.");
  if (app.score && !/^\d{1,2}([.,]\d{1,2})?$/.test(app.score)) throw err("Điểm dự kiến chưa đúng (vd. 24,5).");
  for (const [k, v] of Object.entries(f)) if (v.on && v.required && !app[k]) throw err(`Vui lòng nhập ${FIELD_LABELS[k].toLowerCase()}.`);

  const now = nowIso();
  const bot = resolveBot(b.bot);
  let id;
  let duplicate = false;
  tx(() => {
    const old = q1("SELECT * FROM applicants WHERE phone_norm=? ORDER BY id DESC LIMIT 1", phoneNorm);
    if (old) {
      // cùng số điện thoại gửi lại: cập nhật phiếu cũ, không tạo phiếu mới
      duplicate = true;
      id = old.id;
      const keep = (k, col = k) => app[k] || old[col] || "";
      const allMajors = [...new Set([...JSON.parse(old.majors || "[]"), ...majors])].slice(0, 5);
      run(
        `UPDATE applicants SET updated_at=?, name=?, dob=?, phone=?, email=?, province=?, school=?, grad_year=?, majors=?, method=?, combo=?, score=?, note=?, consent_at=?, submissions=submissions+1, uid=COALESCE(?, uid) WHERE id=?`,
        now, app.name, keep("dob"), app.phone, keep("email"), keep("province"), keep("school"), keep("gradYear", "grad_year"), JSON.stringify(allMajors), keep("method"), keep("combo"), keep("score"),
        [old.note, app.note].filter(Boolean).join("\n---\n").slice(0, 3000), now, meta.uid || null, id
      );
      run("INSERT INTO applicant_log(applicant_id,ts,user,action,text) VALUES(?,?,?,?,?)", id, now, "", "resubmit", "Thí sinh gửi lại phiếu" + (app.note ? ": " + app.note.slice(0, 300) : ""));
    } else {
      id = Number(
        run(
          `INSERT INTO applicants(ts,updated_at,bot,name,dob,phone,phone_norm,email,province,school,grad_year,majors,method,combo,score,note,uid,page,consent_at)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          now, now, bot, app.name, app.dob, app.phone, phoneNorm, app.email, app.province, app.school, app.gradYear, JSON.stringify(majors), app.method, app.combo, app.score, app.note, meta.uid || null, meta.page || "", now
        ).lastInsertRowid
      );
      run("INSERT INTO applicant_log(applicant_id,ts,user,action,text) VALUES(?,?,?,?,?)", id, now, "", "create", "Thí sinh đăng ký qua chatbot");
    }
  });
  notifyNew(id, duplicate);
  return { id, duplicate, thanks: a.thanks };
}

function fmtDate(iso) {
  return iso ? new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
}
const dobVn = (d) => (d ? d.split("-").reverse().join("/") : "");

function recipientsFor(majors) {
  const n = getConfig().admissions.notify;
  const out = new Set();
  for (const r of n.routing || []) if (r?.major && majors.includes(r.major)) splitEmails(r.to).forEach((e) => out.add(e));
  if (!out.size) splitEmails(n.defaultTo).forEach((e) => out.add(e));
  return [...out];
}

function notifyNew(id, duplicate) {
  const r = q1("SELECT * FROM applicants WHERE id=?", id);
  const c = getConfig();
  const majors = JSON.parse(r.majors || "[]");
  const to = recipientsFor(majors);
  const lines = [
    `${duplicate ? "Thí sinh GỬI LẠI phiếu" : "Có thí sinh mới đăng ký"} qua chatbot ${c.org.shortName || c.org.name}:`,
    "",
    `Họ tên: ${r.name}`,
    `Điện thoại: ${r.phone}`,
    r.email && `Email: ${r.email}`,
    r.dob && `Ngày sinh: ${dobVn(r.dob)}`,
    r.province && `Tỉnh/thành: ${r.province}`,
    r.school && `Trường THPT: ${r.school}${r.grad_year ? ` (tốt nghiệp ${r.grad_year})` : ""}`,
    `Ngành quan tâm: ${majors.map(majorLabel).join("; ")}`,
    r.method && `Phương thức: ${r.method}`,
    (r.combo || r.score) && `Tổ hợp / điểm dự kiến: ${[r.combo, r.score].filter(Boolean).join(" – ")}`,
    r.note && `Ghi chú: ${r.note}`,
    "",
    `Thời gian: ${fmtDate(r.updated_at)}`,
    baseUrl && `Xem và cập nhật: ${baseUrl}/admin/#admissions/${r.id}`,
  ].filter((x) => typeof x === "string");
  if (to.length) queueMail({ kind: "new", to, subject: `[Tuyển sinh] ${duplicate ? "Gửi lại: " : ""}${r.name} – ${majors.map(majorLabel).join(", ")}`, body: lines.join("\n") });
  const cf = c.admissions.confirm;
  if (cf.on && r.email && !duplicate) {
    const vars = { ho_ten: r.name, truong: c.org.name, nganh: majors.map(majorLabel).join(", "), dien_thoai: r.phone };
    const fill = (t) => String(t).replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
    queueMail({ kind: "confirm", to: r.email, subject: fill(cf.subject), body: fill(cf.body) });
  }
}

// ---------------- danh sách / chi tiết ----------------
function maskPhone(p) {
  const d = String(p || "");
  return d.length > 6 ? d.slice(0, 3) + "•".repeat(d.length - 6) + d.slice(-3) : "•••";
}
function maskEmail(e) {
  return e ? e.replace(/^(.).*(@.*)$/, "$1•••$2") : "";
}
function out(r, mask) {
  return {
    ...r,
    majors: JSON.parse(r.majors || "[]"),
    phone: mask ? maskPhone(r.phone) : r.phone,
    email: mask ? maskEmail(r.email) : r.email,
    dob: mask && r.dob ? "••/••/" + r.dob.slice(0, 4) : r.dob,
    phone_norm: undefined,
    uid: undefined,
  };
}

function where(f = {}) {
  const w = ["1=1"];
  const p = [];
  if (f.status) w.push("status=?"), p.push(f.status);
  if (f.province) w.push("province=?"), p.push(f.province);
  if (f.bot) w.push("bot=?"), p.push(f.bot);
  if (f.assignee) w.push(f.assignee === "-" ? "(assignee IS NULL OR assignee='')" : "assignee=?"), f.assignee !== "-" && p.push(f.assignee);
  if (f.major) w.push("majors LIKE ?"), p.push(`%"${f.major.replace(/[%_"]/g, "")}"%`);
  if (f.from) w.push("ts >= ?"), p.push(new Date(f.from + "T00:00:00+07:00").toISOString());
  if (f.to) w.push("ts < ?"), p.push(new Date(new Date(f.to + "T00:00:00+07:00").getTime() + 86400000).toISOString());
  if (f.q) {
    const k = `%${String(f.q).trim().replace(/[%_]/g, "")}%`;
    w.push("(name LIKE ? OR phone_norm LIKE ? OR email LIKE ? OR school LIKE ?)");
    p.push(k, `%${normPhone(f.q) || "~"}%`, k, k);
  }
  return { sql: w.join(" AND "), p };
}

export function listApplicants(f, mask) {
  const { sql, p } = where(f);
  return qa(`SELECT * FROM applicants WHERE ${sql} ORDER BY updated_at DESC LIMIT 2000`, ...p).map((r) => out(r, mask));
}

export function getApplicant(id, mask) {
  const r = q1("SELECT * FROM applicants WHERE id=?", id);
  if (!r) return null;
  const log = qa("SELECT ts, user, action, text FROM applicant_log WHERE applicant_id=? ORDER BY id DESC", id);
  // đoạn chat trước khi đăng ký (cùng người hỏi)
  const chat = r.uid ? qa("SELECT ts, q, answer, bot FROM questions WHERE uid=? AND ts <= ? ORDER BY id DESC LIMIT 15", r.uid, r.updated_at).reverse() : [];
  return { ...out(r, mask), log, chat };
}

export function updateApplicant(id, p, user) {
  const r = q1("SELECT * FROM applicants WHERE id=?", id);
  if (!r) throw Object.assign(new Error("Không tìm thấy thí sinh"), { status: 404 });
  const now = nowIso();
  const who = user.name || user.username;
  tx(() => {
    if (p.status && STATUSES[p.status] && p.status !== r.status) {
      run("UPDATE applicants SET status=?, updated_at=? WHERE id=?", p.status, now, id);
      run("INSERT INTO applicant_log(applicant_id,ts,user,action,text) VALUES(?,?,?,?,?)", id, now, who, "status", `${STATUSES[r.status]} → ${STATUSES[p.status]}`);
    }
    if (typeof p.assignee === "string" && p.assignee !== (r.assignee || "")) {
      run("UPDATE applicants SET assignee=?, updated_at=? WHERE id=?", p.assignee.slice(0, 150), now, id);
      run("INSERT INTO applicant_log(applicant_id,ts,user,action,text) VALUES(?,?,?,?,?)", id, now, who, "assign", p.assignee ? `Phân công: ${p.assignee}` : "Bỏ phân công");
    }
    if (typeof p.note === "string" && p.note.trim()) {
      run("UPDATE applicants SET updated_at=? WHERE id=?", now, id);
      run("INSERT INTO applicant_log(applicant_id,ts,user,action,text) VALUES(?,?,?,?,?)", id, now, who, "note", p.note.trim().slice(0, 2000));
    }
  });
}

export function deleteApplicant(id, user) {
  run("DELETE FROM applicants WHERE id=?", id);
  audit(user, "delete-applicant", `#${id}`);
}

export function audit(user, action, detail) {
  run("INSERT INTO audit_log(ts,user,action,detail) VALUES(?,?,?,?)", nowIso(), user ? user.name || user.username : "", action, String(detail || "").slice(0, 500));
}
export const auditLog = (limit = 50) => qa("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?", limit);

// ---------------- thống kê ----------------
export function admissionStats() {
  const days = [];
  for (let i = 29; i >= 0; i--) days.push(vnDate(new Date(Date.now() - i * 86400000)));
  const rows = qa("SELECT ts, majors, province, status FROM applicants WHERE ts >= ?", new Date(Date.now() - 400 * 86400000).toISOString());
  const all = qa("SELECT majors, province, status FROM applicants");
  const byDay = Object.fromEntries(days.map((d) => [d, 0]));
  for (const r of rows) {
    const d = vnDate(new Date(r.ts));
    if (d in byDay) byDay[d]++;
  }
  const byMajor = {};
  const byProvince = {};
  const byStatus = Object.fromEntries(Object.keys(STATUSES).map((k) => [k, 0]));
  for (const r of all) {
    for (const m of JSON.parse(r.majors || "[]")) byMajor[m] = (byMajor[m] || 0) + 1;
    if (r.province) byProvince[r.province] = (byProvince[r.province] || 0) + 1;
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
  }
  const quota = Object.fromEntries(majorsCfg().map((m) => [m.code || m.name, Number(m.quota) || 0]));
  const stale = q1("SELECT COUNT(*) AS n FROM applicants WHERE status='new' AND ts < ?", new Date(Date.now() - getConfig().admissions.notify.staleHours * 3600000).toISOString()).n;
  return {
    total: all.length,
    today: byDay[vnDate()] || 0,
    stale,
    daily: days.map((d) => ({ date: d, n: byDay[d] })),
    byMajor: Object.entries(byMajor).sort((a, b) => b[1] - a[1]).map(([code, n]) => ({ code, name: majorLabel(code), n, quota: quota[code] || 0 })),
    byProvince: Object.entries(byProvince).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([name, n]) => ({ name, n })),
    byStatus,
    statuses: STATUSES,
  };
}

// ---------------- xuất Excel ----------------
export function exportApplicants(f, user) {
  const rows = listApplicants(f, false);
  const used = Object.entries(f).filter(([, v]) => v).map(([k, v]) => `${k}=${v}`).join(", ");
  audit(user, "export-applicants", `${rows.length} thí sinh${used ? "; lọc: " + used : ""}`);
  const head = ["STT", "Ngày đăng ký", "Họ tên", "Ngày sinh", "Điện thoại", "Email", "Tỉnh/thành", "Trường THPT", "Năm TN", "Ngành quan tâm", "Phương thức", "Tổ hợp", "Điểm dự kiến", "Ghi chú", "Trạng thái", "Cán bộ phụ trách", "Chatbot", "Số lần gửi"];
  const data = rows.map((r, i) => [i + 1, fmtDate(r.ts), r.name, dobVn(r.dob), r.phone, r.email, r.province, r.school, r.grad_year, r.majors.map(majorLabel).join("; "), r.method, r.combo, r.score, r.note, STATUSES[r.status] || r.status, r.assignee || "", r.bot, r.submissions]);
  return makeXlsx([head, ...data], { sheet: "Thi sinh", widths: [6, 17, 24, 12, 14, 26, 16, 26, 8, 34, 26, 9, 9, 40, 14, 22, 12, 9] });
}

// ---------------- báo cáo ngày, tự xóa ----------------
export function dailyReport() {
  const c = getConfig();
  const n = c.admissions.notify;
  const to = [...new Set([...splitEmails(n.defaultTo), ...(n.routing || []).flatMap((r) => splitEmails(r.to))])];
  if (!to.length) return false;
  const since = new Date(Date.now() - 86400000).toISOString();
  const fresh = qa("SELECT * FROM applicants WHERE ts >= ? ORDER BY ts", since);
  const stale = qa("SELECT * FROM applicants WHERE status='new' AND ts < ? ORDER BY ts LIMIT 50", new Date(Date.now() - n.staleHours * 3600000).toISOString());
  const byMajor = {};
  for (const r of fresh) for (const m of JSON.parse(r.majors || "[]")) byMajor[m] = (byMajor[m] || 0) + 1;
  const body = [
    `Báo cáo tuyển sinh qua chatbot – ${c.org.name} – ngày ${new Date().toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`,
    "",
    `Đăng ký mới trong 24 giờ: ${fresh.length}`,
    ...Object.entries(byMajor).sort((a, b) => b[1] - a[1]).map(([m, k]) => `  - ${majorLabel(m)}: ${k}`),
    "",
    `Phiếu chưa có ai liên hệ quá ${n.staleHours} giờ: ${stale.length}`,
    ...stale.map((r) => `  - ${r.name} – ${r.phone} – ${JSON.parse(r.majors || "[]").map(majorLabel).join(", ")} – đăng ký ${fmtDate(r.ts)}${r.assignee ? ` – phụ trách: ${r.assignee}` : ""}`),
    "",
    baseUrl ? `Xem danh sách: ${baseUrl}/admin/#admissions` : "",
  ].join("\n");
  queueMail({ kind: "daily", to, subject: `[Tuyển sinh] Báo cáo ngày ${vnDate()}: ${fresh.length} đăng ký mới, ${stale.length} chưa liên hệ`, body });
  return true;
}

export function purgeOld() {
  const months = Math.max(1, Number(getConfig().admissions.retentionMonths) || 24);
  const cut = new Date();
  cut.setMonth(cut.getMonth() - months);
  const r = run("DELETE FROM applicants WHERE updated_at < ?", cut.toISOString());
  if (r.changes) audit(null, "purge-applicants", `Tự xóa ${r.changes} thí sinh quá ${months} tháng`);
  run("DELETE FROM mail_queue WHERE ts < ?", new Date(Date.now() - 90 * 86400000).toISOString());
  return r.changes;
}

/** Chạy mỗi phút: báo cáo ngày (đúng giờ cấu hình), tự xóa dữ liệu quá hạn (mỗi ngày 1 lần). */
export function tick() {
  const today = vnDate();
  if (getSetting("purgeDay", "") !== today) {
    setSetting("purgeDay", today);
    purgeOld();
  }
  if (!hasFeature("admissions")) return;
  const n = getConfig().admissions.notify;
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })) % 24;
  if (n.dailyReport && hour >= Number(n.dailyHour) && getSetting("dailyReportDay", "") !== today) {
    setSetting("dailyReportDay", today);
    dailyReport();
  }
}

// ---------------- lời mời trong chat ----------------
const TOPIC = /(tuyen sinh|xet tuyen|nganh|hoc phi|chi tieu|to hop|diem chuan|diem san|ho so|dang ky|nhap hoc|hoc bong|phuong thuc|thi sinh|ma truong)/;
/** Câu hỏi về tuyển sinh → trả về các ngành nhắc tới (để điền sẵn phiếu), hoặc null nếu không phải chủ đề tuyển sinh. */
export function inviteFor(q, answer) {
  const nq = norm(q);
  if (!TOPIC.test(nq)) return null;
  const hits = (text) => majorsCfg().filter((m) => (m.name && norm(text).includes(norm(m.name))) || (m.code && String(text).includes(m.code))).map((m) => m.code || m.name);
  const fromQ = hits(q);
  return { majors: (fromQ.length ? fromQ : hits(answer)).slice(0, 3) };
}
