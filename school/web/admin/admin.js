// Trang quản trị chatbot – bản cài trên máy chủ của trường
const API = "../api";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
};
const nf = new Intl.NumberFormat("vi-VN");
const fmt = (n, d = 0) => nf.format(Math.round((Number(n) || 0) * 10 ** d) / 10 ** d);
const money = (n) => fmt(n) + " đ";
const dt = (s) => (s ? new Date(s).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

async function api(path, opts = {}) {
  const r = await fetch(API + path, {
    ...opts,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-Requested-With": "aiedu", ...(opts.headers || {}) },
    body: opts.body && typeof opts.body !== "string" ? JSON.stringify(opts.body) : opts.body,
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.startsWith("/admin/login")) {
    showLogin();
    throw new Error(d.error || "Phiên đăng nhập đã hết hạn");
  }
  if (!r.ok) throw new Error(d.error || `Lỗi ${r.status}`);
  return d;
}
function msg(box, text, kind = "") {
  box.hidden = false;
  box.className = "msgbox " + kind;
  box.textContent = text;
}
function csv(rows, name) {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const a = el("a", { href: URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" })), download: name });
  document.body.append(a);
  a.click();
  a.remove();
}
const toB64 = (file) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
const tip = $("#tip");
function bindTip(node, text) {
  node.addEventListener("mousemove", (e) => {
    tip.hidden = false;
    tip.textContent = text;
    tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px";
    tip.style.top = e.clientY - 36 + "px";
  });
  node.addEventListener("mouseleave", () => (tip.hidden = true));
}

// ---------------- nhiều chatbot (bản Advanced) ----------------
const hasF = (f) => (ME?.edition?.features || []).includes(f);
const multi = () => hasF("multibot") || (ME?.bots || []).length > 1;
const botName = (slug) => (ME?.bots || []).find((b) => b.slug === slug)?.name || slug;
const parseBots = (s) => String(s || "").split(",").filter(Boolean);
/** Ô chọn chatbot dùng tài liệu: không chọn = mọi chatbot. */
function botPicker(selected, onChange) {
  let cur = [...selected];
  const sum = el("summary");
  const label = () => (sum.textContent = cur.length ? cur.map(botName).join(", ") : "Mọi chatbot");
  const menu = el("div", { class: "menu" });
  const all = el("input", { type: "checkbox", checked: !cur.length });
  const boxes = (ME.bots || []).map((b) => {
    const c = el("input", { type: "checkbox", value: b.slug, checked: cur.includes(b.slug) });
    c.onchange = () => {
      cur = boxes.filter((x) => x.checked).map((x) => x.value);
      all.checked = !cur.length;
      label();
      onChange(cur);
    };
    menu.append(el("label", {}, c, b.name + (b.enabled ? "" : " (đang tắt)")));
    return c;
  });
  all.onchange = () => {
    if (!all.checked) return (all.checked = !cur.length);
    boxes.forEach((x) => (x.checked = false));
    cur = [];
    label();
    onChange(cur);
  };
  menu.prepend(el("label", {}, all, el("b", {}, "Mọi chatbot (dùng chung)")));
  label();
  const d = el("details", { class: "botpick" }, sum, menu);
  document.addEventListener("click", (e) => d.open && !d.contains(e.target) && (d.open = false));
  return d;
}
async function refreshMe() {
  ME = await api("/admin/me");
}

// ---------------- nguồn AI (dùng cho cài đặt lần đầu + trang Nguồn AI) ----------------
const PROVIDERS = [
  { id: "gemini", name: "Google Gemini", hint: "Khóa API tạo tại Google AI Studio, có hạn mức miễn phí" },
  { id: "local", name: "Local AI", hint: "Giải pháp AI riêng, AI nội bộ: máy chủ AI của trường, dữ liệu không ra ngoài" },
  { id: "anthropic", name: "Claude", hint: "Khóa API từ Claude Console (Anthropic)" },
  { id: "openai", name: "OpenAI", hint: "Khóa API OpenAI" },
];

function aiForm(container, ai, modelsPath = "/admin/ai/models") {
  container.replaceChildren();
  const state = structuredClone(ai);
  const prov = el("div", { class: "prov" }, PROVIDERS.map((p) => el("label", {}, el("input", { type: "radio", name: "prov", value: p.id, checked: state.chatProvider === p.id }), p.name, el("small", {}, p.hint))));
  const box = el("div", { class: "provbox" });
  const embedBox = el("div", { class: "provbox" });
  container.append(prov, box, embedBox);

  const field = (label, obj, key, attrs = {}) => {
    const i = el("input", { ...attrs });
    i.value = obj[key] || "";
    i.oninput = () => (obj[key] = i.value);
    return el("label", { class: attrs.full ? "full" : "" }, label, i);
  };
  async function modelPicker(provider, obj, key, kind) {
    const sel = el("select", {}, el("option", { value: obj[key] || "" }, obj[key] || "(chọn model)"));
    const btn = el("button", { type: "button", class: "btn ghost sm" }, "Tải danh sách model");
    btn.onclick = async () => {
      btn.disabled = true;
      btn.textContent = "Đang tải…";
      try {
        const c = state[provider];
        const { items } = await api(modelsPath, { method: "POST", body: { provider, apiKey: c.apiKey, baseUrl: c.baseUrl } });
        const list = items.filter((m) => !kind || m.kind === kind);
        sel.replaceChildren(...list.map((m) => el("option", { value: m.id, selected: m.id === obj[key] }, m.id)));
        if (!list.some((m) => m.id === obj[key]) && list[0]) obj[key] = list[0].id;
        btn.textContent = `${list.length} model`;
      } catch (e) {
        btn.textContent = "Lỗi: " + e.message.slice(0, 80);
      } finally {
        btn.disabled = false;
      }
    };
    sel.onchange = () => (obj[key] = sel.value);
    return el("label", { class: "full" }, kind === "embed" ? "Model nhúng (tạo vector tìm kiếm)" : "Model trả lời", el("div", { class: "row-actions" }, sel, btn));
  }
  async function draw() {
    const p = state.chatProvider;
    const c = state[p];
    box.replaceChildren();
    const g = el("div", { class: "form2" });
    if (p === "gemini") {
      g.append(field("Khóa API Gemini", c, "apiKey", { type: "password", placeholder: "AIza…", autocomplete: "off", full: true }));
      g.append(await modelPicker("gemini", c, "model", "chat"));
      box.append(el("p", { class: "note" }, "Tạo khóa tại aistudio.google.com → Get API key. Mặc định: gemini-3-flash-preview."));
    } else if (p === "anthropic") {
      g.append(field("Khóa API Claude", c, "apiKey", { type: "password", placeholder: "sk-ant-…", autocomplete: "off", full: true }));
      g.append(await modelPicker("anthropic", c, "model", "chat"));
      box.append(el("p", { class: "note" }, "Tạo khóa tại platform.claude.com. Mặc định claude-opus-5-5 (chất lượng cao nhất); có thể chọn model rẻ hơn trong danh sách. Claude không có dịch vụ tạo vector: chatbot tìm theo từ khóa, hoặc dùng thêm khóa Gemini / Local AI ở mục dưới."));
    } else if (p === "openai") {
      g.append(field("Khóa API OpenAI", c, "apiKey", { type: "password", placeholder: "sk-…", autocomplete: "off", full: true }));
      g.append(field("Địa chỉ API", c, "baseUrl", { full: true }));
      g.append(await modelPicker("openai", c, "model", "chat"));
    } else {
      g.append(field("Địa chỉ máy chủ Local AI (chuẩn OpenAI)", c, "baseUrl", { placeholder: "http://localhost:8080/v1", full: true }));
      g.append(field("Khóa (nếu máy chủ yêu cầu)", c, "apiKey", { type: "password", autocomplete: "off" }));
      g.append(await modelPicker("local", c, "model", "chat"));
      box.append(el("p", { class: "note" }, "Dùng máy chủ LocalAI, Ollama (http://localhost:11434/v1), LM Studio, vLLM… cài trong trường. Tốc độ trả lời phụ thuộc card đồ họa: máy 8 GB VRAM phù hợp chạy thử; dùng chính thức nên từ 24 GB."), el("p", { class: "note" }, "Lưu ý: nếu máy chủ AI chỉ nạp được 1 model mỗi lúc, mỗi câu hỏi phải đổi qua lại giữa model tạo vector và model trả lời (chậm thêm 15 – 70 giây). Khi đó chọn \"Không dùng – chỉ tìm theo từ khóa\" ở mục dưới, hoặc cấu hình máy chủ AI giữ đồng thời 2 model."));
    }
    box.prepend(g);
    // nhúng vector
    embedBox.replaceChildren();
    const es = el("select", {}, [
      ["auto", "Tự động theo nguồn AI"],
      ["gemini", "Gemini (cần khóa Gemini)"],
      ["local", "Local AI (model nhúng trên máy chủ nội bộ)"],
      ["openai", "OpenAI"],
      ["none", "Không dùng – chỉ tìm theo từ khóa"],
    ].map(([v, t]) => el("option", { value: v, selected: state.embedProvider === v }, t)));
    es.onchange = () => {
      state.embedProvider = es.value;
      draw();
    };
    const eg = el("div", { class: "form2" }, el("label", {}, "Tạo vector tìm kiếm (giúp hiểu câu hỏi theo nghĩa)", es));
    if (state.embedProvider === "local" || (state.embedProvider === "auto" && p === "local")) eg.append(await modelPicker("local", state, "embedModel", "embed"));
    else eg.append(field("Model nhúng (để trống = mặc định)", state, "embedModel", { placeholder: "gemini-embedding-001 / text-embedding-3-small" }));
    if (p === "anthropic" && !state.gemini.apiKey) eg.append(field("Khóa Gemini để tạo vector (không bắt buộc)", state.gemini, "apiKey", { type: "password", autocomplete: "off" }));
    embedBox.append(eg, el("p", { class: "note" }, "Đổi nguồn tạo vector xong cần bấm \"Lập lại chỉ mục\" ở trang Tài liệu."));
  }
  prov.onchange = (e) => {
    state.chatProvider = e.target.value;
    draw();
  };
  draw();
  return () => state;
}

// ---------------- khởi động: cài đặt / đăng nhập ----------------
let ME = null;
function showLogin() {
  $("#app").hidden = true;
  $("#setup").hidden = true;
  $("#login").hidden = false;
}
async function boot() {
  const pc = await (await fetch(API + "/public-config")).json();
  $("#loginOrg").textContent = pc.org?.name || "";
  if (pc.needsSetup) return showSetup();
  try {
    ME = await api("/admin/me");
  } catch {
    return showLogin();
  }
  $("#login").hidden = true;
  $("#setup").hidden = true;
  $("#app").hidden = false;
  $("#sideOrg").textContent = pc.org?.shortName || pc.org?.name || "Chatbot";
  $("#me").replaceChildren(
    el("span", {}, `${ME.name || ME.username} · ${{ admin: "Quản trị", editor: "Biên tập", viewer: "Chỉ xem" }[ME.role]}`),
    el("span", {}, `Bản ${ME.edition.editionName} · v${ME.version}`),
    el("button", { class: "btn ghost sm", onclick: async () => (await api("/admin/logout", { method: "POST" }).catch(() => {}), location.reload()) }, "Đăng xuất")
  );
  route();
}
$("#loginForm").onsubmit = async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  try {
    await api("/admin/login", { method: "POST", body: f });
    $("#loginErr").textContent = "";
    boot();
  } catch (err) {
    $("#loginErr").textContent = err.message;
  }
};

let setupAi = null;
function showSetup() {
  $("#setup").hidden = false;
  setupAi = aiForm($("#setupAi"), {
    chatProvider: "gemini",
    gemini: { apiKey: "", model: "gemini-3-flash-preview" },
    openai: { apiKey: "", model: "", baseUrl: "https://api.openai.com/v1" },
    anthropic: { apiKey: "", model: "claude-opus-5-5" },
    local: { baseUrl: "http://localhost:8080/v1", apiKey: "", model: "" },
    embedProvider: "auto",
    embedModel: "",
  }, "/setup/models");
}
$("#setupForm").onsubmit = async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (f.password !== f.password2) return ($("#setupErr").textContent = "Hai mật khẩu không khớp.");
  try {
    const r = await fetch(API + "/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        admin: { username: f.username, name: f.name, password: f.password },
        org: { name: f.orgName, shortName: f.shortName, color: f.color, hotline: f.hotline, email: f.email, website: f.website },
        ai: setupAi(),
      }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    location.hash = "#documents";
    boot();
  } catch (err) {
    $("#setupErr").textContent = err.message;
  }
};

// ---------------- điều hướng ----------------
const loaders = {};
let routeArg = "";
function route() {
  const [tab, sub] = (location.hash || "#overview").slice(1).split("/");
  routeArg = sub || "";
  $$("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
  $$("[data-view]").forEach((s) => (s.hidden = s.dataset.view !== tab));
  (loaders[tab] || loaders.overview)();
}
addEventListener("hashchange", () => ME && route());
$$("[data-refresh]").forEach((b) => (b.onclick = () => route()));

// ---------------- TỔNG QUAN ----------------
function columns(container, data, { value, label, fmtV = fmt, xLabels }) {
  container.replaceChildren();
  const max = Math.max(1, ...data.map(value));
  const cols = el("div", { class: "cols" }, el("div", { class: "gridline" }), el("span", { class: "ymax" }, fmtV(max)));
  for (const d of data) {
    const v = value(d);
    const c = el("div", { class: "c" + (v ? "" : " zero") }, el("i", { style: `height:${(v / max) * 100}%` }));
    bindTip(c, `${label(d)}: ${fmtV(v)}`);
    cols.append(c);
  }
  container.append(cols, el("div", { class: "ax" }, (xLabels || [label(data[0]), label(data.at(-1))]).map((t) => el("span", {}, t))));
}
function tableView(rows, head) {
  return el("details", { class: "tblview" }, el("summary", {}, "Xem dạng bảng"), el("table", { class: "tbl" }, el("thead", {}, el("tr", {}, head.map((h) => el("th", {}, h)))), el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c, i) => el("td", { class: i ? "num" : "" }, c)))))));
}
loaders.overview = async () => {
  const s = await api("/admin/stats");
  const m = s.monthUsage;
  const cap = s.limits.monthlyCap;
  const pct = cap ? m.cost / cap : 0;
  const al = $("#ovAlert");
  al.replaceChildren();
  if (!s.ai.ready) al.append(el("div", { class: "alert bad" }, "⚠ Chưa cấu hình nguồn AI. ", el("a", { href: "#ai" }, "Vào Nguồn AI →")));
  if (!s.totals.docs) al.append(el("div", { class: "alert warn" }, "Chưa có tài liệu nào. ", el("a", { href: "#documents" }, "Tải tài liệu lên →")));
  const lic = ME.license;
  if (lic && lic.expired) al.append(el("div", { class: "alert bad" }, `Mã bản quyền Advanced đã hết hạn ngày ${lic.expires.split("-").reverse().join("/")}: chatbot đã về bản Miễn phí (dữ liệu vẫn giữ nguyên). Liên hệ AIEDU365 để gia hạn. `, el("a", { href: "#system" }, "Bản quyền →")));
  else if (lic && lic.daysLeft <= 30) al.append(el("div", { class: "alert warn" }, `Mã bản quyền Advanced còn ${lic.daysLeft} ngày (hết hạn ${lic.expires.split("-").reverse().join("/")}). Liên hệ AIEDU365 để gia hạn.`));
  if (s.saving.saving) al.append(el("div", { class: "alert bad" }, "⛔ Đang ở chế độ tiết kiệm (" + (s.saving.reason === "cap" ? "đã chạm trần chi phí tháng" : "bật thủ công") + "): chatbot không gọi AI."));
  const t = s.totals;
  const tile = (k, v, sub, extra) => el("div", { class: "tile" }, el("div", { class: "k" }, k), el("div", { class: "v" }, v), sub ? el("div", { class: "s" }, sub) : null, extra);
  const vToday = s.daily.at(-1) || {};
  const vMonth = s.daily.filter((d) => d.date.startsWith(s.month)).reduce((n, d) => n + (d.views || 0), 0);
  $("#tiles").replaceChildren(
    tile("Lượt truy cập hôm nay", fmt(vToday.views), `${fmt(vToday.uniques)} người · tháng này ${fmt(vMonth)} lượt`),
    tile(`Câu hỏi tháng ${s.month.slice(5)}/${s.month.slice(0, 4)}`, fmt(m.questions), `Hôm nay: ${fmt(s.daily.at(-1)?.questions)}`),
    tile("Chi phí AI ước tính tháng", money(m.cost), cap ? `Trần ${money(cap)} · ${fmt(pct * 100)}%` : "Không đặt trần", cap ? el("div", { class: "bar" + (pct >= 1 ? " over" : pct >= 0.8 ? " warn" : "") }, el("i", { style: `width:${Math.min(100, pct * 100)}%` })) : null),
    tile("Token tháng này", fmt((m.tokens_in + m.tokens_out) / 1e6, 2) + " triệu", `Vào ${fmt(m.tokens_in)} · Ra ${fmt(m.tokens_out)} · Nhúng ${fmt(m.tokens_embed)}`),
    tile("Chi phí trung bình / câu", money(m.questions ? m.cost / m.questions : 0)),
    tile("Cần hỗ trợ (mới)", fmt(t.leadsNew), el("a", { href: "#leads" }, "Xem →")),
    tile("Chưa trả lời được", fmt(t.unanswered), `trên ${fmt(t.sample)} câu gần nhất`),
    tile("Đánh giá", `👍 ${fmt(t.up)} · 👎 ${fmt(t.down)}`),
    tile("Nguồn AI", { gemini: "Gemini", local: "Local AI", anthropic: "Claude", openai: "OpenAI" }[s.ai.provider] || s.ai.provider, `Tìm kiếm: ${s.ai.embed} · TB ${fmt(t.avgMs / 1000, 1)} giây/câu`)
  );
  if (hasF("admissions")) api("/admin/admissions/stats").then((a) => ((($("#admBadge").hidden = !a.byStatus.new), ($("#admBadge").textContent = a.byStatus.new || ""))), () => {});
  $("#leadBadge").hidden = !t.leadsNew;
  $("#leadBadge").textContent = t.leadsNew || "";
  const lab = (d) => `${d.date.slice(8)}/${d.date.slice(5, 7)}`;
  columns($("#chartQ"), s.daily, { value: (d) => d.questions || 0, label: lab });
  $("#chartQ").append(tableView(s.daily.map((d) => [lab(d), fmt(d.questions)]), ["Ngày", "Câu hỏi"]));
  columns($("#chartV"), s.daily, { value: (d) => d.views || 0, label: lab });
  $("#chartV").append(tableView(s.daily.map((d) => [lab(d), fmt(d.views), fmt(d.uniques)]), ["Ngày", "Lượt truy cập", "Người truy cập"]));
  const vs = s.visitSrc || {};
  const vt = Math.max(1, (vs.direct || 0) + (vs.widget || 0) + (vs.other || 0));
  $("#visitSrc").replaceChildren(
    el("div", { class: "hbars" }, [["direct", "Mở trực tiếp trang chat"], ["widget", "Nút chat trên website"], ["other", "Từ trang khác"]].map(([k, n]) =>
      el("div", { class: "hb", style: "grid-template-columns: minmax(0,1.4fr) 1fr 56px" }, el("span", {}, n), el("div", { class: "t" }, el("i", { style: `width:${((vs[k] || 0) / vt) * 100}%` })), el("span", { class: "n" }, fmt(vs[k] || 0)))
    ))
  );
  columns($("#chartC"), s.daily, { value: (d) => d.cost || 0, label: lab, fmtV: (v) => fmt(v) + " đ" });
  $("#chartC").append(tableView(s.daily.map((d) => [lab(d), money(d.cost)]), ["Ngày", "Chi phí"]));
  const max = Math.max(1, ...s.topDocs.map((d) => d.n));
  $("#topDocs").replaceChildren(
    s.topDocs.length
      ? el("div", { class: "hbars" }, s.topDocs.map((d) => el("div", { class: "hb", style: "grid-template-columns: minmax(0,1.4fr) 1fr 40px" }, el("span", { title: d.title, style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, d.title), el("div", { class: "t" }, el("i", { style: `width:${(d.n / max) * 100}%` })), el("span", { class: "n" }, fmt(d.n)))))
      : el("p", { class: "note" }, "Chưa có dữ liệu.")
  );
  columns($("#chartHours"), s.hours.map((n, h) => ({ h, n })), { value: (d) => d.n, label: (d) => `${d.h}h`, xLabels: ["0h", "6h", "12h", "18h", "23h"] });
};

// ---------------- HỘI THOẠI ----------------
let qItems = [];
function renderQuestions() {
  const term = $("#qSearch").value.trim().toLowerCase();
  const tb = $("#qTable tbody");
  tb.replaceChildren();
  const rows = qItems.filter((x) => !term || (x.q + " " + (x.answer || "")).toLowerCase().includes(term));
  if (!rows.length) tb.append(el("tr", {}, el("td", { colspan: 6, class: "note" }, "Không có câu hỏi.")));
  for (const x of rows) {
    const tags = [x.unanswered ? el("span", { class: "tag amber" }, "chưa trả lời được") : null, x.saving ? el("span", { class: "tag red" }, "tiết kiệm") : null, x.pinned ? el("span", { class: "tag green" }, "ghim") : null, x.hidden ? el("span", { class: "tag red" }, "ẩn") : null];
    const fb = x.feedback === 1 ? el("span", { class: "tag green" }, "👍") : x.feedback === -1 ? el("span", { class: "tag red", title: x.feedback_comment || "" }, "👎" + (x.feedback_comment ? " 💬" : "")) : "";
    const patch = async (p) => {
      await api(`/admin/questions/${x.id}`, { method: "PATCH", body: p }).catch((e) => alert(e.message));
      Object.assign(x, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ? 1 : 0])));
      renderQuestions();
    };
    const tr = el(
      "tr",
      { class: "row" },
      el("td", { class: "time" }, dt(x.ts)),
      el("td", {}, multi() && x.bot ? el("span", { class: "tag" }, botName(x.bot)) : null, " ", x.q, " ", tags),
      el("td", { class: "num" }, x.tokens_in ? fmt(x.tokens_in + x.tokens_out) : ""),
      el("td", { class: "num" }, x.cost ? money(x.cost) : ""),
      el("td", {}, fb),
      el("td", { class: "num" }, ME.role !== "viewer" ? [el("button", { class: "btn ghost sm", onclick: (e) => (e.stopPropagation(), patch({ pinned: !x.pinned })) }, x.pinned ? "Bỏ ghim" : "Ghim"), " ", el("button", { class: "btn ghost sm", onclick: (e) => (e.stopPropagation(), patch({ hidden: !x.hidden })) }, x.hidden ? "Hiện" : "Ẩn")] : null)
    );
    const detail = el("tr", { class: "detail", hidden: true }, el("td", { colspan: 6 }, el("div", { class: "ans" }, x.answer || "(không có câu trả lời)"), x.feedback_comment ? el("p", {}, el("b", {}, "Góp ý: "), x.feedback_comment) : null, el("p", { class: "note" }, `${x.provider || ""} ${x.model || ""} · vào ${fmt(x.tokens_in)} · ra ${fmt(x.tokens_out)} · nhúng ${fmt(x.tokens_embed)} token · ${fmt((x.ms || 0) / 1000, 1)} giây · độ liên quan ${x.top_score ?? ""}`)));
    tr.onclick = () => (detail.hidden = !detail.hidden);
    tb.append(tr, detail);
  }
}
loaders.questions = async (more = false) => {
  const before = more && qItems.length ? qItems.at(-1).id : "";
  const qb = $("#qBot");
  if (multi() && qb.options.length !== ME.bots.length + 1) {
    const v = qb.value;
    qb.replaceChildren(el("option", { value: "" }, "Mọi chatbot"), ...ME.bots.map((b) => el("option", { value: b.slug, selected: b.slug === v }, b.name)));
  }
  qb.hidden = !multi();
  const d = await api(`/admin/questions?filter=${$("#qFilter").value}&bot=${encodeURIComponent(qb.value || "")}${before ? "&before=" + before : ""}`);
  qItems = more ? qItems.concat(d.items) : d.items;
  $("#qMore").hidden = d.items.length < 200;
  renderQuestions();
};
$("#qFilter").onchange = () => loaders.questions();
$("#qBot").onchange = () => loaders.questions();
$("#qSearch").oninput = renderQuestions;
$("#qMore").onclick = () => loaders.questions(true);
$("#qExport").onclick = () =>
  csv([["Thời gian", "Chatbot", "Câu hỏi", "Câu trả lời", "Token vào", "Token ra", "Chi phí (đ)", "Đánh giá", "Góp ý", "Chưa trả lời được"]].concat(qItems.map((x) => [dt(x.ts), botName(x.bot || "main"), x.q, x.answer, x.tokens_in, x.tokens_out, x.cost, x.feedback || "", x.feedback_comment || "", x.unanswered ? "x" : ""])), `hoi-thoai-${new Date().toISOString().slice(0, 10)}.csv`);

