// Cơ sở dữ liệu SQLite (node:sqlite, có sẵn trong Node.js ≥ 22.13) + thư mục dữ liệu.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";

export const DATA_DIR = path.resolve(
  process.env.AIEDU_DATA ||
    (process.platform === "win32" ? path.join(process.env.ProgramData || "C:\\ProgramData", "AIEDU365Chatbot") : path.join(os.homedir(), "aiedu365-chatbot-data"))
);
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const DB_FILE = path.join(DATA_DIR, "chatbot.db");

mkdirSync(UPLOAD_DIR, { recursive: true });

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT, pass_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin', created_at TEXT NOT NULL, last_login TEXT);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, category TEXT DEFAULT '', filename TEXT, ext TEXT, size INTEGER,
  sha256 TEXT, status TEXT NOT NULL DEFAULT 'processing', error TEXT, chunks INTEGER DEFAULT 0, chars INTEGER DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1, public INTEGER NOT NULL DEFAULT 0, embed_model TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS chunks (
  id INTEGER PRIMARY KEY, doc_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE, idx INTEGER NOT NULL,
  section TEXT, text TEXT NOT NULL, vec BLOB);
CREATE INDEX IF NOT EXISTS chunks_doc ON chunks(doc_id);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY, ts TEXT NOT NULL, q TEXT NOT NULL, answer TEXT, docs TEXT, top_score REAL,
  public INTEGER DEFAULT 0, hidden INTEGER DEFAULT 0, pinned INTEGER DEFAULT 0, unanswered INTEGER DEFAULT 0, saving INTEGER DEFAULT 0,
  feedback INTEGER DEFAULT 0, feedback_comment TEXT, tokens_in INTEGER DEFAULT 0, tokens_out INTEGER DEFAULT 0, tokens_embed INTEGER DEFAULT 0,
  cost REAL DEFAULT 0, ms INTEGER, provider TEXT, model TEXT, uid TEXT, page TEXT);
CREATE INDEX IF NOT EXISTS questions_ts ON questions(ts);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY, ts TEXT NOT NULL, name TEXT, org TEXT, role TEXT, phone TEXT, email TEXT, note TEXT,
  topic TEXT, status TEXT DEFAULT 'new', admin_note TEXT, uid TEXT, qid INTEGER, page TEXT);
CREATE TABLE IF NOT EXISTS usage_day (
  day TEXT PRIMARY KEY, questions INTEGER DEFAULT 0, tokens_in INTEGER DEFAULT 0, tokens_out INTEGER DEFAULT 0,
  tokens_embed INTEGER DEFAULT 0, cost REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS visits_day (day TEXT PRIMARY KEY, views INTEGER DEFAULT 0, uniques INTEGER DEFAULT 0, direct INTEGER DEFAULT 0, widget INTEGER DEFAULT 0, other INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS rl (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS applicants (
  id INTEGER PRIMARY KEY, ts TEXT NOT NULL, updated_at TEXT NOT NULL, bot TEXT NOT NULL DEFAULT 'main',
  name TEXT NOT NULL, dob TEXT, phone TEXT, phone_norm TEXT, email TEXT, province TEXT, school TEXT, grad_year TEXT,
  majors TEXT, method TEXT, combo TEXT, score TEXT, note TEXT, extra TEXT,
  status TEXT NOT NULL DEFAULT 'new', assignee TEXT, uid TEXT, page TEXT, consent_at TEXT, submissions INTEGER DEFAULT 1);
CREATE INDEX IF NOT EXISTS applicants_phone ON applicants(phone_norm);
CREATE INDEX IF NOT EXISTS applicants_ts ON applicants(ts);
CREATE TABLE IF NOT EXISTS applicant_log (
  id INTEGER PRIMARY KEY, applicant_id INTEGER NOT NULL REFERENCES applicants(id) ON DELETE CASCADE, ts TEXT NOT NULL, user TEXT, action TEXT, text TEXT);
CREATE TABLE IF NOT EXISTS mail_queue (
  id INTEGER PRIMARY KEY, ts TEXT NOT NULL, kind TEXT, to_addr TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER DEFAULT 0, next_try INTEGER DEFAULT 0, error TEXT, sent_at TEXT);
CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY, ts TEXT NOT NULL, user TEXT, action TEXT, detail TEXT);
CREATE TABLE IF NOT EXISTS bots (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, data TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, sort INTEGER DEFAULT 0, created_at TEXT NOT NULL);
`;

// Cột thêm ở các phiên bản sau (cơ sở dữ liệu cũ được nâng cấp khi mở)
const MIGRATIONS = [
  ["documents", "bots", "TEXT NOT NULL DEFAULT ''"], // danh sách chatbot dùng tài liệu, rỗng = mọi chatbot
  ["questions", "bot", "TEXT NOT NULL DEFAULT 'main'"],
  ["leads", "bot", "TEXT NOT NULL DEFAULT 'main'"],
];

export let db = open();

function open() {
  const d = new DatabaseSync(DB_FILE);
  d.exec(SCHEMA);
  for (const [t, c, def] of MIGRATIONS) {
    if (!d.prepare(`PRAGMA table_info(${t})`).all().some((r) => r.name === c)) d.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`);
  }
  d.exec("CREATE INDEX IF NOT EXISTS questions_bot ON questions(bot, id)");
  return d;
}

/** Đóng và mở lại (sau khi khôi phục bản sao lưu). */
export function reopen() {
  try {
    db.close();
  } catch {}
  db = open();
  return db;
}

export const q1 = (sql, ...a) => db.prepare(sql).get(...a);
export const qa = (sql, ...a) => db.prepare(sql).all(...a);
export const run = (sql, ...a) => db.prepare(sql).run(...a);

export function tx(fn) {
  db.exec("BEGIN");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export const nowIso = () => new Date().toISOString();
export const vnDate = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
export const vnHour = (d = new Date()) => `${vnDate(d)}T${d.toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })}`;

export { existsSync };
