// Đếm lượt truy cập trang chat (không lưu tên, IP): visits_day/{YYYY-MM-DD} = { views, uniques, src: {direct, widget, aiedu365, other} }
import { db, FieldValue, vnDate } from "./db.js";

const SOURCES = ["direct", "widget", "aiedu365", "other"];
const mem = {}; // khi chạy thử không có Firestore

export async function recordVisit({ first, src }) {
  const day = vnDate();
  const s = SOURCES.includes(src) ? src : "other";
  if (!db) {
    const d = (mem[day] ||= { views: 0, uniques: 0, src: {} });
    d.views++;
    if (first) d.uniques++;
    d.src[s] = (d.src[s] || 0) + 1;
  } else {
    await db.doc(`visits_day/${day}`).set(
      { views: FieldValue.increment(1), ...(first ? { uniques: FieldValue.increment(1) } : {}), src: { [s]: FieldValue.increment(1) }, updatedAt: FieldValue.serverTimestamp() },
      { merge: true }
    );
  }
  cache.at = 0;
}

/** Số liệu hôm nay cho dòng "Hôm nay: … lượt truy cập · … câu hỏi" (đệm 60 giây). */
let cache = { at: 0, v: null };
export async function todayCounter() {
  if (cache.v && Date.now() - cache.at < 60_000 && cache.v.date === vnDate()) return cache.v;
  const day = vnDate();
  let v = { date: day, views: 0, uniques: 0, questions: 0 };
  try {
    if (!db) v = { date: day, views: mem[day]?.views || 0, uniques: mem[day]?.uniques || 0, questions: 0 };
    else {
      const [vs, us] = await db.getAll(db.doc(`visits_day/${day}`), db.doc(`usage_day/${day}`));
      v = { date: day, views: vs.get("views") || 0, uniques: vs.get("uniques") || 0, questions: us.get("questions") || 0 };
    }
  } catch (e) {
    console.error("todayCounter", e.message);
    return cache.v || v;
  }
  cache = { at: Date.now(), v };
  return v;
}

/** Truy cập theo ngày cho trang quản trị. */
export async function visitsDaily(keys) {
  if (!db) return keys.map((k) => ({ date: k, views: mem[k]?.views || 0, uniques: mem[k]?.uniques || 0, src: mem[k]?.src || {} }));
  const snaps = await db.getAll(...keys.map((k) => db.doc(`visits_day/${k}`)));
  return snaps.map((s, i) => ({ date: keys[i], views: s.get("views") || 0, uniques: s.get("uniques") || 0, src: s.get("src") || {} }));
}

export const isBotUA = (ua) => /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i.test(String(ua || ""));