// ---------------- TÀI LIỆU ----------------
let docTimer = null;
let upBots = [];
loaders.documents = async () => {
  clearTimeout(docTimer);
  const d = await api("/admin/documents");
  const showBots = multi();
  $$(".botcol", $("#dTable")).forEach((th) => (th.hidden = !showBots));
  $("#upBots").hidden = !showBots;
  if (showBots && !$("#upBots").firstChild) {
    upBots = [];
    $("#upBots").append(el("span", {}, "Dùng cho chatbot"), botPicker([], (v) => (upBots = v)));
  }
  $("#docLimit").textContent = `${d.items.length} / ${d.limits.maxDocs >= 100000 ? "không giới hạn" : d.limits.maxDocs} tài liệu (bản ${d.limits.editionName}) · tìm kiếm: ${d.embed || "theo từ khóa"}`;
  $("#cats").replaceChildren(...[...new Set(d.items.map((x) => x.category).filter(Boolean))].map((c) => el("option", { value: c })));
  const tb = $("#dTable tbody");
  tb.replaceChildren();
  if (!d.items.length) tb.append(el("tr", {}, el("td", { colspan: 9, class: "note" }, "Chưa có tài liệu. Tải tài liệu ở khung trên.")));
  const canEdit = ME.role !== "viewer";
  for (const x of d.items) {
    const title = el("input", { type: "text", value: x.title, style: "min-width:220px" });
    const cat = el("input", { type: "text", value: x.category || "", list: "cats", style: "min-width:110px" });
    const save = () => api(`/admin/documents/${x.id}`, { method: "PATCH", body: { title: title.value, category: cat.value } }).catch((e) => alert(e.message));
    title.onchange = save;
    cat.onchange = save;
    const pub = el("input", { type: "checkbox", checked: !!x.public });
    pub.onchange = () => api(`/admin/documents/${x.id}`, { method: "PATCH", body: { public: pub.checked } });
    const en = el("input", { type: "checkbox", checked: !!x.enabled });
    en.onchange = () => api(`/admin/documents/${x.id}`, { method: "PATCH", body: { enabled: en.checked } });
    const st = x.status === "processing" ? el("span", { class: "tag amber" }, "đang xử lý…") : x.error ? el("span", { class: "tag amber", title: x.error }, "dùng từ khóa ⓘ") : el("span", { class: "tag green" }, x.embed_model ? "sẵn sàng" : "từ khóa");
    const view = el("button", { class: "btn ghost sm" }, "Xem");
    view.onclick = async () => {
      $("#docViewTitle").textContent = x.title;
      $("#docViewText").textContent = "Đang tải…";
      $("#docView").showModal();
      $("#docViewText").textContent = (await api(`/admin/documents/${x.id}/text`)).text;
    };
    const rep = el("label", { class: "btn ghost sm", title: "Thay bằng bản mới" }, "Thay", el("input", { type: "file", accept: ".docx,.pdf,.txt,.md", hidden: true }));
    rep.querySelector("input").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        await api("/admin/documents", { method: "POST", body: { fileName: f.name, base64: await toB64(f), title: title.value, category: cat.value, public: pub.checked, replaceId: x.id } });
        loaders.documents();
      } catch (err) {
        alert(err.message);
      }
    };
    const del = el("button", { class: "btn danger sm" }, "Xóa");
    del.onclick = async () => {
      if (!confirm(`Xóa tài liệu "${x.title}"? Chatbot sẽ không dùng tài liệu này nữa.`)) return;
      await api(`/admin/documents/${x.id}`, { method: "DELETE" }).catch((e) => alert(e.message));
      loaders.documents();
    };
    if (!canEdit) [title, cat, pub, en].forEach((i) => (i.disabled = true));
    tb.append(
      el(
        "tr",
        { style: x.enabled ? "" : "opacity:.55" },
        el("td", {}, title, el("div", { class: "note" }, `${x.filename || ""} · ${fmt((x.size || 0) / 1024)} KB · ${dt(x.updated_at)}`)),
        el("td", {}, cat),
        el("td", {}, (x.ext || "").replace(".", "").toUpperCase()),
        el("td", { class: "num" }, fmt(x.chunks)),
        el("td", {}, st),
        showBots ? el("td", {}, botPicker(parseBots(x.bots), (v) => api(`/admin/documents/${x.id}`, { method: "PATCH", body: { bots: v } }).catch((e) => alert(e.message)))) : null,
        el("td", {}, pub),
        el("td", {}, en),
        el("td", { class: "num" }, view, " ", el("a", { class: "btn ghost sm", href: `../api/doc/${x.id}`, target: "_blank" }, "File"), canEdit ? [" ", rep, " ", del] : null)
      )
    );
  }
  if (d.items.some((x) => x.status === "processing")) docTimer = setTimeout(() => location.hash === "#documents" && loaders.documents(), 4000);
};
$("#upForm").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  const files = [...f.files.files];
  const box = $("#upMsg");
  const btn = f.querySelector("button[type=submit]");
  btn.disabled = true;
  const done = [];
  try {
    for (const [i, file] of files.entries()) {
      msg(box, `Đang đọc ${i + 1}/${files.length}: ${file.name}…`);
      try {
        const r = await api("/admin/documents", { method: "POST", body: { fileName: file.name, base64: await toB64(file), category: f.category.value.trim(), public: f.public.checked, bots: upBots } });
        done.push(`✅ ${r.title}: ${r.chunks} đoạn`);
      } catch (err) {
        done.push(`⚠ ${file.name}: ${err.message}`);
      }
    }
    msg(box, done.join("\n") + "\nChatbot đang tạo chỉ mục tìm kiếm, dùng được sau ít giây.", done.some((x) => x.startsWith("⚠")) ? "bad" : "ok");
    f.reset();
    f.public.checked = true;
    loaders.documents();
  } finally {
    btn.disabled = false;
  }
};
$("#reindex").onclick = async () => {
  if (!confirm("Tạo lại vector tìm kiếm cho toàn bộ tài liệu? (cần khi đổi nguồn AI / model nhúng)")) return;
  await api("/admin/documents/reindex", { method: "POST" }).catch((e) => alert(e.message));
  loaders.documents();
};

