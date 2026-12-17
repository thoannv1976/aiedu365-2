// Nhiều chatbot (bản Advanced, chức năng "multibot"): mỗi phòng/khoa một chatbot với lời chào, phạm vi,
// câu hỏi gợi ý và kho tài liệu riêng. Chatbot chính ("main") lấy từ Nội dung trang; các chatbot khác lưu trong bảng bots.
import { q1, qa, run, nowIso } from "./db.js";
import { getConfig } from "./config.js";
import { limits, hasFeature } from "./license.js";

export const MAIN = "main";
const TEXT = ["name", "tagline", "welcome", "scope", "audience", "addressing", "extraInstructions", "color"];
const LISTS = ["starters", "faq", "notices", "contacts"];

export function blankBot(name = "") {
  return {
    name,
    tagline: "",
    welcome: "",
    scope: "",
    audience: "",
    addressing: "",
    extraInstructions: "",
    color: "",
    starters: [],
    faq: [{ group: "Câu hỏi thường gặp", items: [""] }],
    notices: [],
    contacts: [],
  };
}

function clean(d) {
  const out = blankBot();
  for (const k of TEXT) out[k] = String(d?.[k] ?? "").slice(0, k === "extraInstructions" || k === "welcome" ? 4000 : 500);
  for (const k of LISTS) out[k] = Array.isArray(d?.[k]) ? d[k].slice(0, 50) : [];
  if (out.color && !/^#[0-9a-fA-F]{6}$/.test(out.color)) out.color = "";
  return out;
}

const rowOut = (r) => ({ slug: r.slug, enabled: !!r.enabled, sort: r.sort, created_at: r.created_at, ...clean(JSON.parse(r.data)) });

/** Mọi chatbot cho trang quản trị (chatbot chính đứng đầu). */
export function listBots() {
  const c = getConfig();
  return [{ slug: MAIN, main: true, enabled: true, name: c.bot.name, tagline: c.bot.tagline, color: c.org.color }, ...qa("SELECT * FROM bots ORDER BY sort, id").map(rowOut)];
}

export const multibotOn = () => hasFeature("multibot");

/** Chatbot được dùng cho yêu cầu: chatbot phụ chỉ chạy khi bản quyền có "multibot" và chatbot đang bật. */
export function resolveBot(slug) {
  const s = String(slug || "").toLowerCase();
  if (!s || s === MAIN || !multibotOn()) return MAIN;
  return q1("SELECT slug FROM bots WHERE slug=? AND enabled=1", s) ? s : MAIN;
}

/** Cấu hình hiển thị/trả lời của một chatbot: trường bỏ trống lấy theo chatbot chính. */
export function botView(slug) {
  const c = getConfig();
  if (slug === MAIN) return { slug: MAIN, bot: c.bot, site: c.site, color: c.org.color };
  const r = q1("SELECT data FROM bots WHERE slug=?", slug);
  const d = clean(r ? JSON.parse(r.data) : {});
  const bot = { ...c.bot };
  for (const k of TEXT) if (k !== "color" && d[k].trim()) bot[k] = d[k];
  bot.extraInstructions = d.extraInstructions.trim() || c.bot.extraInstructions;
  const site = {
    ...c.site,
    starters: d.starters.filter((x) => String(x).trim()),
    faq: d.faq.filter((g) => g?.items?.some((x) => String(x).trim())),
    notices: d.notices.length ? d.notices : c.site.notices,
    contacts: d.contacts.length ? d.contacts : c.site.contacts,
  };
  return { slug, bot, site, color: d.color || c.org.color };
}

/** Danh sách chatbot công khai (để người hỏi chuyển giữa các phòng/khoa). */
export function publicBots() {
  if (!multibotOn()) return [];
  const rows = qa("SELECT slug, data FROM bots WHERE enabled=1 ORDER BY sort, id");
  if (!rows.length) return [];
  const c = getConfig();
  return [
    { slug: MAIN, name: c.bot.name, tagline: c.bot.tagline || "", color: c.org.color || "" },
    ...rows.map((r) => {
      const d = JSON.parse(r.data);
      return { slug: r.slug, name: d.name || r.slug, tagline: d.tagline || "", color: d.color || c.org.color || "" };
    }),
  ];
}

export function createBot({ slug, name }) {
  if (!multibotOn()) throw Object.assign(new Error("Tạo thêm chatbot là chức năng của bản Advanced. Vào Sao lưu & hệ thống → Bản quyền để nhập mã."), { status: 403 });
  slug = String(slug || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,29}$/.test(slug) || slug === MAIN) throw new Error("Mã chatbot gồm 2–30 ký tự a-z, 0-9, dấu gạch ngang (vd. tuyensinh, dao-tao) và khác \"main\".");
  if (q1("SELECT 1 AS x FROM bots WHERE slug=?", slug)) throw new Error("Đã có chatbot mã này.");
  const lim = limits();
  const n = q1("SELECT COUNT(*) AS n FROM bots").n + 1;
  if (n >= lim.maxBots) throw new Error(`Mã bản quyền cho phép tối đa ${lim.maxBots} chatbot.`);
  const sort = (q1("SELECT MAX(sort) AS m FROM bots").m || 0) + 1;
  run("INSERT INTO bots(slug,data,enabled,sort,created_at) VALUES(?,?,1,?,?)", slug, JSON.stringify(blankBot(String(name || slug).slice(0, 100))), sort, nowIso());
  return slug;
}

export function updateBot(slug, p) {
  const r = q1("SELECT * FROM bots WHERE slug=?", slug);
  if (!r) throw new Error("Không tìm thấy chatbot");
  const d = p.data ? clean({ ...JSON.parse(r.data), ...p.data }) : JSON.parse(r.data);
  run("UPDATE bots SET data=?, enabled=?, sort=? WHERE slug=?", JSON.stringify(d), p.enabled === undefined ? r.enabled : p.enabled ? 1 : 0, Number.isFinite(p.sort) ? p.sort : r.sort, slug);
}

/** Xóa chatbot: tài liệu chỉ gán cho chatbot này trở về "dùng chung"; câu hỏi cũ giữ lại để thống kê. */
export function deleteBot(slug) {
  run("DELETE FROM bots WHERE slug=?", slug);
  for (const d of qa("SELECT id, bots FROM documents WHERE bots LIKE ?", `%${slug}%`)) {
    const list = parseBots(d.bots).filter((b) => b !== slug);
    run("UPDATE documents SET bots=? WHERE id=?", list.join(","), d.id);
  }
}

export const parseBots = (s) => String(s || "").split(",").map((x) => x.trim()).filter(Boolean);
export function cleanBotList(list) {
  const valid = new Set([MAIN, ...qa("SELECT slug FROM bots").map((r) => r.slug)]);
  return [...new Set((Array.isArray(list) ? list : parseBots(list)).map((x) => String(x).toLowerCase()).filter((x) => valid.has(x)))].join(",");
}
