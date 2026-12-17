// Cấu hình do admin chỉnh (lưu trong bảng settings, khóa "config").
import { q1, run } from "./db.js";

export const DEFAULT_CONFIG = {
  org: {
    name: "Trường Đại học …",
    shortName: "",
    logoText: "",
    color: "#1F3864",
    website: "",
    hotline: "",
    email: "",
    address: "",
  },
  bot: {
    name: "Trợ lý hỏi đáp",
    tagline: "Hỏi đáp về tuyển sinh, đào tạo, quy chế, thủ tục của Nhà trường",
    welcome: "Xin chào! Tôi là trợ lý AI của Nhà trường. Tôi trả lời dựa trên các văn bản, tài liệu chính thức mà Nhà trường đã cung cấp. Bạn muốn hỏi gì?",
    scope: "tuyển sinh, đào tạo, học phí, học bổng, quy chế, thủ tục hành chính, đời sống sinh viên của Nhà trường",
    audience: "thí sinh, phụ huynh, sinh viên, giảng viên và cán bộ",
    addressing: "bạn", // cách gọi người hỏi
    extraInstructions: "",
  },
  ai: {
    chatProvider: "gemini", // gemini | openai | anthropic | local
    gemini: { apiKey: "", model: "gemini-3-flash-preview" },
    openai: { apiKey: "", model: "", baseUrl: "https://api.openai.com/v1" },
    anthropic: { apiKey: "", model: "claude-opus-5-5" },
    local: { baseUrl: "http://localhost:8080/v1", apiKey: "", model: "" },
    embedProvider: "auto", // auto | gemini | openai | local | none
    embedModel: "", // để trống = mặc định theo nguồn
  },
  limits: {
    perHourLimit: 20,
    perIpHourLimit: 100,
    monthlyCap: 0, // đồng, 0 = không giới hạn
    savingMode: false,
    savingMessage: "Hệ thống trợ lý AI đang tạm nghỉ. Vui lòng xem mục Câu hỏi thường gặp hoặc liên hệ Nhà trường.",
  },
  // giá tính chi phí ước tính (USD / 1 triệu token); Local AI = 0
  prices: {
    gemini: { inUsd: 0.5, outUsd: 3.0, embedUsd: 0.15 },
    openai: { inUsd: 0, outUsd: 0, embedUsd: 0 },
    anthropic: { inUsd: 4.0, outUsd: 20.0, embedUsd: 0 },
    local: { inUsd: 0, outUsd: 0, embedUsd: 0 },
    usdVnd: 26000,
  },
  site: {
    starters: ["Điều kiện xét tuyển năm nay như thế nào?", "Học phí một năm khoảng bao nhiêu?", "Thủ tục xin giấy xác nhận sinh viên?", "Điều kiện nhận học bổng khuyến khích học tập?"],
    faq: [{ group: "Câu hỏi thường gặp", items: ["Nhà trường có những ngành đào tạo nào?", "Liên hệ phòng đào tạo bằng cách nào?"] }],
    notices: [],
    contacts: [],
    showDocuments: true,
    publicCounter: true, // hiện "Hôm nay: … lượt truy cập · … câu hỏi" trên trang chat
    botsTitle: "Chọn chatbot tư vấn", // tiêu đề khối chọn chatbot (bản Advanced, khi có nhiều chatbot)
    contactTitle: "Liên hệ", // tiêu đề thẻ liên hệ
  },
  leadForm: true,
  server: { port: 8787 },
  // Tuyển sinh (bản Advanced): phiếu đăng ký trong chat
  admissions: {
    bots: ["main"], // chatbot hiện phiếu đăng ký
    invite: true, // chatbot mời đăng ký khi hỏi về tuyển sinh (tối đa 1 lần mỗi cuộc hội thoại)
    title: "Đăng ký xét tuyển / tư vấn tuyển sinh",
    intro: "Để lại thông tin, cán bộ tuyển sinh sẽ liên hệ tư vấn cho bạn trong 1–2 ngày làm việc.",
    // họ tên, số điện thoại, ngành quan tâm, đồng ý dữ liệu cá nhân luôn bắt buộc
    fields: {
      dob: { on: true, required: false },
      email: { on: true, required: false },
      province: { on: true, required: true },
      school: { on: true, required: false },
      gradYear: { on: true, required: false },
      method: { on: true, required: false },
      combo: { on: true, required: false },
      score: { on: true, required: false },
      note: { on: true, required: false },
    },
    majors: [], // [{ code, name, quota }]
    methods: ["Xét kết quả thi tốt nghiệp THPT", "Xét học bạ THPT", "Xét tuyển thẳng", "Xét kết quả đánh giá năng lực / tư duy"],
    provinces: ["Hà Nội", "Huế", "Hải Phòng", "Đà Nẵng", "TP. Hồ Chí Minh", "Cần Thơ", "An Giang", "Bắc Ninh", "Cà Mau", "Cao Bằng", "Đắk Lắk", "Điện Biên", "Đồng Nai", "Đồng Tháp", "Gia Lai", "Hà Tĩnh", "Hưng Yên", "Khánh Hòa", "Lai Châu", "Lâm Đồng", "Lạng Sơn", "Lào Cai", "Nghệ An", "Ninh Bình", "Phú Thọ", "Quảng Ngãi", "Quảng Ninh", "Quảng Trị", "Sơn La", "Tây Ninh", "Thái Nguyên", "Thanh Hóa", "Tuyên Quang", "Vĩnh Long", "Khác / nước ngoài"],
    consent: "Tôi đồng ý để Nhà trường thu thập và xử lý thông tin cá nhân nêu trên nhằm tư vấn tuyển sinh và xử lý hồ sơ xét tuyển, theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. Thông tin được lưu tối đa {thang} tháng và không cung cấp cho bên thứ ba.",
    thanks: "Cảm ơn bạn đã đăng ký! Cán bộ tuyển sinh sẽ liên hệ với bạn trong 1–2 ngày làm việc.",
    retentionMonths: 24,
    staff: [], // cán bộ phụ trách để phân công: ["Nguyễn Văn A <a@truong.edu.vn>", …]
    notify: {
      defaultTo: "", // email nhận phiếu khi ngành chưa phân công (nhiều email cách nhau dấu phẩy)
      routing: [], // [{ major: "mã ngành", to: "email, email" }]
      dailyReport: false,
      dailyHour: 17,
      staleHours: 48,
    },
    confirm: {
      on: false,
      subject: "Xác nhận đăng ký tư vấn tuyển sinh – {truong}",
      body: "Chào {ho_ten},\n\n{truong} đã nhận thông tin đăng ký của bạn (ngành quan tâm: {nganh}). Cán bộ tuyển sinh sẽ liên hệ qua số điện thoại {dien_thoai} trong 1–2 ngày làm việc.\n\nTrân trọng,\nBan Tuyển sinh – {truong}",
    },
  },
  // Gửi email bằng tài khoản của Nhà trường (Gmail/Google Workspace: mật khẩu ứng dụng; Microsoft 365; máy chủ mail riêng)
  mail: { host: "", port: 587, secure: false, user: "", pass: "", from: "", fromName: "" },
};