// ---------------- CẦN HỖ TRỢ ----------------
let leads = [];
const LS = { new: "Mới", contacted: "Đã liên hệ", done: "Đã xong", closed: "Đóng" };
function renderLeads() {
  const f = $("#lFilter").value;
  const tb = $("#lTable tbody");
  tb.replaceChildren();
  const rows = leads.filter((x) => !f || x.status === f);
  if (!rows.length) tb.append(el("tr", {}, el("td", { colspan: 7, class: "note" }, "Chưa có ai để lại thông tin.")));
  for (const x of rows) {
    const sel = el("select", {}, Object.entries(LS).map(([k, v]) => el("option", { value: k, selected: x.status === k }, v)));
    sel.onchange = () => api(`/admin/leads/${x.id}`, { method: "PATCH", body: { status: (x.status = sel.value) } });
    const note = el("textarea", { rows: 2, placeholder: "Ghi chú nội bộ" });
    note.value = x.admin_note || "";
    note.onchange = () => api(`/admin/leads/${x.id}`, { method: "PATCH", body: { adminNote: note.value } });
    tb.append(el("tr", {}, el("td", { class: "time" }, dt(x.ts)), multi() ? el("td", {}, el("span", { class: "tag" }, botName(x.bot || "main"))) : null, el("td", {}, el("b", {}, x.name)), el("td", {}, x.org), el("td", {}, x.phone ? el("div", {}, el("a", { href: "tel:" + x.phone }, x.phone)) : null, x.email ? el("div", {}, el("a", { href: "mailto:" + x.email }, x.email)) : null), el("td", {}, x.note, note), el("td", {}, sel)));
  }
}
loaders.leads = async () => {
  leads = (await api("/admin/leads")).items;
  $$(".botcol", $("#lTable")).forEach((th) => (th.hidden = !multi()));
  renderLeads();
};
$("#lFilter").onchange = renderLeads;
$("#lExport").onclick = () => csv([["Thời gian", "Họ tên", "Đơn vị", "Điện thoại", "Email", "Nội dung", "Trạng thái", "Ghi chú nội bộ"]].concat(leads.map((x) => [dt(x.ts), x.name, x.org, x.phone, x.email, x.note, LS[x.status], x.admin_note || ""])), `can-ho-tro-${new Date().toISOString().slice(0, 10)}.csv`);

