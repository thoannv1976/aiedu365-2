// Dựng chỉ mục tìm kiếm từ knowledge/*.md
//   node scripts/build_index.mjs
// Kết quả: server/data/index.json (đoạn văn + vector), server/data/courses.json, web/data/courses.json
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KDIR = path.join(ROOT, "knowledge");
const PROJECT = process.env.GCP_PROJECT || "aiedu365ferris";
const EMBED_MODEL = process.env.EMBED_MODEL || "gemini-embedding-001";
const EMBED_REGION = process.env.EMBED_REGION || "us-central1";
const DIM = 768;
const MAX_CHARS = 1500;

const sources = JSON.parse(readFileSync(path.join(ROOT, "scripts/sources.json"), "utf8")).courses;

function token() {
  if (process.env.VERTEX_ACCESS_TOKEN) return process.env.VERTEX_ACCESS_TOKEN;
  return execSync("gcloud auth print-access-token", { encoding: "utf8" }).trim();
}

// ---------- tách thông tin khóa học ----------
const strip = (s) => s.replace(/\*\*/g, "").replace(/<br>/g, " ").replace(/\s+/g, " ").trim();

function toISO(d, m, y) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseDates(s) {
  // "14 – 15/01/2027", "30/11 – 01/12/2026", "20/01/2027 (Thứ Tư)", "09 – 13/11/2026"
  let m = s.match(/(\d{1,2})\/(\d{1,2})\s*[–-]\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return [toISO(m[1], m[2], m[5]), toISO(m[3], m[4], m[5])];
  m = s.match(/(\d{1,2})\s*[–-]\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return [toISO(m[1], m[3], m[4]), toISO(m[2], m[3], m[4])];
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return [toISO(m[1], m[2], m[3]), toISO(m[1], m[2], m[3])];
  return [null, null];
}

function courseInfo(src, md) {
  const lines = md.split("\n").map((l) => l.trim()).filter(Boolean);
  const titleLines = [];
  for (const l of lines) {
    if (/^\*\*(KHÓA|ỨNG DỤNG|VÀ |TRONG |ĐIỆN TỬ|CÔNG NGHỆ|ĐẢM BẢO|QUẢN LÝ|NHÂN SỰ|XUẤT BẢN|HỆ THỐNG|CHUYỂN|ĐỔI MỚI|Giải pháp|để xây)/.test(l)) titleLines.push(strip(l));
    if (titleLines.length && l.startsWith("|")) break;
  }
  const strip1 = lines.find((l) => /THỜI GIAN/.test(l) && /HỌC PHÍ/.test(l)) || "";
  const cells = strip1.split("|").map(strip).filter(Boolean);
  const get = (k) => (cells.find((c) => c.toUpperCase().startsWith(k)) || "").replace(/^[^0-9]*?(?=\d)/, "").trim();
  const time = get("THỜI GIAN");
  const fee = (cells.find((c) => /HỌC PHÍ/.test(c)) || "").replace(/HỌC PHÍ( \(GỒM VAT\))?/, "").trim();
  const [start, end] = parseDates(time);
  const deadlineLine = lines.find((l) => /Hạn đăng ký/.test(l)) || "";
  const dl = deadlineLine.match(/(\d{2}\/\d{2}\/\d{4})/);
  const offerStart = lines.findIndex((l) => /^ƯU ĐÃI/.test(l));
  return {
    code: src.code,
    short: src.title,
    title: titleLines.join(" ").replace(/\s+/g, " "),
    time,
    start,
    end,
    fee,
    deadline: dl ? dl[1] : "",
    venue: (md.match(/Tầng 7, TTTM Vân Hồ, 51 Lê Đại Hành[^|.\n]*/) || [""])[0].trim() || "Hà Nội",
    status: src.status,
    letter: src.code + ".pdf",
    offers: offerLines(lines, offerStart),
    org: orgRows(lines),
  };
}

// đoạn ƯU ĐÃI ở trang 1 thư mời
function offerLines(lines, start) {
  if (start < 0) return [];
  const out = [lines[start]];
  for (let i = start + 1; i < lines.length && out.length < 14; i++) {
    const l = lines[i];
    if (l.startsWith("**") || l.startsWith("|") || /^Kính gửi/.test(l)) break;
    out.push(l);
  }
  return out;
}

// bảng THÔNG TIN TỔ CHỨC: đối tượng, học phí gồm gì, chuẩn bị, hạn đăng ký
function orgRows(lines) {
  const keys = ["Thời gian", "Địa điểm", "Đối tượng", "Học phí", "Chuẩn bị", "Hạn đăng ký"];
  const rows = {};
  for (const l of lines) {
    if (!l.startsWith("|")) continue;
    const cells = l.split("|").map((c) => c.trim()).filter(Boolean);
    if (cells.length === 2 && keys.includes(cells[0]) && !rows[cells[0]]) rows[cells[0]] = strip(cells[1]);
  }
  return rows;
}

// ---------- chia đoạn ----------
function chunk(code, title, md) {
  const body = md.replace(/^---[\s\S]*?---\n/, "");
  const paras = body.split(/\n\n+/);
  const chunks = [];
  let section = "Thư mời";
  let buf = [];
  let len = 0;
  const flush = () => {
    const text = buf.join("\n\n").trim();
    if (text.length > 40) chunks.push({ code, section, text });
    buf = [];
    len = 0;
  };
  const pushPiece = (p) => {
    if (len + p.length > MAX_CHARS && len > 0) flush();
    buf.push(p);
    len += p.length;
  };
  for (const raw of paras) {
    const p = raw.trim();
    if (!p) continue;
    if (/^\*\*PHỤ LỤC \d+/.test(p)) {
      flush();
      section = strip(p);
    } else if (/^\*\*.+\*\*$/.test(p) && p.length < 200 && len > 400) {
      flush();
    }
    if (p.startsWith("|") && p.length > MAX_CHARS) {
      // bảng dài: tách theo dòng, giữ dòng tiêu đề
      const rows = p.split("\n");
      const header = rows.slice(0, 2).join("\n");
      let part = [header];
      let plen = header.length;
      for (const r of rows.slice(2)) {
        if (plen + r.length > MAX_CHARS && part.length > 1) {
          pushPiece(part.join("\n"));
          flush();
          part = [header];
          plen = header.length;
        }
        part.push(r);
        plen += r.length;
      }
      pushPiece(part.join("\n"));
      continue;
    }
    pushPiece(p);
  }
  flush();
  return chunks.map((c, i) => ({
    id: `${code}-${String(i).padStart(3, "0")}`,
    code,
    section: c.section,
    text: c.text,
    head: `[${code} – ${title}] ${c.section}`,
  }));
}

// ---------- nhúng vector ----------
async function embed(texts, tok) {
  const url = `https://${EMBED_REGION}-aiplatform.googleapis.com/v1/projects/${PROJECT}/locations/${EMBED_REGION}/publishers/google/models/${EMBED_MODEL}:predict`;
  const out = [];
  for (const t of texts) {
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: [{ content: t.slice(0, 7000), task_type: "RETRIEVAL_DOCUMENT" }],
          parameters: { outputDimensionality: DIM },
        }),
      });
      if (r.ok) {
        const d = await r.json();
        const v = d.predictions[0].embeddings.values;
        const n = Math.hypot(...v);
        out.push(v.map((x) => Math.round((x / n) * 1e5) / 1e5));
        break;
      }
      if (attempt >= 5) throw new Error(`embed ${r.status}: ${await r.text()}`);
      await new Promise((s) => setTimeout(s, 2000 * (attempt + 1)));
    }
    if (out.length % 50 === 0) console.log(`  đã nhúng ${out.length}/${texts.length}`);
  }
  return out;
}

