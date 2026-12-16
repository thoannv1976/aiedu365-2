# -*- coding: utf-8 -*-
"""Dựng "Hướng dẫn cài đặt và sử dụng Chatbot AIEDU365 cho Trường" (.docx).
   python docs/build_guide.py   → docs/Huong-dan-cai-dat-Chatbot-AIEDU365.docx
   Ảnh minh họa đặt trong docs/img/ (thiếu ảnh thì bỏ qua)."""
import os
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "img")
OUT = os.path.join(HERE, "Huong-dan-cai-dat-Chatbot-AIEDU365.docx")
NAVY = RGBColor(0x1F, 0x38, 0x64)
GREY = RGBColor(0x55, 0x5E, 0x6E)
VERSION = "1.0.0"

doc = Document()
sec = doc.sections[0]
sec.page_height, sec.page_width = Cm(29.7), Cm(21.0)
sec.top_margin, sec.bottom_margin, sec.left_margin, sec.right_margin = Cm(1.8), Cm(1.6), Cm(2.5), Cm(1.8)

st = doc.styles["Normal"]
st.font.name = "Times New Roman"
st.font.size = Pt(12.5)
st.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
st.paragraph_format.space_after = Pt(4)
st.paragraph_format.line_spacing = 1.15
for name, size in (("Heading 1", 15), ("Heading 2", 13)):
    h = doc.styles[name]
    h.font.name = "Times New Roman"
    h.element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
    h.font.size = Pt(size)
    h.font.bold = True
    h.font.color.rgb = NAVY
    rf = h.element.rPr.rFonts
    for a in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
        if rf.get(qn(a)) is not None:
            del rf.attrib[qn(a)]
    rf.set(qn("w:ascii"), "Times New Roman")
    rf.set(qn("w:hAnsi"), "Times New Roman")
    h.paragraph_format.space_before = Pt(12 if name == "Heading 1" else 8)
    h.paragraph_format.space_after = Pt(4)
    h.paragraph_format.keep_with_next = True


def p(text="", bold=False, italic=False, size=None, color=None, align=None, after=None):
    para = doc.add_paragraph()
    if align:
        para.alignment = align
    if after is not None:
        para.paragraph_format.space_after = Pt(after)
    add_runs(para, text, bold, italic, size, color)
    return para


def add_runs(para, text, bold=False, italic=False, size=None, color=None):
    # **chữ đậm** trong chuỗi
    parts = text.split("**")
    for i, t in enumerate(parts):
        if not t:
            continue
        r = para.add_run(t)
        r.bold = bold or (i % 2 == 1)
        r.italic = italic
        if size:
            r.font.size = Pt(size)
        if color:
            r.font.color.rgb = color


def bullet(text, level=0):
    para = doc.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
    para.paragraph_format.space_after = Pt(2)
    add_runs(para, text)
    return para


NUM = [0]


def num(text, restart=False):
    """Bước đánh số thủ công (mỗi mục đánh lại từ 1)."""
    if restart:
        NUM[0] = 0
    NUM[0] += 1
    para = doc.add_paragraph()
    pf = para.paragraph_format
    pf.left_indent, pf.first_line_indent, pf.space_after = Cm(0.75), Cm(-0.6), Pt(3)
    add_runs(para, f"{NUM[0]}. ", bold=True)
    add_runs(para, text)
    return para


def shade(cell, hexcolor):
    tcPr = cell._tc.get_or_add_tcPr()
    sh = OxmlElement("w:shd")
    sh.set(qn("w:val"), "clear")
    sh.set(qn("w:color"), "auto")
    sh.set(qn("w:fill"), hexcolor)
    tcPr.append(sh)


