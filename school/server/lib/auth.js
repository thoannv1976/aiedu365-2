// Tài khoản quản trị trên máy chủ của trường: mật khẩu băm scrypt, phiên đăng nhập bằng cookie HttpOnly.
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";
import { q1, qa, run, nowIso } from "./db.js";

const COOKIE = "aiedu_sess";
const SESSION_MS = 12 * 3600_000;

export function hashPassword(pw) {
  const salt = randomBytes(16);
  const h = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString("hex")}$${h.toString("hex")}`;
}

export function verifyPassword(pw, stored) {
  const [alg, saltHex, hashHex] = String(stored).split("$");
  if (alg !== "scrypt") return false;
  const h = scryptSync(pw, Buffer.from(saltHex, "hex"), 64, { N: 16384, r: 8, p: 1 });
  const ref = Buffer.from(hashHex, "hex");
  return ref.length === h.length && timingSafeEqual(ref, h);
}

export function validPassword(pw) {
  return typeof pw === "string" && pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
}

export const hasUsers = () => !!q1("SELECT 1 AS x FROM users LIMIT 1");

export function createUser({ username, name, password, role = "admin" }) {
  username = String(username || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new Error("Tên đăng nhập 3–40 ký tự: chữ không dấu, số, dấu chấm, gạch.");
  if (!validPassword(password)) throw new Error("Mật khẩu tối thiểu 8 ký tự, có cả chữ và số.");
  if (!["admin", "editor", "viewer"].includes(role)) role = "admin";
  if (q1("SELECT 1 AS x FROM users WHERE username=?", username)) throw new Error("Tên đăng nhập đã tồn tại.");
  run("INSERT INTO users(username,name,pass_hash,role,created_at) VALUES(?,?,?,?,?)", username, String(name || "").slice(0, 100), hashPassword(password), role, nowIso());
}

export function listUsers() {
  return qa("SELECT id, username, name, role, created_at, last_login FROM users ORDER BY id");
}

export function setPassword(userId, password) {
  if (!validPassword(password)) throw new Error("Mật khẩu tối thiểu 8 ký tự, có cả chữ và số.");
  run("UPDATE users SET pass_hash=? WHERE id=?", hashPassword(password), userId);
  run("DELETE FROM sessions WHERE user_id=?", userId);
}

export function deleteUser(id, selfId) {
  if (id === selfId) throw new Error("Không tự xóa tài khoản đang đăng nhập.");
  const admins = q1("SELECT COUNT(*) AS n FROM users WHERE role='admin'").n;
  const u = q1("SELECT role FROM users WHERE id=?", id);
  if (u?.role === "admin" && admins <= 1) throw new Error("Phải còn ít nhất 1 quản trị viên.");
  run("DELETE FROM users WHERE id=?", id);
}

// ---------- phiên ----------
const attempts = new Map();
export function login(username, password, ip) {
  const key = ip + "|" + String(username).toLowerCase();
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < 15 * 60_000);
  if (list.length >= 10) throw new Error("Sai quá nhiều lần. Vui lòng thử lại sau 15 phút.");
  const u = q1("SELECT * FROM users WHERE username=?", String(username || "").trim().toLowerCase());
  if (!u || !verifyPassword(String(password || ""), u.pass_hash)) {
    list.push(now);
    attempts.set(key, list);
    throw new Error("Sai tên đăng nhập hoặc mật khẩu.");
  }
  attempts.delete(key);
  const token = randomBytes(32).toString("hex");
  run("DELETE FROM sessions WHERE expires_at < ?", now);
  run("INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)", token, u.id, now + SESSION_MS);
  run("UPDATE users SET last_login=? WHERE id=?", nowIso(), u.id);
  return token;
}

export function logout(token) {
  if (token) run("DELETE FROM sessions WHERE token=?", token);
}

export function readCookie(req, name = COOKIE) {
  const m = (req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(name + "="));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : "";
}

export function sessionCookie(token, secure) {
  const base = `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
  return token ? `${base}; Max-Age=${SESSION_MS / 1000}` : `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

/** Người dùng của phiên hiện tại (gia hạn phiên khi còn dùng), hoặc null. */
export function currentUser(req) {
  const token = readCookie(req);
  if (!token) return null;
  const row = q1("SELECT u.id, u.username, u.name, u.role, s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?", token);
  if (!row || row.expires_at < Date.now()) return null;
  if (row.expires_at - Date.now() < SESSION_MS / 2) run("UPDATE sessions SET expires_at=? WHERE token=?", Date.now() + SESSION_MS, token);
  return { id: row.id, username: row.username, name: row.name, role: row.role, token };
}

/** Quyền: admin > editor (tài liệu, nội dung, hội thoại) > viewer (chỉ xem). */
export function can(user, action) {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role === "editor") return ["view", "edit"].includes(action);
  return action === "view";
}
