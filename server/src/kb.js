// Kho tri thức: khóa học + đoạn thư mời + vector, lưu Firestore để admin cập nhật không cần triển khai lại.
//   kb_courses/{code}   thông tin khóa
//   kb_chunks/{id}      đoạn văn + vector
//   kb_meta/state       { version }  – tăng mỗi lần thay đổi, các instance tự nạp lại
//   kb_meta/facts       { schools }
// Lần chạy đầu (Firestore trống) tự nạp từ server/data/*.json đóng gói sẵn.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, bucket, FieldValue } from "./db.js";
import { embed, embedQuery, EMBED_MODEL } from "./google.js";
import { docxToMarkdown, courseInfo, chunkMarkdown, parseSchools } from "./extract.js";

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const readJson = (f) => JSON.parse(readFileSync(path.join(DATA, f), "utf8"));

export const kb = { courses: [], chunks: [], schools: [], version: 0, loadedAt: 0 };

// vector lưu Firestore dạng nhị phân Float32 (gọn, không bị đánh chỉ mục từng phần tử)
const packVec = (v) => Buffer.from(Float32Array.from(v).buffer);
const unpackVec = (b) => new Float32Array(Uint8Array.from(b).buffer);

const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

function sortCourses(list) {
  return list.sort((a, b) => (a.status === b.status ? a.code.localeCompare(b.code) : a.status === "upcoming" ? -1 : 1));
}

function setState({ courses, chunks, schools, version }) {
  for (const c of chunks) c.n = norm(c.head + " " + c.text);
  kb.courses = sortCourses(courses.filter((c) => c.enabled !== false));
  const enabled = new Set(kb.courses.map((c) => c.code));
  kb.chunks = chunks.filter((c) => enabled.has(c.code));
  kb.schools = schools;
  kb.version = version;
  kb.loadedAt = Date.now();
}

function loadBundled() {
  const idx = readJson("index.json");
  return { courses: readJson("courses.json"), chunks: idx.chunks, schools: readJson("facts.json").schools, version: 0 };
}

async function seed() {
  const b = loadBundled();
  console.log(`seed Firestore: ${b.courses.length} khóa, ${b.chunks.length} đoạn`);
  let batch = db.batch();
  let n = 0;
  const commit = async () => {
    if (n) await batch.commit();
    batch = db.batch();
    n = 0;
  };
  for (const c of b.courses) {
    batch.set(db.doc(`kb_courses/${c.code}`), { ...c, enabled: true, source: "bundled", updatedAt: FieldValue.serverTimestamp() });
    if (++n >= 400) await commit();
  }
  for (const c of b.chunks) {
    batch.set(db.doc(`kb_chunks/${c.id}`), { code: c.code, section: c.section, head: c.head, text: c.text, vb: packVec(c.v) });
    if (++n >= 200) await commit();
  }
  batch.set(db.doc("kb_meta/facts"), { schools: b.schools });
  batch.set(db.doc("kb_meta/state"), { version: 1, seededAt: FieldValue.serverTimestamp() });
  n++;
  await commit();
}

/** Nạp ngay dữ liệu đóng gói để phục vụ trong lúc chờ Firestore. */
export function loadBundledNow() {
  setState(loadBundled());
}

export async function loadKb() {
  if (!db) return setState(loadBundled());
  try {
    let state = await db.doc("kb_meta/state").get();
    if (!state.exists) {
      await seed();
      state = await db.doc("kb_meta/state").get();
    }
    const [cs, ch, facts] = await Promise.all([db.collection("kb_courses").get(), db.collection("kb_chunks").get(), db.doc("kb_meta/facts").get()]);
    setState({
      courses: cs.docs.map((d) => {
        const x = d.data();
        delete x.updatedAt;
        return x;
      }),
      chunks: ch.docs.map((d) => {
        const x = d.data();
        return { id: d.id, code: x.code, section: x.section, head: x.head, text: x.text, v: x.vb ? unpackVec(x.vb) : x.v };
      }),
      schools: facts.exists ? facts.get("schools") || [] : [],
      version: state.get("version") || 1,
    });
    console.log(`kb v${kb.version}: ${kb.courses.length} khóa, ${kb.chunks.length} đoạn`);
  } catch (e) {
    console.error("loadKb lỗi, dùng dữ liệu đóng gói:", e.message);
    if (!kb.chunks.length) setState(loadBundled());
  }
}

