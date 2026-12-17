// Chatbot hỏi đáp theo tài liệu của trường – trang chat
const params = new URLSearchParams(location.search);
const API = "api";
const BOT = (params.get("bot") || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
const BQ = BOT ? `?bot=${BOT}` : "";
const HIST_KEY = "chat_hist" + (BOT ? "_" + BOT : "");
const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
};
if (params.get("embed") === "1") document.documentElement.classList.add("embedded");

const state = {
  cfg: null,
  docs: [],
  history: JSON.parse(sessionStorage.getItem(HIST_KEY) || "[]"),
  busy: false,
  ctrl: null,
  uid: localStorage.getItem("chat_uid") || (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Date.now().toString(36)),
};
localStorage.setItem("chat_uid", state.uid);
const saveHist = () => sessionStorage.setItem(HIST_KEY, JSON.stringify(state.history.slice(-30)));
const INV_KEY = "adm_invited" + (BOT ? "_" + BOT : "");

// ---------------- markdown tối giản, an toàn ----------------
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])_(.+?)_(?=[\s.,;:)]|$)/g, "$1<em>$2</em>")
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s.,;:)]|$)/g, "$1<em>$2</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|\s)(0\d{2,3}[ .]?\d{3}[ .]?\d{3})(?=[\s;,.)]|$)/g, (m, a, p) => `${a}<a href="tel:${p.replace(/\D/g, "")}">${p}</a>`);
}
function md(text) {
  const lines = text.replace(/\r/g, "").split("\n");
  let html = "";
  let list = null;
  const closeList = () => {
    if (list) html += `</${list}>`;
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (/^\|.*\|$/.test(t)) {
      closeList();
      const rows = [];
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) rows.push(lines[i++].trim());
      i--;
      const cells = (r) => r.slice(1, -1).split("|").map((c) => c.trim());
      const body = rows.filter((r) => !/^\|[\s:|-]+\|$/.test(r));
      if (!body.length) continue;
      html += '<div class="tbl"><table><thead><tr>' + cells(body[0]).map((c) => `<th>${inline(c)}</th>`).join("") + "</tr></thead><tbody>";
      for (const r of body.slice(1)) html += "<tr>" + cells(r).map((c) => `<td>${inline(c)}</td>`).join("") + "</tr>";
      html += "</tbody></table></div>";
      continue;
    }
    let m;
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) {
      closeList();
      html += "<hr>";
    } else if ((m = t.match(/^#{1,4}\s+(.*)/))) {
      closeList();
      html += `<h3>${inline(m[1])}</h3>`;
    } else if ((m = t.match(/^[-*•]\s+(.*)/))) {
      if (list !== "ul") (closeList(), (html += "<ul>"), (list = "ul"));
      html += `<li>${inline(m[1])}</li>`;
    } else if ((m = t.match(/^\d+[.)]\s+(.*)/))) {
      if (list !== "ol") (closeList(), (html += "<ol>"), (list = "ol"));
      html += `<li>${inline(m[1])}</li>`;
    } else if (!t) {
      closeList();
    } else if (/^_?\*?Nguồn:/i.test(t)) {
      closeList();
      html += `<em class="src">${inline(t.replace(/^[_*]+|[_*]+$/g, ""))}</em>`;
    } else {
      closeList();
      html += `<p>${inline(t)}</p>`;
    }
  }
  closeList();
  return html;
}

// tách phần gợi ý <<GOI_Y>> khỏi câu trả lời
function splitAnswer(raw) {
  const mk = raw.match(/<<\s*G[OỢ]I[_ ]?[YÝ]\s*>>/i);
  const i = mk ? mk.index : -1;
  if (i < 0) {
    // ẩn phần đuôi đang stream dở của dấu hiệu
    const j = raw.lastIndexOf("<<");
    return { text: j >= 0 && raw.length - j < 10 ? raw.slice(0, j) : raw, sugg: [] };
  }
  const sugg = raw
    .slice(i + mk[0].length)
    .split("|")
    .map((s) => s.replace(/[*_]/g, "").trim())
    .filter((s) => s.length > 3)
    .slice(0, 3);
  return { text: raw.slice(0, i).trimEnd(), sugg };
}

