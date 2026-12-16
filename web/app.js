// AIEDU365 – trang chat tư vấn khóa tập huấn
const params = new URLSearchParams(location.search);
// Gọi thẳng Cloud Run để chữ hiện dần (Firebase Hosting gom cả câu trả lời rồi mới gửi)
const CLOUD_RUN = "https://aiedu365-chat-62532597655.asia-southeast1.run.app";
const API = (params.get("api") || (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "" : CLOUD_RUN)).replace(/\/$/, "") + "/api";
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
  site: null,
  courses: [],
  history: JSON.parse(sessionStorage.getItem("aiedu_hist") || "[]"),
  sessionId: sessionStorage.getItem("aiedu_sid") || Math.random().toString(36).slice(2, 12),
  busy: false,
  ctrl: null,
  status: { saving: false, leadForm: true },
  uid: localStorage.getItem("aiedu_uid") || (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Date.now().toString(36)),
};
sessionStorage.setItem("aiedu_sid", state.sessionId);
localStorage.setItem("aiedu_uid", state.uid);

/** Link PDF thư mời của một khóa (đã tải lên qua admin → API, hoặc file tĩnh). */
function letterUrl(c) {
  if (!c) return null;
  if (String(c.letter || "").startsWith("api:")) return `${API}/letter/${c.code}.pdf`;
  return c.status === "upcoming" ? `letters/${c.code}.pdf` : null;
}
const saveHist = () => sessionStorage.setItem("aiedu_hist", JSON.stringify(state.history.slice(-30)));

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
    if ((m = t.match(/^#{1,4}\s+(.*)/))) {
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
  const i = raw.indexOf("<<GOI_Y>>");
  if (i < 0) {
    // ẩn phần đuôi đang stream dở của dấu hiệu
    const j = raw.lastIndexOf("<<");
    return { text: j >= 0 && raw.length - j < 10 ? raw.slice(0, j) : raw, sugg: [] };
  }
  const sugg = raw
    .slice(i + 9)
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

function scrollDown() {
  box.scrollTop = box.scrollHeight;
}

function welcome() {
  const s = state.site;
  return el(
    "div",
    { class: "welcome", id: "welcome" },
    el("div", { class: "hello" }, "👋"),
    el("h1", {}, "Hỏi đáp về các khóa tập huấn AI"),
    el("p", {}, s.welcome),
    el("div", { class: "starters" }, ...s.starters.map((q) => el("button", { class: "starter", type: "button", onclick: () => ask(q) }, q)))
  );
}

function userMsg(text) {
  return el("div", { class: "msg user" }, el("div", { class: "bubble" }, text));
}

function botMsg() {
  const bubble = el("div", { class: "bubble" }, el("span", { class: "typing" }, el("i"), el("i"), el("i")));
  const wrap = el("div", { class: "msg bot" }, el("div", { class: "avatar" }, "AI"), bubble);
  return { wrap, bubble };
}

function letterChips(text) {
  const codes = [...new Set((text.match(/\b(?:K|Khóa |khóa )(\d{2})\b/g) || []).map((m) => "K" + m.slice(-2)))];
  return state.courses
    .filter((c) => codes.includes(c.code) && letterUrl(c))
    .map((c) => el("a", { class: "chip doc", href: letterUrl(c), target: "_blank", rel: "noopener" }, `📄 Tải thư mời ${c.code}`));
}

function renderBot(bubble, raw, done, qid) {
  const { text, sugg } = splitAnswer(raw);
  bubble.innerHTML = md(text) || '<span class="typing"><i></i><i></i><i></i></span>';
  if (done) {
    const chips = [...letterChips(text), ...sugg.map((q) => el("button", { class: "chip", type: "button", onclick: () => ask(q) }, q))];
    if (chips.length) bubble.append(el("div", { class: "chips" }, ...chips));
    if (qid) bubble.append(actionsBar(qid, text));
  }
}

// 👍 / 👎 + để lại thông tin
function actionsBar(qid, text) {
  const bar = el("div", { class: "msg-actions" });
  const vote = async (v, btn) => {
    bar.querySelectorAll(".vote").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    const send = (comment = "") =>
      fetch(`${API}/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ qid, v, comment, uid: state.uid }) }).catch(() => {});
    send();
    bar.querySelector(".thanks")?.remove();
    bar.parentElement.querySelector(".fb-form")?.remove();
    bar.append(el("span", { class: "thanks" }, "Cảm ơn Quý Thầy/Cô!"));
    if (v === -1) {
      const inp = el("input", { type: "text", maxlength: "500", placeholder: "Câu trả lời chưa tốt ở điểm nào? (không bắt buộc)" });
      const form = el("form", { class: "fb-form" }, inp, el("button", { type: "submit", class: "chip" }, "Gửi góp ý"));
      form.onsubmit = (e) => {
        e.preventDefault();
        send(inp.value.trim());
        form.replaceWith(el("p", { class: "muted small" }, "Đã ghi nhận góp ý."));
      };
      bar.after(form);
      inp.focus();
    }
  };
  const up = el("button", { class: "vote", type: "button", title: "Câu trả lời hữu ích", "aria-label": "Hữu ích" }, "👍");
  const down = el("button", { class: "vote", type: "button", title: "Câu trả lời chưa tốt", "aria-label": "Chưa tốt" }, "👎");
  up.onclick = () => vote(1, up);
  down.onclick = () => vote(-1, down);
  bar.append(up, down);
  if (state.status.leadForm)
    bar.append(el("button", { class: "lead-btn", type: "button", onclick: () => openLead(qid, text) }, "✉ Để lại thông tin để được tư vấn"));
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
  try {
    const r = await fetch(`${API}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: state.history.slice(-10), sessionId: state.sessionId, uid: state.uid, page: document.referrer || location.href }),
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
    let qid = null;
    let saving = null;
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
          } else if (ev === "done") qid = d.qid;
          else if (ev === "saving") saving = d.message;
          else if (ev === "error") throw new Error(d.error);
        }
      }
    }
    if (saving) {
      setSaving(true, saving);
      bubble.innerHTML = `<p>${esc(saving)}</p>`;
      const faq = state.site.faq.flatMap((g) => g.items).slice(0, 4);
      bubble.append(el("div", { class: "chips" }, ...faq.map((x) => el("button", { class: "chip", type: "button", onclick: () => switchTab("left") }, x))));
      state.history.pop();
      saveHist();
      return;
    }
    if (!raw.trim()) throw new Error("Chưa nhận được câu trả lời, Quý Thầy/Cô vui lòng hỏi lại.");
    renderBot(bubble, raw, true, qid);
    state.history.push({ role: "assistant", content: splitAnswer(raw).text });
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
      bubble.innerHTML = `<p>${esc(e.message)}</p><p class="muted">Hotline: <a href="tel:0944455086">0944 455 086</a> · <a href="mailto:aiedu247@gmail.com">aiedu247@gmail.com</a></p>`;
      state.history.pop();
    }
    saveHist();
  } finally {
    setBusy(false);
    state.ctrl = null;
    scrollDown();
  }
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
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-ask]");
  if (a) {
    e.preventDefault();
    ask(a.dataset.ask);
  }
});