def table(rows, widths, header=True, size=11):
    t = doc.add_table(rows=len(rows), cols=len(rows[0]))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(rows):
        for j, val in enumerate(row):
            c = t.cell(i, j)
            c.width = Cm(widths[j])
            c.paragraphs[0].text = ""
            lines = val.split("\n")
            for k, line in enumerate(lines):
                para = c.paragraphs[0] if k == 0 else c.add_paragraph()
                para.paragraph_format.space_after = Pt(1)
                para.paragraph_format.line_spacing = 1.05
                add_runs(para, line, bold=(header and i == 0), size=size, color=(RGBColor(255, 255, 255) if header and i == 0 else None))
            if header and i == 0:
                shade(c, "1F3864")
    doc.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def image(name, caption, width=16.0):
    f = os.path.join(IMG, name)
    if not os.path.exists(f):
        return
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    para.paragraph_format.keep_with_next = True
    para.add_run().add_picture(f, width=Cm(width))
    p(caption, italic=True, size=10.5, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=8)


def note(text):
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    trPr = t.rows[0]._tr.get_or_add_trPr()
    cs = OxmlElement("w:cantSplit")
    trPr.append(cs)
    c = t.cell(0, 0)
    c.width = Cm(16.5)
    shade(c, "FFF4DE")
    c.paragraphs[0].text = ""
    add_runs(c.paragraphs[0], text, size=11.5)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


