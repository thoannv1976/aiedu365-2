// Cấp mã bản quyền Advanced cho một trường (chạy tại máy của AIEDU365, cần khóa bí mật).
//   node tools/license/issue.mjs --school "Trường Đại học ABC" --expires 2027-12-31 [--bots 20] [--features all] [--note "HĐ số …"] [--dir "D:\AIEDU365-BanQuyen"] [--test]
// In ra mã để gửi cho trường và ghi thêm 1 dòng vào <dir>\da-cap-ma.csv.
import { createPrivateKey, sign, randomBytes } from "node:crypto";
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const { FEATURES } = await import(pathToFileURL(path.resolve(here, "../../server/lib/features.js")).href);

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (!a.startsWith("--")) continue;
  const next = process.argv[i + 1];
  args[a.slice(2)] = next === undefined || next.startsWith("--") ? true : process.argv[++i];
}
const dir = args.dir || process.env.AIEDU_LICENSE_DIR || "D:\\AIEDU365-BanQuyen";
const school = String(args.school || "").trim();
const expires = String(args.expires || "").trim();
if (!school || !/^\d{4}-\d{2}-\d{2}$/.test(expires)) {
  console.error('Cách dùng: node tools/license/issue.mjs --school "Tên trường" --expires YYYY-MM-DD [--bots 20] [--features all|multibot,admissions,…]');
  console.error("Các chức năng: " + Object.keys(FEATURES).join(", "));
  process.exit(1);
}
const features = !args.features || args.features === "all" ? "all" : String(args.features).split(",").map((s) => s.trim()).filter(Boolean);
if (Array.isArray(features)) for (const f of features) if (!FEATURES[f]) throw new Error(`Chức năng không có: ${f}`);
const keyFile = path.join(dir, "license-private.pem");
if (!existsSync(keyFile)) throw new Error(`Không thấy khóa bí mật ${keyFile}`);

const vnToday = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const payload = {
  v: 1,
  id: "L" + vnToday.replace(/-/g, "") + "-" + randomBytes(3).toString("hex").toUpperCase(),
  school,
  edition: "advanced",
  features,
  bots: Math.max(1, Number(args.bots) || 20),
  issued: vnToday,
  expires,
};
const body = Buffer.from(JSON.stringify(payload), "utf8");
const sig = sign(null, body, createPrivateKey(readFileSync(keyFile)));
const key = `AIEDU365-ADV1.${body.toString("base64url")}.${sig.toString("base64url")}`;

const log = path.join(dir, args.test ? "ma-thu-nghiem.csv" : "da-cap-ma.csv"); // --test: mã thử nghiệm, ghi sổ riêng
if (!existsSync(log)) appendFileSync(log, "\ufeffMã số,Trường,Hạn dùng,Số chatbot,Chức năng,Ngày cấp,Ghi chú,Mã bản quyền\r\n");
const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
appendFileSync(log, [payload.id, school, expires, payload.bots, features === "all" ? "Tất cả" : features.join(" "), payload.issued, args.note || "", key].map(q).join(",") + "\r\n");

console.log(`Mã số ${payload.id} – ${school} – hạn ${expires}\n`);
console.log(key);
console.log(`\nĐã ghi vào ${log}`);
