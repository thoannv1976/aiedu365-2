// Tài liệu của trường: lưu file, đọc nội dung, chia đoạn, nhúng vector, tìm kiếm (vector + từ khóa BM25).
import { createHash } from "node:crypto";
import { writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import path from "node:path";
import { q1, qa, run, tx, nowIso, UPLOAD_DIR } from "./db.js";
import { fileToMarkdown } from "./extract.js";
import { embedTexts, embedTarget, embedKey } from "./providers.js";
import { limits } from "./license.js";
import { parseBots, cleanBotList } from "./bots.js";

const MAX_CHARS = 1300;

// ---------------- chia đoạn ----------------
const isHeading = (p) =>
  /^#{1,6}\s/.test(p) ||
  (/^\*\*.+\*\*$/.test(p) && p.length < 200) ||
  /^(Chương|CHƯƠNG|Mục|MỤC|Phần|PHẦN)\s+[IVXLC\d]+/.test(p) ||
  /^(Điều|ĐIỀU)\s+\d+/.test(p);

const strip = (s) => s.replace(/^#+\s*/, "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

export function chunkText(md) {
  const paras = md.replace(/\r\n/g, "\n").split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let section = "";
  let parent = "";
  let buf = [];
  let len = 0;
  const flush = () => {
    const text = buf.join("\n\n").trim();
    if (text.length > 30) chunks.push({ section: [parent, section].filter(Boolean).join(" › ").slice(0, 200), text });
    buf = [];
    len = 0;
  };
  const push = (p) => {
    if (len + p.length > MAX_CHARS && len > 0) flush();
    buf.push(p);
    len += p.length;
  };
  for (const p of paras) {
    if (isHeading(p) && p.length < 220) {
      flush();
      const h = strip(p);
      if (/^(Chương|CHƯƠNG|Phần|PHẦN|Trang)\b/.test(h) || /^#{1,2}\s/.test(p)) {
        parent = h;
        section = "";
      } else section = h;
      buf.push(p);
      len = p.length;
      continue;
    }
    if (p.length > MAX_CHARS) {
      // đoạn/bảng quá dài: tách theo dòng
      const lines = p.split("\n");
      const head = p.startsWith("|") ? lines.slice(0, 2).join("\n") : "";
      let part = head ? [head] : [];
      let plen = head.length;
      for (const l of head ? lines.slice(2) : lines) {
        if (plen + l.length > MAX_CHARS && part.length > (head ? 1 : 0)) {
          push(part.join("\n"));
          flush();
          part = head ? [head] : [];
          plen = head.length;
        }
        part.push(l);
        plen += l.length;
      }
      if (part.length) push(part.join("\n"));
      continue;
    }
    push(p);
  }
  flush();
  return chunks;
}

// ---------------- chỉ mục trong bộ nhớ ----------------
const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");
const STOP = new Set("cac cua cho la va co khong nhung duoc trong the nao bao nhieu gi ve mot nhu toi minh thi hay khi nay do voi tu den em anh chi ban a o".split(" "));

/** Từ đơn + cặp âm tiết liền nhau (tiếng Việt ghép từ nhiều âm tiết). */
function terms(s) {
  const w = norm(s).split(/[^a-z0-9]+/).filter((x) => x && !STOP.has(x));
  const out = [...w];
  for (let i = 0; i + 1 < w.length; i++) out.push(w[i] + "_" + w[i + 1]);
  return out;
}

export const index = { chunks: [], df: new Map(), avgLen: 1, docs: new Map(), embedKey: "" };

/** Tài liệu dùng cho một chatbot: tài liệu "dùng chung" (không gán) + tài liệu gán cho chatbot đó. bot = null: mọi tài liệu. */
export const docForBot = (d, bot) => !bot || !parseBots(d.bots).length || parseBots(d.bots).includes(bot);
export const docsForBot = (bot) => [...index.docs.values()].filter((d) => docForBot(d, bot));

const unpack = (b) => (b ? new Float32Array(Uint8Array.from(b).buffer) : null);
const pack = (v) => (v ? Buffer.from(v.buffer, v.byteOffset, v.byteLength) : null);

export function loadIndex() {
  const docs = qa("SELECT * FROM documents WHERE enabled=1 AND status='ready'");
  index.docs = new Map(docs.map((d) => [d.id, d]));
  const rows = qa("SELECT c.id, c.doc_id, c.idx, c.section, c.text, c.vec FROM chunks c JOIN documents d ON d.id=c.doc_id WHERE d.enabled=1 AND d.status='ready'");
  index.df = new Map();
  let total = 0;
  index.chunks = rows.map((r) => {
    const doc = index.docs.get(r.doc_id);
    const head = `${doc.title}${r.section ? " › " + r.section : ""}`;
    const tf = new Map();
    for (const t of terms(head + " " + r.text)) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) index.df.set(t, (index.df.get(t) || 0) + 1);
    const len = [...tf.values()].reduce((a, b) => a + b, 0);
    total += len;
    return { id: r.id, docId: r.doc_id, idx: r.idx, section: r.section, text: r.text, head, tf, len, vec: unpack(r.vec), embed: doc.embed_model || "", bots: parseBots(doc.bots) };
  });
  index.avgLen = total / Math.max(1, index.chunks.length);
  index.embedKey = embedKey(embedTarget());
}

function bm25(qTerms, c) {
  const N = index.chunks.length;
  let s = 0;
  for (const t of qTerms) {
    const f = c.tf.get(t);
    if (!f) continue;
    const df = index.df.get(t) || 0;
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    s += idf * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (c.len / index.avgLen))));
  }
  return s;
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/** Tìm đoạn liên quan. Trả về { chunks, topScore, embedTokens, mode }. */
export async function search(query, { k = 8, context = "", bot = null } = {}) {
  const pool = bot ? index.chunks.filter((c) => !c.bots.length || c.bots.includes(bot)) : index.chunks;
  if (!pool.length) return { chunks: [], topScore: 0, embedTokens: 0, mode: "empty" };
  const qTerms = [...new Set(terms(context ? context + " " + query : query))];
  const bm = pool.map((c) => bm25(qTerms, c));
  const bmMax = Math.max(1e-6, ...bm);
  let qv = null;
  let embedTokens = 0;
  const target = embedTarget();
  const key = embedKey(target);
  if (target && pool.some((c) => c.vec && c.embed === key)) {
    try {
      const r = await embedTexts([context ? `${context}\n${query}` : query], "query", target);
      qv = r.vecs[0];
      embedTokens = r.tokens;
    } catch (e) {
      console.warn("Nhúng câu hỏi lỗi, chỉ tìm theo từ khóa:", e.message);
    }
  }
  const scored = pool.map((c, i) => {
    const kw = bm[i] / bmMax; // 0..1
    const vs = qv && c.vec && c.embed === key && c.vec.length === qv.length ? dot(qv, c.vec) : null;
    const s = vs === null ? kw * 0.75 : vs + 0.25 * kw;
    return { c, s, vs, kw };
  });
  scored.sort((a, b) => b.s - a.s);
  const perDoc = {};
  const picked = [];
  for (const x of scored) {
    if ((perDoc[x.c.docId] || 0) >= 5) continue;
    perDoc[x.c.docId] = (perDoc[x.c.docId] || 0) + 1;
    picked.push({ docId: x.c.docId, head: x.c.head, text: x.c.text, score: x.s });
    if (picked.length >= k) break;
  }
  // độ liên quan để quyết định câu hỏi có đúng phạm vi không
  const top = scored[0];
  const topScore = top ? (top.vs !== null ? top.vs : Math.min(1, top.kw) * 0.7) : 0;
  return { chunks: picked, topScore, embedTokens, mode: qv ? "hybrid" : "keyword" };
}

