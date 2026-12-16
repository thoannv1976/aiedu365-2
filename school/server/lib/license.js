// Phiên bản: Miễn phí (mặc định) hoặc Advanced (mở bằng mã bản quyền do AIEDU365 cấp).
// Mã bản quyền = nội dung (tên trường, hạn dùng, chức năng) + chữ ký số Ed25519. Kiểm tra ngay trên máy, không cần Internet.
import { createPublicKey, verify } from "node:crypto";
import { getSetting, setSetting } from "./config.js";
import { run } from "./db.js";
import { FEATURES } from "./features.js";
import { LICENSE_PUBLIC_KEY } from "./license-key.js";

export { FEATURES };
export const FREE = { edition: "free", editionName: "Miễn phí", maxDocs: 50, maxUsers: 2, maxBots: 1, roles: ["admin"], features: [] };
const PUB = createPublicKey(LICENSE_PUBLIC_KEY);
const PREFIX = "AIEDU365-ADV1.";

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });

/** Đọc và kiểm tra chữ ký một mã. Trả về nội dung hoặc ném lỗi dễ hiểu. */
export function parseLicense(key) {
  const k = String(key || "").replace(/\s+/g, "");
  if (!k.startsWith(PREFIX)) throw new Error("Mã bản quyền không đúng định dạng (phải bắt đầu bằng AIEDU365-ADV1.).");
  const [body, sig] = k.slice(PREFIX.length).split(".");
  let payload;
  try {
    const buf = Buffer.from(body, "base64url");
    if (!sig || !verify(null, buf, PUB, Buffer.from(sig, "base64url"))) throw new Error();
    payload = JSON.parse(buf.toString("utf8"));
  } catch {
    throw new Error("Mã bản quyền không hợp lệ (sai chữ ký). Vui lòng sao chép lại đầy đủ mã AIEDU365 đã gửi.");
  }
  if (payload.v !== 1 || payload.edition !== "advanced") throw new Error("Mã bản quyền không dùng được cho phiên bản này.");
  return { ...payload, key: k };
}

let cache = { raw: undefined, info: null };
function current() {
  const raw = getSetting("license", null)?.key || null;
  if (raw !== cache.raw) {
    let info = null;
    try {
      info = raw ? parseLicense(raw) : null;
    } catch {
      info = null;
    }
    cache = { raw, info };
  }
  return cache.info;
}

/** Thông tin bản quyền cho trang quản trị (không trả lại toàn bộ mã). */
export function licenseInfo() {
  const l = current();
  if (!l) return null;
  const daysLeft = Math.round((new Date(l.expires) - new Date(today())) / 86400000);
  return { id: l.id, school: l.school, issued: l.issued, expires: l.expires, expired: daysLeft < 0, daysLeft, bots: l.bots, features: l.features === "all" ? Object.keys(FEATURES) : l.features, tail: l.key.slice(-8) };
}

/** Giới hạn đang áp dụng. Hết hạn → về bản Miễn phí (dữ liệu giữ nguyên). */
export function limits() {
  const l = current();
  if (!l || l.expires < today()) return FREE;
  const features = l.features === "all" ? Object.keys(FEATURES) : l.features.filter((f) => FEATURES[f]);
  return {
    edition: "advanced",
    editionName: "Advanced",
    maxDocs: features.includes("multibot") ? 100000 : 200,
    maxUsers: features.includes("roles") ? 1000 : 10,
    maxBots: features.includes("multibot") ? l.bots || 20 : 1,
    roles: ["admin", "editor", "viewer"],
    features,
    school: l.school,
    expires: l.expires,
  };
}

export const hasFeature = (f) => limits().features.includes(f);

export function activateLicense(key) {
  const l = parseLicense(key);
  if (l.expires < today()) throw new Error(`Mã bản quyền đã hết hạn ngày ${l.expires.split("-").reverse().join("/")}.`);
  setSetting("license", { key: l.key, activatedAt: new Date().toISOString() });
  return licenseInfo();
}

export function removeLicense() {
  run("DELETE FROM settings WHERE key='license'");
  cache = { raw: undefined, info: null };
}