// ---------------- NỘI DUNG TRANG ----------------
const LABELS = {
  org: "Nhà trường", name: "Tên", shortName: "Tên viết tắt", logoText: "Chữ trên logo (≤ 4 ký tự)", color: "Màu chủ đạo (#RRGGBB)", website: "Website", hotline: "Điện thoại", email: "Email", address: "Địa chỉ",
  bot: "Chatbot", tagline: "Dòng giới thiệu", welcome: "Lời chào", scope: "Phạm vi trả lời", audience: "Người hỏi là", addressing: "Cách gọi người hỏi (bạn, anh/chị, Quý Thầy/Cô…)", extraInstructions: "Ghi chú riêng cho chatbot",
  site: "Trang chat", starters: "Câu hỏi gợi ý khi mở trang", faq: "Câu hỏi thường gặp", group: "Tên nhóm", items: "Câu hỏi", notices: "Thông báo", tag: "Nhãn", title: "Tiêu đề", text: "Nội dung", ask: "Câu hỏi gửi chatbot khi bấm", contacts: "Người liên hệ", phone: "Điện thoại", showDocuments: "Hiện danh sách tài liệu", publicCounter: "Hiện bộ đếm lượt truy cập, câu hỏi trong ngày trên trang chat", leadForm: "Hiện nút để lại thông tin",
  botsTitle: "Tiêu đề khối chọn chatbot (bản Advanced, khi có nhiều chatbot)", contactTitle: "Tiêu đề thẻ liên hệ",
};
const TEMPLATES = { notices: { tag: "", title: "", text: "", ask: "" }, contacts: { name: "", phone: "" }, faq: { group: "", items: [""] }, majors: { code: "", name: "", quota: "" }, routing: { major: "", to: "" } };
Object.assign(LABELS, {
  invite: "Chatbot mời đăng ký khi người hỏi hỏi về tuyển sinh (tối đa 1 lần mỗi cuộc hội thoại)", intro: "Lời giới thiệu trên phiếu", fields: "Các ô của phiếu (Hiện / Bắt buộc)", on: "Hiện", required: "Bắt buộc",
  dob: "Ngày sinh", province: "Tỉnh/thành", school: "Trường THPT", gradYear: "Năm tốt nghiệp", method: "Phương thức xét tuyển", combo: "Tổ hợp", score: "Điểm dự kiến", note: "Ghi chú",
  majors: "Danh sách ngành (mã ngành, tên ngành, chỉ tiêu)", code: "Mã ngành", quota: "Chỉ tiêu", methods: "Phương thức xét tuyển", provinces: "Tỉnh/thành (danh sách chọn)",
  consent: "Lời đồng ý xử lý dữ liệu cá nhân ({thang} = số tháng lưu)", thanks: "Lời cảm ơn sau khi gửi", retentionMonths: "Thời gian lưu dữ liệu thí sinh (tháng, quá hạn tự xóa)",
  staff: "Cán bộ tuyển sinh (để phân công)", notify: "Email thông báo", defaultTo: "Email nhận phiếu chung (ngành chưa phân công; nhiều email cách nhau dấu phẩy)",
  routing: "Phân công theo ngành (mã ngành → email cán bộ)", major: "Mã ngành", to: "Email nhận", dailyReport: "Gửi báo cáo cuối ngày", dailyHour: "Giờ gửi báo cáo (0–23)", staleHours: "Cảnh báo phiếu chưa liên hệ sau (giờ)",
  confirm: "Email xác nhận cho thí sinh (cần thí sinh nhập email)", subject: "Tiêu đề ({truong}, {ho_ten}, {nganh}, {dien_thoai})", body: "Nội dung",
});
let content = null;
function editor(value, key) {
  if (Array.isArray(value)) {
    const wrap = el("div", { class: "arr" });
    const draw = () => {
      wrap.replaceChildren();
      value.forEach((item, i) => {
        const tools = el("div", { class: "item-tools" }, el("button", { type: "button", onclick: () => i && ([value[i - 1], value[i]] = [value[i], value[i - 1]], draw()) }, "↑"), el("button", { type: "button", onclick: () => i < value.length - 1 && ([value[i + 1], value[i]] = [value[i], value[i + 1]], draw()) }, "↓"), el("button", { type: "button", onclick: () => (value.splice(i, 1), draw()) }, "✕"));
        if (item && typeof item === "object") wrap.append(el("div", { class: "item" }, tools, editor(item, "")));
        else {
          const inp = el("input", { type: "text" });
          inp.value = item;
          inp.oninput = () => (value[i] = inp.value);
          wrap.append(el("div", { class: "item" }, tools, inp));
        }
      });
      wrap.append(el("button", { type: "button", class: "btn ghost sm", onclick: () => (value.push(structuredClone(TEMPLATES[key] ?? (value[0] && typeof value[0] === "object" ? Object.fromEntries(Object.keys(value[0]).map((k) => [k, Array.isArray(value[0][k]) ? [] : ""])) : ""))), draw()) }, "+ Thêm"));
    };
    draw();
    return wrap;
  }
  const box = el("div", {});
  for (const [k, v] of Object.entries(value)) {
    const label = LABELS[k] || k;
    if (Array.isArray(v) || (v && typeof v === "object")) box.append(el("fieldset", {}, el("legend", {}, label), editor(v, k)));
    else if (typeof v === "boolean") {
      const c = el("input", { type: "checkbox", checked: v });
      c.onchange = () => (value[k] = c.checked);
      box.append(el("label", { class: "f", style: "flex-direction:row;gap:8px;align-items:center" }, c, label));
    } else {
      const long = ["welcome", "text", "scope", "extraInstructions", "tagline", "consent", "body", "intro", "thanks"].includes(k);
      const inp = long ? el("textarea", { rows: k === "extraInstructions" || k === "body" ? 5 : 3 }) : el("input", { type: "text" });
      inp.value = v ?? "";
      inp.oninput = () => (value[k] = inp.value);
      box.append(el("label", { class: "f" }, label, inp));
    }
  }
  return box;
}
loaders.content = async () => {
  const c = await api("/admin/config");
  content = { org: c.org, bot: c.bot, site: c.site, leadForm: c.leadForm };
  $("#contentEditor").replaceChildren(editor(content, ""));
};
$("#contentSave").onclick = async () => {
  try {
    await api("/admin/config", { method: "PUT", body: content });
    msg($("#contentMsg"), "✅ Đã lưu.", "ok");
  } catch (e) {
    msg($("#contentMsg"), "⚠ " + e.message, "bad");
  }
};

