// Tạo cặp khóa ký mã bản quyền (chạy MỘT LẦN, tại máy của AIEDU365).
//   node tools/license/keygen.mjs "D:\AIEDU365-BanQuyen"
// - Khóa bí mật (license-private.pem) ghi vào thư mục chỉ định – KHÔNG đưa lên GitHub, cần sao lưu cẩn thận.
// - Khóa công khai ghi vào server/lib/license-key.js (đi kèm bộ cài để chatbot kiểm tra mã).
import { generateKeyPairSync } from "node:crypto";
import { writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = process.argv[2];
if (!dir) {
  console.error('Cách dùng: node tools/license/keygen.mjs "<thư mục lưu khóa bí mật>"');
  process.exit(1);
}
const priv = path.join(dir, "license-private.pem");
if (existsSync(priv)) {
  console.error(`Đã có khóa bí mật tại ${priv}. Không tạo lại (mã đã cấp sẽ mất hiệu lực nếu đổi khóa).`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
writeFileSync(priv, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
const pub = publicKey.export({ type: "spki", format: "pem" }).trim();
const here = path.dirname(fileURLToPath(import.meta.url));
writeFileSync(
  path.resolve(here, "../../server/lib/license-key.js"),
  `// Khóa công khai để kiểm tra mã bản quyền (tạo bởi tools/license/keygen.mjs). Khóa bí mật giữ tại AIEDU365.\nexport const LICENSE_PUBLIC_KEY = \`${pub}\`;\n`
);
console.log(`Khóa bí mật: ${priv}\nĐã ghi khóa công khai vào server/lib/license-key.js`);