// ---------------- thêm / cập nhật tài liệu ----------------
const EXTS = [".docx", ".pdf", ".txt", ".md"];

export function listDocuments() {
  return qa("SELECT id,title,category,filename,ext,size,status,error,chunks,chars,enabled,public,embed_model,bots,created_at,updated_at FROM documents ORDER BY category, title");
}

export function publicDocuments(bot = null) {
  return qa("SELECT id,title,category,ext,public,bots FROM documents WHERE enabled=1 AND status='ready' ORDER BY category, title")
    .filter((d) => docForBot(d, bot))
    .map(({ bots, ...d }) => d);
}

/**
 * Thêm tài liệu mới hoặc thay nội dung tài liệu cũ (replaceId).
 * Đọc nội dung + chia đoạn ngay; nhúng vector chạy nền rồi cập nhật trạng thái.
 */
export async function addDocument({ fileName, buf, title, category = "", isPublic = false, replaceId = null, bots }) {
  const ext = path.extname(fileName || "").toLowerCase();
  if (!EXTS.includes(ext)) throw new Error("Chỉ nhận file .docx, .pdf, .txt, .md");
  if (buf.length > 30e6) throw new Error("File quá lớn (tối đa 30 MB)");
  if (!replaceId) {
    const n = q1("SELECT COUNT(*) AS n FROM documents").n;
    const lim = limits();
    if (n >= lim.maxDocs) throw new Error(`Bản ${lim.editionName} cho phép tối đa ${lim.maxDocs} tài liệu. Xóa bớt tài liệu cũ hoặc nâng cấp bản Advanced.`);
  }
  const md = await fileToMarkdown(buf, ext);
  const parts = chunkText(md);
  if (!parts.length) throw new Error("Không đọc được nội dung tài liệu.");
  const sha = createHash("sha256").update(buf).digest("hex");
  title = String(title || path.basename(fileName, ext)).trim().slice(0, 200);
  const now = nowIso();
  let id = replaceId;
  tx(() => {
    if (id) {
      run("UPDATE documents SET title=?, category=?, filename=?, ext=?, size=?, sha256=?, status='processing', error=NULL, chunks=?, chars=?, public=?, embed_model=NULL, updated_at=? WHERE id=?",
        title, category, fileName, ext, buf.length, sha, parts.length, md.length, isPublic ? 1 : 0, now, id);
      if (bots !== undefined) run("UPDATE documents SET bots=? WHERE id=?", cleanBotList(bots), id);
      run("DELETE FROM chunks WHERE doc_id=?", id);
    } else {
      id = Number(run("INSERT INTO documents(title,category,filename,ext,size,sha256,status,chunks,chars,public,bots,created_at,updated_at) VALUES(?,?,?,?,?,?,'processing',?,?,?,?,?,?)",
        title, category, fileName, ext, buf.length, sha, parts.length, md.length, isPublic ? 1 : 0, cleanBotList(bots), now, now).lastInsertRowid);
    }
    const ins = (i, p) => run("INSERT INTO chunks(doc_id,idx,section,text) VALUES(?,?,?,?)", id, i, p.section, p.text);
    parts.forEach((p, i) => ins(i, p));
  });
  writeFileSync(path.join(UPLOAD_DIR, `${id}${ext}`), buf);
  writeFileSync(path.join(UPLOAD_DIR, `${id}.md`), md);
  embedDocument(id).catch((e) => console.error("embed", id, e.message));
  return { id, title, chunks: parts.length, chars: md.length };
}