// ---------------- NGUỒN AI ----------------
let getAi = null;
loaders.ai = async () => {
  const c = await api("/admin/config");
  getAi = aiForm($("#aiForm"), c.ai);
};
$("#aiSave").onclick = async () => {
  try {
    const r = await api("/admin/config", { method: "PUT", body: { ai: getAi() } });
    msg($("#aiMsg"), "✅ Đã lưu." + (r.embedChanged ? ' Nguồn tạo vector đã thay đổi: vào Tài liệu bấm "Lập lại chỉ mục".' : ""), "ok");
  } catch (e) {
    msg($("#aiMsg"), "⚠ " + e.message, "bad");
  }
};
$("#aiTest").onclick = async () => {
  msg($("#aiMsg"), "Đang lưu và gửi câu hỏi thử… (Local AI lần đầu có thể mất 1–2 phút để nạp model)");
  try {
    await api("/admin/config", { method: "PUT", body: { ai: getAi() } });
    const r = await api("/admin/ai/test", { method: "POST" });
    msg($("#aiMsg"), `✅ Kết nối được ${r.model}. Câu hỏi thử "Thủ đô của Việt Nam?" → "${r.answer}" (${fmt(r.ms / 1000, 1)} giây).`, "ok");
  } catch (e) {
    msg($("#aiMsg"), "⚠ " + e.message, "bad");
  }
};

// ---------------- GIỚI HẠN & CHI PHÍ ----------------
let limCfg = null;
loaders.limits = async () => {
  limCfg = await api("/admin/config");
  const L = limCfg.limits;
  const P = limCfg.prices;
  const num = (label, obj, key, attrs = {}) => {
    const i = el("input", { type: "number", ...attrs });
    i.value = obj[key];
    i.oninput = () => (obj[key] = Number(i.value));
    return el("label", {}, label, i);
  };
  const sm = el("input", { type: "checkbox", checked: L.savingMode });
  sm.onchange = () => (L.savingMode = sm.checked);
  const smsg = el("textarea", { rows: 3 });
  smsg.value = L.savingMessage;
  smsg.oninput = () => (L.savingMessage = smsg.value);
  const priceRows = ["gemini", "anthropic", "openai", "local"].map((p) => el("fieldset", {}, el("legend", {}, { gemini: "Gemini", anthropic: "Claude", openai: "OpenAI", local: "Local AI" }[p]), num("Đầu vào (USD / 1 triệu token)", P[p], "inUsd", { step: "0.01", min: 0 }), num("Đầu ra (USD / 1 triệu token)", P[p], "outUsd", { step: "0.01", min: 0 }), num("Nhúng (USD / 1 triệu token)", P[p], "embedUsd", { step: "0.01", min: 0 })));
  $("#limForm").replaceChildren(
    el("div", { class: "card" }, el("h2", {}, "Giới hạn sử dụng"), num("Số câu tối đa mỗi giờ / người hỏi", L, "perHourLimit", { min: 1 }), num("Số câu tối đa mỗi giờ / địa chỉ IP (cả trường dùng chung mạng nên đặt cao)", L, "perIpHourLimit", { min: 1 }), num("Trần chi phí AI mỗi tháng (đồng, 0 = không giới hạn)", L, "monthlyCap", { min: 0, step: 10000 }), el("label", { class: "check" }, sm, " Bật chế độ tiết kiệm ngay (tạm dừng gọi AI)"), el("label", {}, "Thông báo khi ở chế độ tiết kiệm", smsg)),
    el("div", { class: "card jsonform" }, el("h2", {}, "Bảng giá để ước tính chi phí"), el("p", { class: "note" }, "Giá theo trang giá của nhà cung cấp; Local AI = 0 đồng (chỉ tốn điện, máy chủ). Gemini 3 Flash: 0,50 / 3,00 USD; Claude Opus 5.5: 4 / 20 USD mỗi triệu token (12/2026)."), num("Tỷ giá (đồng / USD)", P, "usdVnd", { step: 100, min: 1 }), priceRows)
  );
};
$("#limSave").onclick = async () => {
  try {
    await api("/admin/config", { method: "PUT", body: { limits: limCfg.limits, prices: limCfg.prices } });
    msg($("#limMsg"), "✅ Đã lưu.", "ok");
  } catch (e) {
    msg($("#limMsg"), "⚠ " + e.message, "bad");
  }
};

// ---------------- TÀI KHOẢN ----------------
loaders.users = async () => {
  const tb = $("#uTable tbody");
  tb.replaceChildren();
  if (ME.role !== "admin") {
    tb.append(el("tr", {}, el("td", { colspan: 5, class: "note" }, "Chỉ quản trị viên xem được danh sách tài khoản.")));
    return;
  }
  const d = await api("/admin/users");
  $("#uLimit").textContent = `Bản ${d.limits.editionName}: tối đa ${d.limits.maxUsers} tài khoản; vai trò: ${d.limits.roles.join(", ")}.`;
  $$("#uForm select option").forEach((o) => (o.disabled = !d.limits.roles.includes(o.value)));
  for (const u of d.items) {
    const reset = el("button", { class: "btn ghost sm" }, "Đặt mật khẩu");
    reset.onclick = async () => {
      const pw = prompt(`Mật khẩu mới cho ${u.username} (≥ 8 ký tự, có chữ và số):`);
      if (pw) await api(`/admin/users/${u.id}`, { method: "PATCH", body: { password: pw } }).then(() => alert("Đã đổi."), (e) => alert(e.message));
    };
    const del = el("button", { class: "btn danger sm" }, "Xóa");
    del.onclick = async () => confirm(`Xóa tài khoản ${u.username}?`) && (await api(`/admin/users/${u.id}`, { method: "DELETE" }).catch((e) => alert(e.message)), loaders.users());
    tb.append(el("tr", {}, el("td", {}, el("b", {}, u.username)), el("td", {}, u.name), el("td", {}, { admin: "Quản trị", editor: "Biên tập", viewer: "Chỉ xem" }[u.role]), el("td", {}, dt(u.last_login)), el("td", { class: "num" }, reset, " ", del)));
  }
};
$("#uForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("/admin/users", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
    e.target.reset();
    msg($("#uMsg"), "✅ Đã thêm tài khoản.", "ok");
    loaders.users();
  } catch (err) {
    msg($("#uMsg"), "⚠ " + err.message, "bad");
  }
};
$("#pwForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("/admin/password", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
    alert("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
    location.reload();
  } catch (err) {
    msg($("#uMsg"), "⚠ " + err.message, "bad");
  }
};

