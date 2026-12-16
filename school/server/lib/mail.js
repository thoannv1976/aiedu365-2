// Gửi email bằng tài khoản của Nhà trường (SMTP). Mọi email đi qua hàng đợi: lỗi mạng / sai mật khẩu thì tự gửi lại.
import nodemailer from "nodemailer";
import { q1, qa, run, nowIso } from "./db.js";
import { getConfig } from "./config.js";

const RETRY_MIN = [1, 5, 15, 60, 180, 720]; // phút chờ trước lần gửi lại thứ 1, 2, …
const MAX_ATTEMPTS = RETRY_MIN.length + 1;

export const mailReady = () => {
  const m = getConfig().mail;
  return !!(m.host && m.from);
};

function transport() {
  const m = getConfig().mail;
  return nodemailer.createTransport({
    host: m.host,
    port: Number(m.port) || 587,
    secure: !!m.secure || Number(m.port) === 465,
    auth: m.user ? { user: m.user, pass: m.pass } : undefined,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
}

const fromHeader = () => {
  const m = getConfig().mail;
  return m.fromName ? { name: m.fromName, address: m.from } : m.from;
};

export const splitEmails = (s) =>
  [...new Set(String(s || "").split(/[,;\s]+/).map((x) => x.trim().replace(/^.*<(.+)>$/, "$1")).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)))];

/** Đưa email vào hàng đợi (gửi trong vài giây nếu đã cấu hình). */
export function queueMail({ kind, to, subject, body }) {
  const list = splitEmails(Array.isArray(to) ? to.join(",") : to);
  if (!list.length) return 0;
  run("INSERT INTO mail_queue(ts,kind,to_addr,subject,body) VALUES(?,?,?,?,?)", nowIso(), kind, list.join(", "), String(subject).slice(0, 300), String(body).slice(0, 20000));
  setTimeout(processQueue, 200);
  return list.length;
}

let busy = false;
export async function processQueue() {
  if (busy) return;
  busy = true;
  try {
    // email chờ quá 7 ngày: bỏ
    run("UPDATE mail_queue SET status='failed', error=COALESCE(error,'') || ' (quá 7 ngày chưa gửi được)' WHERE status='pending' AND ts < ?", new Date(Date.now() - 7 * 86400000).toISOString());
    const rows = qa("SELECT * FROM mail_queue WHERE status='pending' AND next_try <= ? ORDER BY id LIMIT 10", Date.now());
    if (!rows.length) return;
    if (!mailReady()) {
      for (const r of rows) run("UPDATE mail_queue SET error=?, next_try=? WHERE id=?", "Chưa cấu hình tài khoản gửi email (Tuyển sinh → Email).", Date.now() + 5 * 60000, r.id);
      return;
    }
    const t = transport();
    for (const r of rows) {
      try {
        await t.sendMail({ from: fromHeader(), to: r.to_addr, subject: r.subject, text: r.body });
        run("UPDATE mail_queue SET status='sent', sent_at=?, attempts=attempts+1, error=NULL WHERE id=?", nowIso(), r.id);
      } catch (e) {
        const attempts = r.attempts + 1;
        const failed = attempts >= MAX_ATTEMPTS;
        run("UPDATE mail_queue SET attempts=?, status=?, error=?, next_try=? WHERE id=?", attempts, failed ? "failed" : "pending", friendlyError(e), Date.now() + (RETRY_MIN[attempts - 1] || 720) * 60000, r.id);
      }
    }
    t.close();
  } finally {
    busy = false;
  }
}

function friendlyError(e) {
  const m = String(e?.message || e);
  if (/EAUTH|Invalid login|Username and Password not accepted|535/i.test(m)) return "Sai tài khoản hoặc mật khẩu email (Gmail cần mật khẩu ứng dụng). " + m.slice(0, 160);
  if (/ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ECONNRESET|timeout/i.test(m)) return "Không kết nối được máy chủ email (kiểm tra địa chỉ, cổng, mạng). " + m.slice(0, 160);
  return m.slice(0, 300);
}

/** Gửi thử ngay (không qua hàng đợi) để kiểm tra cấu hình. */
export async function sendTest(to) {
  if (!mailReady()) throw new Error("Chưa nhập máy chủ SMTP và địa chỉ gửi.");
  const list = splitEmails(to);
  if (!list.length) throw new Error("Nhập email nhận thư thử.");
  const t = transport();
  try {
    const c = getConfig();
    const info = await t.sendMail({ from: fromHeader(), to: list.join(", "), subject: `Thư thử – Chatbot ${c.org.shortName || c.org.name}`, text: `Đây là thư thử từ Chatbot hỏi đáp của ${c.org.name}.\nNếu nhận được thư này, cấu hình gửi email đã đúng.\n\n${new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}` });
    return { ok: true, accepted: info.accepted };
  } catch (e) {
    throw new Error(friendlyError(e));
  } finally {
    t.close();
  }
}

export function mailStatus() {
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const c = Object.fromEntries(qa("SELECT status, COUNT(*) AS n FROM mail_queue WHERE ts >= ? GROUP BY status", since).map((r) => [r.status, r.n]));
  return {
    ready: mailReady(),
    sent7: c.sent || 0,
    pending: q1("SELECT COUNT(*) AS n FROM mail_queue WHERE status='pending'").n,
    failed7: c.failed || 0,
    lastError: q1("SELECT error, ts FROM mail_queue WHERE error IS NOT NULL AND status!='sent' ORDER BY id DESC LIMIT 1") || null,
    recent: qa("SELECT id, ts, kind, to_addr, subject, status, attempts, error, sent_at FROM mail_queue ORDER BY id DESC LIMIT 30"),
  };
}

export function retryFailed() {
  run("UPDATE mail_queue SET status='pending', attempts=0, next_try=0, ts=? WHERE status='failed'", nowIso());
  setTimeout(processQueue, 100);
}

setInterval(() => processQueue().catch((e) => console.error("mail", e.message)), 20000).unref();