// ---------------- khung chat ----------------
const box = $("#messages");
const input = $("#input");
const sendBtn = $("#send");
const scrollDown = () => (box.scrollTop = box.scrollHeight);

function welcome() {
  const c = state.cfg;
  return el(
    "div",
    { class: "welcome", id: "welcome" },
    el("div", { class: "hello" }, "👋"),
    el("h1", {}, c.bot.name),
    el("p", {}, c.bot.welcome),
    el("div", { class: "starters" }, ...(c.site.starters || []).map((q) => el("button", { class: "starter", type: "button", onclick: () => ask(q) }, q)))
  );
}
const userMsg = (text) => el("div", { class: "msg user" }, el("div", { class: "bubble" }, text));
function botMsg() {
  const bubble = el("div", { class: "bubble" }, el("span", { class: "typing" }, el("i"), el("i"), el("i")));
  return { wrap: el("div", { class: "msg bot" }, el("div", { class: "avatar" }, "AI"), bubble), bubble };
}

function docChips(docIds) {
  return docIds
    .map((id) => state.docs.find((d) => d.id === id && d.public))
    .filter(Boolean)
    .slice(0, 3)
    .map((d) => el("a", { class: "chip doc", href: `api/doc/${d.id}`, target: "_blank", rel: "noopener" }, `📄 ${d.title}`));
}

function renderBot(bubble, raw, done, qid, docIds = []) {
  const { text, sugg } = splitAnswer(raw);
  bubble.innerHTML = md(text) || '<span class="typing"><i></i><i></i><i></i></span>';
  if (!done) return;
  const chips = [...docChips(docIds), ...sugg.map((q) => el("button", { class: "chip", type: "button", onclick: () => ask(q) }, q))];
  if (chips.length) bubble.append(el("div", { class: "chips" }, ...chips));
  if (qid) bubble.append(actionsBar(qid));
}

