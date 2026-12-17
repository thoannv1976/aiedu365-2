# -*- coding: utf-8 -*-
"""Dựng "Chatbot AI hỏi đáp AIEDU365 – Mô tả chức năng" (.docx) – tài liệu công khai, tặng kèm ưu đãi 2027.
   python docs/chucnang/build_features.py → docs/chucnang/Chatbot-AIEDU365-Mo-ta-chuc-nang.docx
   Ảnh: docs/chucnang/img/ (make_images.py; chụp chatbot mẫu chatbot.aieduvstep.vn, đã che tài khoản, email, IP)."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(HERE, "..", "..", "school", "docs", "build_guide.py"), encoding="utf-8").read()
exec(_src.split("# ---------------- BÌA ----------------")[0])

IMG = os.path.join(HERE, "img")
OUT = os.path.join(HERE, "Chatbot-AIEDU365-Mo-ta-chuc-nang.docx")
Y, N = "✔", "–"


def img(name, caption, width=16.0):
    f = os.path.join(IMG, name)
    if not os.path.exists(f):
        return
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    para.paragraph_format.keep_with_next = True
    para.add_run().add_picture(f, width=Cm(width))
    p(caption, italic=True, size=10.5, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=8)


def two(a, ca, b, cb, w=7.6):
    """Hai ảnh cạnh nhau (ảnh điện thoại)."""
    t = doc.add_table(rows=2, cols=2)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for j, (n, c) in enumerate(((a, ca), (b, cb))):
        cell = t.cell(0, j)
        cell.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
        cell.paragraphs[0].add_run().add_picture(os.path.join(IMG, n), width=Cm(w))
        cap = t.cell(1, j).paragraphs[0]
        cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
        add_runs(cap, c, italic=True, size=10.5, color=GREY)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def feat(title, text):
    para = doc.add_paragraph()
    para.paragraph_format.space_after = Pt(3)
    add_runs(para, "▸ " + title + ": ", bold=True, color=NAVY)
    add_runs(para, text)


# ---------------- BÌA ----------------
p("CÔNG TY TNHH PHÁT TRIỂN THƯƠNG MẠI ĐIỆN TỬ VIỆT (AIEDU365)", bold=True, size=12, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=0)
p("www.aiedu365.com · aiedu247@gmail.com · 0944 455 086", size=11, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=40)
p("CHATBOT AI HỎI ĐÁP AIEDU365", bold=True, size=24, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("MÔ TẢ CHỨC NĂNG", bold=True, size=20, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=10)
p("Phía người dùng · Phía quản trị · Phía máy chủ", italic=True, size=14, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("Giải pháp tặng các trường trong chương trình Ưu đãi đặc biệt năm 2027", italic=True, size=13, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=24)
img("f02-chat-answer.jpg", "Chatbot mẫu \"Trường Đại học AIEDu365\" – https://chatbot.aieduvstep.vn", 16)
p("Phiên bản 1.3.3 · Tháng 12/2026", bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------------- 1 ----------------
doc.add_heading("1. Tổng quan", level=1)
p("Chatbot AI hỏi đáp AIEDU365 là trợ lý AI cài trên máy chủ của Nhà trường, trả lời câu hỏi của thí sinh, phụ huynh, sinh viên, giảng viên và cán bộ **theo đúng văn bản, tài liệu do Nhà trường tải lên**: đề án tuyển sinh, chương trình đào tạo, chuẩn đầu ra, quy chế, học phí, học bổng, thủ tục, sổ tay sinh viên. Mỗi câu trả lời ghi rõ nguồn; câu hỏi không có trong tài liệu được trả lời \"chưa có thông tin\" và hướng dẫn liên hệ Nhà trường.")
table([
    ["Đặc điểm", "Mô tả"],
    ["Công nghệ mới nhất", "AI tạo sinh thế hệ mới (Gemini 3, Claude, OpenAI) hoặc AI nội bộ; tìm kiếm kết hợp từ khóa và vector theo nghĩa (RAG); trả lời hiện dần như ChatGPT"],
    ["Đúng tài liệu, có nguồn", "Chỉ dùng tài liệu của trường; ghi tên tài liệu, mục, điều; có nút tải văn bản gốc"],
    ["Dữ liệu tại trường", "Cài trên máy chủ Windows, hosting hoặc máy chủ Linux của trường; tài liệu, hội thoại, tài khoản lưu tại trường"],
    ["Tự vận hành", "Trang quản trị bằng tiếng Việt, không cần lập trình: tải tài liệu, sửa nội dung, xem thống kê, kiểm soát chi phí"],
    ["Nhiều chatbot, tuyển sinh", "Bản Advanced: mỗi phòng/khoa/chương trình một chatbot; phiếu đăng ký xét tuyển ngay trong khung chat"],
], [4.2, 12.3], size=10.5)
p("**Xem chatbot chạy thật:** https://chatbot.aieduvstep.vn (trường mẫu, 4 chatbot cho 3 chương trình) và https://aiedu365chat.web.app (trợ lý tư vấn các khóa tập huấn AIEDU365).")

# ---------------- 2 ----------------
doc.add_heading("2. Kiến trúc và cách triển khai", level=1)
img("arch.png", "Kiến trúc tổng thể", 16.5)
table([
    ["Cách cài", "Gói cài", "Nguồn AI dùng được"],
    ["Máy chủ / máy tính Windows của trường", "Bộ cài .exe (vài phút; tự chạy cùng máy, tự khởi động lại khi lỗi)", "Gemini, Claude, OpenAI, Local AI"],
    ["Hosting cPanel (inet, PA Vietnam, Mắt Bão…)", "Gói .zip + Setup Node.js App, tên miền riêng, HTTPS", "Gemini, Claude, OpenAI"],
    ["Máy chủ Linux / VPS", "Gói .zip + dịch vụ systemd, Nginx", "Gemini, Claude, OpenAI, Local AI"],
], [5.0, 7.3, 4.2], size=10.5)

# ---------------- 3 ----------------
doc.add_heading("3. Chức năng phía người dùng (trang chat)", level=1)
doc.add_heading("3.1. Trang chat toàn màn hình", level=2)
p("Ba cột trên máy tính: **cột trái** – chọn chatbot, câu hỏi thường gặp (theo nhóm, bấm là hỏi), câu hỏi gần đây; **giữa** – lời chào, câu hỏi gợi ý, khung hỏi đáp; **cột phải** – thông báo (khai giảng, ưu đãi), tài liệu tham khảo theo nhóm (bấm để tải), liên hệ, bộ đếm lượt truy cập trong ngày.")
img("f01-chat-desktop.jpg", "Trang chat của chatbot chương trình Marketing số (DIGIMARK52)", 16)
doc.add_heading("3.2. Trả lời có nguồn", level=2)
feat("Trả lời hiện dần", "chữ đầu tiên thường hiện sau 1 – 2 giây, không phải chờ cả câu")
feat("Ghi nguồn", "cuối câu trả lời ghi tài liệu, mục, điều; kèm nút tải các tài liệu đã dùng")
feat("Câu hỏi gợi ý tiếp theo", "3 câu liên quan để hỏi tiếp bằng một lần bấm")
feat("Đánh giá", "👍/👎 dưới mỗi câu trả lời; cán bộ xem lại câu bị chấm 👎")
feat("Không bịa", "không có trong tài liệu thì trả lời \"chưa có thông tin\", hướng dẫn liên hệ; từ chối câu hỏi ngoài phạm vi")
feat("Nhớ ngữ cảnh", "hiểu câu hỏi nối tiếp (\"còn học phí thì sao?\") trong cùng cuộc hội thoại")
img("f02-chat-answer.jpg", "Câu trả lời có ghi nguồn, nút tải tài liệu và câu hỏi gợi ý tiếp theo", 16)
doc.add_heading("3.3. Trên điện thoại", level=2)
p("Giao diện tự chuyển thành 3 tab ở cuối màn hình: Câu hỏi · Hỏi đáp · Tài liệu & liên hệ. Khối chọn chatbot nằm đầu tab Câu hỏi.")
two("f03-mobile-chat.jpg", "Hỏi đáp trên điện thoại", "f04-mobile-bots.jpg", "Chọn chatbot từng chương trình", 6.2)
doc.add_heading("3.4. Chọn chatbot từng phòng/khoa/chương trình (Advanced)", level=2)
p("Nhãn \"Chọn chatbot\" trên thanh đầu trang và khối danh sách ở cột trái: mỗi chatbot có chấm màu, tên, dòng giới thiệu, đánh dấu \"đang xem\". Từ 10 chatbot trở lên, phần còn lại nằm trong nút \"+ N chatbot khác\" (rê chuột hoặc bấm để mở; trên 20 chatbot có ô tìm nhanh). Mỗi chatbot có link riêng, ví dụ …/?bot=tuyensinh, để gắn vào trang của từng phòng/khoa.")
doc.add_heading("3.5. Phiếu đăng ký xét tuyển (Advanced)", level=2)
p("Nút **Đăng ký xét tuyển** trên thanh đầu trang; khi thí sinh hỏi về ngành, học phí, xét tuyển, chatbot mời điền phiếu (tối đa 1 lần mỗi cuộc hội thoại). Phiếu gồm họ tên, điện thoại, tỉnh/thành, ngành quan tâm (tối đa 3), ngày sinh, email, trường THPT, năm tốt nghiệp, phương thức, tổ hợp, điểm dự kiến, ghi chú – Nhà trường chọn ô nào hiện, ô nào bắt buộc. Có ô đồng ý xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP.")
img("f05-admissions-form.jpg", "Phiếu đăng ký xét tuyển ngay trong khung chat", 16)
doc.add_heading("3.6. Để lại thông tin, gắn lên website", level=2)
feat("Để lại thông tin để được hỗ trợ", "họ tên, đơn vị, điện thoại, email, nội dung; cán bộ xử lý trong mục Cần hỗ trợ")
feat("Nút chat nổi", "dán 1 dòng mã vào website trường để có nút chat ở góc màn hình; hoặc đặt link/banner")
img("f06-lead-form.jpg", "Phiếu để lại thông tin", 13)

# ---------------- 4 ----------------
doc.add_heading("4. Chức năng phía quản trị", level=1)
doc.add_heading("4.1. Cài đặt lần đầu", level=2)
p("Mở /admin/ lần đầu: tạo tài khoản quản trị, nhập thông tin Nhà trường (tên, màu, điện thoại, email, website), chọn nguồn AI và dán khóa API (hoặc địa chỉ máy chủ Local AI), bấm Tải danh sách model, Hoàn tất.")
img("b00-setup.png", "Màn hình cài đặt lần đầu", 10.5)
doc.add_heading("4.2. Tổng quan", level=2)
p("Lượt truy cập, số câu hỏi hôm nay/tháng, chi phí AI ước tính, token, chi phí trung bình mỗi câu, người cần hỗ trợ mới, câu chưa trả lời được, đánh giá 👍/👎, nguồn AI, thời gian trả lời; biểu đồ 30 ngày (có dạng bảng); nguồn truy cập; cảnh báo hạn bản quyền.")
img("b01-overview.jpg", "Trang Tổng quan", 16)
doc.add_heading("4.3. Hội thoại", level=2)
p("Xem từng câu hỏi và câu trả lời, chatbot nào trả lời, token, chi phí, thời gian, độ liên quan của tài liệu; lọc theo chatbot, câu chưa trả lời được, câu bị chấm 👎; tìm kiếm; Ghim (hiện ở Câu hỏi gần đây), Ẩn (không công khai); xuất CSV.")
img("b02-questions.jpg", "Hội thoại – bấm vào dòng để xem câu trả lời và thông số", 16)
doc.add_heading("4.4. Tài liệu", level=2)
p("Tải nhiều file .docx, .pdf (có lớp chữ), .txt, .md một lần; đặt tên, nhóm; chọn chatbot nào dùng tài liệu; cho/không cho người hỏi tải file gốc; Xem nội dung đã đọc; Thay bằng bản mới; tạm tắt; xóa. Trạng thái \"sẵn sàng\" / \"đang xử lý\" và số đoạn của từng tài liệu.")
img("b03-documents.png", "Quản lý tài liệu", 16)
doc.add_heading("4.5. Các chatbot (Advanced)", level=2)
p("Thêm chatbot cho từng phòng/khoa/chương trình; mỗi chatbot có tên, dòng giới thiệu, lời chào, phạm vi trả lời, cách gọi người hỏi, ghi chú riêng, màu, câu hỏi gợi ý, câu hỏi thường gặp, thông báo, người liên hệ; bật/tắt; link và mã nhúng riêng.")
img("b04-bots.png", "Danh sách chatbot", 15.5)
img("b05-bot-edit.jpg", "Sửa một chatbot", 16)
doc.add_heading("4.6. Tuyển sinh (Advanced)", level=2)
feat("Danh sách thí sinh", "lọc theo trạng thái, ngành, tỉnh, cán bộ phụ trách, chatbot, thời gian; tìm kiếm; xuất Excel (.xlsx)")
feat("Hồ sơ thí sinh", "trạng thái Mới → Đã liên hệ → Đã nộp hồ sơ → Trúng tuyển → Nhập học / Không theo học; phân công cán bộ; nhật ký liên hệ; đoạn hội thoại trước khi đăng ký")
feat("Thống kê", "theo ngày, theo ngành so với chỉ tiêu, theo tỉnh, theo trạng thái")
feat("Cấu hình phiếu", "chatbot nào hiện phiếu, các ô hiện/bắt buộc, danh sách ngành và chỉ tiêu, phương thức, lời đồng ý dữ liệu, thời gian lưu (tự xóa sau 24 tháng)")
feat("Email & thông báo", "gửi bằng hộp thư của trường (SMTP Gmail, Microsoft 365…); báo cán bộ theo ngành, báo cáo cuối ngày, email xác nhận cho thí sinh; tự gửi lại khi lỗi")
img("b06-admissions.jpg", "Cấu hình phiếu đăng ký xét tuyển", 16)
doc.add_heading("4.7. Cần hỗ trợ, Nội dung trang", level=2)
feat("Cần hỗ trợ", "danh sách người để lại thông tin; trạng thái, ghi chú nội bộ; xuất Excel")
feat("Nội dung trang", "tên trường, lời chào, phạm vi trả lời, câu hỏi gợi ý, câu hỏi thường gặp, thông báo, người liên hệ, tiêu đề khối chọn chatbot, bật/tắt bộ đếm truy cập và danh sách tài liệu")
doc.add_heading("4.8. Nguồn AI", level=2)
p("Chọn Google Gemini, Local AI, Claude hoặc OpenAI; nhập khóa API (được che, không hiện lại); tải danh sách model; chọn cách tạo vector tìm kiếm; Thử kết nối.")
img("b07-ai.jpg", "Nguồn AI (khóa API được che)", 16)
doc.add_heading("4.9. Giới hạn & chi phí", level=2)
p("Số câu tối đa mỗi giờ cho mỗi người hỏi và mỗi địa chỉ IP; trần chi phí AI mỗi tháng; chế độ tiết kiệm (tạm dừng gọi AI, hiện thông báo); bảng giá từng nguồn AI để ước tính chi phí.")
img("b08-limits.jpg", "Giới hạn & chi phí", 16)
doc.add_heading("4.10. Tài khoản và phân quyền", level=2)
p("Thêm tài khoản; vai trò **Quản trị** (toàn quyền), **Biên tập** (tài liệu, nội dung), **Chỉ xem** (xem thống kê, hội thoại; số điện thoại, email thí sinh bị che); đặt lại mật khẩu cho người khác; đổi mật khẩu của mình.")
img("b09-users.jpg", "Tài khoản quản trị", 16)
doc.add_heading("4.11. Sao lưu, bản quyền, thông tin hệ thống", level=2)
p("Tải bản sao lưu .zip (cài đặt, tài khoản, tài liệu, hội thoại, thí sinh); khôi phục (giữ lại bản hiện tại phòng khi cần quay lại); nhập mã bản quyền Advanced; xem phiên bản, thư mục dữ liệu, địa chỉ công khai; lấy đoạn mã gắn chatbot lên website.")
img("b10-system.jpg", "Bản quyền, thông tin hệ thống, mã gắn website", 16)

# ---------------- 5 ----------------
doc.add_heading("5. Phía máy chủ – công nghệ", level=1)
table([
    ["Thành phần", "Cách làm"],
    ["Đọc tài liệu", "Đọc Word (.docx, cả bảng biểu), PDF có lớp chữ, văn bản; chia theo chương, mục, điều thành các đoạn có tiêu đề; báo rõ khi PDF là ảnh scan"],
    ["Tìm kiếm (RAG)", "Kết hợp tìm theo từ khóa (BM25, hiểu tiếng Việt có/không dấu) và tìm theo nghĩa (vector 768 chiều); lọc theo tài liệu của từng chatbot; lấy các đoạn liên quan nhất đưa cho AI"],
    ["Tạo câu trả lời", "AI chỉ được dùng các đoạn tài liệu tìm được; yêu cầu ghi nguồn; trả lời hiện dần (streaming); mức \"suy nghĩ\" thấp để nhanh; báo khi câu trả lời bị ngắt"],
    ["Tạo chỉ mục", "Tạo vector lần lượt từng tài liệu; khi nguồn AI giới hạn số lượt thì tự chờ, lưu phần đã xong và tự làm tiếp; trong lúc chờ vẫn tìm theo từ khóa"],
    ["Bảo mật", "Mật khẩu băm scrypt; phiên đăng nhập cookie HttpOnly, SameSite=Strict, Secure khi HTTPS; phân quyền theo vai trò; khóa API được che; trang cài đặt lần đầu tự khóa sau khi tạo tài khoản"],
    ["Chống lạm dụng", "Giới hạn câu hỏi theo người và theo IP; ô bẫy chống gửi phiếu tự động; trần chi phí tháng"],
    ["Dữ liệu cá nhân", "Lời đồng ý theo Nghị định 13/2023/NĐ-CP; tự xóa dữ liệu thí sinh quá hạn lưu; câu hỏi có số điện thoại, email không hiện công khai; vai Chỉ xem bị che thông tin liên hệ"],
    ["Bản quyền", "Mã Advanced ký số Ed25519, kiểm tra ngay trên máy (không cần Internet); hết hạn tự về bản Miễn phí, dữ liệu giữ nguyên"],
    ["Vận hành", "Một file cơ sở dữ liệu SQLite; nhật ký; tự khởi động lại khi lỗi (Windows, systemd); hàng đợi email gửi lại khi lỗi; nâng cấp bằng cài đè, giữ dữ liệu"],
], [3.6, 12.9], size=10.5)

# ---------------- 6 ----------------
doc.add_heading("6. Bản tặng và bản Advanced", level=1)
table([
    ["Chức năng", "Miễn phí", "Advanced"],
    ["Trang chat, trả lời có nguồn, câu hỏi gợi ý, đánh giá, để lại thông tin, nút chat nổi", Y, Y],
    ["4 nguồn AI, trang quản trị, thống kê, giới hạn chi phí, sao lưu", Y, Y],
    ["Cài trên Windows, hosting cPanel, máy chủ Linux", Y, Y],
    ["Số tài liệu", "50", "Không giới hạn"],
    ["Tài khoản quản trị", "2", "Nhiều tài khoản, phân quyền"],
    ["Nhiều chatbot, khối chọn chatbot", N, Y],
    ["Tuyển sinh: phiếu xét tuyển, quản lý thí sinh, Excel, email cán bộ, báo cáo ngày", N, Y],
], [10.6, 2.6, 3.3], size=10.5)
p("**Ưu đãi đặc biệt năm 2027:** tặng Chatbot (bản Miễn phí) cho 25 trường đã tham dự và 20 trường đăng ký đầu tiên trước ngày 10/01/2027; trường cử từ 2 học viên trở lên được tặng **bản Advanced dùng 12 tháng** cùng các giải pháp tặng kèm. Chi tiết: https://aiedu365chat.web.app/uu-dai-2027")
p("**Đang phát triển cho bản Advanced:** Zalo OA, Facebook Messenger; chuyển cán bộ trực trả lời; tự đồng bộ tài liệu; đăng nhập Google Workspace / Microsoft 365; báo cáo nâng cao; hỏi bằng giọng nói; API kết nối AI-LMS, AI-QMS, UniData 360.", size=11.5)

# ---------------- 7 ----------------
doc.add_heading("7. Yêu cầu và liên hệ", level=1)
table([
    ["Hạng mục", "Yêu cầu"],
    ["Máy chủ Windows", "Windows 10/11 hoặc Server 2019+, 64-bit, RAM từ 4 GB, 1 GB ổ đĩa"],
    ["Hosting", "Có \"Setup Node.js App\", Node.js 22.13 trở lên, Cron Jobs, AutoSSL"],
    ["Nguồn AI", "Khóa API Gemini / Claude / OpenAI của trường, hoặc máy chủ Local AI nội bộ"],
    ["Hướng dẫn", "Hướng dẫn cài đặt Windows và hướng dẫn cài lên hosting cPanel (Word, PDF, có hình ảnh từng bước)"],
], [4.0, 12.5], size=10.5)
p("**Công ty TNHH Phát triển Thương mại điện tử Việt (AIEDU365)** – Ông Nguyễn Hùng Cường 0944 455 086 · Ông Nguyễn Duy Thanh 0909 683 666 · Ông Nguyễn Hoàng Hải 0947 601 161 · aiedu247@gmail.com · www.aiedu365.com · Tầng 7, TTTM Vân Hồ, 51 Lê Đại Hành, Hà Nội")

for s in doc.sections:
    fp = s.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("Chatbot AI hỏi đáp AIEDU365 – Mô tả chức năng · www.aiedu365.com · trang ")
    r.font.size = Pt(9.5)
    r.font.color.rgb = GREY
    for code_ in ("begin", None, "end"):
        run = fp.add_run()
        run.font.size = Pt(9.5)
        if code_ is None:
            it = OxmlElement("w:instrText")
            it.set(qn("xml:space"), "preserve")
            it.text = "PAGE"
            run._r.append(it)
        else:
            fc = OxmlElement("w:fldChar")
            fc.set(qn("w:fldCharType"), code_)
            run._r.append(fc)

doc.core_properties.title = "Chatbot AI hỏi đáp AIEDU365 – Mô tả chức năng"
doc.core_properties.author = "AIEDU365"
doc.save(OUT)
print(OUT)
