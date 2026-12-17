// Đăng ký nhận phần mềm Chatbot AIEDU365 cho trường (bản cài trên máy chủ của trường).
// Lưu Firestore: software_requests/{sr_<hash email>} – cùng email gửi lại thì gộp vào phiếu cũ.
import { createHash } from "node:crypto";
import { db, FieldValue } from "./db.js";
import { kb } from "./kb.js";

export const SR_STATUSES = { new: "Mới", sent: "Đã gửi phần mềm", installed: "Đã cài", advanced: "Quan tâm Advanced", rejected: "Không phù hợp" };
const NEEDS = { free: "Bản miễn phí", advanced: "Tư vấn bản Advanced", offer2027: "Ưu đãi 2027 (đăng ký khóa học)" };
// Giải pháp tặng trong Ưu đãi đặc biệt 2027 (trang /uu-dai-2027)
export const GIFTS = { chatbot: "Chatbot AI hỏi đáp", aicheck: "AI-CHECK: sàng lọc trùng lặp & dấu hiệu dùng AI", aioffice: "AI-OFFICE: Trợ lý AI văn phòng" };
const AIS = { gemini: "Gemini (khóa API)", local: "Local AI (máy chủ AI của trường)", other: "Claude / OpenAI", unknown: "Chưa rõ" };
const mem = new Map();

