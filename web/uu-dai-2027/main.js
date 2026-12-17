// Trang Ưu đãi đặc biệt 2027: đếm ngược, giải pháp chuyển giao theo khóa, lịch khai giảng, phiếu đăng ký.
const API = "../api";
const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) n.append(k);
  return n;
};

// ---------- đếm ngược đến hết ngày 10/01/2027 (giờ Việt Nam) ----------
const DEADLINE = new Date("2027-01-10T23:59:59+07:00").getTime();
function tick() {
  const ms = DEADLINE - Date.now();
  if (ms <= 0) {
    $("#countdown").innerHTML = '<span class="cd-label">Đã hết hạn ưu đãi 20 trường đăng ký đầu tiên. Quý Trường vui lòng liên hệ Ban Tổ chức để biết các ưu đãi còn áp dụng.</span>';
    return;
  }
  $("#cdD").textContent = Math.floor(ms / 864e5);
  $("#cdH").textContent = Math.floor((ms % 864e5) / 36e5);
  $("#cdM").textContent = Math.floor((ms % 36e5) / 6e4);
  setTimeout(tick, 30_000);
}
tick();

// ---------- giải pháp chuyển giao theo khóa (tóm tắt từ thư mời) ----------
const SOLUTIONS = [
  { code: "K51", name: "Đổi mới PPDH, kiểm tra và thi ứng dụng AI – Local AI 4", items: ["03 hệ thống AI-LMS tích hợp thi, kiểm tra trực tuyến: thi trên LAN, thi trực tuyến, thi vấn đáp trực tuyến", "Chấm bài thi viết, nói, vấn đáp: AI chấm lần 1, giảng viên chấm lần 2 – 3; xác nhận thí sinh trực tuyến", "Bộ game mô phỏng, bộ cài Local AI – AI nội bộ"] },
  { code: "K52", name: "Nền tảng dữ liệu UniData 360 – Kết nối HEMIS", items: ["UniData 360 (04 phân hệ) và phân hệ Kết nối HEMIS", "AIUniPlatform cài trên máy học viên", "Local AI 5 – AI nội bộ chuyên ngành; bộ hồ sơ triển khai"] },
  { code: "K53", name: "AI trong quản lý khoa học và tạp chí khoa học", items: ["AI-SRM – Phần mềm quản lý khoa học tích hợp AI (bản online và bản máy chủ nội bộ)", "AI-JOURNAL – quản lý tạp chí khoa học", "Máy chủ AI nội bộ (Local AI 2); bộ hồ sơ triển khai"] },
  { code: "K54", name: "AI trong giảng dạy, thi và kiểm tra tiếng Anh", items: ["LMS-AI9 Local và LMS-AI9 online (03 tháng)", "Máy chủ AI nội bộ (Local AI 3)", "Bộ game mô phỏng; xây dựng game theo yêu cầu học viên"] },
  { code: "K55", name: "AI nâng cao cho giảng viên trong giảng dạy và NCKH – Local AI 6", items: ["LMS-AI9 online, nền tảng AI-OBE, AI-Local-Platform, Local AI 6", "Bộ 11 game mô phỏng sử dụng lâu dài", "Xây dựng miễn phí 01 game mô phỏng theo yêu cầu cho mỗi giảng viên"] },
  { code: "K56", name: "AI và Local AI trong đảm bảo chất lượng", items: ["AI-QMS – Phần mềm quản lý đảm bảo chất lượng tích hợp AI (bản online và bản máy chủ nội bộ)", "Máy chủ AI nội bộ (Local AI 1)", "Bộ hồ sơ triển khai, cài đặt trên lớp"] },
  { code: "K57", name: "Chuyển giao AI-LMS AIKD52 – AI ứng dụng trong kinh doanh", items: ["Hệ thống AI-LMS riêng của trường: 52 khóa học hoàn chỉnh, 12 công cụ AI", "Chạy online, tên miền riêng; miễn phí sử dụng 03 tháng, không giới hạn người học", "Chuẩn đầu ra, đề cương, học liệu theo 3 nhóm Nền – Nghề – Quản lý"] },
  { code: "K58", name: "Chuyển giao AI-LMS ECOM52 – Thương mại điện tử", items: ["Hệ thống AI-LMS riêng của trường: 52 khóa học hoàn chỉnh, 12 công cụ AI", "Chạy online, tên miền riêng; miễn phí sử dụng 03 tháng, không giới hạn người học", "Doanh nghiệp mô phỏng ECOM RETAIL 360, portfolio nghề nghiệp"] },
  { code: "K59", name: "Chuyển giao AI-LMS DIGIMARK52 – Marketing số", items: ["Hệ thống AI-LMS riêng của trường: 52 khóa học hoàn chỉnh, 12 công cụ AI", "Chạy online, tên miền riêng; miễn phí sử dụng 03 tháng, không giới hạn người học", "LAB quảng cáo, CRM, AI Agent trong môi trường sandbox"] },
];
let courses = [];
const letterUrl = (c) => (String(c.letter || "").startsWith("api:") ? `${API}/letter/${c.code}.pdf` : c.status === "upcoming" ? `../letters/${c.code}.pdf` : null);