function actionsBar(qid) {
  const bar = el("div", { class: "msg-actions" });
  const vote = (v, btn) => {
    bar.querySelectorAll(".vote").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    const sendFb = (comment = "") =>
      fetch(`${API}/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ qid, v, comment, uid: state.uid }) }).catch(() => {});
    sendFb();
    bar.querySelector(".thanks")?.remove();
    bar.parentElement.querySelector(".fb-form")?.remove();
    bar.append(el("span", { class: "thanks" }, "Cảm ơn bạn!"));
    if (v === -1) {
      const inp = el("input", { type: "text", maxlength: "500", placeholder: "Câu trả lời chưa tốt ở điểm nào? (không bắt buộc)" });
      const form = el("form", { class: "fb-form" }, inp, el("button", { type: "submit", class: "chip" }, "Gửi góp ý"));
      form.onsubmit = (e) => {
        e.preventDefault();
        sendFb(inp.value.trim());
        form.replaceWith(el("p", { class: "muted small" }, "Đã ghi nhận góp ý."));
      };
      bar.after(form);
      inp.focus();
    }
  };
  const up = el("button", { class: "vote", type: "button", title: "Hữu ích", "aria-label": "Hữu ích" }, "👍");
  const down = el("button", { class: "vote", type: "button", title: "Chưa tốt", "aria-label": "Chưa tốt" }, "👎");
  up.onclick = () => vote(1, up);
  down.onclick = () => vote(-1, down);
  bar.append(up, down);
  if (state.cfg.leadForm) bar.append(el("button", { class: "lead-btn", type: "button", onclick: () => openLead(qid) }, "✉ Cần hỗ trợ thêm? Để lại thông tin"));
  return bar;
}

function setBusy(b) {
  state.busy = b;
  sendBtn.classList.toggle("stop", b);
  sendBtn.setAttribute("aria-label", b ? "Dừng" : "Gửi");
  sendBtn.innerHTML = b
    ? '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 20l18-8L3 4v6l12 2-12 2z" fill="currentColor"/></svg>';
}

async function ask(q) {
  q = (q || "").trim();
  if (!q || state.busy) return;
  switchTab("chat");
  $("#welcome")?.remove();
  box.append(userMsg(q));
  const { wrap, bubble } = botMsg();
  box.append(wrap);
  scrollDown();
  input.value = "";
  autosize();
  state.history.push({ role: "user", content: q });
  setBusy(true);
  state.ctrl = new AbortController();
  let raw = "";
  let qid = null;
  let docs = [];
  let saving = null;
  let invite = null;
  try {
    const r = await fetch(`${API}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: state.history.slice(-10), uid: state.uid, bot: BOT, invited: !!sessionStorage.getItem(INV_KEY), page: document.referrer || location.href }),
      signal: state.ctrl.signal,
    });
    if (!r.ok || !r.body) {
      const e = await r.json().catch(() => ({}));
      throw new Error(e.error || "Không kết nối được máy chủ.");
    }
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let ev = "message";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        if (line.startsWith("event:")) ev = line.slice(6).trim();
        else if (line.startsWith("data:")) {
          const d = JSON.parse(line.slice(5));
          if (ev === "delta") {
            raw += d.t;
            renderBot(bubble, raw, false);
            if (box.scrollHeight - box.scrollTop - box.clientHeight < 160) scrollDown();
          } else if (ev === "meta") docs = d.docs || [];
          else if (ev === "done") qid = d.qid;
          else if (ev === "saving") saving = d.message;
          else if (ev === "invite") invite = d;
          else if (ev === "error") throw new Error(d.error);
        }
      }
    }
    if (saving) {
      setSaving(true, saving);
      bubble.innerHTML = `<p>${esc(saving)}</p>`;
      state.history.pop();
      return saveHist();
    }
    if (!raw.trim()) throw new Error("Chưa nhận được câu trả lời, vui lòng hỏi lại.");
    renderBot(bubble, raw, true, qid, docs);
    state.history.push({ role: "assistant", content: splitAnswer(raw).text });
    if (invite && state.cfg.admissions && !sessionStorage.getItem(INV_KEY)) {
      sessionStorage.setItem(INV_KEY, "1");
      wrap.after(inviteCard(invite.majors || []));
    }
    saveHist();
    setTimeout(loadRecent, 1500);
  } catch (e) {
    if (e.name === "AbortError") {
      if (raw) {
        renderBot(bubble, raw, true);
        state.history.push({ role: "assistant", content: splitAnswer(raw).text });
      } else {
        bubble.innerHTML = '<p class="muted">Đã dừng.</p>';
        state.history.pop();
      }
    } else {
      bubble.innerHTML = `<p>${esc(e.message)}</p>`;
      state.history.pop();
    }
    saveHist();
  } finally {
    setBusy(false);
    state.ctrl = null;
    scrollDown();
  }
}

