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
  publicCounter: true, // hiện "Hôm nay: … lượt truy cập · … câu hỏi" trên trang chat
  // Đăng ký nhận phần mềm Chatbot cho trường
  software: {
    driveUrl: "https://drive.google.com/drive/folders/1PxiiTxGjkOHeeTcdhl1k4sjCbdACOEuV",
    mailSubject: "Phần mềm Chatbot AI hỏi đáp AIEDU365 cho {truong}",
    mailBody:
      "Kính gửi {ho_ten},\n\nCảm ơn Quý Thầy/Cô đã đăng ký nhận phần mềm Chatbot AI hỏi đáp của AIEDU365 cho {truong}.\n\nBộ cài đặt và hướng dẫn cài đặt (PDF, Word) tại thư mục:\n{link}\n\nCác bước chính:\n1. Tải AIEDU365-Chatbot-Setup-1.2.0.exe về máy chủ Windows 10/11 của trường và chạy (Windows có thể cảnh báo: chọn More info → Run anyway).\n2. Mở trang quản trị, tạo tài khoản quản trị, chọn nguồn AI (Gemini hoặc Local AI của trường).\n3. Tải tài liệu của trường lên (quy chế, thông báo tuyển sinh…) và gắn nút chat vào website trường.\n\nCần hỗ trợ cài đặt, Quý Thầy/Cô vui lòng liên hệ: Ông Nguyễn Hùng Cường 0944 455 086 · aiedu247@gmail.com.\n\nTrân trọng,\nBan tổ chức AIEDU365",
  },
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
    publicCounter: typeof input.publicCounter === "boolean" ? input.publicCounter : cur.publicCounter,
    software: {
      driveUrl: typeof input.software?.driveUrl === "string" ? input.software.driveUrl.trim().slice(0, 500) : cur.software.driveUrl,
      mailSubject: typeof input.software?.mailSubject === "string" ? input.software.mailSubject.slice(0, 300) : cur.software.mailSubject,
      mailBody: typeof input.software?.mailBody === "string" ? input.software.mailBody.slice(0, 5000) : cur.software.mailBody,
    },
  };
  if (db) await db.doc("config/settings").set(next);
  cache = { at: Date.now(), value: merge(DEFAULTS, next) };
  return cache.value;
}
