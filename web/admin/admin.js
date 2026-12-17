// Trang quản trị chatbot AIEDU365
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const CLOUD_RUN = "https://aiedu365-chat-62532597655.asia-southeast1.run.app";
const API = (new URLSearchParams(location.search).get("api") || (LOCAL ? "" : CLOUD_RUN)) + "/api";

const fb = initializeApp({
  apiKey: "AIzaSyAUYnWQmmjJzpCnPB_fGDRVvt_TzPXeciw",
  authDomain: "aiedu365ferris.firebaseapp.com",
  projectId: "aiedu365ferris",
  appId: "1:62532597655:web:60644003db0537f1f736d2",
});
const auth = getAuth(fb);
auth.languageCode = "vi";

// ---------------- tiện ích ----------------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (k === "html") n.innerHTML = v;
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
};
const nf = new Intl.NumberFormat("vi-VN");
const fmt = (n, d = 0) => nf.format(Math.round((Number(n) || 0) * 10 ** d) / 10 ** d);
const money = (n) => fmt(n) + " đ";
const dt = (s) => (s ? new Date(s).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

async function api(path, opts = {}) {
  const token = await auth.currentUser?.getIdToken();
  const r = await fetch(API + path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(opts.headers || {}) },
    body: opts.body && typeof opts.body !== "string" ? JSON.stringify(opts.body) : opts.body,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `Lỗi ${r.status}`);
  return d;
}

function showMsg(box, text, kind = "") {
  box.hidden = false;
  box.className = "msgbox " + kind;
  box.textContent = text;
}