async function main() {
  const files = new Set(readdirSync(KDIR));
  const courses = [];
  let chunks = [];
  for (const s of sources) {
    if (!files.has(`${s.code}.md`)) continue;
    const md = readFileSync(path.join(KDIR, `${s.code}.md`), "utf8").replace(/\r\n/g, "\n");
    const info = courseInfo(s, md);
    courses.push(info);
    chunks = chunks.concat(chunk(s.code, s.title, md));
  }
  console.log(`${courses.length} khóa, ${chunks.length} đoạn`);
  for (const c of courses) console.log(`  ${c.code} | ${c.time} | ${c.start}→${c.end} | ${c.fee} | hạn ${c.deadline}`);

  // danh sách trường đã tham dự (Phụ lục của thư mời K51)
  const k51 = readFileSync(path.join(KDIR, "K51.md"), "utf8").replace(/\r\n/g, "\n");
  const seg = k51.split("DANH SÁCH CÁC TRƯỜNG ĐÃ THAM DỰ")[1]?.split(/\*\*PHỤ LỤC/)[0] || "";
  const schools = seg
    .split("\n")
    .filter((l) => /^\| \d+ \|/.test(l))
    .map((l) => l.split("|").map((c) => c.trim()).filter(Boolean))
    .map(([, khoa, ten, dp]) => ({ khoa, ten, dp }));
  writeFileSync(path.join(ROOT, "server/data/facts.json"), JSON.stringify({ schools }, null, 2));
  console.log(`${schools.length} trường đã tham dự`);

  if (process.env.COURSES_ONLY) {
    for (const dir of ["server/data", "web/data"]) writeFileSync(path.join(ROOT, dir, "courses.json"), JSON.stringify(courses, null, 2));
    console.log("Đã ghi courses.json (giữ nguyên index.json).");
    return;
  }
  if (process.env.DRY) {
    for (const c of chunks.slice(0, 3)) console.log(c.head, "\n", c.text.slice(0, 200));
    console.log("độ dài đoạn tối đa:", Math.max(...chunks.map((c) => c.text.length)));
    return;
  }
  const tok = token();
  const vecs = await embed(chunks.map((c) => `${c.head}\n${c.text}`), tok);
  chunks.forEach((c, i) => (c.v = vecs[i]));

  for (const dir of ["server/data", "web/data"]) mkdirSync(path.join(ROOT, dir), { recursive: true });
  writeFileSync(path.join(ROOT, "server/data/index.json"), JSON.stringify({ model: EMBED_MODEL, dim: DIM, chunks }));
  writeFileSync(path.join(ROOT, "server/data/courses.json"), JSON.stringify(courses, null, 2));
  writeFileSync(path.join(ROOT, "web/data/courses.json"), JSON.stringify(courses, null, 2));
  console.log("Xong.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