# ---------------- BÌA ----------------
p("CÔNG TY TNHH PHÁT TRIỂN THƯƠNG MẠI ĐIỆN TỬ VIỆT (AIEDU365)", bold=True, size=12, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=0)
p("www.aiedu365.com · aiedu247@gmail.com · 0944 455 086", size=11, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=60)
p("HƯỚNG DẪN CÀI ĐẶT VÀ SỬ DỤNG", bold=True, size=22, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("CHATBOT AIEDU365 CHO TRƯỜNG", bold=True, size=22, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=10)
p("Trợ lý AI hỏi đáp theo văn bản, tài liệu của chính Nhà trường", italic=True, size=14, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("Cài trên máy chủ, máy tính Windows của trường – dữ liệu lưu tại trường", italic=True, size=13, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=40)
image("chat.png", "Trang hỏi đáp của chatbot (dữ liệu minh họa)", 16)
p(f"Bản Miễn phí · Phiên bản {VERSION} · Tháng 12/2026", bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("Tặng các trường đã tham dự các khóa tập huấn của AIEDU365", size=12, align=WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------------- 1 ----------------
doc.add_heading("1. Giới thiệu", level=1)
p("Chatbot AIEDU365 cho Trường là trợ lý AI trả lời câu hỏi của thí sinh, phụ huynh, sinh viên, giảng viên và cán bộ **dựa trên chính các văn bản, tài liệu do Nhà trường tải lên**: đề án tuyển sinh, quy chế đào tạo, quy định học phí, học bổng, thủ tục hành chính, sổ tay sinh viên… Mỗi câu trả lời ghi rõ nguồn (tên tài liệu, điều, mục, trang); câu hỏi không có trong tài liệu được trả lời là \"chưa có thông tin\" và hướng dẫn liên hệ Nhà trường, không bịa.")
bullet("**Chạy tại trường:** cài trên một máy tính hoặc máy chủ Windows; tài liệu, hội thoại, tài khoản và cài đặt lưu trên máy này.")
bullet("**Chọn nguồn AI:** Google Gemini, Claude, OpenAI, hoặc **Giải pháp AI riêng, AI nội bộ (Local AI)** của trường – dữ liệu không ra khỏi trường, không trả phí AI theo lượt.")
bullet("**Trang quản trị:** tải tài liệu, xem hội thoại và câu chưa trả lời được, thống kê token và chi phí, giới hạn số câu hỏi, trần chi phí tháng, sao lưu.")
bullet("**Gắn lên website trường:** nút chat nổi hoặc link/banner.")
p("**Bản Miễn phí:** 1 chatbot, tối đa 50 tài liệu, 2 tài khoản quản trị. **Bản Advanced** (có phí) mở thêm nhiều chatbot cho từng phòng/khoa, không giới hạn tài liệu, phân quyền Biên tập/Chỉ xem và các chức năng cao cấp – xem mục 11.")

# ---------------- 2 ----------------
doc.add_heading("2. Chuẩn bị", level=1)
doc.add_heading("2.1. Máy cài đặt", level=2)
table([
    ["Hạng mục", "Yêu cầu"],
    ["Hệ điều hành", "Windows 10 / 11 hoặc Windows Server 2019 trở lên, bản 64-bit"],
    ["Cấu hình", "RAM từ 4 GB, ổ đĩa trống từ 1 GB (chưa tính máy chủ Local AI)"],
    ["Mạng", "Máy để bật liên tục, đặt địa chỉ IP cố định trong mạng nội bộ (nhờ cán bộ CNTT)"],
    ["Quyền", "Tài khoản quản trị Windows (Administrator) khi cài đặt"],
    ["Trình duyệt", "Chrome, Edge hoặc Firefox bản mới để mở trang quản trị"],
], [4.0, 12.5])
doc.add_heading("2.2. Chọn nguồn AI", level=2)
table([
    ["Nguồn AI", "Chi phí", "Dữ liệu", "Cách lấy"],
    ["Google Gemini (khuyên dùng để bắt đầu)", "Có hạn mức miễn phí; vượt hạn mức trả theo token, khoảng vài trăm đồng/câu hỏi", "Câu hỏi và đoạn tài liệu liên quan gửi sang Google", "aistudio.google.com → đăng nhập Google → Get API key → Create API key"],
    ["Claude (Anthropic)", "Trả theo token; Claude Opus 5.5: 4 USD / 20 USD mỗi triệu token vào/ra", "Gửi sang Anthropic", "platform.claude.com → API keys → Create key (cần nạp tiền vào tài khoản)"],
    ["OpenAI", "Trả theo token", "Gửi sang OpenAI", "platform.openai.com → API keys"],
    ["Local AI – Giải pháp AI riêng, AI nội bộ", "Không trả phí theo lượt (chỉ chi phí máy chủ, điện)", "Không ra khỏi trường", "Máy chủ LocalAI / Ollama / LM Studio đã cài trong trường (khóa tập huấn K51 – K56 hướng dẫn cài đặt)"],
], [3.6, 4.4, 3.4, 5.1], size=10.5)
note("**Lưu ý bảo mật:** Khóa API giống như mật khẩu, chỉ nhập vào trang quản trị chatbot, không gửi qua email/Zalo. Nên đặt hạn mức chi tiêu hằng tháng trong trang của nhà cung cấp AI, đồng thời đặt **trần chi phí tháng** trong chatbot (mục 8).")
doc.add_heading("2.3. Tài liệu", level=2)
p("Chuẩn bị file **.docx** (khuyên dùng), **.pdf có lớp chữ** (chọn được chữ khi mở bằng trình đọc PDF), **.txt** hoặc **.md**. File PDF chụp/scan từ giấy (chỉ là ảnh) chatbot chưa đọc được – cần bản Word gốc hoặc chuyển sang PDF có chữ. Nên đặt tên rõ ràng, có năm ban hành, vì chatbot ghi nguồn theo tên này, ví dụ: \"Quy chế đào tạo trình độ đại học 2026\", \"Đề án tuyển sinh 2027\".")

# ---------------- 3 ----------------
doc.add_heading("3. Cài đặt chương trình", level=1)
num("Tải file **AIEDU365-Chatbot-Setup-1.0.0.exe** (khoảng 29 MB) từ link AIEDU365 gửi, chép vào máy cài đặt.", restart=True)
num("(Không bắt buộc) Kiểm tra file không bị thay đổi: mở PowerShell, gõ **Get-FileHash AIEDU365-Chatbot-Setup-1.0.0.exe** và so mã với file **.sha256.txt** gửi kèm.")
num("Bấm đúp vào file cài đặt. Nếu Windows hiện **\"Windows protected your PC\"** (do bộ cài chưa có chữ ký số), bấm **More info → Run anyway**. Khi Windows hỏi **\"Do you want to allow this app to make changes…\"**, bấm **Yes**.")
num("Làm theo các bước của trình cài đặt: đọc **Thông tin** → chọn **thư mục cài đặt** (giữ mặc định C:\\Program Files\\AIEDU365 Chatbot) → **Cổng truy cập** (giữ 8787 nếu không có phần mềm khác dùng cổng này) → **Tùy chọn**.")
num("Ở bước **Tùy chọn**, đánh dấu **\"Cho phép máy khác trong mạng nội bộ mở chatbot\"** nếu muốn cán bộ, sinh viên trong trường dùng từ máy khác (trình cài đặt tự mở cổng trên tường lửa Windows cho mạng Domain/Private).")
num("Bấm **Cài đặt**, chờ khoảng 1 phút. Trình cài đặt chép chương trình (đã kèm Node.js), tạo **tác vụ chạy nền tự khởi động cùng máy** và khởi động chatbot.")
num("Bấm **Hoàn tất** – trình duyệt mở **trang quản trị** http://localhost:8787/admin/ để cài đặt lần đầu (mục 4).")
p("Sau khi cài, menu **Start → Chatbot AIEDU365** có: Mở chatbot · Trang quản trị chatbot · Hướng dẫn · Công cụ (Khởi động lại, Xem trạng thái, Đặt lại mật khẩu quản trị, Xem nhật ký) · Gỡ cài đặt.")
note("Chatbot chạy nền bằng **Task Scheduler** của Windows dưới tài khoản SYSTEM, tự chạy khi bật máy (không cần đăng nhập Windows) và tự khởi động lại nếu bị dừng do lỗi. Dữ liệu lưu tại **C:\\ProgramData\\AIEDU365Chatbot**.")

# ---------------- 4 ----------------
doc.add_heading("4. Cài đặt lần đầu trên trình duyệt", level=1)
p("Mở **http://localhost:8787/admin/** (hoặc Start → Trang quản trị chatbot). Lần đầu sẽ hiện màn hình **Cài đặt chatbot lần đầu** gồm 3 phần:")
num("**Tài khoản quản trị:** tên đăng nhập (chữ không dấu, số) và mật khẩu từ 8 ký tự, có cả chữ và số. Ghi nhớ mật khẩu này.", restart=True)
num("**Thông tin Nhà trường:** tên trường, tên viết tắt, màu chủ đạo, điện thoại, email, website – hiển thị trên trang chat và dùng khi chatbot hướng dẫn liên hệ.")
num("**Nguồn AI:** chọn Google Gemini / Local AI / Claude / OpenAI, nhập khóa API hoặc địa chỉ máy chủ Local AI, bấm **Tải danh sách model** rồi chọn model. Bấm **Hoàn tất cài đặt**.")
image("setup.png", "Màn hình cài đặt lần đầu", 10.5)
p("Với **Local AI**: nhập địa chỉ máy chủ dạng chuẩn OpenAI, ví dụ http://localhost:8080/v1 (LocalAI) hoặc http://<IP máy chủ AI>:11434/v1 (Ollama); chọn model trả lời (vd. họ Qwen, Granite) và model nhúng (tên có chữ \"embedding\"). Xem lưu ý tốc độ ở mục 10.")

# ---------------- 5 ----------------
doc.add_heading("5. Tải tài liệu cho chatbot", level=1)
p("Vào **Trang quản trị → Tài liệu**:")
num("Bấm **Chọn file** (chọn được nhiều file một lần), nhập **Nhóm** (vd. Tuyển sinh, Quy chế, Học phí), đánh dấu **Cho người hỏi tải file gốc** nếu tài liệu được phép công khai.", restart=True)
num("Bấm **Tải lên**. Chương trình đọc nội dung, chia đoạn và tạo chỉ mục tìm kiếm; trạng thái chuyển sang **sẵn sàng** sau ít giây (Local AI có thể lâu hơn).")
num("Sửa **tên tài liệu** cho rõ ràng ngay trong bảng; **Xem** để kiểm tra chương trình đọc đúng nội dung; **Thay** để tải bản mới khi văn bản được sửa đổi; bỏ đánh dấu **Dùng** để tạm ngừng dùng một tài liệu; **Xóa** để xóa hẳn.")
image("documents.png", "Trang quản lý tài liệu", 16)
note("Mẹo: mỗi văn bản một file; xóa hoặc tắt các văn bản đã hết hiệu lực để chatbot không trả lời theo quy định cũ. Văn bản có các \"Chương, Điều, Khoản\" rõ ràng giúp chatbot trích nguồn chính xác.")

# ---------------- 6 ----------------
doc.add_heading("6. Hỏi đáp thử và trang chat", level=1)
p("Mở **http://localhost:8787/** (máy khác trong trường: http://<IP máy cài>:8787/). Trang chat gồm: câu hỏi thường gặp và câu hỏi gần đây (cột trái), khung hỏi đáp (giữa), thông báo, tài liệu tham khảo, liên hệ (cột phải). Dưới mỗi câu trả lời có nút 👍/👎 để người hỏi đánh giá và nút **Để lại thông tin** khi cần Nhà trường hỗ trợ thêm. Trên điện thoại, các cột chuyển thành tab ở cuối màn hình.")
p("Hãy hỏi thử 10 – 20 câu thường gặp, đối chiếu với văn bản. Câu trả lời chưa đúng thường do tài liệu thiếu, đặt tên chưa rõ hoặc có nhiều phiên bản mâu thuẫn – bổ sung, sửa tài liệu rồi hỏi lại.")
doc.add_heading("Sửa nội dung trang chat", level=2)
p("**Trang quản trị → Nội dung trang:** tên trường, lời chào, phạm vi trả lời, cách gọi người hỏi (bạn / anh chị / Quý Thầy Cô), câu hỏi gợi ý, câu hỏi thường gặp, thông báo, người liên hệ, và **Ghi chú riêng cho chatbot** (ví dụ: \"Nhấn mạnh hạn nộp hồ sơ 30/06\"). Bấm **Lưu**, tải lại trang chat để xem.")

# ---------------- 7 ----------------
doc.add_heading("7. Đưa chatbot lên website của trường", level=1)
p("**Trang quản trị → Sao lưu & hệ thống** hiển thị địa chỉ trong mạng nội bộ và đoạn mã gắn lên website, dạng:")
p("<script src=\"http://<địa chỉ chatbot>/widget.js\" data-label=\"Hỏi đáp\" defer></script>", size=11, color=NAVY)
bullet("Dán đoạn mã trước thẻ </body> của website để có **nút chat nổi** ở góc màn hình (trên điện thoại sẽ mở trang chat ở tab mới); hoặc đặt **link / banner** trỏ tới địa chỉ chatbot.")
bullet("**Chỉ dùng trong trường:** địa chỉ dạng http://192.168.x.x:8787/ là đủ.")
bullet("**Cho thí sinh, phụ huynh dùng từ Internet:** cần đưa chatbot ra Internet bằng **tên miền của trường** (ví dụ hoidap.truong.edu.vn) qua máy chủ web/tường lửa của trường (chuyển tiếp tới máy cài chatbot, nên dùng HTTPS), hoặc **Cloudflare Tunnel** (phần mềm cloudflared, miễn phí, cần tên miền quản lý trên Cloudflare). Việc này nhờ cán bộ CNTT của trường thực hiện; AIEDU365 hỗ trợ khi cần.")
note("Khi mở chatbot ra Internet: luôn bật giới hạn số câu hỏi và trần chi phí tháng (mục 8); đặt mật khẩu quản trị mạnh; nếu được, chỉ cho phép mở trang /admin/ từ mạng nội bộ.")

# ---------------- 8 ----------------
doc.add_heading("8. Quản trị hằng ngày", level=1)
table([
    ["Trang", "Dùng để"],
    ["Tổng quan", "Số câu hỏi theo ngày, chi phí AI ước tính trong tháng so với trần, token đã dùng, tài liệu được dùng nhiều nhất, giờ cao điểm, cảnh báo khi chưa cấu hình AI hoặc chưa có tài liệu."],
    ["Hội thoại", "Xem từng câu hỏi và câu trả lời; lọc câu **chưa trả lời được** (gợi ý tài liệu cần bổ sung) và câu bị chấm 👎; **Ghim** câu hay lên mục Câu hỏi gần đây; **Ẩn** câu không phù hợp; xuất CSV."],
    ["Cần hỗ trợ", "Danh sách người để lại họ tên, điện thoại, email, nội dung; đánh dấu Đã liên hệ / Đã xong; ghi chú nội bộ; xuất Excel (CSV)."],
    ["Nguồn AI", "Đổi nguồn AI, khóa API, model; bấm **Thử kết nối** để kiểm tra. Đổi cách tạo vector tìm kiếm thì bấm **Lập lại chỉ mục** ở trang Tài liệu."],
    ["Giới hạn & chi phí", "Số câu tối đa mỗi giờ cho mỗi người hỏi (mặc định 20) và mỗi địa chỉ IP (mặc định 100 – cả trường dùng chung mạng nên đặt cao); **trần chi phí AI mỗi tháng**: chạm trần thì chatbot chuyển **chế độ tiết kiệm** (không gọi AI, chỉ hiện thông báo) đến hết tháng hoặc khi nâng trần; bảng giá để ước tính chi phí."],
    ["Tài khoản", "Thêm tài khoản quản trị (bản Miễn phí tối đa 2), đặt lại mật khẩu cho người khác, đổi mật khẩu của mình."],
    ["Sao lưu & hệ thống", "Tải bản sao lưu, khôi phục, xem phiên bản, thư mục dữ liệu, địa chỉ trong mạng nội bộ, đoạn mã gắn website."],
], [3.6, 12.9], size=11)
p("Chi phí trên trang quản trị là **ước tính** theo bảng giá nhập trong trang Giới hạn & chi phí; số tiền thực tế xem trên trang thanh toán của nhà cung cấp AI. Local AI tính 0 đồng.")

# ---------------- 9 ----------------
doc.add_heading("9. Sao lưu, cập nhật phiên bản, gỡ cài đặt", level=1)
bullet("**Sao lưu:** Trang quản trị → Sao lưu & hệ thống → **Tải bản sao lưu** (1 file .zip gồm cài đặt, tài khoản, tài liệu, hội thoại). Nên sao lưu hằng tuần, lưu ra máy khác, và luôn sao lưu trước khi cập nhật.")
bullet("**Khôi phục:** chọn file .zip → **Khôi phục**. Dữ liệu hiện tại được giữ lại một bản trong thư mục dữ liệu (truoc-khoi-phuc-…) phòng khi cần quay lại.")
bullet("**Cập nhật phiên bản mới:** chạy file cài đặt bản mới đè lên bản cũ; trình cài đặt tự dừng chatbot, cập nhật chương trình và giữ nguyên dữ liệu, cổng, cài đặt.")
bullet("**Gỡ cài đặt:** Start → Chatbot AIEDU365 → Gỡ cài đặt chatbot (hoặc Settings → Apps). Cuối quá trình gỡ, chương trình hỏi có **xóa luôn dữ liệu** không – chọn **Không** nếu sẽ cài lại và dùng tiếp.")

# ---------------- 10 ----------------
doc.add_heading("10. Xử lý sự cố thường gặp", level=1)
table([
    ["Hiện tượng", "Cách xử lý"],
    ["Không mở được http://localhost:8787/", "Start → Chatbot AIEDU365 → Công cụ → **Xem trạng thái**, rồi **Khởi động lại chatbot** (bấm Yes khi Windows hỏi). Nếu vẫn lỗi: **Xem nhật ký** và gửi nội dung cho AIEDU365."],
    ["Máy khác trong trường không mở được", "Dùng địa chỉ IP của máy cài (xem trang Sao lưu & hệ thống), không dùng localhost. Kiểm tra đã chọn tùy chọn mở tường lửa khi cài (cài lại và đánh dấu tùy chọn này), hoặc tường lửa/antivirus khác đang chặn cổng 8787."],
    ["Báo cổng 8787 đang được dùng", "Chạy lại file cài đặt, ở bước Cổng truy cập chọn cổng khác (vd. 8790); dùng địa chỉ mới với cổng đó."],
    ["Quên mật khẩu quản trị", "Start → Chatbot AIEDU365 → Công cụ → **Đặt lại mật khẩu quản trị** (bấm Yes), nhập tên đăng nhập; chương trình in mật khẩu mới. Đăng nhập rồi đổi mật khẩu ở trang Tài khoản."],
    ["\"Chưa cấu hình nguồn AI\" / lỗi khóa API", "Trang quản trị → Nguồn AI → kiểm tra khóa, model → **Thử kết nối**. Lỗi 401/403: khóa sai hoặc hết hạn; lỗi 429: vượt hạn mức của nhà cung cấp."],
    ["Local AI trả lời rất chậm", "Máy chủ AI chỉ nạp được 1 model mỗi lúc thì mỗi câu hỏi phải đổi qua lại giữa model tạo vector và model trả lời (chậm thêm 15 – 70 giây): ở trang Nguồn AI chọn **\"Không dùng – chỉ tìm theo từ khóa\"**, hoặc cấu hình máy chủ AI giữ đồng thời 2 model. Máy 8 GB VRAM phù hợp chạy thử; dùng chính thức nên từ 24 GB."],
    ["Tải PDF báo \"dạng ảnh scan\"", "Dùng bản Word gốc, hoặc chuyển PDF sang dạng có chữ (OCR) rồi tải lại."],
    ["Chatbot trả lời sai hoặc thiếu", "Kiểm tra tài liệu (nút Xem), sửa tên tài liệu cho rõ, xóa bản cũ hết hiệu lực, bổ sung văn bản còn thiếu; thêm Ghi chú riêng cho chatbot nếu cần nhấn mạnh."],
    ["Chatbot chỉ hiện thông báo tạm nghỉ", "Đã bật chế độ tiết kiệm hoặc chạm trần chi phí tháng: trang Giới hạn & chi phí → nâng trần hoặc bỏ chọn chế độ tiết kiệm."],
], [5.0, 11.5], size=10.5)

# ---------------- 11 ----------------
doc.add_heading("11. Bản Advanced và hỗ trợ", level=1)
p("Bản Advanced (có phí, kích hoạt bằng mã bản quyền trên cùng chương trình) dự kiến gồm: nhiều chatbot cho từng phòng/khoa (Tuyển sinh, Đào tạo, Công tác sinh viên, Khoa học công nghệ, Thư viện), không giới hạn tài liệu; phiếu thu thông tin xét tuyển; kết nối Zalo OA, Facebook Messenger; chuyển cán bộ trực trả lời; tự đồng bộ tài liệu từ Google Drive / website; phân quyền Biên tập / Chỉ xem, đăng nhập bằng tài khoản Google Workspace / Microsoft 365 của trường; báo cáo định kỳ; hỏi bằng giọng nói; API kết nối AI-LMS, AI-QMS, UniData 360; cài đặt tại trường và hỗ trợ kỹ thuật ưu tiên.")
p("**Liên hệ hỗ trợ:** Công ty TNHH Phát triển Thương mại điện tử Việt (AIEDU365) – Ông Nguyễn Hùng Cường 0944 455 086 · Ông Nguyễn Duy Thanh 0909 683 666 · Ông Nguyễn Hoàng Hải 0947 601 161 · aiedu247@gmail.com · www.aiedu365.com")
p("Khi cần hỗ trợ, vui lòng gửi kèm: phiên bản (trang Sao lưu & hệ thống), ảnh chụp màn hình lỗi và nội dung nhật ký (Start → Công cụ → Xem nhật ký).", italic=True, size=11.5, color=GREY)

# chân trang: số trang
for s in doc.sections:
    fp = s.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("Hướng dẫn Chatbot AIEDU365 cho Trường · trang ")
    r.font.size = Pt(9.5)
    r.font.color.rgb = GREY
    for code in ("begin", None, "end"):
        run = fp.add_run()
        run.font.size = Pt(9.5)
        if code is None:
            it = OxmlElement("w:instrText")
            it.set(qn("xml:space"), "preserve")
            it.text = "PAGE"
            run._r.append(it)
        else:
            fc = OxmlElement("w:fldChar")
            fc.set(qn("w:fldCharType"), code)
            run._r.append(fc)

doc.core_properties.title = "Hướng dẫn cài đặt và sử dụng Chatbot AIEDU365 cho Trường"
doc.core_properties.author = "AIEDU365"
doc.save(OUT)
print(OUT)