function csv(rows, name) {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const blob = new Blob(["﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = el("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
}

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

// ---------------- đăng nhập ----------------
$("#btnLogin").onclick = async () => {
  $("#loginErr").textContent = "";
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (e) {
    $("#loginErr").textContent = e.code === "auth/popup-closed-by-user" ? "" : "Không đăng nhập được: " + (e.message || e.code);
  }
};

// Chạy thử trên máy (server STORE=memory DEV_ADMIN=1): http://localhost:8787/admin/?dev=1 – bỏ qua đăng nhập Google.
const DEV = LOCAL && new URLSearchParams(location.search).get("dev") === "1";
if (DEV) {
  $("#login").hidden = true;
  $("#app").hidden = false;
  $("#me").replaceChildren(el("span", {}, "dev@localhost"));
  setTimeout(route, 0);
}
onAuthStateChanged(auth, async (user) => {
  if (DEV) return;
  if (!user) {
    $("#app").hidden = true;
    $("#login").hidden = false;
    return;
  }
  try {
    const me = await api("/admin/me");
    $("#login").hidden = true;
    $("#app").hidden = false;
    $("#me").replaceChildren(el("span", {}, me.email), el("button", { class: "btn ghost sm", onclick: () => signOut(auth) }, "Đăng xuất"));
    route();
  } catch (e) {
    $("#loginErr").textContent = `Tài khoản ${user.email} chưa có quyền quản trị. ${e.message}`;
    await signOut(auth);
  }
});

// ---------------- điều hướng ----------------
const loaders = {};
function route() {
  const tab = (location.hash || "#overview").slice(1);
  $$("#nav a").forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
  $$("[data-view]").forEach((s) => (s.hidden = s.dataset.view !== tab));
  (loaders[tab] || loaders.overview)();
}
addEventListener("hashchange", route);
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
  container.append(cols, el("div", { class: "ax" }, ...(xLabels || [label(data[0]), label(data[data.length - 1])]).map((t) => el("span", {}, t))));
}

function tableView(rows, head) {
  return el(
    "details",
    { class: "tblview" },
    el("summary", {}, "Xem dạng bảng"),
    el("table", { class: "tbl" }, el("thead", {}, el("tr", {}, head.map((h) => el("th", {}, h)))), el("tbody", {}, rows.map((r) => el("tr", {}, r.map((c, i) => el("td", { class: i ? "num" : "" }, c))))))
  );
}

loaders.overview = async () => {
  let s;
  try {
    s = await api("/admin/stats?days=30");
  } catch (e) {
    return showMsg($("#savingAlert"), e.message, "bad");
  }
  const m = s.monthUsage || {};
  const cap = s.settings.monthlyCapVnd;
  const pct = cap ? (m.costVnd || 0) / cap : 0;
  const alert = $("#savingAlert");
  alert.replaceChildren();
  if (s.saving?.saving)
    alert.append(el("div", { class: "alert bad" }, "⛔ Chatbot đang ở CHẾ ĐỘ TIẾT KIỆM (" + (s.saving.reason === "cap" ? "đã chạm trần chi phí tháng" : "bật thủ công") + "): người hỏi chỉ thấy thông báo, không gọi AI. Vào Cài đặt để nâng trần hoặc tắt."));
  else if (cap && pct * 100 >= s.settings.warnPct)
    alert.append(el("div", { class: "alert warn" }, `⚠ Chi phí tháng đã đạt ${fmt(pct * 100)}% trần (${money(m.costVnd)} / ${money(cap)}).`));

  const t = s.totals || {};
  const q = m.questions || 0;
  const V = s.visits || [];
  const vToday = V.at(-1) || {};
  const qToday = s.daily.at(-1)?.questions || 0;
  const monthKey = s.month;
  const vMonth = V.filter((d) => d.date.startsWith(monthKey));
  const sum = (arr, k) => arr.reduce((a, d) => a + (d[k] || 0), 0);
  const tile = (k, v, sub, extra) => el("div", { class: "tile" }, el("div", { class: "k" }, k), el("div", { class: "v" }, v), sub ? el("div", { class: "s" }, sub) : null, extra);
  $("#tiles").replaceChildren(
    tile("Lượt truy cập hôm nay", fmt(vToday.views), `${fmt(vToday.uniques)} người · ${fmt(qToday)} câu hỏi${vToday.uniques ? ` · ${fmt((Math.min(qToday, vToday.uniques) / vToday.uniques) * 100)}% có hỏi` : ""}`),
    tile(`Truy cập tháng ${monthKey.slice(5)}/${monthKey.slice(0, 4)}`, fmt(sum(vMonth, "views")), `${fmt(sum(vMonth, "uniques"))} người (cộng theo ngày)`),
    tile("Đăng ký nhận phần mềm (mới)", fmt(t.softwareNew), el("a", { href: "#software" }, "Xem danh sách →")),
    tile(`Câu hỏi tháng ${s.month.slice(5)}/${s.month.slice(0, 4)}`, fmt(q), `Hôm nay: ${fmt(s.daily.at(-1)?.questions)}`),
    tile(
      "Chi phí AI ước tính tháng",
      money(m.costVnd),
      cap ? `Trần ${money(cap)} · ${fmt(pct * 100)}%` : "Không đặt trần",
      cap ? el("div", { class: "bar" + (pct >= 1 ? " over" : pct * 100 >= s.settings.warnPct ? " warn" : "") }, el("i", { style: `width:${Math.min(100, pct * 100)}%` })) : null
    ),
    tile("Chi phí trung bình / câu", money(q ? (m.costVnd || 0) / q : 0), `${fmt(q ? ((m.tokensIn || 0) + (m.tokensOut || 0) + (m.tokensThought || 0)) / q : 0)} token / câu`),
    tile("Token tháng này", fmt(((m.tokensIn || 0) + (m.tokensOut || 0) + (m.tokensThought || 0)) / 1e6, 2) + " triệu", `Vào ${fmt(m.tokensIn)} · Ra ${fmt(m.tokensOut)} · Suy nghĩ ${fmt(m.tokensThought)}`),
    tile("Người quan tâm mới", fmt(t.leadsNew), el("a", { href: "#leads" }, "Xem danh sách →")),
    tile("Chưa trả lời được", fmt(t.unanswered), `trên ${fmt(t.sample)} câu gần nhất · `, el("a", { href: "#questions", onclick: () => setTimeout(() => (($("#qFilter").value = "unanswered"), loaders.questions()), 0) }, "Xem →")),
    tile("Đánh giá", `👍 ${fmt(t.up)}  ·  👎 ${fmt(t.down)}`, "trên 1.000 câu gần nhất"),
    tile("Thời gian trả lời TB", fmt((t.avgMs || 0) / 1000, 1) + " giây")
  );
  $("#swBadge").hidden = !t.softwareNew;
  $("#swBadge").textContent = t.softwareNew || "";
  const badge = $("#leadBadge");
  badge.hidden = !t.leadsNew;
  badge.textContent = t.leadsNew || "";

  const lab = (d) => `${d.date.slice(8)}/${d.date.slice(5, 7)}`;
  columns($("#chartV"), V, { value: (d) => d.views || 0, label: lab });
  $("#chartV").append(tableView(V.map((d) => [lab(d), fmt(d.views), fmt(d.uniques), fmt(s.daily.find((x) => x.date === d.date)?.questions)]), ["Ngày", "Lượt truy cập", "Người", "Câu hỏi"]));
  const SRC = { direct: "Mở trực tiếp trang chat", widget: "Nút chat trên website", aiedu365: "Từ aiedu365.com", other: "Trang khác" };
  const src = Object.keys(SRC).map((k) => [k, V.reduce((a, d) => a + (d.src?.[k] || 0), 0)]);
  const smax = Math.max(1, ...src.map((x) => x[1]));
  $("#chartSrc").replaceChildren(el("div", { class: "hbars" }, src.map(([k, n]) => el("div", { class: "hb", style: "grid-template-columns: minmax(0,1.2fr) 1fr 48px" }, el("span", {}, SRC[k]), el("div", { class: "t" }, el("i", { style: `width:${(n / smax) * 100}%` })), el("span", { class: "n" }, fmt(n))))));
  columns($("#chartQ"), s.daily, { value: (d) => d.questions || 0, label: lab });
  $("#chartQ").append(tableView(s.daily.map((d) => [lab(d), fmt(d.questions)]), ["Ngày", "Câu hỏi"]));
  columns($("#chartC"), s.daily, { value: (d) => d.costVnd || 0, label: lab, fmtV: (v) => fmt(v) + " đ" });
  $("#chartC").append(tableView(s.daily.map((d) => [lab(d), money(d.costVnd), fmt((d.tokensIn || 0) + (d.tokensOut || 0) + (d.tokensThought || 0))]), ["Ngày", "Chi phí", "Token"]));

  const courses = Object.entries(s.courses).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const cmax = Math.max(1, ...courses.map((c) => c[1]));
  $("#chartCourses").replaceChildren(
    courses.length
      ? el("div", { class: "hbars" }, courses.map(([c, n]) => el("div", { class: "hb" }, el("b", {}, c), el("div", { class: "t" }, el("i", { style: `width:${(n / cmax) * 100}%` })), el("span", { class: "n" }, fmt(n)))))
      : el("p", { class: "note" }, "Chưa có dữ liệu.")
  );
  columns($("#chartHours"), s.hours.map((n, h) => ({ h, n })), { value: (d) => d.n, label: (d) => `${d.h}h`, xLabels: ["0h", "6h", "12h", "18h", "23h"] });
  const pages = Object.entries(s.pages).sort((a, b) => b[1] - a[1]).slice(0, 10);
  $("#pages").replaceChildren(el("ul", { class: "plist" }, pages.map(([p, n]) => el("li", {}, el("span", { title: p }, p), el("b", {}, fmt(n))))));
};

// ---------------- HỘI THOẠI ----------------
let qItems = [];
function fbTag(x) {
  if (x.feedback === 1) return el("span", { class: "tag green" }, "👍");
  if (x.feedback === -1) return el("span", { class: "tag red", title: x.feedbackComment || "" }, "👎" + (x.feedbackComment ? " 💬" : ""));
  return "";
}
function renderQuestions() {
  const term = $("#qSearch").value.trim().toLowerCase();
  const rows = qItems.filter((x) => !term || (x.q + " " + (x.answer || "")).toLowerCase().includes(term));
  const tb = $("#qTable tbody");
  tb.replaceChildren();
  if (!rows.length) tb.append(el("tr", {}, el("td", { colspan: 7, class: "note" }, "Không có câu hỏi.")));
  for (const x of rows) {
    const tokens = (x.tokensIn || 0) + (x.tokensOut || 0) + (x.tokensThought || 0);
    const tags = [
      ...(x.codes || []).map((c) => el("span", { class: "tag" }, c)),
      x.unanswered ? el("span", { class: "tag amber" }, "chưa trả lời được") : null,
      x.saving ? el("span", { class: "tag red" }, "tiết kiệm") : null,
      x.pinned ? el("span", { class: "tag green" }, "ghim") : null,
      x.hidden ? el("span", { class: "tag red" }, "ẩn") : null,
    ];
    const act = el(
      "td",
      { class: "num" },
      el("button", { class: "btn ghost sm", onclick: (e) => (e.stopPropagation(), patchQ(x, { pinned: !x.pinned })) }, x.pinned ? "Bỏ ghim" : "Ghim"),
      " ",
      el("button", { class: "btn ghost sm", onclick: (e) => (e.stopPropagation(), patchQ(x, { hidden: !x.hidden })) }, x.hidden ? "Hiện" : "Ẩn")
    );
    const tr = el("tr", { class: "row" }, el("td", { class: "time" }, dt(x.ts)), el("td", {}, x.q), el("td", {}, tags), el("td", { class: "num" }, tokens ? fmt(tokens) : ""), el("td", { class: "num" }, x.costVnd ? money(x.costVnd) : ""), el("td", {}, fbTag(x)), act);
    const detail = el(
      "tr",
      { class: "detail", hidden: true },
      el(
        "td",
        { colspan: 7 },
        el("div", { class: "ans" }, x.answer || "(không lưu câu trả lời)"),
        x.feedbackComment ? el("p", {}, el("b", {}, "Góp ý: "), x.feedbackComment) : null,
        el("p", { class: "note" }, `Vào ${fmt(x.tokensIn)} · Ra ${fmt(x.tokensOut)} · Suy nghĩ ${fmt(x.tokensThought)} · Nhúng ${fmt(x.tokensEmbed)} token · ${fmt((x.ms || 0) / 1000, 1)} giây · độ liên quan ${x.topScore ?? ""} · ${x.page || ""}`)
      )
    );
    tr.onclick = () => (detail.hidden = !detail.hidden);
    tb.append(tr, detail);
  }
}
async function patchQ(x, p) {
  try {
    await api(`/admin/questions/${x.id}`, { method: "PATCH", body: p });
    Object.assign(x, p);
    renderQuestions();
  } catch (e) {
    alert(e.message);
  }
}
loaders.questions = async (more = false) => {
  const f = $("#qFilter").value;
  const before = more && qItems.length ? qItems.at(-1).ts : "";
  try {
    const d = await api(`/admin/questions?filter=${f}&limit=200${before ? "&before=" + encodeURIComponent(before) : ""}`);
    qItems = more ? qItems.concat(d.items) : d.items;
    $("#qMore").hidden = d.items.length < 200;
    renderQuestions();
  } catch (e) {
    $("#qTable tbody").replaceChildren(el("tr", {}, el("td", { colspan: 7, class: "err" }, e.message)));
  }
};
$("#qFilter").onchange = () => loaders.questions();
$("#qSearch").oninput = renderQuestions;
$("#qMore").onclick = () => loaders.questions(true);
$("#qExport").onclick = () =>
  csv(
    [["Thời gian", "Câu hỏi", "Câu trả lời", "Khóa", "Token vào", "Token ra", "Token suy nghĩ", "Chi phí (đ)", "Đánh giá", "Góp ý", "Chưa trả lời được", "Trang"]].concat(
      qItems.map((x) => [dt(x.ts), x.q, x.answer, (x.codes || []).join(" "), x.tokensIn, x.tokensOut, x.tokensThought, x.costVnd, x.feedback || "", x.feedbackComment || "", x.unanswered ? "x" : "", x.page])
    ),
    `hoi-thoai-${new Date().toISOString().slice(0, 10)}.csv`
  );

// ---------------- NGƯỜI QUAN TÂM ----------------
let leads = [];
const LS = { new: "Mới", contacted: "Đã liên hệ", registered: "Đã đăng ký", closed: "Đóng" };
function renderLeads() {
  const f = $("#lFilter").value;
  const tb = $("#lTable tbody");
  tb.replaceChildren();
  const rows = leads.filter((x) => !f || x.status === f);
  if (!rows.length) tb.append(el("tr", {}, el("td", { colspan: 7, class: "note" }, "Chưa có ai để lại thông tin.")));
  for (const x of rows) {
    const sel = el("select", {}, Object.entries(LS).map(([k, v]) => el("option", { value: k, selected: x.status === k }, v)));
    sel.onchange = async () => {
      await api(`/admin/leads/${x.id}`, { method: "PATCH", body: { status: sel.value } }).catch((e) => alert(e.message));
      x.status = sel.value;
    };
    const note = el("textarea", { rows: 2, placeholder: "Ghi chú nội bộ" });
    note.value = x.adminNote || "";
    note.onchange = () => api(`/admin/leads/${x.id}`, { method: "PATCH", body: { adminNote: note.value } }).catch((e) => alert(e.message));
    tb.append(
      el(
        "tr",
        {},
        el("td", { class: "time" }, dt(x.ts)),
        el("td", {}, el("b", {}, x.name)),
        el("td", {}, x.org, x.role ? el("div", { class: "note" }, x.role) : null),
        el("td", {}, x.phone ? el("div", {}, el("a", { href: "tel:" + x.phone }, x.phone)) : null, x.email ? el("div", {}, el("a", { href: "mailto:" + x.email }, x.email)) : null),
        el("td", {}, (x.courses || []).map((c) => el("span", { class: "tag" }, c))),
        el("td", {}, x.note, note),
        el("td", {}, sel)
      )
    );
  }
}
loaders.leads = async () => {
  try {
    leads = (await api("/admin/leads")).items;
    renderLeads();
  } catch (e) {
    $("#lTable tbody").replaceChildren(el("tr", {}, el("td", { colspan: 7, class: "err" }, e.message)));
  }
};
$("#lFilter").onchange = renderLeads;
$("#lExport").onclick = () =>
  csv(
    [["Thời gian", "Họ tên", "Đơn vị", "Chức vụ", "Điện thoại", "Email", "Khóa quan tâm", "Ghi chú", "Trạng thái", "Ghi chú nội bộ"]].concat(
      leads.map((x) => [dt(x.ts), x.name, x.org, x.role, x.phone, x.email, (x.courses || []).join(" "), x.note, LS[x.status] || x.status, x.adminNote || ""])
    ),
    `nguoi-quan-tam-${new Date().toISOString().slice(0, 10)}.csv`
  );

// ---------------- ĐĂNG KÝ PHẦN MỀM ----------------
let swItems = [];
let swLabels = { statuses: {}, needs: {}, ais: {} };
let swSettings = null;
const COURSE_TXT = (c) => (c === "khac" ? "Khóa K1–K20" : c === "none" ? "Chưa tham dự" : c);
// Ưu đãi 2027: gói quà theo số học viên (từ 3: 3 giải pháp; từ 2: 2 giải pháp; còn lại: Chatbot)
const offerTier = (x) => (x.students >= 3 ? "3 giải pháp" : x.students >= 2 ? "2 giải pháp" : "Chatbot");
function offerInfo(x) {
  if (x.need !== "offer2027" && !x.students && !(x.register || []).length) return null;
  const g = (x.gifts || []).map((k) => swLabels.gifts?.[k] || k).join("; ");
  return el(
    "div",
    { class: "note" },
    el("span", { class: "tag amber" }, "🎁 " + offerTier(x)),
    ` Đăng ký: ${(x.register || []).join(", ") || "—"} · ${x.students || 0} học viên`,
    g ? el("div", {}, "Quan tâm: " + g) : null
  );
}
function renderSoftware() {
  const term = $("#swSearch").value.trim().toLowerCase();
  const st = $("#swFilter").value;
  const only = $("#swAttended").checked;
  const rows = swItems.filter((x) => (!st || x.status === st) && (!only || x.matchedSchool || x.attendedSelf) && (!term || [x.name, x.org, x.email, x.phone, x.role].join(" ").toLowerCase().includes(term)));
  const tb = $("#swTable tbody");
  tb.replaceChildren();
  if (!rows.length) tb.append(el("tr", {}, el("td", { colspan: 8, class: "note" }, swItems.length ? "Không có đăng ký phù hợp bộ lọc." : "Chưa có đăng ký nào.")));
  for (const x of rows) {
    const sel = el("select", {}, Object.entries(swLabels.statuses).map(([k, v]) => el("option", { value: k, selected: x.status === k }, v)));
    const patch = async (p) => {
      await api(`/admin/software/${x.id}`, { method: "PATCH", body: p }).catch((e) => alert(e.message));
      Object.assign(x, p);
    };
    sel.onchange = () => patch({ status: sel.value });
    const note = el("textarea", { rows: 2, placeholder: "Ghi chú nội bộ" });
    note.value = x.adminNote || "";
    note.onchange = () => patch({ adminNote: note.value });
    const send = el("button", { class: "btn primary sm", type: "button" }, "✉ Gửi phần mềm");
    send.onclick = () => {
      const sw = swSettings?.software || {};
      const vars = { ho_ten: x.name, truong: x.org, link: sw.driveUrl || "" };
      const fill = (t) => String(t || "").replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
      location.href = `mailto:${encodeURIComponent(x.email)}?subject=${encodeURIComponent(fill(sw.mailSubject))}&body=${encodeURIComponent(fill(sw.mailBody))}`;
      if (x.status === "new") {
        sel.value = "sent";
        patch({ status: "sent" });
      }
    };
    const verify = x.matchedSchool
      ? el("span", { class: "tag green", title: `Khớp: ${x.matchedSchool} (${x.matchedKhoa})` }, `✔ Có trong danh sách (${x.matchedKhoa})`)
      : x.attendedSelf
        ? el("span", { class: "tag amber" }, "Tự khai: " + (x.courses || []).filter((c) => c !== "none").map(COURSE_TXT).join(", "))
        : el("span", { class: "tag" }, (x.courses || []).includes("none") ? "Chưa tham dự" : "Chưa xác định");
    tb.append(
      el("tr", {},
        el("td", { class: "time" }, dt(x.updatedAt || x.ts), x.submissions > 1 ? el("div", { class: "note" }, `gửi ${x.submissions} lần`) : null),
        el("td", {}, el("b", {}, x.name), x.role ? el("div", { class: "note" }, x.role) : null),
        el("td", {}, x.org, el("div", {}, verify)),
        el("td", {}, el("div", {}, el("a", { href: "mailto:" + x.email }, x.email)), el("div", {}, el("a", { href: "tel:" + x.phone }, x.phone))),
        el("td", {}, swLabels.needs[x.need] || x.need, offerInfo(x), el("div", { class: "note" }, "AI: " + (swLabels.ais[x.ai] || x.ai))),
        el("td", {}, x.note ? el("div", { class: "note", style: "white-space:pre-wrap" }, x.note) : null, note),
        el("td", {}, sel, x.sentAt ? el("div", { class: "note" }, "gửi " + dt(x.sentAt)) : null),
        el("td", { class: "num" }, send)
      )
    );
  }
}
loaders.software = async () => {
  try {
    const [d, s] = await Promise.all([api("/admin/software"), api("/admin/settings")]);
    swItems = d.items;
    swLabels = d.labels;
    swSettings = s;
    const f = $("#swFilter");
    if (!f.options.length) f.append(el("option", { value: "" }, "Mọi trạng thái"), ...Object.entries(d.labels.statuses).map(([k, v]) => el("option", { value: k }, v)));
    const mf = $("#swMailForm");
    for (const k of ["driveUrl", "mailSubject", "mailBody"]) mf[k].value = s.software?.[k] || "";
    renderSoftware();
  } catch (e) {
    $("#swTable tbody").replaceChildren(el("tr", {}, el("td", { colspan: 8, class: "err" }, e.message)));
  }
};
$("#swSearch").oninput = renderSoftware;
$("#swFilter").onchange = renderSoftware;
$("#swAttended").onchange = renderSoftware;
$("#swExport").onclick = () =>
  csv(
    [["Ngày", "Họ tên", "Chức vụ", "Trường / đơn vị", "Khớp danh sách", "Khóa đã tham dự (tự khai)", "Email", "Điện thoại", "Nhu cầu", "Khóa đăng ký 2027", "Số học viên", "Gói quà", "Giải pháp quan tâm", "Nguồn AI", "Ghi chú", "Trạng thái", "Ghi chú nội bộ"]].concat(
      swItems.map((x) => [dt(x.updatedAt || x.ts), x.name, x.role, x.org, x.matchedSchool ? `${x.matchedSchool} (${x.matchedKhoa})` : "", (x.courses || []).map(COURSE_TXT).join("; "), x.email, x.phone, swLabels.needs[x.need] || x.need, (x.register || []).join(" "), x.students || "", x.need === "offer2027" || x.students ? offerTier(x) : "", (x.gifts || []).map((k) => swLabels.gifts?.[k] || k).join("; "), swLabels.ais[x.ai] || x.ai, x.note, swLabels.statuses[x.status] || x.status, x.adminNote || ""])
    ),
    `dang-ky-phan-mem-${new Date().toISOString().slice(0, 10)}.csv`
  );
$("#swMailSave").onclick = async () => {
  const mf = $("#swMailForm");
  try {
    swSettings = await api("/admin/settings", { method: "PUT", body: { software: { driveUrl: mf.driveUrl.value, mailSubject: mf.mailSubject.value, mailBody: mf.mailBody.value } } });
    showMsg($("#swMsg"), "✅ Đã lưu mẫu email.", "ok");
  } catch (e) {
    showMsg($("#swMsg"), "⚠ " + e.message, "bad");
  }
};

// ---------------- THƯ MỜI & KHÓA HỌC ----------------
loaders.courses = async () => {
  const tb = $("#cTable tbody");
  try {
    const d = await api("/admin/courses");
    tb.replaceChildren();
    for (const c of d.items) {
      const inp = (k, w) => {
        const i = el("input", { type: "text", value: c[k] || "", style: w ? `min-width:${w}px` : "" });
        i.oninput = () => (save.disabled = false);
        return i;
      };
      const fShort = inp("short", 200), fTime = inp("time", 130), fFee = inp("fee", 110), fDl = inp("deadline", 90);
      const st = el("select", {}, el("option", { value: "upcoming", selected: c.status === "upcoming" }, "Sắp khai giảng"), el("option", { value: "past", selected: c.status === "past" }, "Đã diễn ra"));
      st.onchange = () => (save.disabled = false);
      const save = el("button", { class: "btn primary sm", disabled: true }, "Lưu");
      save.onclick = async () => {
        save.disabled = true;
        try {
          await api(`/admin/courses/${c.code}`, { method: "PATCH", body: { short: fShort.value, time: fTime.value, fee: fFee.value, deadline: fDl.value, status: st.value } });
          save.textContent = "Đã lưu";
        } catch (e) {
          alert(e.message);
          save.disabled = false;
        }
      };
      const tog = el("button", { class: "btn ghost sm" }, c.enabled === false ? "Bật" : "Tắt");
      tog.onclick = async () => {
        await api(`/admin/courses/${c.code}`, { method: "PATCH", body: { enabled: c.enabled === false } }).catch((e) => alert(e.message));
        loaders.courses();
      };
      const del = el("button", { class: "btn danger sm" }, "Xóa");
      del.onclick = async () => {
        if (!confirm(`Xóa hẳn khóa ${c.code} khỏi chatbot? Muốn dùng lại phải tải thư mời lên lại.`)) return;
        await api(`/admin/courses/${c.code}`, { method: "DELETE" }).catch((e) => alert(e.message));
        loaders.courses();
      };
      const letter = String(c.letter || "").startsWith("api:") ? `${API}/letter/${c.code}.pdf` : c.status === "upcoming" ? `../letters/${c.code}.pdf` : null;
      tb.append(
        el(
          "tr",
          { style: c.enabled === false ? "opacity:.55" : "" },
          el("td", {}, el("b", {}, c.code)),
          el("td", {}, fShort),
          el("td", {}, fTime),
          el("td", {}, fFee),
          el("td", {}, fDl),
          el("td", {}, st),
          el("td", { class: "num" }, fmt(c.chunks)),
          el("td", { class: "note" }, c.source === "admin" ? `Tải lên ${dt(c.updatedAt)}` : "Bản đầu", letter ? el("div", {}, el("a", { href: letter, target: "_blank" }, "PDF")) : null),
          el("td", { class: "num" }, save, " ", tog, " ", del)
        )
      );
    }
  } catch (e) {
    tb.replaceChildren(el("tr", {}, el("td", { colspan: 9, class: "err" }, e.message)));
  }
};

const toB64 = (file) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });

$("#upForm").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  const box = $("#upMsg");
  const btn = f.querySelector("button[type=submit]");
  const docx = f.docx.files[0];
  const pdf = f.pdf.files[0];
  if (!docx) return;
  if (docx.size + (pdf?.size || 0) > 20e6) return showMsg(box, "File quá lớn (tối đa 20 MB).", "bad");
  btn.disabled = true;
  showMsg(box, "Đang đọc thư mời, tạo chỉ mục tìm kiếm… (20 – 60 giây)");
  try {
    const r = await api("/admin/courses", {
      method: "POST",
      body: { docxBase64: await toB64(docx), pdfBase64: pdf ? await toB64(pdf) : "", fileName: docx.name, code: f.code.value.trim().toUpperCase(), short: f.short.value.trim(), status: f.status.value },
    });
    const c = r.course;
    showMsg(
      box,
      `✅ Đã cập nhật ${c.code} – ${c.short}\nThời gian: ${c.time || "(chưa đọc được)"} · Học phí: ${c.fee || "(chưa đọc được)"} · Hạn đăng ký: ${c.deadline || "(chưa đọc được)"}\n${r.chunks} đoạn nội dung${r.schools ? ` · cập nhật danh sách ${r.schools} trường đã tham dự` : ""}. Kiểm tra lại các thông tin trên trong bảng bên dưới, sửa nếu cần.`,
      "ok"
    );
    f.reset();
    loaders.courses();
  } catch (err) {
    showMsg(box, "⚠ " + err.message, "bad");
  } finally {
    btn.disabled = false;
  }
};

