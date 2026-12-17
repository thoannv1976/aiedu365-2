# -*- coding: utf-8 -*-
"""Gom ảnh chụp (đã che thông tin tài khoản) và vẽ sơ đồ kiến trúc cho tài liệu chức năng Chatbot."""
import os, shutil
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "img")
os.makedirs(IMG, exist_ok=True)
T = r"C:\Users\ADMIN\.claude\projects\D--K51---K56\9830b93e-fcb5-452c-99c3-41d2a592eee2\tool-results"
S = os.path.join(HERE, "..", "..", "school", "docs", "img")
copies = {
    "f01-chat-desktop.jpg": (T, "mcp-claude-in-chrome-blob-1797519002493-y56jjc.jpg"),
    "f02-chat-answer.jpg": (os.path.join(S, "hosting"), "h10-chat.jpg"),
    "f03-mobile-chat.jpg": (T, "mcp-Claude_Browser-blob-1797519027882-rerqrg.jpg"),
    "f04-mobile-bots.jpg": (T, "mcp-Claude_Browser-blob-1797519027882-v7t2pl.jpg"),
    "f05-admissions-form.jpg": (T, "mcp-claude-in-chrome-blob-1797519013458-98d9e3.jpg"),
    "f06-lead-form.jpg": (T, "mcp-claude-in-chrome-blob-1797519013458-v4sz5l.jpg"),
    "b00-setup.png": (S, "setup.png"),
    "b01-overview.jpg": (T, "mcp-claude-in-chrome-blob-1797518954970-ay8z28.jpg"),
    "b02-questions.jpg": (T, "mcp-claude-in-chrome-blob-1797518954970-nb5mf4.jpg"),
    "b03-documents.png": (os.path.join(S, "hosting"), "h08-documents.png"),
    "b04-bots.png": (os.path.join(S, "hosting"), "h09-bots.png"),
    "b05-bot-edit.jpg": (T, "mcp-claude-in-chrome-blob-1797518972225-yvin4r.jpg"),
    "b06-admissions.jpg": (T, "mcp-claude-in-chrome-blob-1797518992324-q1fcqs.jpg"),
    "b07-ai.jpg": (T, "mcp-claude-in-chrome-blob-1797518972225-m8atca.jpg"),
    "b08-limits.jpg": (T, "mcp-claude-in-chrome-blob-1797518992324-iz9p1c.jpg"),
    "b09-users.jpg": (T, "mcp-claude-in-chrome-blob-1797518992324-7q24d3.jpg"),
    "b10-system.jpg": (T, "mcp-claude-in-chrome-blob-1797518992324-p5ws9c.jpg"),
}
for dst, (d, src) in copies.items():
    shutil.copy(os.path.join(d, src), os.path.join(IMG, dst))

# ---------- sơ đồ kiến trúc ----------
W, H = 1800, 900
im = Image.new("RGB", (W, H), "white")
g = ImageDraw.Draw(im)
F = lambda s, b=False: ImageFont.truetype("C:/Windows/Fonts/" + ("arialbd.ttf" if b else "arial.ttf"), s)
NAVY, GOLD, LINE, SOFT, GREEN = (31, 56, 100), (245, 165, 36), (120, 132, 150), (233, 238, 247), (18, 128, 92)


def box(x, y, w, h, title, lines, fill=SOFT, edge=NAVY):
    g.rounded_rectangle((x, y, x + w, y + h), 22, fill=fill, outline=edge, width=4)
    g.text((x + w / 2, y + 34), title, font=F(34, True), fill=edge, anchor="mm")
    for i, t in enumerate(lines):
        g.text((x + 28, y + 80 + i * 40), "• " + t, font=F(27), fill=(26, 34, 51))


def arrow(x1, y1, x2, y2, label="", both=False):
    g.line((x1, y1, x2, y2), fill=LINE, width=6)
    import math
    for (ax, ay, bx, by) in ([(x1, y1, x2, y2)] + ([(x2, y2, x1, y1)] if both else [])):
        a = math.atan2(by - ay, bx - ax)
        p = [(bx, by), (bx - 26 * math.cos(a - 0.45), by - 26 * math.sin(a - 0.45)), (bx - 26 * math.cos(a + 0.45), by - 26 * math.sin(a + 0.45))]
        g.polygon(p, fill=LINE)
    if label:
        g.text(((x1 + x2) / 2, (y1 + y2) / 2 - 24), label, font=F(25), fill=(85, 94, 110), anchor="mm")


g.text((W / 2, 50), "Kiến trúc Chatbot AI hỏi đáp AIEDU365 (bản cài cho trường)", font=F(44, True), fill=NAVY, anchor="mm")
box(40, 130, 470, 300, "Người hỏi", ["Trang chat (máy tính, điện thoại)", "Nút chat nổi trên website trường", "Link riêng từng chatbot", "Phiếu xét tuyển, để lại thông tin"], fill=(255, 244, 222), edge=(176, 112, 0))
box(40, 520, 470, 300, "Cán bộ quản trị", ["Trang quản trị /admin/", "Tài liệu, chatbot, tuyển sinh", "Hội thoại, thống kê, chi phí", "Tài khoản, sao lưu, bản quyền"], fill=(255, 244, 222), edge=(176, 112, 0))
box(660, 200, 560, 560, "Máy chủ Chatbot", ["Node.js – Windows / hosting / Linux", "Đọc .docx .pdf .txt .md, chia đoạn", "Tìm kiếm: từ khóa + vector (theo nghĩa)", "Soạn câu hỏi kèm đoạn tài liệu", "Trả lời hiện dần, ghi nguồn", "Giới hạn câu hỏi, trần chi phí", "Phân quyền, phiên đăng nhập", "Hàng đợi email, báo cáo ngày", "Kiểm tra mã bản quyền (offline)"])
box(1370, 130, 400, 300, "Nguồn AI", ["Google Gemini", "Claude (Anthropic)", "OpenAI", "Local AI – AI nội bộ"], fill=(231, 246, 239), edge=GREEN)
box(1370, 520, 400, 300, "Dữ liệu tại trường", ["CSDL SQLite (1 file)", "Tài liệu gốc đã tải lên", "Vector, hội thoại, thí sinh", "Nhật ký, bản sao lưu .zip"], fill=(231, 246, 239), edge=GREEN)
arrow(510, 280, 660, 330, "HTTPS", both=True)
arrow(510, 670, 660, 620, "HTTPS", both=True)
arrow(1220, 330, 1370, 280, "API", both=True)
arrow(1220, 620, 1370, 670, "", both=True)
g.text((W / 2, 860), "Tài liệu, hội thoại, tài khoản lưu trên máy chủ của trường; chỉ câu hỏi và đoạn tài liệu liên quan được gửi tới nguồn AI (Local AI: không ra khỏi trường).", font=F(26), fill=(85, 94, 110), anchor="mm")
im.save(os.path.join(IMG, "arch.png"))
print(sorted(os.listdir(IMG)))