// ---------------- SAO LƯU & HỆ THỐNG ----------------
loaders.system = async () => {
  const s = await api("/admin/system");
  const L = await api("/admin/license");
  FEATURE_NAMES = L.features;
  AVAILABLE = L.available || [];
  renderLicense(L.license, L.limits);
  $("#sysInfo").replaceChildren(
    el("p", {}, `Phiên bản ${s.version} · Bản ${s.edition.editionName} · Node.js ${s.node} · ${s.platform} · đã chạy ${fmt(s.uptime / 3600, 1)} giờ`),
    el("p", {}, "Thư mục dữ liệu: ", el("span", { class: "kbd" }, s.dataDir)),
    ...(s.proxy
      ? [el("p", {}, "Chạy sau proxy (hosting): có · Địa chỉ công khai: ", el("span", { class: "kbd" }, publicBase(s)), ` · IP máy bạn mà chatbot nhận được: ${s.seenIp}`)]
      : [el("p", {}, "Địa chỉ trong mạng nội bộ (máy khác trong trường mở được):"), el("ul", { class: "lan" }, s.lan.map((u) => el("li", {}, el("a", { href: u, target: "_blank" }, u))))])
  );
  const base = publicBase(s);
  $("#embedInfo").replaceChildren(
    el("p", { class: "note" }, "Dán đoạn mã sau vào trang web của trường (trước thẻ </body>) để có nút chat nổi. Website phải truy cập được địa chỉ chatbot; nếu sinh viên dùng từ ngoài trường, cần đưa chatbot ra Internet qua tên miền của trường hoặc Cloudflare Tunnel (xem hướng dẫn cài đặt)."),
    el("div", { class: "pre" }, `<script src="${base}/widget.js" data-label="Hỏi đáp" defer></script>`),
    el("p", { class: "note" }, "Hoặc đặt link / banner trỏ tới: ", el("span", { class: "kbd" }, base + "/"))
  );
};
function renderLicense(lic, lim) {
  const box = $("#licInfo");
  const d = (s) => s.split("-").reverse().join("/");
  if (!lic) {
    box.replaceChildren(el("p", {}, "Đang dùng ", el("b", {}, "bản Miễn phí"), ` (tối đa ${FREE_DOCS} tài liệu, 1 chatbot, 2 tài khoản quản trị). Nhập mã bản quyền Advanced do AIEDU365 cấp để mở thêm: nhiều chatbot cho từng phòng/khoa, không giới hạn tài liệu và các chức năng nâng cao.`));
  } else {
    box.replaceChildren(
      el("div", { class: lic.expired || lic.daysLeft <= 30 ? "lic-warn" : "lic-ok" },
        el("p", {}, el("b", {}, lic.expired ? "Mã bản quyền đã hết hạn" : "Bản Advanced"), ` · ${lic.school}`),
        el("p", {}, `Mã số ${lic.id} · cấp ngày ${d(lic.issued)} · hạn dùng đến ${d(lic.expires)}${lic.expired ? " (đã hết hạn – đang chạy bản Miễn phí, dữ liệu giữ nguyên)" : ` (còn ${lic.daysLeft} ngày)`}`),
        el("p", {}, `Tối đa ${lic.bots} chatbot. Chức năng đang dùng: `, lic.features.filter((f) => AVAILABLE.includes(f)).map((f) => FEATURE_NAMES[f] || f).join("; ") || "(chưa có)", "."),
        lic.features.some((f) => !AVAILABLE.includes(f)) ? el("p", { class: "note" }, "Mã bản quyền đã gồm thêm: ", lic.features.filter((f) => !AVAILABLE.includes(f)).map((f) => FEATURE_NAMES[f] || f).join("; "), ". Các chức năng này tự mở khi Nhà trường cập nhật lên phiên bản có chức năng đó.") : null)
    );
  }
  $("#licRemove").hidden = !lic || ME.role !== "admin";
  $("#licForm").hidden = ME.role !== "admin";
}
const FREE_DOCS = 50;
let FEATURE_NAMES = {};
let AVAILABLE = [];
$("#licForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const r = await api("/admin/license", { method: "POST", body: { key: e.target.key.value } });
    e.target.reset();
    await refreshMe();
    msg($("#licMsg"), `✅ Đã kích hoạt bản Advanced cho ${r.license.school}, hạn dùng đến ${r.license.expires.split("-").reverse().join("/")}.`, "ok");
    loaders.system();
  } catch (err) {
    msg($("#licMsg"), "⚠ " + err.message, "bad");
  }
};
$("#licRemove").onclick = async () => {
  if (!confirm("Gỡ mã bản quyền khỏi máy này? Chatbot về bản Miễn phí (các chatbot phụ tạm ngừng, dữ liệu vẫn giữ). Có thể nhập lại mã sau.")) return;
  await api("/admin/license", { method: "DELETE" }).catch((e) => alert(e.message));
  await refreshMe();
  loaders.system();
};

// Địa chỉ để gắn lên website: PUBLIC_URL › địa chỉ đang mở trang quản trị (nếu không phải localhost) › địa chỉ mạng nội bộ
function publicBase(s) {
  if (s.publicUrl) return s.publicUrl;
  if (!/^(localhost|127\.|\[::1\])/.test(location.hostname)) return location.origin;
  return s.lan?.[0] || `http://localhost:${s.port}`;
}
// ---------------- CÁC CHATBOT ----------------
let sysBase = "";
async function chatBase() {
  if (!sysBase) {
    const s = await api("/admin/system").catch(() => null);
    sysBase = s ? publicBase(s) : location.origin;
  }
  return sysBase;
}
let editing = null;
loaders.bots = async () => {
  const d = await api("/admin/bots");
  const on = d.limits.features.includes("multibot");
  $("#botLimit").textContent = on ? `${d.items.length} / ${d.limits.maxBots} chatbot (bản ${d.limits.editionName})` : `Bản ${d.limits.editionName}: 1 chatbot`;
  $("#botLocked").replaceChildren(on ? "" : el("div", { class: "locked" }, el("b", {}, "🔒 Chức năng bản Advanced. "), "Tạo thêm chatbot cho từng phòng/khoa (Tuyển sinh, Đào tạo, Công tác sinh viên…), mỗi chatbot có kho tài liệu, lời chào, câu hỏi gợi ý và link riêng. ", el("a", { href: "#system" }, "Nhập mã bản quyền →"), d.items.length > 1 ? el("p", { class: "note" }, "Các chatbot phụ dưới đây đang tạm ngừng (người hỏi được chuyển về chatbot chính) cho tới khi có mã bản quyền.") : null));
  $("#botNew").hidden = !on || ME.role !== "admin";
  const base = await chatBase();
  const tb = $("#bTable tbody");
  tb.replaceChildren();
  for (const b of d.items) {
    const link = base + "/" + (b.main ? "" : "?bot=" + b.slug);
    const en = el("input", { type: "checkbox", checked: b.enabled, disabled: b.main || ME.role === "viewer" });
    en.onchange = () => api(`/admin/bots/${b.slug}`, { method: "PUT", body: { enabled: en.checked } }).then(refreshMe, (e) => alert(e.message));
    const edit = el("button", { class: "btn ghost sm" }, b.main ? "Sửa" : "Sửa");
    edit.onclick = () => (b.main ? (location.hash = "#content") : openBot(b, base));
    const del = el("button", { class: "btn danger sm" }, "Xóa");
    del.onclick = async () => {
      if (!confirm(`Xóa chatbot "${b.name}"? Tài liệu chỉ gán cho chatbot này sẽ trở thành tài liệu dùng chung; câu hỏi cũ vẫn giữ để thống kê.`)) return;
      await api(`/admin/bots/${b.slug}`, { method: "DELETE" }).catch((e) => alert(e.message));
      await refreshMe();
      $("#botEdit").hidden = true;
      loaders.bots();
    };
    tb.append(
      el("tr", { style: b.enabled ? "" : "opacity:.6" },
        el("td", {}, el("span", { class: "tag", style: `background:${b.color || "#1F3864"};color:#fff` }, " "), " ", el("b", {}, b.name), b.main ? el("span", { class: "note" }, " (chatbot chính)") : null, b.tagline ? el("div", { class: "note" }, b.tagline) : null),
        el("td", {}, el("span", { class: "kbd" }, b.slug)),
        el("td", { class: "num" }, fmt(b.docs)),
        el("td", { class: "num" }, fmt(b.questions30)),
        el("td", {}, en),
        el("td", {}, el("a", { href: link, target: "_blank" }, "Mở ↗")),
        el("td", { class: "num" }, ME.role !== "viewer" ? edit : null, !b.main && ME.role === "admin" ? [" ", del] : null)
      )
    );
  }
};
function embedCode(base, slug) {
  return el("div", {},
    el("p", { class: "note" }, "Link trực tiếp (đặt vào banner, menu trang của phòng/khoa):"),
    el("div", { class: "pre" }, `${base}/?bot=${slug}`),
    el("p", { class: "note" }, "Nút chat nổi (dán vào trang web của phòng/khoa, trước thẻ </body>):"),
    el("div", { class: "pre" }, `<script src="${base}/widget.js" data-bot="${slug}" data-label="Hỏi đáp" defer></script>`));
}
async function openBot(b, base) {
  const full = (await api("/admin/bots")).items.find((x) => x.slug === b.slug);
  const { slug, enabled, sort, created_at, docs, questions30, main, ...data } = full;
  editing = { slug, data };
  $("#botEditTitle").textContent = `Chatbot: ${data.name} (${slug})`;
  $("#botEditor").replaceChildren(editor(editing.data, ""));
  $("#botEmbed").replaceChildren(embedCode(base, slug));
  $("#botEditMsg").hidden = true;
  $("#botEdit").hidden = false;
  $("#botEdit").scrollIntoView({ behavior: "smooth" });
}
$("#botEditClose").onclick = () => ($("#botEdit").hidden = true);
$("#botEditSave").onclick = async () => {
  try {
    await api(`/admin/bots/${editing.slug}`, { method: "PUT", body: { data: editing.data } });
    await refreshMe();
    msg($("#botEditMsg"), "✅ Đã lưu.", "ok");
    loaders.bots();
  } catch (e) {
    msg($("#botEditMsg"), "⚠ " + e.message, "bad");
  }
};
$("#bForm").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const r = await api("/admin/bots", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
    e.target.reset();
    await refreshMe();
    msg($("#bMsg"), "✅ Đã thêm chatbot. Điền lời chào, phạm vi, câu hỏi gợi ý ở khung bên dưới rồi gán tài liệu ở trang Tài liệu.", "ok");
    await loaders.bots();
    openBot({ slug: r.slug }, await chatBase());
  } catch (err) {
    msg($("#bMsg"), "⚠ " + err.message, "bad");
  }
};