// ---------------- tuyển sinh: lời mời + phiếu đăng ký trong khung chat ----------------
function inviteCard(majors) {
  return el(
    "div",
    { class: "msg bot" },
    el("div", { class: "avatar" }, "AI"),
    el("div", { class: "bubble invite" }, el("p", {}, "🎓 Bạn muốn được cán bộ tuyển sinh tư vấn trực tiếp? Để lại thông tin, Nhà trường sẽ liên hệ với bạn."), el("button", { class: "btn primary", type: "button", onclick: () => openAdmission(majors) }, "📝 Đăng ký tư vấn / xét tuyển"))
  );
}
let admForm = null;
async function openAdmission(preset = []) {
  switchTab("chat");
  $("#welcome")?.remove();
  const open = box.querySelector(".adm-card form");
  const reveal = (n) => box.scrollTo({ top: box.scrollTop + n.getBoundingClientRect().top - box.getBoundingClientRect().top - 8, behavior: "smooth" }); // chỉ cuộn khung chat, không cuộn cả trang
  if (open) return reveal(open);
  try {
    admForm = admForm || (await (await fetch(`${API}/admissions/form${BQ}`)).json());
  } catch {
    admForm = null;
  }
  if (!admForm || admForm.error) return alert(admForm?.error || "Không tải được phiếu đăng ký.");
  const F = admForm;
  const f = el("form", { class: "adm-form", novalidate: "" });
  const field = (key, label, input, req) => (F.fields[key] && !F.fields[key].on ? null : el("label", { class: "f-" + key }, label + (req || F.fields[key]?.required ? " *" : ""), input));
  const inp = (name, attrs = {}) => el("input", { name, ...attrs });
  const select = (name, opts, ph) => {
    const s = el("select", { name }, el("option", { value: "" }, ph));
    for (const o of opts) s.append(Object.assign(el("option", { value: o }), { textContent: o }));
    return s;
  };
  // ngành quan tâm (chọn tối đa 3)
  let majorBox;
  if (F.majors.length) {
    majorBox = el("div", { class: "majors" });
    const boxes = F.majors.map((m) => {
      const c = el("input", { type: "checkbox", name: "majors", value: m.code });
      c.checked = preset.includes(m.code);
      majorBox.append(el("label", {}, c, " " + m.name));
      return c;
    });
    const limit = () => {
      const n = boxes.filter((b) => b.checked).length;
      boxes.forEach((b) => (b.disabled = !b.checked && n >= 3));
    };
    boxes.forEach((b) => (b.onchange = limit));
    limit();
  } else majorBox = inp("majors", { maxlength: "120", placeholder: "vd. Quản trị kinh doanh" });
  f.append(
    el("h3", {}, F.title),
    el("p", { class: "muted small" }, F.intro),
    el(
      "div",
      { class: "adm-grid" },
      field("name", "Họ và tên", inp("name", { maxlength: "100", autocomplete: "name" }), true),
      field("phone", "Số điện thoại", inp("phone", { maxlength: "20", inputmode: "tel", autocomplete: "tel" }), true),
      field("dob", "Ngày sinh", inp("dob", { type: "date", max: new Date().toISOString().slice(0, 10) })),
      field("email", "Email", inp("email", { type: "email", maxlength: "120", autocomplete: "email" })),
      field("province", "Tỉnh/thành", select("province", F.provinces, "– Chọn –")),
      field("school", "Trường THPT", inp("school", { maxlength: "150" })),
      field("gradYear", "Năm tốt nghiệp THPT", inp("gradYear", { inputmode: "numeric", maxlength: "4", placeholder: String(new Date().getFullYear() + (new Date().getMonth() > 7 ? 1 : 0)) })),
      field("method", "Phương thức xét tuyển", select("method", F.methods, "– Chọn –")),
      field("combo", "Tổ hợp xét tuyển", inp("combo", { maxlength: "30", placeholder: "vd. A00, D01" })),
      field("score", "Điểm dự kiến", inp("score", { maxlength: "6", inputmode: "decimal", placeholder: "vd. 24,5" }))
    ),
    el("div", { class: "f-majors" }, el("span", { class: "lbl" }, "Ngành quan tâm * " + (F.majors.length ? "(chọn tối đa 3)" : "")), majorBox),
    F.fields.note?.on ? el("label", { class: "f-note" }, "Câu hỏi / ghi chú thêm", el("textarea", { name: "note", rows: "2", maxlength: "1000" })) : null,
    el("input", { name: "website", tabindex: "-1", autocomplete: "off", class: "hp", "aria-hidden": "true" }),
    el("label", { class: "consent" }, el("input", { type: "checkbox", name: "consent" }), el("span", {}, F.consent)),
    el("p", { class: "adm-msg small", role: "alert" }),
    el("div", { class: "adm-actions" }, el("button", { class: "btn ghost", type: "button", onclick: () => card.remove() }, "Đóng"), el("button", { class: "btn primary", type: "submit" }, "Gửi đăng ký"))
  );
  const card = el("div", { class: "msg bot adm-card" }, el("div", { class: "avatar" }, "AI"), el("div", { class: "bubble" }, f));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(f);
    const data = Object.fromEntries(fd);
    data.majors = F.majors.length ? fd.getAll("majors") : [String(data.majors || "").trim()].filter(Boolean);
    data.consent = !!fd.get("consent");
    Object.assign(data, { bot: BOT, uid: state.uid, page: document.referrer || location.href });
    const m = f.querySelector(".adm-msg");
    const btn = f.querySelector("button[type=submit]");
    btn.disabled = true;
    m.textContent = "Đang gửi…";
    try {
      const r = await fetch(`${API}/admissions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Gửi chưa được, vui lòng thử lại.");
      sessionStorage.setItem(INV_KEY, "1");
      f.replaceWith(el("div", { class: "adm-done" }, el("p", {}, "✅ " + (d.thanks || "Đã nhận thông tin đăng ký."))));
    } catch (err) {
      m.textContent = "⚠ " + err.message;
      btn.disabled = false;
    }
  };
  box.append(card);
  reveal(card);
  f.querySelector("input[name=name]")?.focus({ preventScroll: true });
}

function autosize() {
  input.style.height = "auto";
  input.style.height = Math.min(input.scrollHeight, 160) + "px";
}
input.addEventListener("input", autosize);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    ask(input.value);
  }
});
$("#composer").addEventListener("submit", (e) => {
  e.preventDefault();
  if (state.busy) state.ctrl?.abort();
  else ask(input.value);
});

function switchTab(tab) {
  $("#app").dataset.tab = tab;
  document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
}
document.querySelectorAll(".tabbar button").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

// ---------------- cột bên ----------------
const qbtn = (q) => el("li", {}, el("button", { class: "qbtn", type: "button", onclick: () => ask(q) }, q));

function renderFaq() {
  const wrap = $("#faq");
  wrap.replaceChildren();
  (state.cfg.site.faq || []).forEach((g, i) =>
    wrap.append(el("details", i === 0 ? { open: "" } : {}, el("summary", {}, g.group), el("ul", { class: "qlist" }, ...(g.items || []).map(qbtn))))
  );
}

async function loadRecent() {
  try {
    const { items } = await (await fetch(`${API}/recent${BQ}`)).json();
    const ul = $("#recent");
    ul.replaceChildren();
    if (!items.length) ul.append(el("li", { class: "muted" }, "Chưa có câu hỏi nào."));
    for (const it of items) ul.append(qbtn(it.q));
  } catch {
    $("#recent").innerHTML = '<li class="muted">Chưa tải được.</li>';
  }
}

function renderSide() {
  const s = state.cfg.site;
  const n = $("#notices");
  n.replaceChildren();
  for (const x of s.notices || []) {
    if (!x.title) continue;
    n.append(el("div", { class: "notice", role: "button", tabindex: "0", onclick: () => x.ask && ask(x.ask) }, x.tag ? el("span", { class: "tag" }, x.tag) : null, el("h4", {}, x.title), x.text ? el("p", {}, x.text) : null));
  }
  $("#noticeCard").hidden = !n.children.length;

  const ul = $("#docs");
  ul.replaceChildren();
  let cat = null;
  for (const d of state.docs) {
    if (d.category !== cat) {
      cat = d.category;
      if (cat) ul.append(el("li", { class: "cat" }, cat));
    }
    ul.append(el("li", {}, d.public ? el("a", { href: `api/doc/${d.id}`, target: "_blank", rel: "noopener", title: "Mở tài liệu" }, "📄 " + d.title) : el("span", { class: "d" }, "📄 " + d.title)));
  }
  $("#docCard").hidden = !state.docs.length;

  const o = state.cfg.org;
  $("#contactTitle").textContent = (s.contactTitle || "Liên hệ").trim();
  const c = $("#contacts");
  c.replaceChildren();
  for (const x of s.contacts || []) if (x.name) c.append(el("li", {}, `${x.name}: `, x.phone ? el("a", { href: "tel:" + String(x.phone).replace(/\s/g, "") }, x.phone) : ""));
  if (o.hotline) c.append(el("li", {}, "Điện thoại: ", el("a", { href: "tel:" + o.hotline.replace(/\s/g, "") }, o.hotline)));
  if (o.email) c.append(el("li", {}, "Email: ", el("a", { href: "mailto:" + o.email }, o.email)));
  if (o.website) c.append(el("li", {}, "Website: ", el("a", { href: o.website, target: "_blank", rel: "noopener" }, o.website.replace(/^https?:\/\//, ""))));
  if (o.address) c.append(el("li", { class: "muted" }, o.address));
}

// ---------------- chọn chatbot (bản Advanced, nhiều chatbot) ----------------
const BOT_SHOW = 10; // số chatbot hiện sẵn; còn lại nằm trong danh sách "+ N chatbot khác"
function botUrl(slug) {
  const u = new URL(location.href);
  if (slug === "main") u.searchParams.delete("bot");
  else u.searchParams.set("bot", slug);
  u.searchParams.delete("q");
  return u.toString();
}
function botItem(b, cur) {
  const on = b.slug === cur;
  return el(
    "li",
    {},
    el(
      "a",
      { class: "bot-item" + (on ? " on" : ""), href: botUrl(b.slug), title: b.tagline || b.name, ...(on ? { "aria-current": "page" } : {}) },
      el("span", { class: "dot", style: `background:${/^#[0-9a-f]{6}$/i.test(b.color) ? b.color : "var(--navy)"}` }),
      el("span", { class: "bt" }, el("b", {}, b.name), b.tagline ? el("small", {}, b.tagline) : null),
      on ? el("span", { class: "now" }, "đang xem") : null
    )
  );
}
function renderBotList(bots, cur, title) {
  $("#botTitle").textContent = title;
  const ul = $("#botList");
  // chatbot đang xem luôn nằm trong phần hiện sẵn
  let shown = bots.slice(0, BOT_SHOW);
  if (bots.length > BOT_SHOW && !shown.some((b) => b.slug === cur)) shown = [...bots.slice(0, BOT_SHOW - 1), bots.find((b) => b.slug === cur)].filter(Boolean);
  const rest = bots.filter((b) => !shown.includes(b));
  ul.replaceChildren(...shown.map((b) => botItem(b, cur)));
  if (rest.length) {
    const list = el("ul", { class: "botlist" }, ...rest.map((b) => botItem(b, cur)));
    const pop = el("div", { class: "bot-pop", hidden: true });
    if (bots.length > 20) {
      const q = el("input", { type: "search", placeholder: "Tìm chatbot…", "aria-label": "Tìm chatbot" });
      const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
      q.oninput = () => {
        const k = norm(q.value.trim());
        [...list.children].forEach((li, i) => (li.hidden = !!k && !norm(rest[i].name + " " + rest[i].tagline).includes(k)));
      };
      pop.append(q);
    }
    pop.append(list);
    const btn = el("button", { type: "button", class: "bot-more", "aria-expanded": "false" }, `+ ${rest.length} chatbot khác ▾`);
    const wrap = el("li", { class: "bot-more-wrap" }, btn, pop);
    const hover = matchMedia("(hover: hover)").matches;
    const show = (v) => {
      pop.hidden = !v;
      btn.setAttribute("aria-expanded", String(v));
      if (v && hover) pop.querySelector("input")?.focus({ preventScroll: true }); // điện thoại: không bật bàn phím
    };
    if (hover) {
      wrap.onmouseenter = () => show(true);
      wrap.onmouseleave = () => show(false);
    }
    btn.onclick = () => show(pop.hidden);
    document.addEventListener("click", (e) => !wrap.contains(e.target) && show(false));
    document.addEventListener("keydown", (e) => e.key === "Escape" && show(false));
    ul.append(wrap);
  }
  $("#botCard").hidden = false;
}

// ---------------- để lại thông tin ----------------
function openLead(qid) {
  const f = $("#leadForm");
  f.reset();
  f.dataset.qid = qid || "";
  $("#leadMsg").textContent = "";
  $("#leadDialog").showModal();
}
$("#leadForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (e.submitter?.value === "cancel") return $("#leadDialog").close();
  const f = e.target;
  const data = { ...Object.fromEntries(new FormData(f)), qid: f.dataset.qid, uid: state.uid, bot: BOT, page: document.referrer || location.href };
  const msg = $("#leadMsg");
  msg.textContent = "Đang gửi…";
  try {
    const r = await fetch(`${API}/lead`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Chưa gửi được");
    msg.textContent = "✅ Đã gửi. Nhà trường sẽ liên hệ bạn sớm.";
    setTimeout(() => $("#leadDialog").close(), 2000);
  } catch (err) {
    msg.textContent = "⚠ " + err.message;
  }
});
$("#btnContact").onclick = () => openLead(null);

function setSaving(on, message) {
  const b = $("#savingBanner");
  b.hidden = !on;
  if (on) b.textContent = message;
}

// ---------------- khởi động ----------------
async function init() {
  const cfg = await (await fetch(`${API}/public-config${BQ}`)).json();
  state.cfg = cfg;
  const o = cfg.org;
  document.title = `${cfg.bot.name} – ${o.shortName || o.name}`;
  document.documentElement.style.setProperty("--navy", o.color || "#1F3864");
  document.documentElement.style.setProperty("--navy-2", o.color || "#2b4a80");
  $("#orgName").textContent = o.shortName || o.name;
  $("#botTagline").textContent = cfg.bot.name + (cfg.bot.tagline ? " · " + cfg.bot.tagline : "");
  $("#logoBox").textContent = o.logoText || (o.shortName || o.name).split(/\s+/).filter((w) => /^[A-ZĐ]/.test(w)).map((w) => w[0]).join("").slice(-4) || "AI";
  if (o.website) $("#brandLink").href = o.website;
  if (o.hotline) Object.assign($("#hotline"), { hidden: false, href: "tel:" + o.hotline.replace(/\s/g, ""), textContent: "☎ " + o.hotline });
  $("#btnContact").hidden = !cfg.leadForm;
  if (cfg.admissions) {
    const b = el("button", { class: "btn primary adm-btn", type: "button", onclick: () => openAdmission([]), "aria-label": "Đăng ký xét tuyển" }, "🎓 Đăng ký", el("span", { class: "hide-sm" }, " xét tuyển"));
    $(".top-actions").append(b);
    $("#btnContact").classList.replace("primary", "ghost");
  }
  // nhiều chatbot: cho người hỏi chuyển sang chatbot của phòng/khoa khác
  if (cfg.bots?.length > 1) {
    const title = (cfg.site.botsTitle || "Chọn chatbot tư vấn").trim();
    const sel = el("select", { id: "botSwitch", "aria-label": title });
    for (const b of cfg.bots) sel.append(Object.assign(el("option", { value: b.slug }), { textContent: b.name, selected: b.slug === cfg.bot.slug }));
    sel.onchange = () => (location.href = botUrl(sel.value));
    $(".top-actions").prepend(
      el("label", { class: "bot-pick" }, el("span", { class: "bot-lbl hide-sm" }, title + ":"), el("span", { class: "bot-lbl show-sm" }, "Chọn chatbot:"), sel)
    );
    renderBotList(cfg.bots, cfg.bot.slug, title);
  }
  setSaving(cfg.saving, cfg.savingMessage);
  try {
    state.docs = (await (await fetch(`${API}/documents${BQ}`)).json()).items || [];
  } catch {}
  renderFaq();
  renderSide();
  if (cfg.needsSetup || !cfg.aiReady) {
    box.append(el("div", { class: "setup-note" }, cfg.needsSetup ? "Chatbot chưa được cài đặt. " : "Chatbot chưa được cấu hình nguồn AI. ", el("a", { href: "admin/" }, "Vào trang quản trị để cài đặt →")));
  }
  if (state.history.length) {
    for (const m of state.history) {
      if (m.role === "user") box.append(userMsg(m.content));
      else {
        const { wrap, bubble } = botMsg();
        renderBot(bubble, m.content, true);
        box.append(wrap);
      }
    }
    scrollDown();
  } else box.append(welcome());
  const q = params.get("q");
  if (q) ask(q);
  loadRecent();
  setInterval(loadRecent, 60_000);
  trackVisit();
  setInterval(loadCounter, 60_000);
}

// Bộ đếm "Hôm nay: … lượt truy cập · … câu hỏi" (không lưu tên, IP)
function showCounter(c) {
  const n = $("#counter");
  if (!c || c.hidden || c.views == null) return (n.hidden = true);
  const f = (x) => new Intl.NumberFormat("vi-VN").format(x || 0);
  n.textContent = `Hôm nay: ${f(c.views)} lượt truy cập · ${f(c.questions)} câu hỏi`;
  n.hidden = false;
}
async function loadCounter() {
  try {
    showCounter(await (await fetch(`${API}/counter`)).json());
  } catch {}
}
async function trackVisit() {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  let first = true;
  try {
    first = localStorage.getItem("aiedu_vday") !== today;
    localStorage.setItem("aiedu_vday", today);
  } catch {}
  let src = "direct";
  if (params.get("embed") === "1") src = "widget";
  else {
    try {
      if (document.referrer && new URL(document.referrer).host !== location.host) src = "other";
    } catch {}
  }
  try {
    const r = await fetch(`${API}/visit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ first, src }) });
    showCounter(await r.json());
  } catch {}
}
init();
