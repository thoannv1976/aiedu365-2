// Theo dõi token, chi phí ước tính, trần chi phí tháng, giới hạn câu hỏi/giờ.
import { createHash } from "node:crypto";
import { db, FieldValue, Timestamp, vnDate, vnMonth, vnHour } from "./db.js";
import { getSettings } from "./settings.js";

export const hash = (s) => createHash("sha256").update(String(s) + "|aiedu365").digest("hex").slice(0, 20);

/** Chi phí ước tính (đồng) cho một câu hỏi. */
export function costVnd(u, prices) {
  const usd =
    ((u.in || 0) * prices.inUsd + ((u.out || 0) + (u.thought || 0)) * prices.outUsd + (u.embed || 0) * prices.embedUsd) / 1e6;
  return Math.round(usd * prices.usdVnd * 100) / 100;
}

const mem = { month: {}, rl: new Map() };

/** Cộng dồn số liệu theo tháng và theo ngày. */
export async function recordUsage(u, cost) {
  const inc = {
    questions: FieldValue.increment(1),
    tokensIn: FieldValue.increment(u.in || 0),
    tokensOut: FieldValue.increment(u.out || 0),
    tokensThought: FieldValue.increment(u.thought || 0),
    tokensEmbed: FieldValue.increment(u.embed || 0),
    costVnd: FieldValue.increment(cost),
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (!db) {
    const m = (mem.month[vnMonth()] ||= { questions: 0, costVnd: 0 });
    m.questions++;
    m.costVnd += cost;
    return;
  }
  await Promise.all([
    db.doc(`usage_month/${vnMonth()}`).set(inc, { merge: true }),
    db.doc(`usage_day/${vnDate()}`).set(inc, { merge: true }),
  ]).catch((e) => console.error("recordUsage", e.message));
  monthCache.at = 0;
}

const monthCache = { at: 0, key: "", value: { questions: 0, costVnd: 0 } };

export async function monthUsage() {
  const key = vnMonth();
  if (monthCache.key === key && Date.now() - monthCache.at < 20_000) return monthCache.value;
  let v = { questions: 0, costVnd: 0 };
  if (!db) v = mem.month[key] || v;
  else {
    try {
      const s = await db.doc(`usage_month/${key}`).get();
      if (s.exists) v = s.data();
    } catch (e) {
      console.error("monthUsage", e.message);
      return monthCache.value;
    }
  }
  Object.assign(monthCache, { at: Date.now(), key, value: v });
  return v;
}

/** Trạng thái tiết kiệm: bật tay, hoặc đã chạm trần chi phí tháng. */
export async function savingState() {
  const s = await getSettings();
  if (s.savingMode) return { saving: true, reason: "manual", message: s.savingMessage };
  if (s.monthlyCapVnd > 0) {
    const m = await monthUsage();
    if ((m.costVnd || 0) >= s.monthlyCapVnd) return { saving: true, reason: "cap", message: s.savingMessage };
  }
  return { saving: false };
}

async function bump(key) {
  if (!db) {
    const n = (mem.rl.get(key) || 0) + 1;
    mem.rl.set(key, n);
    if (mem.rl.size > 20000) mem.rl.clear();
    return n;
  }
  const ref = db.doc(`rl/${key}`);
  await ref.set({ n: FieldValue.increment(1), expireAt: Timestamp.fromMillis(Date.now() + 2 * 3600_000) }, { merge: true });
  return (await ref.get()).get("n") || 1;
}

/**
 * Đếm 1 câu hỏi cho người hỏi (uid trình duyệt) và IP trong giờ hiện tại.
 * Trả về null nếu được phép, hoặc thông báo nếu vượt giới hạn.
 */
export async function checkRate(uid, ip) {
  const s = await getSettings();
  const h = vnHour();
  try {
    const [nu, ni] = await Promise.all([bump(`u_${hash(uid || ip)}_${h}`), bump(`ip_${hash(ip)}_${h}`)]);
    if (nu > s.perHourLimit || ni > s.perIpHourLimit)
      return `Quý Thầy/Cô đã hỏi ${s.perHourLimit} câu trong giờ này. Vui lòng quay lại sau ít phút, hoặc liên hệ Ban tổ chức: 0944 455 086.`;
  } catch (e) {
    console.error("checkRate", e.message); // lỗi đếm thì vẫn cho hỏi
  }
  return null;
}