let cache = null;

function merge(base, patch) {
  if (Array.isArray(base) || typeof base !== "object" || base === null) return patch === undefined ? base : patch;
  const out = { ...base };
  for (const [k, v] of Object.entries(patch || {})) {
    if (v && typeof v === "object" && !Array.isArray(v) && base[k] && typeof base[k] === "object" && !Array.isArray(base[k])) out[k] = merge(base[k], v);
    else if (v !== undefined) out[k] = v;
  }
  return out;
}

export function getConfig() {
  if (cache) return cache;
  const row = q1("SELECT value FROM settings WHERE key='config'");
  cache = merge(structuredClone(DEFAULT_CONFIG), row ? JSON.parse(row.value) : {});
  return cache;
}

/** Lưu cấu hình (trộn với cấu hình cũ). Khóa API để trống = giữ nguyên khóa cũ. */
export function saveConfig(patch) {
  const cur = getConfig();
  // không ghi đè khóa API bằng chuỗi rỗng / chuỗi che "••••"
  for (const p of ["gemini", "openai", "anthropic", "local"]) {
    const k = patch?.ai?.[p]?.apiKey;
    if (k !== undefined && (k === "" || /^•+/.test(k))) delete patch.ai[p].apiKey;
  }
  const mp = patch?.mail?.pass;
  if (mp !== undefined && (mp === "" || /^•+/.test(mp))) delete patch.mail.pass;
  const next = merge(cur, patch);
  next.limits.perHourLimit = clampInt(next.limits.perHourLimit, 1, 1000, 20);
  next.limits.perIpHourLimit = clampInt(next.limits.perIpHourLimit, 1, 10000, 100);
  next.limits.monthlyCap = Math.max(0, Number(next.limits.monthlyCap) || 0);
  run("INSERT INTO settings(key,value) VALUES('config',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", JSON.stringify(next));
  cache = next;
  return next;
}

const clampInt = (v, a, b, d) => (Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Math.round(Number(v)))) : d);

/** Bản cấu hình gửi cho trình duyệt admin: che khóa API. */
export function publicAdminConfig() {
  const c = structuredClone(getConfig());
  for (const p of ["gemini", "openai", "anthropic", "local"]) {
    const k = c.ai[p].apiKey;
    c.ai[p].apiKey = k ? "••••••••" + k.slice(-4) : "";
  }
  c.mail.pass = c.mail.pass ? "••••••••" : "";
  return c;
}

export function resetConfigCache() {
  cache = null;
}

export function getSetting(key, d = null) {
  const r = q1("SELECT value FROM settings WHERE key=?", key);
  return r ? JSON.parse(r.value) : d;
}
export function setSetting(key, v) {
  run("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", key, JSON.stringify(v));
}