// ---------------- TUYỂN SINH ----------------
let admSub = "list";
let admItems = [];
let admStatuses = {};
const majorText = (codes) => codes.map((c) => admMajorNames[c] || c).join(", ");
let admMajorNames = {};
let admCfg = null;
$$("#admTabs button").forEach((b) => (b.onclick = () => showAdmSub(b.dataset.sub)));
function showAdmSub(sub) {
  admSub = sub;
  $$("#admTabs button").forEach((b) => b.classList.toggle("on", b.dataset.sub === sub));
  $$("[data-sub-view]").forEach((v) => (v.hidden = v.dataset.subView !== sub));
  ({ list: admList, stats: admStats, form: admForm, mail: admMail })[sub]();
}
loaders.admissions = async () => {
  const on = hasF("admissions");
  $("#admLocked").replaceChildren(on ? "" : el("div", { class: "locked" }, el("b", {}, "🔒 Chức năng bản Advanced. "), "Phiếu đăng ký xét tuyển ngay trong khung chat, danh sách thí sinh, phân công cán bộ, email báo thí sinh mới, thống kê theo ngành, xuất Excel. ", el("a", { href: "#system" }, "Nhập mã bản quyền →")));
  admCfg = await api("/admin/config");
  admMajorNames = Object.fromEntries(admCfg.admissions.majors.map((m) => [m.code || m.name, m.name || m.code]));
  const id = Number(routeArg);
  showAdmSub(admSub);
  if (id) openApplicant(id);
};
function fillSelect(sel, items, ph) {
  const v = sel.value;
  sel.replaceChildren(el("option", { value: "" }, ph), ...items.map(([val, txt]) => el("option", { value: val, selected: val === v }, txt)));
}
function admFilter() {
  return Object.fromEntries([...$("#admFilters").querySelectorAll("input,select")].filter((i) => i.name && i.value).map((i) => [i.name, i.value]));
}
async function admList() {
  const F = $("#admFilters");
  const a = admCfg.admissions;
  fillSelect(F.querySelector("[name=major]"), a.majors.map((m) => [m.code || m.name, m.name || m.code]), "Mọi ngành");
  fillSelect(F.querySelector("[name=province]"), a.provinces.map((p) => [p, p]), "Mọi tỉnh");
  fillSelect(F.querySelector("[name=assignee]"), [["-", "(chưa phân công)"], ...a.staff.filter(Boolean).map((x) => [x, x])], "Mọi cán bộ");
  const bs = F.querySelector("[name=bot]");
  bs.hidden = !multi();
  if (multi()) fillSelect(bs, ME.bots.map((b) => [b.slug, b.name]), "Mọi chatbot");
  const d = await api("/admin/applicants?" + new URLSearchParams(admFilter()));
  admStatuses = d.statuses;
  fillSelect(F.querySelector("[name=status]"), Object.entries(d.statuses), "Mọi trạng thái");
  admItems = d.items;
  $("#admCount").textContent = `${fmt(d.items.length)} thí sinh${d.masked ? " · tài khoản Chỉ xem: số điện thoại, email được che" : ""}`;
  $("#admExport").hidden = ME.role === "viewer";
  const tb = $("#admTable tbody");
  tb.replaceChildren();
  if (!d.items.length) tb.append(el("tr", {}, el("td", { colspan: 7, class: "note" }, "Chưa có thí sinh nào." + (hasF("admissions") ? " Phiếu đăng ký hiện trên trang chat của các chatbot đã chọn ở Cấu hình phiếu." : ""))));
  for (const x of d.items) {
    const st = el("select", { disabled: ME.role === "viewer" }, Object.entries(d.statuses).map(([k, v]) => el("option", { value: k, selected: x.status === k }, v)));
    st.onclick = (e) => e.stopPropagation();
    st.onchange = () => api(`/admin/applicants/${x.id}`, { method: "PATCH", body: { status: st.value } }).then(() => (x.status = st.value), (e) => alert(e.message));
    const tr = el("tr", {},
      el("td", { class: "time" }, dt(x.ts), x.submissions > 1 ? el("span", { class: "tag amber", title: "Gửi phiếu nhiều lần" }, "×" + x.submissions) : null),
      el("td", {}, el("b", {}, x.name), multi() && x.bot !== "main" ? el("span", { class: "tag" }, botName(x.bot)) : null, x.school ? el("div", { class: "note" }, x.school) : null),
      el("td", {}, x.phone, x.email ? el("div", { class: "note" }, x.email) : null),
      el("td", {}, majorText(x.majors)),
      el("td", {}, x.province || ""),
      el("td", {}, st),
      el("td", {}, x.assignee || el("span", { class: "note" }, "—")));
    tr.onclick = () => openApplicant(x.id);
    tb.append(tr);
  }
}
let admT = null;
$("#admFilters").addEventListener("input", () => (clearTimeout(admT), (admT = setTimeout(admList, 300))));
$("#admExport").onclick = () => (location.href = "../api/admin/applicants/export?" + new URLSearchParams(admFilter()));
async function openApplicant(id) {
  const x = await api(`/admin/applicants/${id}`).catch((e) => (alert(e.message), null));
  if (!x) return;
  const canEdit = ME.role !== "viewer";
  const d = (k, v) => (v ? el("div", {}, el("b", {}, k), v) : null);
  const st = el("select", { disabled: !canEdit }, Object.entries(admStatuses).map(([k, v]) => el("option", { value: k, selected: x.status === k }, v)));
  const staff = admCfg.admissions.staff.filter(Boolean);
  const asg = el("input", { list: "staffList", value: x.assignee || "", placeholder: "Tên cán bộ phụ trách", disabled: !canEdit });
  const note = el("textarea", { rows: 2, placeholder: "Ghi chú lần liên hệ (vd. Đã gọi, thí sinh hẹn gửi học bạ tuần sau)", disabled: !canEdit });
  const save = el("button", { class: "btn primary sm", type: "button", disabled: !canEdit }, "Lưu");
  save.onclick = async () => {
    try {
      await api(`/admin/applicants/${id}`, { method: "PATCH", body: { status: st.value, assignee: asg.value.trim(), note: note.value } });
      openApplicant(id);
      if (admSub === "list") admList();
    } catch (e) {
      alert(e.message);
    }
  };
  const ACT = { create: "📝", resubmit: "🔁", status: "🔄", assign: "👤", note: "💬" };
  $("#appBody").replaceChildren(
    el("h2", {}, x.name, " ", el("span", { class: "tag" }, admStatuses[x.status] || x.status)),
    el("div", { class: "app-grid" },
      d("Điện thoại", x.phone), d("Email", x.email), d("Ngày sinh", x.dob ? x.dob.split("-").reverse().join("/") : ""),
      d("Tỉnh/thành", x.province), d("Trường THPT", x.school), d("Năm tốt nghiệp", x.grad_year),
      d("Ngành quan tâm", majorText(x.majors)), d("Phương thức", x.method), d("Tổ hợp / điểm", [x.combo, x.score].filter(Boolean).join(" – ")),
      d("Đăng ký lúc", dt(x.ts)), d("Cập nhật", dt(x.updated_at)), d("Chatbot", multi() ? botName(x.bot) : ""), d("Đồng ý dữ liệu cá nhân", dt(x.consent_at))),
    x.note ? el("p", {}, el("b", {}, "Ghi chú của thí sinh: "), x.note) : null,
    el("div", { class: "row-actions", style: "margin:8px 0 14px" }, st, asg, el("datalist", { id: "staffList" }, staff.map((s) => el("option", { value: s }))), note, save),
    el("div", { class: "app-cols" },
      el("div", {}, el("h3", {}, "Nhật ký liên hệ"), el("div", { class: "app-log" }, x.log.map((l) => el("div", {}, el("div", { class: "note" }, `${ACT[l.action] || "•"} ${dt(l.ts)}${l.user ? " · " + l.user : ""}`), l.text)))),
      el("div", {}, el("h3", {}, "Hội thoại với chatbot trước khi đăng ký"), el("div", { class: "app-chat" }, x.chat.length ? x.chat.flatMap((c) => [el("div", { class: "u" }, "❓ " + c.q), el("div", { class: "a" }, (c.answer || "").replace(/\*\*|^#+ /gm, "").slice(0, 600))]) : el("p", { class: "note" }, "Không có (thí sinh mở phiếu trước khi hỏi)."))))
  );
  $("#appDelete").hidden = ME.role !== "admin";
  $("#appDelete").onclick = async () => {
    if (!confirm(`Xóa hẳn thí sinh "${x.name}" và nhật ký liên hệ? Không khôi phục được (trừ từ bản sao lưu).`)) return;
    await api(`/admin/applicants/${id}`, { method: "DELETE" }).catch((e) => alert(e.message));
    $("#appView").close();
    admList();
  };
  if (!$("#appView").open) $("#appView").showModal();
}
async function admStats() {
  const s = await api("/admin/admissions/stats");
  const tile = (k, v, sub) => el("div", { class: "tile" }, el("div", { class: "k" }, k), el("div", { class: "v" }, v), sub ? el("div", { class: "s" }, sub) : null);
  const conv = s.total ? (((s.byStatus.enrolled || 0) / s.total) * 100).toFixed(1).replace(".", ",") + "%" : "—";
  $("#admTiles").replaceChildren(tile("Tổng thí sinh", fmt(s.total)), tile("Đăng ký hôm nay", fmt(s.today)), tile("Chưa liên hệ quá hạn", fmt(s.stale), `trạng thái Mới quá ${admCfg.admissions.notify.staleHours} giờ`), tile("Tỷ lệ nhập học", conv, `${fmt(s.byStatus.enrolled || 0)} nhập học`));
  const lab = (d) => `${d.date.slice(8)}/${d.date.slice(5, 7)}`;
  columns($("#admDaily"), s.daily, { value: (d) => d.n, label: lab });
  $("#admDaily").append(tableView(s.daily.map((d) => [lab(d), fmt(d.n)]), ["Ngày", "Đăng ký"]));
  const bars = (items, label, val, extra) => {
    const max = Math.max(1, ...items.map(val));
    return items.length
      ? el("div", { class: "hbars" }, items.map((it) => el("div", { class: "hb", style: "grid-template-columns: minmax(0,1.3fr) 1fr 64px" }, el("span", { title: label(it), style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, label(it)), el("div", { class: "t" }, el("i", { style: `width:${(val(it) / max) * 100}%` })), el("span", { class: "n" }, fmt(val(it)), extra ? el("span", { class: "quota" }, extra(it)) : null))))
      : el("p", { class: "note" }, "Chưa có dữ liệu.");
  };
  $("#admFunnel").replaceChildren(bars(Object.entries(s.byStatus).map(([k, n]) => ({ k, n })), (x) => s.statuses[x.k], (x) => x.n));
  $("#admMajors").replaceChildren(bars(s.byMajor, (x) => x.name, (x) => x.n, (x) => (x.quota ? ` / ${fmt(x.quota)}` : "")));
  $("#admProv").replaceChildren(bars(s.byProvince, (x) => x.name, (x) => x.n));
}
let admEdit = null;
function admForm() {
  const a = structuredClone(admCfg.admissions);
  const { bots, ...rest } = a;
  admEdit = { bots, rest };
  const list = ME.bots.map((b) => {
    const c = el("input", { type: "checkbox", checked: bots.includes(b.slug) });
    c.onchange = () => (admEdit.bots = c.checked ? [...new Set([...admEdit.bots, b.slug])] : admEdit.bots.filter((x) => x !== b.slug));
    return el("label", { class: "check", style: "flex-direction:row;align-items:center;gap:6px;margin-right:14px" }, c, b.name);
  });
  $("#admBots").replaceChildren(...list);
  $("#admFormEditor").replaceChildren(editor(admEdit.rest, ""));
  $("#admFormSave").disabled = ME.role !== "admin";
}
$("#admFormSave").onclick = async () => {
  try {
    const r = await api("/admin/config", { method: "PUT", body: { admissions: { ...admEdit.rest, bots: admEdit.bots } } });
    admCfg = r.config;
    admMajorNames = Object.fromEntries(admCfg.admissions.majors.map((m) => [m.code || m.name, m.name || m.code]));
    msg($("#admFormMsg"), "✅ Đã lưu. Tải lại trang chat để thấy phiếu mới.", "ok");
  } catch (e) {
    msg($("#admFormMsg"), "⚠ " + e.message, "bad");
  }
};
async function admMail() {
  const m = admCfg.mail;
  const f = $("#mailForm");
  for (const k of ["host", "port", "user", "pass", "from", "fromName"]) f[k].value = m[k] ?? "";
  f.secure.checked = !!m.secure;
  [...f.elements].forEach((i) => (i.disabled = ME.role !== "admin"));
  const s = await api("/admin/mail/status");
  $("#mailStatus").replaceChildren(
    ...[
      el("p", {}, s.ready ? "✅ Đã cấu hình tài khoản gửi." : "⚠ Chưa cấu hình: email báo thí sinh mới đang chờ trong hàng đợi."),
      el("p", {}, `7 ngày qua: đã gửi ${fmt(s.sent7)} · đang chờ ${fmt(s.pending)} · lỗi ${fmt(s.failed7)}`),
      s.lastError ? el("p", { class: "note" }, `Lỗi gần nhất (${dt(s.lastError.ts)}): ${s.lastError.error}`) : null,
    ].filter(Boolean)
  );
  const KIND = { new: "Thí sinh mới", confirm: "Xác nhận thí sinh", daily: "Báo cáo ngày" };
  const ST = { sent: el("span", { class: "tag green" }, "đã gửi"), pending: el("span", { class: "tag amber" }, "đang chờ"), failed: el("span", { class: "tag red" }, "lỗi") };
  const tb = $("#mailTable tbody");
  tb.replaceChildren(...(s.recent.length ? s.recent.map((r) => el("tr", {}, el("td", { class: "time" }, dt(r.ts)), el("td", {}, KIND[r.kind] || r.kind), el("td", {}, r.to_addr), el("td", {}, r.subject, r.error && r.status !== "sent" ? el("div", { class: "note" }, r.error) : null), el("td", {}, ST[r.status]?.cloneNode(true) || r.status, r.attempts > 1 ? ` (${r.attempts} lần)` : ""))) : [el("tr", {}, el("td", { colspan: 5, class: "note" }, "Chưa có email nào."))]));
  if (ME.role === "admin") {
    const au = await api("/admin/admissions/audit").catch(() => ({ items: [] }));
    const A = { "export-applicants": "Xuất Excel", "delete-applicant": "Xóa thí sinh", "purge-applicants": "Tự xóa quá hạn" };
    $("#admAudit").replaceChildren(au.items.length ? el("table", { class: "tbl" }, el("tbody", {}, au.items.map((r) => el("tr", {}, el("td", { class: "time" }, dt(r.ts)), el("td", {}, r.user || "hệ thống"), el("td", {}, A[r.action] || r.action), el("td", { class: "note" }, r.detail))))) : el("p", { class: "note" }, "Chưa có."));
  }
}
$("#mailSave").onclick = async () => {
  const f = $("#mailForm");
  const mail = { host: f.host.value.trim(), port: Number(f.port.value) || 587, user: f.user.value.trim(), pass: f.pass.value, from: f.from.value.trim(), fromName: f.fromName.value.trim(), secure: f.secure.checked };
  try {
    const r = await api("/admin/config", { method: "PUT", body: { mail } });
    admCfg = r.config;
    msg($("#mailMsg"), "✅ Đã lưu.", "ok");
    admMail();
  } catch (e) {
    msg($("#mailMsg"), "⚠ " + e.message, "bad");
  }
};
$("#mailTest").onclick = async () => {
  msg($("#mailMsg"), "Đang lưu và gửi thư thử…");
  try {
    await $("#mailSave").onclick();
    await api("/admin/mail/test", { method: "POST", body: { to: $("#mailTestTo").value } });
    msg($("#mailMsg"), "✅ Đã gửi thư thử. Kiểm tra hộp thư (cả mục Thư rác).", "ok");
  } catch (e) {
    msg($("#mailMsg"), "⚠ " + e.message, "bad");
  }
};
$("#mailRetry").onclick = async () => (await api("/admin/mail/retry", { method: "POST" }).catch((e) => alert(e.message)), setTimeout(admMail, 1500));
$("#admDailyNow").onclick = async () => {
  const r = await api("/admin/admissions/daily-report", { method: "POST" }).catch((e) => (alert(e.message), null));
  if (r) alert(r.ok ? "Đã đưa báo cáo vào hàng đợi gửi." : "Chưa có email nhận (Cấu hình phiếu → Email thông báo).");
  setTimeout(admMail, 1500);
};

$("#restoreForm").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target.zip.files[0];
  if (!f || !confirm("Khôi phục sẽ THAY TOÀN BỘ dữ liệu hiện tại bằng bản sao lưu. Tiếp tục?")) return;
  msg($("#sysMsg"), "Đang khôi phục…");
  try {
    const r = await api("/admin/restore", { method: "POST", body: { base64: await toB64(f) } });
    alert("Đã khôi phục. Bản dữ liệu cũ được giữ tại: " + r.kept + "\nVui lòng đăng nhập lại.");
    location.reload();
  } catch (err) {
    msg($("#sysMsg"), "⚠ " + err.message, "bad");
  }
};

boot();