/** Kiểm tra phiên bản mỗi 60 giây; có thay đổi thì nạp lại. */
export function watchKb() {
  if (!db) return;
  setInterval(async () => {
    try {
      const v = (await db.doc("kb_meta/state").get()).get("version") || 0;
      if (v !== kb.version) await loadKb();
    } catch (e) {
      console.error("watchKb", e.message);
    }
  }, 60_000).unref();
}

async function bumpVersion() {
  await db.doc("kb_meta/state").set({ version: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await loadKb();
}

// ---------------- tìm kiếm ----------------
const STOP = new Set("cac cua cho la va co khong nhung duoc trong the nao bao nhieu gi ve mot nhu toi minh thi hay khi nay do voi tu den".split(" "));

export function detectCodes(text) {
  const codes = new Set(kb.courses.map((c) => c.code));
  const out = new Set();
  for (const m of norm(text).matchAll(/\b(?:k|khoa|khoa hoc|khoa tap huan)\s*\.?\s*(\d{2,3})\b/g)) {
    const code = "K" + m[1];
    if (codes.has(code)) out.add(code);
  }
  return [...out];
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export async function retrieve(query, { k = 8, contextText = "" } = {}) {
  const codes = detectCodes(query);
  const ctxCodes = codes.length ? [] : detectCodes(contextText);
  const { vec: qv, tokens } = await embedQuery(contextText ? `${contextText}\n${query}` : query);
  const terms = [...new Set(norm(query).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)))];
  const scored = kb.chunks.map((c) => {
    let s = dot(qv, c.v);
    if (terms.length) {
      let hit = 0;
      for (const w of terms) if (c.n.includes(w)) hit++;
      s += 0.08 * (hit / terms.length);
    }
    if (codes.includes(c.code)) s += 0.2;
    else if (ctxCodes.includes(c.code)) s += 0.1;
    return { c, s };
  });
  scored.sort((a, b) => b.s - a.s);
  const perCourse = {};
  const picked = [];
  const limit = codes.length === 1 ? k : 4;
  for (const { c, s } of scored) {
    if ((perCourse[c.code] || 0) >= limit) continue;
    perCourse[c.code] = (perCourse[c.code] || 0) + 1;
    picked.push({ code: c.code, head: c.head, text: c.text, score: s });
    if (picked.length >= k) break;
  }
  return { chunks: picked, codes: codes.length ? codes : ctxCodes, topScore: scored[0]?.s || 0, embedTokens: tokens };
}

// ---------------- admin: cập nhật thư mời ----------------
const CODE_RE = /^K\d{2,3}$/;

/** Danh sách khóa cho admin (gồm cả khóa đã tắt), kèm số đoạn. */
export async function adminCourses() {
  if (!db) return kb.courses;
  const snap = await db.collection("kb_courses").get();
  const counts = {};
  for (const c of kb.chunks) counts[c.code] = (counts[c.code] || 0) + 1;
  return sortCourses(
    snap.docs.map((d) => {
      const x = d.data();
      return { ...x, chunks: counts[x.code] || 0, updatedAt: x.updatedAt?.toDate?.() || null };
    })
  );
}

/**
 * Tải thư mời .docx (base64) lên: trích nội dung, nhúng vector, thay toàn bộ đoạn của khóa.
 * pdf (base64, tùy chọn) được lưu để người hỏi tải về.
 */
export async function ingestLetter({ code, short, status, docxBase64, pdfBase64, fileName }) {
  if (!db) throw new Error("Chưa kết nối Firestore");
  const md = docxToMarkdown(Buffer.from(docxBase64, "base64"));
  const info = courseInfo({ code: code && code.toUpperCase(), short, status }, md);
  if (!CODE_RE.test(info.code)) throw new Error("Không xác định được mã khóa (vd. K60). Vui lòng nhập mã khóa.");
  if (!info.short) info.short = info.title.slice(0, 90) || info.code;
  const chunks = chunkMarkdown(info.code, info.short, md);
  if (chunks.length < 3) throw new Error("Thư mời quá ngắn hoặc không đọc được nội dung.");

  let embedTokens = 0;
  // nhúng song song 4 luồng
  const queue = [...chunks];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) {
        const c = queue.shift();
        const r = await embed(`${c.head}\n${c.text}`, "RETRIEVAL_DOCUMENT");
        c.v = r.vec;
        embedTokens += r.tokens;
      }
    })
  );

  // lưu file gốc + markdown
  await bucket.file(`md/${info.code}.md`).save(md, { contentType: "text/markdown; charset=utf-8" });
  await bucket.file(`docx/${info.code}.docx`).save(Buffer.from(docxBase64, "base64"));
  let letter = (kb.courses.find((c) => c.code === info.code) || {}).letter || "";
  if (pdfBase64) {
    await bucket.file(`letters/${info.code}.pdf`).save(Buffer.from(pdfBase64, "base64"), { contentType: "application/pdf" });
    letter = `api:${info.code}`;
  }

  // thay đoạn cũ
  const old = await db.collection("kb_chunks").where("code", "==", info.code).get();
  let batch = db.batch();
  let n = 0;
  const commit = async () => {
    if (n) await batch.commit();
    batch = db.batch();
    n = 0;
  };
  for (const d of old.docs) {
    batch.delete(d.ref);
    if (++n >= 400) await commit();
  }
  await commit();
  for (const c of chunks) {
    batch.set(db.doc(`kb_chunks/${c.id}`), { code: c.code, section: c.section, head: c.head, text: c.text, vb: packVec(c.v) });
    if (++n >= 200) await commit();
  }
  await commit();

  const course = { ...info, letter, enabled: true, source: "admin", sourceFile: fileName || "", embedModel: EMBED_MODEL, updatedAt: FieldValue.serverTimestamp() };
  await db.doc(`kb_courses/${info.code}`).set(course);

  // thư mời có danh sách trường đã tham dự → cập nhật
  const schools = parseSchools(md);
  if (schools.length >= 5) await db.doc("kb_meta/facts").set({ schools });

  await bumpVersion();
  delete course.updatedAt;
  return { course, chunks: chunks.length, embedTokens, schools: schools.length };
}

