// Trích thư mời .docx → Markdown, tách thông tin khóa học, chia đoạn.
// Dùng chung cho: server (admin tải thư mời lên) và scripts/build_index.mjs.
import { unzipSync, strFromU8 } from "fflate";
import { XMLParser } from "fast-xml-parser";

// ---------------- DOCX → Markdown ----------------
const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "",
  trimValues: false,
  parseTagValue: false,
  processEntities: true,
});

const tagOf = (n) => Object.keys(n).find((k) => k !== ":@");
const kids = (n) => n[tagOf(n)] || [];
const attr = (n, a) => n[":@"]?.[a];

const clean = (t) => t.replace(/ /g, " ").replace(/\t/g, " ").replace(/ {2,}/g, " ").trim();

/** Toàn bộ chữ trong 1 nút (đệ quy), xử lý tab/xuống dòng. */
function textOf(node, out = []) {
  const tag = tagOf(node);
  if (tag === "#text") out.push(node["#text"]);
  else if (tag === "w:t") for (const k of kids(node)) out.push(k["#text"] ?? "");
  else if (tag === "w:tab") out.push(" ");
  else if (tag === "w:br" || tag === "w:cr") out.push("\n");
  else if (tag === "w:delText" || tag === "w:instrText" || tag === "w:pPr" || tag === "w:rPr") return out;
  else for (const k of kids(node)) textOf(k, out);
  return out;
}

function find(node, tag) {
  return kids(node).find((k) => tagOf(k) === tag);
}

function paraMd(p) {
  const text = clean(textOf(p).join(""));
  if (!text) return "";
  const pPr = find(p, "w:pPr");
  const style = ((pPr && attr(find(pPr, "w:pStyle") || {}, "w:val")) || "").toLowerCase();
  const h = style.match(/^heading(\d)/);
  if (h) return "#".repeat(Math.min(Number(h[1]), 4) + 1) + " " + text;
  if (style === "title") return "## " + text;
  if (style.startsWith("list") || (pPr && find(pPr, "w:numPr"))) return "- " + text;
  // đoạn toàn chữ in đậm, ngắn → tiêu đề nhỏ
  const runs = kids(p).filter((k) => tagOf(k) === "w:r" && clean(textOf(k).join("")));
  const bold = (r) => {
    const rPr = find(r, "w:rPr");
    const b = rPr && find(rPr, "w:b");
    return b && !["0", "false"].includes(attr(b, "w:val"));
  };
  if (runs.length && runs.every(bold) && text.length < 160) return `**${text}**`;
  return text;
}

function cellText(tc) {
  const parts = [];
  for (const k of kids(tc)) {
    const t = tagOf(k);
    if (t === "w:p") {
      const s = clean(textOf(k).join(""));
      if (s) parts.push(s);
    } else if (t === "w:tbl") {
      for (const tr of kids(k).filter((x) => tagOf(x) === "w:tr"))
        parts.push(
          kids(tr)
            .filter((x) => tagOf(x) === "w:tc")
            .map((c) => clean(textOf(c).join(" ")))
            .filter(Boolean)
            .join(" | ")
        );
    }
  }
  return parts.join("<br>").replace(/\|/g, "/");
}

function tableMd(tbl) {
  const rows = [];
  for (const tr of kids(tbl).filter((x) => tagOf(x) === "w:tr")) {
    const cells = kids(tr)
      .filter((x) => tagOf(x) === "w:tc")
      .map(cellText);
    if (cells.some(Boolean)) rows.push(cells);
  }
  if (!rows.length) return "";
  if (rows.every((r) => r.length === 1)) return rows.map((r) => r[0].replace(/<br>/g, "\n")).join("\n");
  const w = Math.max(...rows.map((r) => r.length));
  const pad = rows.map((r) => r.concat(Array(w - r.length).fill("")));
  return [`| ${pad[0].join(" | ")} |`, "|" + "---|".repeat(w), ...pad.slice(1).map((r) => `| ${r.join(" | ")} |`)].join("\n");
}

/** Buffer .docx → Markdown */
export function docxToMarkdown(buf) {
  const files = unzipSync(new Uint8Array(buf), { filter: (f) => f.name === "word/document.xml" });
  const xml = files["word/document.xml"];
  if (!xml) throw new Error("Không đọc được nội dung file .docx");
  const tree = parser.parse(strFromU8(xml));
  const docNode = tree.find((n) => tagOf(n) === "w:document");
  const body = docNode && find(docNode, "w:body");
  if (!body) throw new Error("File .docx không có phần nội dung");
  const out = [];
  for (const n of kids(body)) {
    const t = tagOf(n);
    const s = t === "w:p" ? paraMd(n) : t === "w:tbl" ? tableMd(n) : "";
    if (s) out.push(s);
  }
  return out.join("\n\n");
}