// ---------------- đối chiếu tên trường với danh sách trường đã tham dự ----------------
function normOrg(s) {
  return ` ${String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")} `
    .replace(/ tp hcm | tphcm | hcm /g, " thanh pho ho chi minh ")
    .replace(/ tp /g, " thanh pho ")
    .replace(/ vn /g, " viet nam ")
    .replace(/ dh /g, " dai hoc ")
    .replace(/ cd /g, " cao dang ")
    .replace(/ hv /g, " hoc vien ")
    .replace(/ truong /g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Trả về trường khớp trong danh sách đã tham dự (hoặc null). */
export function matchSchool(org) {
  const o = normOrg(org);
  if (o.length < 8) return null;
  let best = null;
  for (const s of kb.schools || []) {
    const n = normOrg(s.ten);
    let score = 0;
    if (o === n || o.includes(n) || (n.includes(o) && o.length >= 10)) score = 1;
    else {
      const ot = new Set(o.split(" "));
      const nt = n.split(" ");
      const hit = nt.filter((t) => ot.has(t)).length;
      const recall = hit / nt.length;
      const precision = hit / ot.size;
      if (recall >= 0.85 && precision >= 0.7) score = (recall + precision) / 2;
    }
    if (score && (!best || score > best.score)) best = { score, ten: s.ten, khoa: s.khoa };
  }
  return best ? { ten: best.ten, khoa: best.khoa } : null;
}

// ---------------- gửi phiếu ----------------
export async function saveSoftwareRequest(b, meta) {
  const s = (v, n) => String(v ?? "").trim().slice(0, n);
  const err = (m) => Object.assign(new Error(m), { status: 400 });
  const r = {
    name: s(b.name, 100),
    role: s(b.role, 100),
    org: s(b.org, 200),
    email: s(b.email, 120).toLowerCase(),
    phone: s(b.phone, 20),
    courses: (Array.isArray(b.courses) ? b.courses : []).map((c) => s(c, 12)).filter((c) => /^(K\d{1,3}|khac|none)$/.test(c)).slice(0, 20),
    need: NEEDS[b.need] ? b.need : "free",
    ai: AIS[b.ai] ? b.ai : "unknown",
    note: s(b.note, 1000),
    // Ưu đãi 2027: khóa đăng ký, số học viên, giải pháp quan tâm
    register: (Array.isArray(b.register) ? b.register : []).map((c) => s(c, 6)).filter((c) => /^K5\d$/.test(c)).slice(0, 9),
    students: Math.max(0, Math.min(99, parseInt(b.students, 10) || 0)),
    gifts: (Array.isArray(b.gifts) ? b.gifts : []).filter((g) => GIFTS[g]).slice(0, 3),
  };
  if (!b.consent) throw err("Vui lòng đánh dấu đồng ý xử lý dữ liệu cá nhân.");
  if (r.name.length < 2) throw err("Vui lòng nhập họ và tên.");
  if (r.org.length < 4) throw err("Vui lòng nhập tên trường / đơn vị.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r.email)) throw err("Email chưa đúng (phần mềm được gửi qua email).");
  const phoneDigits = r.phone.replace(/\D/g, "");
  if (!/^(0|84)\d{8,10}$/.test(phoneDigits)) throw err("Số điện thoại chưa đúng.");
  r.phone = r.phone.replace(/^\+?\s*84[\s.-]*/, "0");
  const m = matchSchool(r.org);
  const id = "sr_" + createHash("sha256").update(r.email).digest("hex").slice(0, 16);
  const now = new Date();
  const doc = {
    ...r,
    matchedSchool: m ? m.ten : null,
    matchedKhoa: m ? m.khoa : null,
    attendedSelf: r.courses.some((c) => c !== "none"),
    consentAt: now,
    updatedAt: now,
    uid: meta.uid,
    page: meta.page,
  };
  if (!db) {
    const old = mem.get(id);
    mem.set(id, { id, status: "new", ts: now, ...(old || {}), ...doc, note: [old?.note, r.note].filter(Boolean).join("\n---\n").slice(0, 3000), submissions: (old?.submissions || 0) + 1 });
    return { id, duplicate: !!old };
  }
  const ref = db.doc(`software_requests/${id}`);
  const dup = await db.runTransaction(async (t) => {
    const cur = await t.get(ref);
    if (cur.exists) t.set(ref, { ...doc, submissions: FieldValue.increment(1), note: [cur.get("note"), r.note].filter(Boolean).join("\n---\n").slice(0, 3000) }, { merge: true });
    else t.set(ref, { ...doc, status: "new", ts: now, submissions: 1 });
    return cur.exists;
  });
  return { id, duplicate: dup };
}

// ---------------- quản trị ----------------
const plain = (d) => {
  const x = typeof d.data === "function" ? { id: d.id, ...d.data() } : { ...d };
  for (const k of ["ts", "updatedAt", "consentAt", "sentAt"]) if (x[k]?.toDate) x[k] = x[k].toDate();
  delete x.uid;
  return x;
};

export async function listSoftwareRequests() {
  if (!db) return [...mem.values()].sort((a, b) => b.updatedAt - a.updatedAt).map(plain);
  const snap = await db.collection("software_requests").orderBy("updatedAt", "desc").limit(2000).get();
  return snap.docs.map(plain);
}

export async function updateSoftwareRequest(id, p, adminEmail) {
  if (!/^sr_[a-f0-9]{16}$/.test(id)) throw new Error("Mã không hợp lệ");
  const patch = { updatedAt: new Date() };
  if (SR_STATUSES[p.status]) patch.status = p.status;
  if (p.status === "sent") (patch.sentAt = new Date()), (patch.sentBy = adminEmail);
  if (typeof p.adminNote === "string") patch.adminNote = p.adminNote.slice(0, 2000);
  if (!db) return Object.assign(mem.get(id) || {}, patch);
  await db.doc(`software_requests/${id}`).update(patch);
}

export async function deleteSoftwareRequest(id) {
  if (!/^sr_[a-f0-9]{16}$/.test(id)) throw new Error("Mã không hợp lệ");
  if (!db) return mem.delete(id);
  await db.doc(`software_requests/${id}`).delete();
}

export async function countNewSoftware() {
  if (!db) return [...mem.values()].filter((x) => x.status === "new").length;
  return (await db.collection("software_requests").where("status", "==", "new").count().get()).data().count;
}

export const SR_LABELS = { statuses: SR_STATUSES, needs: NEEDS, ais: AIS, gifts: GIFTS };

// ---------------- chatbot nhận ra câu hỏi về phần mềm ----------------
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");
export function asksAboutSoftware(q) {
  const n = norm(q);
  return /(phan mem|ung dung|cai dat|ban cai|nhan|tang|mien phi|dang ky|tai ve|xin|trien khai|dung thu).{0,40}chat ?bot|chat ?bot.{0,40}(cho truong|phan mem|cai|tang|mien phi|nhan|dang ky|tai|trien khai|ban quyen|advanced|dung thu)|tro ly ai (cho|cua) truong/.test(n);
}