// ---------------- NỘI DUNG TRANG ----------------
const LABELS = {
  brand: "Thương hiệu", name: "Tên", tagline: "Khẩu hiệu", site: "Website", contacts: "Người liên hệ", phone: "Số điện thoại (để gọi, viết liền)",
  display: "Số điện thoại (hiển thị)", email: "Email", venue: "Địa điểm", welcome: "Lời chào", starters: "Câu hỏi gợi ý khi mở trang",
  faq: "Câu hỏi thường gặp", group: "Tên nhóm", items: "Câu hỏi", promos: "Ưu đãi", tag: "Nhãn", title: "Tiêu đề", text: "Nội dung",
  deadline: "Hạn ưu đãi (YYYY-MM-DD, để đếm ngược; bỏ trống nếu không có)", ask: "Câu hỏi gửi chatbot khi bấm", promoNote: "Ghi chú dưới phần ưu đãi",
  results: "Kết quả sau tập huấn", stats: "Số liệu nổi bật", num: "Con số", label: "Mô tả", highlights: "Điểm nhấn", schools: "Các trường đã tham dự (chạy ngang)",
};
let siteData = null;

function blank(v) {
  if (Array.isArray(v)) return [];
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blank(x)]));
  return "";
}
function editor(value, set, key) {
  if (Array.isArray(value)) {
    const wrap = el("div", { class: "arr" });
    const draw = () => {
      wrap.replaceChildren();
      value.forEach((item, i) => {
        const tools = el(
          "div",
          { class: "item-tools" },
          el("button", { type: "button", title: "Lên", onclick: () => i && ([value[i - 1], value[i]] = [value[i], value[i - 1]], draw()) }, "↑"),
          el("button", { type: "button", title: "Xuống", onclick: () => i < value.length - 1 && ([value[i + 1], value[i]] = [value[i], value[i + 1]], draw()) }, "↓"),
          el("button", { type: "button", title: "Xóa", onclick: () => (value.splice(i, 1), draw()) }, "✕")
        );
        wrap.append(el("div", { class: "item" }, tools, editor(item, (v) => (value[i] = v), "")));
      });
      wrap.append(el("button", { type: "button", class: "btn ghost sm", onclick: () => (value.push(value.length ? blank(value[0]) : ""), draw()) }, "+ Thêm"));
    };
    draw();
    return wrap;
  }
  if (value && typeof value === "object") {
    const fs = el("div", {});
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith("_")) continue;
      const label = LABELS[k] || k;
      if (v && typeof v === "object") fs.append(el("fieldset", {}, el("legend", {}, label), editor(v, (nv) => (value[k] = nv), k)));
      else fs.append(el("label", { class: "f" }, label, editor(v, (nv) => (value[k] = nv), k)));
    }
    return fs;
  }
  const long = String(value ?? "").length > 70 || ["welcome", "text", "savingMessage"].includes(key);
  const inp = long ? el("textarea", { rows: 3 }) : el("input", { type: "text" });
  inp.value = value ?? "";
  inp.oninput = () => set(inp.value);
  return inp;
}
async function drawSite(data) {
  siteData = data;
  $("#siteEditor").replaceChildren(editor(siteData, () => {}, ""));
}
loaders.content = async () => {
  try {
    const d = await api("/admin/site");
    drawSite(d.data || (await fetch("../data/site.json").then((r) => r.json())));
  } catch (e) {
    showMsg($("#siteMsg"), e.message, "bad");
  }
};
$("#siteSave").onclick = async () => {
  try {
    await api("/admin/site", { method: "PUT", body: { data: siteData } });
    showMsg($("#siteMsg"), "✅ Đã lưu. Trang chat cập nhật trong khoảng 1 phút.", "ok");
  } catch (e) {
    showMsg($("#siteMsg"), "⚠ " + e.message, "bad");
  }
};
$("#siteReset").onclick = async () => {
  if (!confirm("Nạp lại nội dung gốc (chưa lưu)? Bấm Lưu nội dung để áp dụng.")) return;
  drawSite(await fetch("../data/site.json", { cache: "no-store" }).then((r) => r.json()));
};