// ---------------- Thông tin khóa học ----------------
const strip = (s) => s.replace(/\*\*/g, "").replace(/<br>/g, " ").replace(/\s+/g, " ").trim();
const toISO = (d, m, y) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function parseDates(s) {
  let m = s.match(/(\d{1,2})\/(\d{1,2})\s*[–-]\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return [toISO(m[1], m[2], m[5]), toISO(m[3], m[4], m[5])];
  m = s.match(/(\d{1,2})\s*[–-]\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return [toISO(m[1], m[3], m[4]), toISO(m[2], m[3], m[4])];
  m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return [toISO(m[1], m[2], m[3]), toISO(m[1], m[2], m[3])];
  return [null, null];
}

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

/** Đọc mã, tiêu đề, thời gian, học phí, hạn đăng ký, ưu đãi… từ Markdown thư mời. */
export function courseInfo({ code, short, status }, md) {
  const lines = md.split("\n").map((l) => l.trim()).filter(Boolean);
  const titleLines = [];
  for (const l of lines) {
    if (/^\*\*(KHÓA|ỨNG DỤNG|VÀ |TRONG |ĐIỆN TỬ|CÔNG NGHỆ|ĐẢM BẢO|QUẢN LÝ|NHÂN SỰ|XUẤT BẢN|HỆ THỐNG|CHUYỂN|ĐỔI MỚI|Giải pháp|để xây)/.test(l)) titleLines.push(strip(l));
    if (titleLines.length && l.startsWith("|")) break;
  }
  const strip1 = lines.find((l) => /THỜI GIAN/.test(l) && /HỌC PHÍ/.test(l)) || "";
  const cells = strip1.split("|").map(strip).filter(Boolean);
  const time = (cells.find((c) => c.toUpperCase().startsWith("THỜI GIAN")) || "").replace(/^[^0-9]*?(?=\d)/, "").trim();
  const fee = (cells.find((c) => /HỌC PHÍ/.test(c)) || "").replace(/HỌC PHÍ( \(GỒM VAT\))?/, "").trim();
  const [start, end] = parseDates(time);
  const deadlineLine = lines.find((l) => /Hạn đăng ký/.test(l)) || "";
  const dl = deadlineLine.match(/(\d{2}\/\d{2}\/\d{4})/);
  const offerStart = lines.findIndex((l) => /^ƯU ĐÃI/.test(l));
  // mã khóa: lấy từ tham số, hoặc đọc "KHÓA 55" trong tiêu đề
  const autoCode = (titleLines.join(" ").match(/KHÓA\s*(\d{1,3})/) || [])[1];
  return {
    code: code || (autoCode ? "K" + autoCode : ""),
    short: short || titleLines.slice(0, 2).join(" ").replace(/^KHÓA\s*\d+\s*[:–-]\s*/, "").slice(0, 90),
    title: titleLines.join(" ").replace(/\s+/g, " "),
    time,
    start,
    end,
    fee,
    deadline: dl ? dl[1] : "",
    venue: (md.match(/Tầng 7, TTTM Vân Hồ, 51 Lê Đại Hành[^|.\n]*/) || [""])[0].trim() || "Hà Nội",
    status: status || "upcoming",
    offers: offerLines(lines, offerStart),
    org: orgRows(lines),
  };
}

// ---------------- Chia đoạn ----------------
const MAX_CHARS = 1500;

export function chunkMarkdown(code, title, md) {
  const body = md.replace(/\r\n/g, "\n").replace(/^---[\s\S]*?---\n/, "");
  const paras = body.split(/\n\n+/);
  const chunks = [];
  let section = "Thư mời";
  let buf = [];
  let len = 0;
  const flush = () => {
    const text = buf.join("\n\n").trim();
    if (text.length > 40) chunks.push({ section, text });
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
    if (/^(\*\*)?PHỤ LỤC \d+/.test(p) && p.length < 80) {
      flush();
      section = strip(p);
    } else if (/^\*\*.+\*\*$/.test(p) && p.length < 200 && len > 400) {
      flush();
    }
    if (p.startsWith("|") && p.length > MAX_CHARS) {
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

/** Danh sách trường đã tham dự (bảng phụ lục trong thư mời). */
export function parseSchools(md) {
  const seg = md.replace(/\r\n/g, "\n").split("DANH SÁCH CÁC TRƯỜNG ĐÃ THAM DỰ")[1]?.split(/\*\*PHỤ LỤC/)[0] || "";
  return seg
    .split("\n")
    .filter((l) => /^\| \d+ \|/.test(l))
    .map((l) => l.split("|").map((c) => c.trim()).filter(Boolean))
    .map(([, khoa, ten, dp]) => ({ khoa, ten, dp }));
}