function renderSolutions() {
  const box = $("#solutions");
  box.replaceChildren(
    ...SOLUTIONS.map((s) => {
      const c = courses.find((x) => x.code === s.code);
      const url = c && letterUrl(c);
      return el(
        "div",
        { class: "card" },
        el("div", { class: "card-head" }, el("span", { class: "code" }, s.code), c?.time ? el("span", { class: "when" }, c.time) : null),
        el("h3", {}, s.name),
        el("ul", {}, s.items.map((t) => el("li", {}, t))),
        url ? el("a", { class: "pdf", href: url, target: "_blank", rel: "noopener" }, "📄 Thư mời " + s.code + " (PDF)") : null
      );
    })
  );
}

function renderSchedule() {
  const up = courses.filter((c) => c.status === "upcoming" && c.enabled !== false).sort((a, b) => String(a.start).localeCompare(String(b.start)));
  const box = $("#schedule");
  if (!up.length) return box.replaceChildren(el("p", { class: "muted" }, "Lịch đang được cập nhật."));
  box.replaceChildren(
    ...up.map((c) => {
      const url = letterUrl(c);
      return el(
        "div",
        { class: "row" },
        el("div", { class: "date" }, c.time || ""),
        el("div", { class: "what" }, el("b", {}, c.code), " · ", c.short || c.title, el("div", { class: "meta" }, [c.fee, c.deadline ? "hạn đăng ký " + c.deadline : ""].filter(Boolean).join(" · "))),
        url ? el("a", { class: "pdf", href: url, target: "_blank", rel: "noopener" }, "📄 Thư mời") : el("span")
      );
    })
  );
}

function renderRegCourses() {
  const codes = SOLUTIONS.map((s) => s.code);
  $("#regCourses").replaceChildren(
    ...codes.map((code) => {
      const c = courses.find((x) => x.code === code);
      return el("label", { class: "inline" }, el("input", { type: "checkbox", name: "register", value: code }), ` ${code}${c?.short ? " – " + c.short.split(" – ")[0] : ""}`);
    })
  );
}

async function loadCourses() {
  try {
    const d = await (await fetch(`${API}/courses`)).json();
    courses = d.courses || [];
  } catch {}
  renderSolutions();
  renderSchedule();
  renderRegCourses();
}
renderSolutions();
renderRegCourses();
loadCourses();

// ---------- phiếu đăng ký ----------
const form = $("#offerForm");
function tierText() {
  const n = Number(form.students.value);
  if (n >= 3) return "Với từ 03 học viên: Quý Trường thuộc diện được tặng 3 giải pháp (Chatbot bản Advanced 12 tháng, AI-OFFICE, AI-CHECK).";
  if (n >= 2) return "Với 02 học viên: Quý Trường thuộc diện được tặng 2 giải pháp (Chatbot bản Advanced 12 tháng, AI-OFFICE).";
  return "Với 01 học viên: Quý Trường được tặng Chatbot nếu đã tham dự các khóa trước hoặc thuộc 20 trường đăng ký đầu tiên trước 10/01/2027.";
}
const showTier = () => ($("#tierPreview").textContent = "🎁 " + tierText());
form.students.addEventListener("change", showTier);
showTier();

const uid = (() => {
  try {
    let u = localStorage.getItem("aiedu_uid");
    if (!u) localStorage.setItem("aiedu_uid", (u = crypto.randomUUID()));
    return u;
  } catch {
    return "";
  }
})();

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#formMsg");
  const f = new FormData(form);
  const register = f.getAll("register");
  if (!register.length) return (msg.className = "form-msg err"), (msg.textContent = "Vui lòng chọn ít nhất một khóa dự kiến đăng ký.");
  const body = {
    org: f.get("org"),
    name: f.get("name"),
    role: f.get("role"),
    phone: f.get("phone"),
    email: f.get("email"),
    students: Number(f.get("students")),
    register,
    gifts: f.getAll("gifts"),
    courses: [f.get("attended") === "yes" ? "khac" : "none"],
    need: "offer2027",
    note: f.get("note"),
    consent: !!f.get("consent"),
    website: f.get("website"),
    uid,
    page: location.href,
  };
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  msg.className = "form-msg";
  msg.textContent = "Đang gửi…";
  try {
    const r = await fetch(`${API}/software-request`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Gửi chưa được, Quý Thầy/Cô vui lòng thử lại.");
    msg.className = "form-msg ok";
    msg.textContent = d.duplicate
      ? "Đã cập nhật đăng ký của Quý Trường. Ban Tổ chức sẽ liên hệ xác nhận ưu đãi trong 1 – 2 ngày làm việc."
      : "Cảm ơn Quý Thầy/Cô! Ban Tổ chức đã nhận đăng ký và sẽ liên hệ xác nhận ưu đãi trong 1 – 2 ngày làm việc.";
    form.reset();
    showTier();
  } catch (err) {
    msg.className = "form-msg err";
    msg.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});
