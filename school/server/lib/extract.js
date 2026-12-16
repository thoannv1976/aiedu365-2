// Đọc nội dung tài liệu: .docx, .pdf, .txt, .md → văn bản Markdown.
import { unzipSync, strFromU8 } from "fflate";
import { XMLParser } from "fast-xml-parser";
import { extractText, getDocumentProxy } from "unpdf";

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


/** Buffer .pdf → văn bản, có đánh dấu số trang để chatbot trích nguồn. */
export async function pdfToText(buf) {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const pages = text.map((t, i) => ({ n: i + 1, t: t.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() })).filter((p) => p.t);
  const chars = pages.reduce((s, p) => s + p.t.length, 0);
  if (chars < Math.max(100, totalPages * 20))
    throw new Error("PDF dạng ảnh scan (không có lớp chữ). Vui lòng tải bản Word hoặc PDF có chữ.");
  return pages.map((p) => `## Trang ${p.n}\n\n${p.t}`).join("\n\n");
}

/** Chọn cách đọc theo đuôi file. */
export async function fileToMarkdown(buf, ext) {
  ext = String(ext || "").toLowerCase();
  if (ext === ".docx") return docxToMarkdown(buf);
  if (ext === ".pdf") return pdfToText(buf);
  if ([".txt", ".md", ".markdown", ".csv"].includes(ext)) return Buffer.from(buf).toString("utf8").replace(/^\ufeff/, "");
  throw new Error("Chỉ nhận file .docx, .pdf, .txt, .md");
}
