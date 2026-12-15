// Tìm đoạn thư mời liên quan: kết hợp vector (ngữ nghĩa) + từ khóa + mã khóa học.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { embedQuery } from "./google.js";

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const index = JSON.parse(readFileSync(path.join(DATA, "index.json"), "utf8"));
export const courses = JSON.parse(readFileSync(path.join(DATA, "courses.json"), "utf8"));
const CODES = new Set(courses.map((c) => c.code));

const norm = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

for (const c of index.chunks) c.n = norm(c.head + " " + c.text);

const STOP = new Set(
  "cac cua cho la va co khong nhung duoc trong the nao bao nhieu gi ve mot nhu toi minh thi hay khi nay do voi tu den".split(" ")
);

/** Tìm mã khóa (K51, khóa 55, khoá 21…) được nhắc trong câu hỏi. */
export function detectCodes(text) {
  const out = new Set();
  const t = norm(text);
  for (const m of t.matchAll(/\b(?:k|khoa|khoa hoc|khoa tap huan)\s*\.?\s*(\d{2})\b/g)) {
    const code = "K" + m[1];
    if (CODES.has(code)) out.add(code);
  }
  return [...out];
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/**
 * @returns {{chunks: Array, codes: string[], topScore: number}}
 */
export async function retrieve(query, { k = 8, contextText = "" } = {}) {
  const codes = detectCodes(query);
  const ctxCodes = codes.length ? [] : detectCodes(contextText);
  const qv = await embedQuery(contextText ? `${contextText}\n${query}` : query);
  const terms = [...new Set(norm(query).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w)))];

  const scored = index.chunks.map((c) => {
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

  // đa dạng: tối đa 4 đoạn/khóa khi người hỏi không chỉ định khóa
  const perCourse = {};
  const picked = [];
  const limit = codes.length === 1 ? k : 4;
  for (const { c, s } of scored) {
    if ((perCourse[c.code] || 0) >= limit) continue;
    perCourse[c.code] = (perCourse[c.code] || 0) + 1;
    picked.push({ ...c, score: s });
    if (picked.length >= k) break;
  }
  return { chunks: picked, codes: codes.length ? codes : ctxCodes, topScore: scored[0]?.s || 0 };
}
