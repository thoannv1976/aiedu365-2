// Cài đặt do admin chỉnh trên trang /admin (lưu Firestore: config/settings)
import { db } from "./db.js";

export const DEFAULTS = {
  perHourLimit: 20, // câu hỏi / giờ / người hỏi (theo trình duyệt)
  perIpHourLimit: 60, // câu hỏi / giờ / địa chỉ IP (chặn xóa cookie để hỏi tiếp)
  monthlyCapVnd: 500000, // trần chi phí AI ước tính mỗi tháng
  warnPct: 80, // % trần để hiện cảnh báo trên trang admin
  savingMode: false, // bật tay chế độ tiết kiệm (không gọi AI)
  savingMessage:
    "Hệ thống trợ lý AI đang tạm nghỉ. Quý Thầy/Cô vui lòng xem Câu hỏi thường gặp, tải thư mời PDF, hoặc liên hệ Ban tổ chức: 0944 455 086 · aiedu247@gmail.com.",
  prices: {
    inUsd: 0.5, // USD / 1 triệu token đầu vào (Gemini 3 Flash, Vertex AI)
    outUsd: 3.0, // USD / 1 triệu token đầu ra (gồm token suy nghĩ)
    embedUsd: 0.15, // USD / 1 triệu token nhúng (gemini-embedding-001)
    usdVnd: 26000, // tỷ giá ước tính
  },
  admins: ["mbasim.ferris@gmail.com"],
  extraInstructions: "",
  leadForm: true,
};

let cache = { at: 0, value: structuredClone(DEFAULTS) };

function merge(base, patch) {
  const out = structuredClone(base);
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === "object" && !Array.isArray(v) && base[k] && typeof base[k] === "object" && !Array.isArray(base[k]))
      out[k] = merge(base[k], v);
    else out[k] = v;
  }
  return out;
}

export async function getSettings(force = false) {
  if (!db) return cache.value;
  if (!force && Date.now() - cache.at < 30_000) return cache.value;
  try {
    const snap = await db.doc("config/settings").get();
    cache = { at: Date.now(), value: merge(DEFAULTS, snap.exists ? snap.data() : {}) };
  } catch (e) {
    console.error("getSettings", e.message);
  }
  return cache.value;
}

const num = (v, min, max, d) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

/** Kiểm tra, làm sạch rồi lưu cài đặt. */
export async function saveSettings(input) {
  const cur = await getSettings(true);
  const p = input.prices || {};
  const admins = Array.isArray(input.admins)
    ? [...new Set(input.admins.map((e) => String(e).trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))]
    : cur.admins;
  const next = {
    perHourLimit: num(input.perHourLimit, 1, 1000, cur.perHourLimit),
    perIpHourLimit: num(input.perIpHourLimit, 1, 5000, cur.perIpHourLimit),
    monthlyCapVnd: num(input.monthlyCapVnd, 0, 1e10, cur.monthlyCapVnd),
    warnPct: num(input.warnPct, 1, 100, cur.warnPct),
    savingMode: typeof input.savingMode === "boolean" ? input.savingMode : cur.savingMode,
    savingMessage: typeof input.savingMessage === "string" ? input.savingMessage.slice(0, 600) : cur.savingMessage,
    prices: {
      inUsd: num(p.inUsd, 0, 1000, cur.prices.inUsd),
      outUsd: num(p.outUsd, 0, 1000, cur.prices.outUsd),
      embedUsd: num(p.embedUsd, 0, 1000, cur.prices.embedUsd),
      usdVnd: num(p.usdVnd, 1, 1e6, cur.prices.usdVnd),
    },
    admins: admins.length ? admins : cur.admins, // không cho xóa hết admin
    extraInstructions: typeof input.extraInstructions === "string" ? input.extraInstructions.slice(0, 3000) : cur.extraInstructions,
    leadForm: typeof input.leadForm === "boolean" ? input.leadForm : cur.leadForm,
  };
  if (db) await db.doc("config/settings").set(next);
  cache = { at: Date.now(), value: merge(DEFAULTS, next) };
  return cache.value;
}
