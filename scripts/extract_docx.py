"""Trích nội dung thư mời (.docx) thành Markdown cho chatbot.

Dùng:  python scripts/extract_docx.py            (đọc scripts/sources.json)
Kết quả: knowledge/<code>.md
"""
import json
import re
import sys
from pathlib import Path

import docx
from docx.document import Document as _Doc
from docx.oxml.ns import qn
from docx.table import Table
from docx.text.paragraph import Paragraph

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "knowledge"


def iter_blocks(doc):
    body = doc.element.body
    for child in body.iterchildren():
        if child.tag == qn("w:p"):
            yield Paragraph(child, doc)
        elif child.tag == qn("w:tbl"):
            yield Table(child, doc)


def clean(t: str) -> str:
    t = t.replace(" ", " ").replace("\t", " ")
    return re.sub(r"[ ]{2,}", " ", t).strip()


def cell_text(cell) -> str:
    parts = []
    for p in cell.paragraphs:
        s = clean(p.text)
        if s:
            parts.append(s)
    for t in cell.tables:  # bảng lồng
        for r in t.rows:
            parts.append(" | ".join(clean(c.text) for c in r.cells if clean(c.text)))
    return "<br>".join(parts).replace("|", "/") if parts else ""


def table_md(tbl: Table) -> str:
    rows = []
    for r in tbl.rows:
        cells = []
        prev = None
        for c in r.cells:
            if prev is not None and c._tc is prev:  # ô gộp ngang
                continue
            prev = c._tc
            cells.append(cell_text(c))
        if any(cells):
            rows.append(cells)
    if not rows:
        return ""
    if len(rows[0]) == 1 and all(len(r) == 1 for r in rows):
        return "\n".join(r[0].replace("<br>", "\n") for r in rows)
    w = max(len(r) for r in rows)
    rows = [r + [""] * (w - len(r)) for r in rows]
    out = ["| " + " | ".join(rows[0]) + " |", "|" + "---|" * w]
    out += ["| " + " | ".join(r) + " |" for r in rows[1:]]
    return "\n".join(out)


def para_md(p: Paragraph) -> str:
    text = clean(p.text)
    if not text:
        return ""
    style = (p.style.name or "").lower() if p.style is not None else ""
    if style.startswith("heading"):
        lvl = re.findall(r"\d", style)
        n = min(int(lvl[0]) if lvl else 2, 4) + 1
        return "#" * n + " " + text
    if style.startswith("list") or style.startswith("bullet"):
        return "- " + text
    if style == "title":
        return "## " + text
    # đoạn toàn chữ in đậm, ngắn → coi như tiêu đề nhỏ
    runs = [r for r in p.runs if r.text.strip()]
    if runs and all(r.bold for r in runs) and len(text) < 160:
        return "**" + text + "**"
    return text


def extract(path: Path) -> str:
    d = docx.Document(str(path))
    lines = []
    for b in iter_blocks(d):
        s = table_md(b) if isinstance(b, Table) else para_md(b)
        if s:
            lines.append(s)
    return "\n\n".join(lines)


def main():
    src = json.loads((ROOT / "scripts" / "sources.json").read_text(encoding="utf-8"))
    OUT.mkdir(exist_ok=True)
    for c in src["courses"]:
        p = Path(c["file"])
        if not p.exists():
            print("THIẾU FILE:", c["code"], p, file=sys.stderr)
            continue
        body = extract(p)
        head = [
            "---",
            f"code: {c['code']}",
            f"title: \"{c['title']}\"",
            f"source_file: \"{p.name}\"",
            f"status: {c['status']}",
            "---",
            "",
        ]
        (OUT / f"{c['code']}.md").write_text("\n".join(head) + body + "\n", encoding="utf-8")
        print(f"{c['code']}: {len(body):>7} ký tự  ← {p.name}")


if __name__ == "__main__":
    main()
