// Điểm khởi động: Windows (Task Scheduler), Linux (systemd), hosting cPanel (qua app.cjs).
//   node start.js [--port=8787] [--data=C:\ProgramData\AIEDU365Chatbot] [--log] [--supervise] [--reset-password <tên>]
// --log:       ghi nhật ký ra <thư mục dữ liệu>\logs\chatbot.log (tự cắt khi > 5 MB)
// --supervise: chạy chatbot ở tiến trình con và tự khởi động lại nếu bị dừng do lỗi
import { mkdirSync, appendFileSync, statSync, renameSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";

for (const a of process.argv.slice(2)) {
  const m = a.match(/^--(port|data|host)=(.+)$/);
  if (m) process.env[{ port: "PORT", data: "AIEDU_DATA", host: "HOST" }[m[1]]] = m[2];
}

// cùng quy tắc với server/lib/db.js
const dataDir = path.resolve(
  process.env.AIEDU_DATA ||
    (process.platform === "win32" ? path.join(process.env.ProgramData || "C:\\ProgramData", "AIEDU365Chatbot") : path.join(os.homedir(), "aiedu365-chatbot-data"))
);
const logOn = process.argv.includes("--log") || process.env.AIEDU_LOG === "1";
const logFile = path.join(dataDir, "logs", "chatbot.log");

function write(level, args) {
  if (!logOn) return;
  try {
    mkdirSync(path.dirname(logFile), { recursive: true });
    if (existsSync(logFile) && statSync(logFile).size > 5 * 1024 * 1024) renameSync(logFile, logFile + ".1");
    const line = args.map((x) => (x instanceof Error ? x.stack : typeof x === "string" ? x : JSON.stringify(x))).join(" ");
    appendFileSync(logFile, `${new Date().toISOString()} ${level} ${line}\n`);
  } catch {}
}

if (process.argv.includes("--supervise") && !process.env.AIEDU_CHILD) {
  // ---- tiến trình giám sát ----
  const self = fileURLToPath(import.meta.url);
  const args = process.argv.slice(2).filter((a) => a !== "--supervise");
  let fails = 0;
  let child = null;
  const run = () => {
    const started = Date.now();
    child = spawn(process.execPath, [self, ...args], { env: { ...process.env, AIEDU_CHILD: "1" }, stdio: "inherit", windowsHide: true });
    child.on("exit", (code, signal) => {
      child = null;
      if (code === 0) return process.exit(0);
      fails = Date.now() - started > 120_000 ? 1 : fails + 1;
      const wait = Math.min(60_000, 3000 * fails);
      write("WARN", [`Chatbot dừng (mã ${code ?? signal}). Khởi động lại sau ${wait / 1000} giây.`]);
      setTimeout(run, wait);
    });
  };
  for (const s of ["SIGINT", "SIGTERM", "SIGBREAK"]) process.on(s, () => (child?.kill(), process.exit(0)));
  write("INFO", ["Bộ giám sát khởi động"]);
  run();
} else {
  // ---- chatbot ----
  if (logOn) {
    for (const [k, lv] of [["log", "INFO"], ["info", "INFO"], ["warn", "WARN"], ["error", "ERROR"]]) {
      const orig = console[k].bind(console);
      console[k] = (...a) => {
        write(lv, a);
        orig(...a);
      };
    }
  }
  process.on("uncaughtException", (e) => {
    write("FATAL", [e]);
    console.error(e);
    process.exit(1);
  });
  process.on("unhandledRejection", (e) => console.error("unhandledRejection", e));
  // bỏ cảnh báo "ExperimentalWarning: SQLite" cho nhật ký gọn
  process.removeAllListeners("warning");
  process.on("warning", (w) => w.name !== "ExperimentalWarning" && console.warn(w.name + ": " + w.message));
  await import("./main.js");
}