// ---------------- tab cho điện thoại ----------------
function switchTab(tab) {
  $("#app").dataset.tab = tab;
  document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
}
document.querySelectorAll(".tabbar button").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));

// ---------------- cột bên ----------------
const qbtn = (q, codes = []) =>
  el("li", {}, el("button", { class: "qbtn", type: "button", onclick: () => ask(q) }, q, codes.length ? el("span", { class: "codes" }, codes.join(", ")) : null));

function renderFaq() {
  const wrap = $("#faq");
  state.site.faq.forEach((g, i) => {
    const d = el("details", i === 0 ? { open: "" } : {}, el("summary", {}, g.group), el("ul", { class: "qlist" }, ...g.items.map((q) => qbtn(q))));
    wrap.append(d);
  });
}

async function loadRecent() {
  try {
    const r = await fetch(`${API}/recent`);
    const { items } = await r.json();
    const ul = $("#recent");
    ul.innerHTML = "";
    if (!items.length) ul.append(el("li", { class: "muted" }, "Chưa có câu hỏi nào. Quý Thầy/Cô hãy là người đầu tiên!"));
    for (const it of items) ul.append(qbtn(it.q, it.codes));
  } catch {
    $("#recent").innerHTML = '<li class="muted">Chưa tải được.</li>';
  }
}

function daysLeft(iso) {
  const end = new Date(iso + "T23:59:59+07:00");
  return Math.ceil((end - Date.now()) / 86400000);
}

function renderPromos() {
  const wrap = $("#promos");
  for (const p of state.site.promos) {
    if (p.deadline && daysLeft(p.deadline) < 0) continue;
    const n = p.deadline ? daysLeft(p.deadline) : null;
    wrap.append(
      el(
        "div",
        { class: "promo", role: "button", tabindex: "0", onclick: () => ask(p.ask), onkeydown: (e) => e.key === "Enter" && ask(p.ask) },
        el("span", { class: "tag" }, p.tag),
        el("h4", {}, p.title),
        el("p", {}, p.text),
        n != null ? el("div", { class: "countdown" }, n === 0 ? "⏳ Hết hạn hôm nay" : `⏳ Còn ${n} ngày`) : null
      )
    );
  }
  $("#promoNote").textContent = state.site.promoNote || "";
}

