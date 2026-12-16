// Lưu câu hỏi, đánh giá, người quan tâm (lead).
import { db, FieldValue } from "./db.js";

const mem = { questions: [], leads: [] };
let seq = 0;

/** Câu hỏi có đủ an toàn để hiện công khai không: không số điện thoại, email, quá dài/ngắn. */
export function isShareable(q, topScore) {
  const t = q.trim();
  if (t.length < 10 || t.length > 180) return false;
  if (/@|https?:\/\/|www\./i.test(t)) return false;
  if (/\d[\d .-]{6,}\d/.test(t)) return false;
  if (/(tên tôi|tôi tên|tôi là|em là|mình là|số điện thoại|sđt|cmnd|cccd)/i.test(t)) return false;
  if (topScore < 0.55) return false;
  return true;
}

/** Lưu câu hỏi, trả về id. */
export async function saveQuestion(rec) {
  const doc = { ...rec, feedback: 0, hidden: false, pinned: false, ts: new Date() };
  try {
    if (db) {
      const ref = db.collection("questions").doc();
      await ref.set(doc);
      return ref.id;
    }
    const id = "m" + ++seq;
    mem.questions.unshift({ id, ...doc });
    if (mem.questions.length > 1000) mem.questions.length = 1000;
    return id;
  } catch (e) {
    console.error("saveQuestion", e.message);
    return null;
  }
}

let recentCache = { at: 0, items: [] };

export async function recentQuestions(limit = 12) {
  if (Date.now() - recentCache.at < 30_000) return recentCache.items;
  let rows = [];
  try {
    if (db) {
      const [pinned, latest] = await Promise.all([
        db.collection("questions").where("pinned", "==", true).limit(10).get(),
        db.collection("questions").where("public", "==", true).orderBy("ts", "desc").limit(60).get(),
      ]);
      rows = [...pinned.docs, ...latest.docs].map((x) => x.data()).filter((x) => !x.hidden);
    } else rows = mem.questions.filter((x) => (x.public || x.pinned) && !x.hidden);
  } catch (e) {
    console.error("recentQuestions", e.message);
    return recentCache.items;
  }
  const seen = new Set();
  const items = [];
  for (const r of rows) {
    const key = r.q.toLowerCase().replace(/\s+/g, " ").trim();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ q: r.q, codes: r.codes || [], pinned: !!r.pinned });
    if (items.length >= limit) break;
  }
  recentCache = { at: Date.now(), items };
  return items;
}
export const clearRecentCache = () => (recentCache.at = 0);

/** Người hỏi bấm 👍 (1) / 👎 (-1). */
export async function saveFeedback(id, v, comment, uidHash) {
  if (!/^[A-Za-z0-9]{1,40}$/.test(id) || ![1, -1, 0].includes(v)) return false;
  const patch = { feedback: v, feedbackComment: String(comment || "").slice(0, 500), feedbackAt: new Date() };
  if (!db) {
    const q = mem.questions.find((x) => x.id === id);
    if (q) Object.assign(q, patch);
    return !!q;
  }
  const ref = db.doc(`questions/${id}`);
  const s = await ref.get();
  if (!s.exists || (s.get("uid") && s.get("uid") !== uidHash)) return false; // chỉ người hỏi mới đánh giá được
  await ref.update(patch);
  return true;
}

/** Thông tin người quan tâm để Ban tổ chức liên hệ. */
export async function saveLead(input, meta) {
  const s = (v, n) => String(v || "").trim().slice(0, n);
  const lead = {
    name: s(input.name, 100),
    org: s(input.org, 200),
    role: s(input.role, 100),
    phone: s(input.phone, 30),
    email: s(input.email, 120),
    courses: Array.isArray(input.courses) ? input.courses.filter((c) => /^K\d{2,3}$/.test(c)).slice(0, 12) : [],
    note: s(input.note, 1000),
    status: "new",
    ts: new Date(),
    ...meta,
  };
  if (!lead.name || !(lead.phone || lead.email)) throw new Error("Vui lòng nhập họ tên và số điện thoại hoặc email.");
  if (lead.phone && !/^[+\d][\d .-]{7,15}$/.test(lead.phone)) throw new Error("Số điện thoại chưa đúng.");
  if (lead.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(lead.email)) throw new Error("Email chưa đúng.");
  if (db) await db.collection("leads").add(lead);
  else mem.leads.unshift(lead);
  return true;
}

// ---------------- dành cho admin ----------------
const toPlain = (d) => {
  const x = typeof d.data === "function" ? { id: d.id, ...d.data() } : { ...d };
  for (const k of ["ts", "feedbackAt", "updatedAt"]) if (x[k]?.toDate) x[k] = x[k].toDate();
  return x;
};

/** filter: all | unanswered | down | up | hidden | pinned */
export async function listQuestions({ filter = "all", limit = 200, before } = {}) {
  limit = Math.min(Number(limit) || 200, 1000);
  if (!db) {
    let r = mem.questions;
    if (filter === "unanswered") r = r.filter((x) => x.unanswered);
    if (filter === "down") r = r.filter((x) => x.feedback === -1);
    if (filter === "up") r = r.filter((x) => x.feedback === 1);
    return r.slice(0, limit).map(toPlain);
  }
  let q = db.collection("questions");
  if (filter === "unanswered") q = q.where("unanswered", "==", true);
  else if (filter === "down") q = q.where("feedback", "==", -1);
  else if (filter === "up") q = q.where("feedback", "==", 1);
  else if (filter === "hidden") q = q.where("hidden", "==", true);
  else if (filter === "pinned") q = q.where("pinned", "==", true);
  if (!["hidden", "pinned"].includes(filter)) q = q.orderBy("ts", "desc");
  if (before && !["hidden", "pinned"].includes(filter)) q = q.startAfter(new Date(before));
  const snap = await q.limit(limit).get();
  return snap.docs.map(toPlain);
}

export async function updateQuestion(id, patch) {
  const p = {};
  if (typeof patch.hidden === "boolean") p.hidden = patch.hidden;
  if (typeof patch.pinned === "boolean") p.pinned = patch.pinned;
  if (typeof patch.public === "boolean") p.public = patch.public;
  if (!Object.keys(p).length) return;
  if (db) await db.doc(`questions/${id}`).update(p);
  else Object.assign(mem.questions.find((x) => x.id === id) || {}, p);
  clearRecentCache();
}

export async function listLeads(limit = 500) {
  if (!db) return mem.leads.slice(0, limit).map(toPlain);
  const snap = await db.collection("leads").orderBy("ts", "desc").limit(Math.min(limit, 2000)).get();
  return snap.docs.map(toPlain);
}

export async function updateLead(id, patch) {
  const p = {};
  if (["new", "contacted", "registered", "closed"].includes(patch.status)) p.status = patch.status;
  if (typeof patch.adminNote === "string") p.adminNote = patch.adminNote.slice(0, 1000);
  if (db && Object.keys(p).length) await db.doc(`leads/${id}`).update({ ...p, updatedAt: FieldValue.serverTimestamp() });
}