const EDITABLE = ["short", "title", "time", "start", "end", "fee", "deadline", "status", "enabled", "offers", "org", "venue"];

export async function updateCourse(code, patch) {
  if (!db) throw new Error("Chưa kết nối Firestore");
  const clean = {};
  for (const k of EDITABLE) if (k in patch) clean[k] = patch[k];
  if (clean.status && !["upcoming", "past"].includes(clean.status)) delete clean.status;
  if (typeof clean.time === "string" && !("start" in patch)) {
    // tự tính lại ngày bắt đầu/kết thúc
    const { parseDates } = await import("./extract.js");
    const [s, e] = parseDates(clean.time);
    if (s) Object.assign(clean, { start: s, end: e });
  }
  await db.doc(`kb_courses/${code}`).set({ ...clean, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await bumpVersion();
}

export async function deleteCourse(code) {
  if (!db) throw new Error("Chưa kết nối Firestore");
  const old = await db.collection("kb_chunks").where("code", "==", code).get();
  const batch = db.batch();
  old.docs.slice(0, 450).forEach((d) => batch.delete(d.ref));
  batch.delete(db.doc(`kb_courses/${code}`));
  await batch.commit();
  await bumpVersion();
}

/** File PDF thư mời đã tải lên (Cloud Storage), hoặc null. */
export async function letterStream(code) {
  if (!bucket || !CODE_RE.test(code)) return null;
  const f = bucket.file(`letters/${code}.pdf`);
  const [exists] = await f.exists();
  return exists ? f.createReadStream() : null;
}