// Các lần tạo vector chạy lần lượt (không gửi dồn cùng lúc khi tải nhiều tài liệu).
let embedChain = Promise.resolve();
// Tài liệu làm dở đánh dấu embed_model = "partial:<model>"; tìm kiếm chỉ dùng vector khi embed_model đúng bằng model hiện tại.
const PARTIAL = "partial:";

/** Nhúng vector cho các đoạn của 1 tài liệu (chạy nền, xếp hàng). Làm tiếp phần còn thiếu nếu lần trước bị dừng giữa chừng. */
export function embedDocument(id) {
  const p = embedChain.then(() => embedOne(id));
  embedChain = p.catch(() => {});
  return p;
}

async function embedOne(id) {
  const target = embedTarget();
  const key = embedKey(target);
  const doc = q1("SELECT embed_model FROM documents WHERE id=?", id);
  if (!doc) return 0;
  if (target && doc.embed_model !== PARTIAL + key) run("UPDATE chunks SET vec=NULL WHERE doc_id=?", id);
  const rows = qa("SELECT c.id, c.section, c.text, d.title FROM chunks c JOIN documents d ON d.id=c.doc_id WHERE c.doc_id=? AND c.vec IS NULL ORDER BY c.idx", id);
  let tokens = 0;
  try {
    if (target && rows.length) {
      run("UPDATE documents SET embed_model=? WHERE id=?", PARTIAL + key, id);
      const r = await embedTexts(rows.map((r) => `${r.title}${r.section ? " › " + r.section : ""}\n${r.text}`), "doc", target, {
        onBatch: (start, vecs) => tx(() => vecs.forEach((v, j) => run("UPDATE chunks SET vec=? WHERE id=?", pack(v), rows[start + j].id))),
      });
      tokens = r.tokens;
    }
    run("UPDATE documents SET status='ready', error=NULL, embed_model=?, updated_at=? WHERE id=?", key || null, nowIso(), id);
  } catch (e) {
    // vẫn dùng được bằng tìm kiếm từ khóa; phần vector đã làm được giữ lại để làm tiếp
    const total = q1("SELECT COUNT(*) AS n FROM chunks WHERE doc_id=?", id).n;
    const done = total - q1("SELECT COUNT(*) AS n FROM chunks WHERE doc_id=? AND vec IS NULL", id).n;
    const why =
      e.status === 429
        ? (e.daily ? "Khóa AI đã hết lượt tạo vector trong ngày" : "Nguồn AI đang giới hạn số lượt (thường gặp với khóa miễn phí)") +
          `. Đã xong ${done}/${total} đoạn, hệ thống tự làm tiếp sau.`
        : "Chưa tạo được vector (" + e.message.slice(0, 200) + ").";
    run("UPDATE documents SET status='ready', error=?, embed_model=?, updated_at=? WHERE id=?", why + " Tài liệu vẫn dùng được, tìm theo từ khóa.", target ? PARTIAL + key : null, nowIso(), id);
  }
  loadIndex();
  return tokens;
}

