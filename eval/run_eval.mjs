// node eval/run_eval.mjs [http://localhost:8080]
import { readFileSync } from "node:fs";
const base = process.argv[2] || "http://localhost:8787";
const qs = JSON.parse(readFileSync(new URL("./questions.json", import.meta.url), "utf8"));
async function ask(q) {
  const r = await fetch(base + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uid: "eval" + Math.random().toString(36).slice(2, 10), messages: [{ role: "user", content: q }] }) });
  if (r.status === 429) return "[ERROR] 429 vượt giới hạn câu hỏi/giờ (giới hạn theo IP: chạy lại sau 1 giờ hoặc nâng giới hạn trong admin)";
  const t = await r.text();
  let out = "", ev = "";
  for (const line of t.split("\n")) {
    if (line.startsWith("event:")) ev = line.slice(6).trim();
    else if (line.startsWith("data:") && ev === "delta") out += JSON.parse(line.slice(5)).t;
    else if (line.startsWith("data:") && ev === "error") out += "[ERROR] " + line;
  }
  return out;
}
let pass = 0;
const results = [];
for (let i = 0; i < qs.length; i += 4) {
  const batch = qs.slice(i, i + 4);
  const ans = await Promise.all(batch.map((x) => ask(x.q)));
  batch.forEach((x, j) => {
    const a = ans[j];
    const miss = x.expect.filter((e) => !a.toLowerCase().includes(e.toLowerCase()));
    const ok = miss.length === 0 && !a.includes("[ERROR]") && a.includes("<<GOI_Y>>");
    if (ok) pass++;
    results.push({ q: x.q, ok, miss, a });
    console.log(`${ok ? "ĐẠT " : "SAI "} ${x.q}${miss.length ? "  (thiếu: " + miss.join(", ") + ")" : ""}${a.includes("<<GOI_Y>>") ? "" : " [không có gợi ý]"}`);
  });
}
console.log(`\nKết quả: ${pass}/${qs.length}`);
import("node:fs").then((fs) => fs.writeFileSync(new URL("./last_run.json", import.meta.url), JSON.stringify(results, null, 2)));
