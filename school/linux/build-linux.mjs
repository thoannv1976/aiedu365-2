// Dựng gói cài cho hosting cPanel / máy chủ Linux:  node linux/build-linux.mjs
// Kết quả: dist/AIEDU365-Chatbot-Linux-<phiên bản>.zip (+ .sha256.txt)
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
const NAME = "aiedu365-chatbot";
const STAGE = path.join(ROOT, "build", "linux", NAME);
const DIST = path.join(ROOT, "dist");
const OUT = path.join(DIST, `AIEDU365-Chatbot-Linux-${pkg.version}.zip`);

console.log(`== Dựng gói Linux v${pkg.version}`);
rmSync(path.dirname(STAGE), { recursive: true, force: true });
mkdirSync(path.join(STAGE, "tools"), { recursive: true });
mkdirSync(DIST, { recursive: true });

// chương trình + thư viện chạy (thư viện đều là JavaScript thuần, dùng được trên Linux)
cpSync(path.join(ROOT, "server"), path.join(STAGE, "server"), { recursive: true });
cpSync(path.join(ROOT, "web"), path.join(STAGE, "web"), { recursive: true });
for (const f of ["package.json", "package-lock.json"]) cpSync(path.join(ROOT, f), path.join(STAGE, f));
execSync("npm ci --omit=dev --no-audit --no-fund --ignore-scripts --loglevel=error", { cwd: STAGE, stdio: "inherit" });
rmSync(path.join(STAGE, "node_modules", ".bin"), { recursive: true, force: true }); // lối tắt kiểu Windows, không cần
for (const f of readdirSync(path.join(STAGE, "node_modules"), { recursive: true })) {
  if (String(f).endsWith(".node")) throw new Error("Có thư viện biên dịch riêng cho Windows: " + f);
}

// điểm khởi động cPanel, công cụ, hướng dẫn
const L = path.join(ROOT, "linux");
cpSync(path.join(L, "app.cjs"), path.join(STAGE, "app.cjs"));
cpSync(path.join(L, "README-LINUX.txt"), path.join(STAGE, "README-LINUX.txt"));
cpSync(path.join(L, "reset-password.sh"), path.join(STAGE, "tools", "reset-password.sh"));
cpSync(path.join(L, "aiedu365-chatbot.service"), path.join(STAGE, "tools", "aiedu365-chatbot.service"));
for (const g of ["Huong-dan-cai-dat-hosting-cPanel.pdf", "Huong-dan-cai-dat-Chatbot-AIEDU365.pdf"]) {
  const p = path.join(ROOT, "docs", g);
  if (existsSync(p)) cpSync(p, path.join(STAGE, "docs", g));
}

// nén: tệp văn bản .sh/.txt/.service đổi xuống dòng kiểu Linux; .sh có quyền chạy
const files = {};
let count = 0;
(function walk(dir, rel) {
  for (const name of readdirSync(dir)) {
    const abs = path.join(dir, name);
    const r = rel ? `${rel}/${name}` : name;
    if (statSync(abs).isDirectory()) walk(abs, r);
    else {
      let data = readFileSync(abs);
      if (/\.(sh|service|txt)$/.test(name)) data = Buffer.from(data.toString("utf8").replace(/\r\n/g, "\n"));
      const attrs = name.endsWith(".sh") ? (0o100755 << 16) >>> 0 : (0o100644 << 16) >>> 0;
      files[`${NAME}/${r}`] = [new Uint8Array(data), { attrs, os: 3 }];
      count++;
    }
  }
})(STAGE, "");
const zip = zipSync(files, { level: 9 });
writeFileSync(OUT, zip);
const hash = createHash("sha256").update(zip).digest("hex").toUpperCase();
writeFileSync(OUT + ".sha256.txt", `${hash}  ${path.basename(OUT)}\n`);
console.log(`Đã tạo ${OUT} (${count} tệp, ${(zip.length / 1048576).toFixed(1)} MB)`);
console.log(`SHA256 ${hash}`);