// ---------------- CÀI ĐẶT ----------------
const getPath = (o, p) => p.split(".").reduce((a, k) => a?.[k], o);
loaders.settings = async () => {
  try {
    const s = await api("/admin/settings");
    for (const f of $("#setForm").elements) {
      if (!f.name) continue;
      const v = getPath(s, f.name);
      if (f.type === "checkbox") f.checked = !!v;
      else if (f.name === "admins") f.value = (v || []).join("\n");
      else f.value = v ?? "";
    }
  } catch (e) {
    showMsg($("#setMsg"), e.message, "bad");
  }
};
$("#setSave").onclick = async () => {
  const out = { prices: {} };
  for (const f of $("#setForm").elements) {
    if (!f.name) continue;
    let v = f.type === "checkbox" ? f.checked : f.type === "number" ? Number(f.value) : f.value;
    if (f.name === "admins") v = f.value.split(/[\s,;]+/).filter(Boolean);
    if (f.name.startsWith("prices.")) out.prices[f.name.slice(7)] = v;
    else out[f.name] = v;
  }
  try {
    await api("/admin/settings", { method: "PUT", body: out });
    showMsg($("#setMsg"), "✅ Đã lưu cài đặt. Có hiệu lực trong vòng 30 giây.", "ok");
    loaders.settings();
  } catch (e) {
    showMsg($("#setMsg"), "⚠ " + e.message, "bad");
  }
};
