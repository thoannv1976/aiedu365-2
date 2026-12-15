// Lưu câu hỏi (để hiện "Câu hỏi gần đây" và thống kê). Firestore trên Cloud Run, bộ nhớ khi chạy thử.
const USE_FIRESTORE = process.env.STORE !== "memory";
let db = null;
const mem = [];

async function getDb() {
  if (!USE_FIRESTORE) return null;
  if (db) return db;
  const { Firestore } = await import("@google-cloud/firestore");
  db = new Firestore({ projectId: process.env.GCP_PROJECT || "aiedu365ferris", ignoreUndefinedProperties: true });
  return db;
}

/** Câu hỏi có đủ an toàn để hiện công khai không: không số điện thoại, email, quá dài/ngắn. */
export function isShareable(q, topScore) {
  const t = q.trim();
  if (t.length < 10 || t.length > 180) return false;
  if (/@|https?:\/\/|www\./i.test(t)) return false;
  if (/\d[\d .-]{6,}\d/.test(t)) return false; // số điện thoại, số tài khoản
  if (/(tên tôi|tôi tên|tôi là|em là|mình là|số điện thoại|sđt|cmnd|cccd)/i.test(t)) return false;
  if (topScore < 0.55) return false; // không liên quan tới các khóa học
  return true;
}

export async function saveQuestion(rec) {
  const doc = { ...rec, ts: new Date() };
  try {
    const d = await getDb();
    if (d) await d.collection("questions").add(doc);
    else mem.unshift(doc);
    if (mem.length > 500) mem.length = 500;
  } catch (e) {
    console.error("saveQuestion", e.message);
  }
}

let recentCache = { at: 0, items: [] };

export async function recentQuestions(limit = 12) {
  if (Date.now() - recentCache.at < 30_000) return recentCache.items;
  let rows = [];
  try {
    const d = await getDb();
    if (d) {
      const snap = await d.collection("questions").where("public", "==", true).orderBy("ts", "desc").limit(60).get();
      rows = snap.docs.map((x) => x.data()).filter((x) => !x.hidden);
    } else rows = mem.filter((x) => x.public);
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
    items.push({ q: r.q, codes: r.codes || [], ts: (r.ts?.toDate ? r.ts.toDate() : r.ts) || null });
    if (items.length >= limit) break;
  }
  recentCache = { at: Date.now(), items };
  return items;
}
