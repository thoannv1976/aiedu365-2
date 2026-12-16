// Sao lưu / khôi phục: 1 file .zip gồm cơ sở dữ liệu + tài liệu đã tải lên.
import { zipSync, unzipSync } from "fflate";
import { readFileSync, readdirSync, writeFileSync, rmSync, mkdirSync, existsSync, renameSync } from "node:fs";
import path from "node:path";
import { db, reopen, DATA_DIR, UPLOAD_DIR, DB_FILE } from "./db.js";
import { resetConfigCache } from "./config.js";
import { loadIndex } from "./docs.js";

export function makeBackup() {
  const tmp = path.join(DATA_DIR, `snapshot-${Date.now()}.db`);
  db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  const files = { "chatbot.db": readFileSync(tmp), "README.txt": Buffer.from("Ban sao luu Chatbot AIEDU365 cho truong. Khoi phuc trong trang Quan tri > Sao luu.\r\n") };
  rmSync(tmp, { force: true });
  for (const f of readdirSync(UPLOAD_DIR)) files[`uploads/${f}`] = readFileSync(path.join(UPLOAD_DIR, f));
  return Buffer.from(zipSync(files, { level: 6 }));
}

export function restoreBackup(buf) {
  let files;
  try {
    files = unzipSync(new Uint8Array(buf));
  } catch {
    throw new Error("File sao lưu không hợp lệ.");
  }
  const dbBuf = files["chatbot.db"];
  if (!dbBuf || Buffer.from(dbBuf.slice(0, 15)).toString() !== "SQLite format 3") throw new Error("File sao lưu không có cơ sở dữ liệu hợp lệ.");
  // giữ bản hiện tại để phòng khi cần quay lại
  const keep = path.join(DATA_DIR, `truoc-khoi-phuc-${Date.now()}`);
  mkdirSync(keep, { recursive: true });
  writeFileSync(path.join(keep, "backup.zip"), makeBackup());
  db.close();
  for (const ext of ["", "-wal", "-shm"]) rmSync(DB_FILE + ext, { force: true });
  writeFileSync(DB_FILE, dbBuf);
  rmSync(UPLOAD_DIR, { recursive: true, force: true });
  mkdirSync(UPLOAD_DIR, { recursive: true });
  for (const [name, data] of Object.entries(files)) {
    if (!name.startsWith("uploads/") || name.endsWith("/")) continue;
    const base = path.basename(name);
    if (!/^[\w.-]+$/.test(base)) continue;
    writeFileSync(path.join(UPLOAD_DIR, base), data);
  }
  reopen();
  resetConfigCache();
  loadIndex();
  return { kept: keep };
}