/**
 * Gọi định kỳ (mỗi phút / mỗi lần Cron đánh thức): làm tiếp vector cho 1 tài liệu còn thiếu.
 * Chờ 3 phút sau lần thử trước; hết lượt trong ngày thì chờ 1 giờ; lỗi khác (sai khóa…) thì 30 phút.
 */
let resumeBusy = false;
export function resumeEmbedding() {
  const target = embedTarget();
  if (resumeBusy || !target) return;
  const d = q1(
    "SELECT id, error, updated_at FROM documents WHERE status='ready' AND enabled=1 AND error IS NOT NULL AND (embed_model IS NULL OR embed_model=?) ORDER BY updated_at LIMIT 1",
    PARTIAL + embedKey(target),
  );
  if (!d) return;
  const wait = /trong ngày/.test(d.error) ? 60 : /giới hạn số lượt/.test(d.error) ? 3 : 30;
  if (Date.now() - Date.parse(d.updated_at) < wait * 60_000) return;
  resumeBusy = true;
  embedDocument(d.id).finally(() => (resumeBusy = false));
}

/** Nhúng lại toàn bộ (sau khi đổi nguồn AI / model nhúng). */
export async function reindexAll() {
  const ids = qa("SELECT id FROM documents WHERE status!='error'").map((r) => r.id);
  for (const id of ids) {
    run("UPDATE documents SET status='processing' WHERE id=?", id);
    await embedDocument(id);
  }
  return ids.length;
}

export function updateDocument(id, p) {
  const d = q1("SELECT * FROM documents WHERE id=?", id);
  if (!d) throw new Error("Không tìm thấy tài liệu");
  run("UPDATE documents SET title=?, category=?, enabled=?, public=?, updated_at=? WHERE id=?",
    String(p.title ?? d.title).slice(0, 200), String(p.category ?? d.category).slice(0, 100),
    p.enabled === undefined ? d.enabled : p.enabled ? 1 : 0, p.public === undefined ? d.public : p.public ? 1 : 0, nowIso(), id);
  if (p.bots !== undefined) run("UPDATE documents SET bots=? WHERE id=?", cleanBotList(p.bots), id);
  loadIndex();
}

export function deleteDocument(id) {
  const d = q1("SELECT ext FROM documents WHERE id=?", id);
  if (!d) return;
  run("DELETE FROM documents WHERE id=?", id);
  for (const f of [`${id}${d.ext}`, `${id}.md`]) rmSync(path.join(UPLOAD_DIR, f), { force: true });
  loadIndex();
}

/** File gốc để tải về (chỉ tài liệu được đánh dấu công khai, trừ khi admin). */
export function documentFile(id, admin = false) {
  const d = q1("SELECT * FROM documents WHERE id=?", id);
  if (!d || (!admin && (!d.public || !d.enabled))) return null;
  const f = path.join(UPLOAD_DIR, `${id}${d.ext}`);
  if (!existsSync(f)) return null;
  return { doc: d, buf: readFileSync(f) };
}

export function documentText(id) {
  const f = path.join(UPLOAD_DIR, `${id}.md`);
  return existsSync(f) ? readFileSync(f, "utf8") : "";
}