function renderSchedule() {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const list = state.courses.filter((c) => c.status === "upcoming" && c.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  const ul = $("#schedule");
  if (!list.length) ul.append(el("li", { class: "muted" }, "Lịch khóa mới sẽ được cập nhật."));
  for (const c of list) {
    const [y, m, d] = c.start.split("-");
    const d2 = c.end.split("-")[2];
    const day = d === d2 ? d : `${d}–${d2}`;
    ul.append(
      el(
        "li",
        { class: "sched", onclick: (e) => !e.target.closest("a") && ask(`Giới thiệu Khóa ${c.code.slice(1)}: nội dung, lịch học, học phí?`) },
        el("div", { class: "date" }, el("b", {}, day), el("span", {}, `Th${m}/${y.slice(2)}`)),
        el(
          "div",
          { class: "info" },
          el("b", {}, c.code + " · "),
          el("span", {}, c.short),
          el("div", {}, el("small", {}, `${c.fee}${c.deadline ? " · hạn ĐK " + c.deadline : ""}`)),
          letterUrl(c) ? el("a", { class: "dl", href: letterUrl(c), target: "_blank", rel: "noopener" }, "📄 Thư mời PDF") : null
        )
      )
    );
  }
}

function renderResults() {
  const r = state.site.results;
  $("#stats").append(...r.stats.map((s) => el("div", { class: "stat" }, el("b", {}, s.num), el("span", {}, s.label))));
  $("#highlights").append(
    ...r.highlights.map((h) => el("div", { class: "hl", role: "button", tabindex: "0", onclick: () => ask(h.ask) }, el("b", {}, h.title), el("p", {}, h.text)))
  );
  const names = [...r.schools, ...r.schools]; // lặp 2 lần cho hiệu ứng chạy vòng
  $("#schools").append(...names.map((n) => el("span", {}, n)));
}

function renderContacts() {
  const ul = $("#contacts");
  for (const c of state.site.contacts) ul.append(el("li", {}, `${c.name}: `, el("a", { href: `tel:${c.phone}` }, c.display)));
  ul.append(el("li", {}, "Email: ", el("a", { href: `mailto:${state.site.email}` }, state.site.email)));
  ul.append(el("li", { class: "muted" }, "Địa điểm: " + state.site.venue));
}

function setupRegister() {
  const dlg = $("#regDialog");
  $("#regMail").href = `mailto:${state.site.email}?subject=${encodeURIComponent("Đăng ký tham dự khóa tập huấn AIEDU365")}`;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const list = state.courses.filter((c) => c.status === "upcoming" && c.end >= today).sort((a, b) => a.start.localeCompare(b.start));
  $("#regCourses").append(
    ...list.map((c) =>
      el("a", { href: letterUrl(c) || "#", target: "_blank", rel: "noopener" }, el("span", {}, `📄 ${c.code} – ${c.short}`), el("small", {}, c.time))
    )
  );
  $("#btnRegister").addEventListener("click", () => (dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "")));
  $("#regLead").addEventListener("click", () => {
    dlg.close();
    openLead(null, "");
  });
}

// ---------------- để lại thông tin (lead) ----------------
function openLead(qid, answerText) {
  const dlg = $("#leadDialog");
  const form = $("#leadForm");
  form.reset();
  $("#leadMsg").textContent = "";
  form.dataset.qid = qid || "";
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const mentioned = new Set((answerText.match(/\bK\d{2}\b/g) || []).concat((answerText.match(/Khóa (\d{2})/g) || []).map((m) => "K" + m.slice(-2))));
  const box = $("#leadCourses");
  box.innerHTML = "";
  for (const c of state.courses.filter((c) => c.status === "upcoming" && (!c.end || c.end >= today)))
    box.append(el("label", {}, el("input", Object.assign({ type: "checkbox", value: c.code }, mentioned.has(c.code) ? { checked: "" } : {})), ` ${c.code} – ${c.short}`));
  dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
}

$("#leadForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target;
  if (e.submitter?.value === "cancel") return $("#leadDialog").close();
  const data = Object.fromEntries(new FormData(f));
  data.courses = [...f.querySelectorAll("#leadCourses input:checked")].map((i) => i.value);
  data.qid = f.dataset.qid;
  data.uid = state.uid;
  data.page = document.referrer || location.href;
  const msg = $("#leadMsg");
  msg.textContent = "Đang gửi…";
  try {
    const r = await fetch(`${API}/lead`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Chưa gửi được");
    msg.textContent = "✅ Đã gửi. Ban tổ chức sẽ liên hệ Quý Thầy/Cô sớm. Trân trọng cảm ơn!";
    setTimeout(() => $("#leadDialog").close(), 2200);
  } catch (err) {
    msg.textContent = "⚠ " + err.message;
  }
});

function setSaving(on, message) {
  const b = $("#savingBanner");
  b.hidden = !on;
  if (on) b.textContent = message;
}

// ---------------- khởi động ----------------
async function init() {
  const getJson = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const [siteApi, coursesApi, status] = await Promise.all([getJson(`${API}/site`), getJson(`${API}/courses`), getJson(`${API}/status`)]);
  state.site = siteApi?.data || (await getJson("data/site.json"));
  state.courses = coursesApi?.courses?.length ? coursesApi.courses : await getJson("data/courses.json");
  if (status) {
    state.status = status;
    setSaving(status.saving, status.message);
  }
  renderFaq();
  renderPromos();
  renderSchedule();
  renderResults();
  renderContacts();
  setupRegister();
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
}
init();
