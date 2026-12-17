# -*- coding: utf-8 -*-
"""Dựng "Giới thiệu Chatbot AI hỏi đáp AIEDU365 cho các trường" (.docx) – tài liệu công khai.
   python docs/build_intro.py → docs/Gioi-thieu-Chatbot-AIEDU365.docx
   Dùng chung kiểu chữ, bảng, ô ghi chú với school/docs/build_guide.py (phần trước dòng "BÌA")."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(HERE, "..", "school", "docs", "build_guide.py"), encoding="utf-8").read()
exec(_src.split("# ---------------- BÌA ----------------")[0])

IMG = os.path.join(HERE, "img")
SIMG = os.path.join(HERE, "..", "school", "docs", "img", "hosting")
OUT = os.path.join(HERE, "Gioi-thieu-Chatbot-AIEDU365.docx")


def img(name, caption, width=16.0, folder=None):
    f = os.path.join(folder or IMG, name)
    if not os.path.exists(f):
        return
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    para.paragraph_format.keep_with_next = True
    para.add_run().add_picture(f, width=Cm(width))
    p(caption, italic=True, size=10.5, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=8)


Y, N = "✔", "–"

# ---------------- BÌA ----------------
p("CÔNG TY TNHH PHÁT TRIỂN THƯƠNG MẠI ĐIỆN TỬ VIỆT (AIEDU365)", bold=True, size=12, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=0)
p("www.aiedu365.com · aiedu247@gmail.com · 0944 455 086", size=11, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=50)
p("CHATBOT AI HỎI ĐÁP", bold=True, size=24, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("CHO TRƯỜNG ĐẠI HỌC, HỌC VIỆN, CAO ĐẲNG", bold=True, size=18, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=10)
p("Trả lời 24/7 theo đúng văn bản, tài liệu của Nhà trường – có ghi nguồn, không bịa", italic=True, size=14, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("Giới thiệu các phiên bản: Miễn phí · Advanced · cách triển khai", italic=True, size=13, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=26)
img("h10-chat.jpg", "Chatbot mẫu \"Trường Đại học AIEDu365\" – 4 chatbot cho 3 chương trình đào tạo", 16, SIMG)
p("Tháng 12/2026", bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------------- 1 ----------------
doc.add_heading("1. Chatbot AIEDU365 là gì?", level=1)
p("Chatbot AIEDU365 là trợ lý AI trả lời câu hỏi của thí sinh, phụ huynh, sinh viên, giảng viên và cán bộ **dựa trên chính các văn bản, tài liệu do Nhà trường tải lên**: đề án tuyển sinh, chương trình đào tạo, chuẩn đầu ra, quy chế, học phí, học bổng, thủ tục, sổ tay sinh viên… Mỗi câu trả lời ghi rõ nguồn (tên tài liệu, mục, điều); câu hỏi không có trong tài liệu được trả lời \"chưa có thông tin\" và hướng dẫn liên hệ Nhà trường.")
table([
    ["Lợi ích", "Cụ thể"],
    ["Trả lời ngay, 24/7", "Chữ đầu tiên hiện sau 1 – 2 giây, câu trả lời đầy đủ trong vài giây; không giới hạn số người hỏi cùng lúc"],
    ["Đúng văn bản, có nguồn", "Chỉ trả lời theo tài liệu của trường; ghi tên tài liệu, mục; có nút tải văn bản gốc"],
    ["Giảm tải cho các phòng", "Các câu hỏi lặp lại (học phí, hồ sơ, lịch, điều kiện…) được trả lời tự động; cán bộ tập trung việc cần con người"],
    ["Hiểu người hỏi quan tâm gì", "Thống kê câu hỏi, chủ đề, giờ cao điểm; danh sách câu chưa trả lời được để bổ sung tài liệu"],
    ["Thu thông tin tư vấn, tuyển sinh", "Người hỏi để lại thông tin hoặc điền phiếu đăng ký ngay trong khung chat (bản Advanced)"],
    ["Kiểm soát chi phí", "Đặt giới hạn số câu hỏi và trần chi phí AI mỗi tháng; có thể dùng AI nội bộ không mất phí theo lượt"],
], [4.6, 11.9], size=10.5)

# ---------------- 2 ----------------
doc.add_heading("2. Dùng thử ngay", level=1)
table([
    ["Bản mẫu", "Địa chỉ", "Xem được gì"],
    ["Trợ lý tư vấn các khóa tập huấn AIEDU365", "https://aiedu365chat.web.app", "Chatbot trả lời theo thư mời các khóa K21 – K28, K51 – K59: lịch, học phí, nội dung, ưu đãi; tải thư mời PDF"],
    ["Trường Đại học AIEDu365 (trường mẫu, bản Advanced)", "https://chatbot.aieduvstep.vn", "4 chatbot: chatbot chung và 3 chatbot cho 3 chương trình Thương mại điện tử (ECOM52), AI ứng dụng trong kinh doanh (AIKD52), Marketing số (DIGIMARK52); phiếu đăng ký xét tuyển; chạy trên hosting cPanel"],
], [4.6, 4.4, 7.5], size=10.5)
img("c01-chat.jpg", "Trợ lý tư vấn các khóa tập huấn tại aiedu365chat.web.app", 16)

# ---------------- 3 ----------------
doc.add_heading("3. Các phiên bản", level=1)
p("Cùng một phần mềm; bản Advanced mở thêm chức năng bằng **mã bản quyền** nhập trong trang quản trị – không cần cài lại, dữ liệu giữ nguyên.")
table([
    ["Chức năng", "Miễn phí", "Advanced"],
    ["Trang chat toàn màn hình (máy tính, điện thoại), nút chat nổi gắn website trường", Y, Y],
    ["Trả lời theo tài liệu của trường, ghi nguồn, tải văn bản gốc", Y, Y],
    ["Đọc tài liệu .docx, .pdf (có lớp chữ), .txt, .md", Y, Y],
    ["Chọn nguồn AI: Google Gemini, Claude, OpenAI, Local AI (AI nội bộ)", Y, Y],
    ["Trang quản trị: hội thoại, câu chưa trả lời được, thống kê token, chi phí, truy cập", Y, Y],
    ["Giới hạn câu hỏi, trần chi phí tháng, chế độ tiết kiệm", Y, Y],
    ["Người hỏi để lại thông tin cần hỗ trợ", Y, Y],
    ["Sao lưu, khôi phục; cài trên Windows, hosting cPanel, máy chủ Linux", Y, Y],
    ["Số tài liệu", "50", "Không giới hạn"],
    ["Số tài khoản quản trị", "2", "Nhiều tài khoản; phân quyền Quản trị / Biên tập / Chỉ xem"],
    ["Nhiều chatbot cho từng phòng, khoa, chương trình (lời chào, câu hỏi gợi ý, màu, kho tài liệu, link riêng; khối chọn chatbot trên trang)", N, Y],
    ["Tuyển sinh: phiếu đăng ký xét tuyển trong khung chat, quản lý thí sinh theo trạng thái, xuất Excel, email báo cán bộ theo ngành, báo cáo cuối ngày", N, Y],
], [10.6, 2.6, 3.3], size=10.5)
p("**Chức năng Advanced đang phát triển** (tự mở khi Nhà trường cập nhật phiên bản mới, cùng mã bản quyền): kênh Zalo OA và Facebook Messenger; chuyển cán bộ trực trả lời; tự đồng bộ tài liệu từ thư mục, website; đăng nhập bằng Google Workspace / Microsoft 365 của trường; báo cáo nâng cao, báo cáo tháng tự động; hỏi bằng giọng nói, trả lời tiếng Anh; API kết nối AI-LMS, AI-QMS, UniData 360.")
img("h09-bots.png", "Bản Advanced: quản lý nhiều chatbot trong trang quản trị", 15, SIMG)

# ---------------- 4 ----------------
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
doc.add_heading("4. Cách triển khai", level=1)
table([
    ["Cách chạy", "Gói cài", "Phù hợp khi", "Nguồn AI"],
    ["Máy chủ / máy tính Windows của trường", "Bộ cài .exe – cài vài phút, tự chạy cùng máy", "Muốn dữ liệu nằm tại trường, dùng trong mạng nội bộ hoặc mở ra Internet qua máy chủ web của trường", "Gemini, Claude, OpenAI, Local AI"],
    ["Hosting cPanel (inet, PA Vietnam, Mắt Bão…)", "Gói .zip + \"Setup Node.js App\"", "Đã có hosting cho website; muốn có địa chỉ riêng (vd. chatbot.truong.edu.vn) với chi phí thấp", "Gemini, Claude, OpenAI"],
    ["Máy chủ Linux / VPS (kể cả máy ảo trên Google Cloud)", "Gói .zip + dịch vụ systemd", "Có cán bộ CNTT quản trị Linux, muốn toàn quyền máy chủ", "Gemini, Claude, OpenAI, Local AI"],
], [4.0, 3.9, 5.6, 3.0], size=10.5)
p("Mỗi cách đều có **hướng dẫn cài đặt từng bước có hình ảnh** (Word, PDF). Chatbot mẫu chatbot.aieduvstep.vn chạy trên một gói hosting cPanel dùng chung với website Moodle của trường mà không ảnh hưởng website.")

# ---------------- 5 ----------------
doc.add_heading("5. Nguồn AI, chi phí và dữ liệu", level=1)
table([
    ["Nguồn AI", "Chi phí tham khảo", "Dữ liệu"],
    ["Google Gemini (khuyên dùng)", "Khoảng 200 đồng / câu hỏi; tạo chỉ mục tài liệu vài nghìn đồng một lần", "Câu hỏi và đoạn tài liệu liên quan gửi đến Google; bản trả phí không dùng để huấn luyện"],
    ["Claude (Anthropic), OpenAI", "Trả theo token, tùy model", "Gửi đến nhà cung cấp"],
    ["Local AI – Giải pháp AI riêng, AI nội bộ", "Không trả phí theo lượt (chỉ chi phí máy chủ, điện)", "Không ra khỏi trường"],
], [4.4, 6.0, 6.1], size=10.5)
p("Nhà trường dùng **khóa API của chính trường**, trả tiền trực tiếp cho nhà cung cấp AI; trang quản trị ước tính chi phí từng ngày, từng câu và tự chuyển sang chế độ tiết kiệm khi chạm trần chi phí tháng. Tài liệu, hội thoại, tài khoản lưu trên máy chủ của trường (hoặc hosting do trường thuê).")

# ---------------- 6 ----------------
doc.add_heading("6. Trang quản trị", level=1)
p("Nhà trường tự vận hành chatbot qua trình duyệt, không cần lập trình: tải và cập nhật tài liệu; sửa lời chào, câu hỏi thường gặp, thông báo, người liên hệ; xem từng hội thoại, lọc câu chưa trả lời được, câu bị chấm 👎; ghim câu hay; xử lý người cần hỗ trợ; xem thống kê truy cập, câu hỏi, chi phí; sao lưu, khôi phục.")
img("h08-documents.png", "Quản lý tài liệu: nhóm, chatbot dùng tài liệu, trạng thái", 15.5, SIMG)

# ---------------- 7 ----------------
doc.add_heading("7. Nhận phần mềm", level=1)
table([
    ["Phiên bản", "Đối tượng", "Cách nhận"],
    ["Miễn phí", "Các trường đã cử học viên tham dự các khóa tập huấn của AIEDU365", "Đăng ký tại https://aiedu365chat.web.app (thẻ \"Tặng Chatbot AI cho các trường\" → Đăng ký nhận phần mềm). AIEDU365 gửi link tải bộ cài và hướng dẫn qua email"],
    ["Advanced", "Mọi trường đại học, học viện, cao đẳng", "Liên hệ Ban tổ chức để nhận báo giá và tư vấn cách triển khai phù hợp với Nhà trường"],
], [2.6, 5.0, 8.9], size=10.5)

doc.add_heading("Liên hệ", level=1)
p("**Công ty TNHH Phát triển Thương mại điện tử Việt (AIEDU365)**")
bullet("Ông Nguyễn Hùng Cường: 0944 455 086")
bullet("Ông Nguyễn Duy Thanh: 0909 683 666")
bullet("Ông Nguyễn Hoàng Hải: 0947 601 161")
bullet("Email: aiedu247@gmail.com · Website: www.aiedu365.com")
bullet("Địa điểm: Tầng 7, TTTM Vân Hồ, 51 Lê Đại Hành, Hà Nội")

for s in doc.sections:
    fp = s.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("Giới thiệu Chatbot AI hỏi đáp AIEDU365 · www.aiedu365.com · trang ")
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

doc.core_properties.title = "Giới thiệu Chatbot AI hỏi đáp AIEDU365 cho các trường"
doc.core_properties.author = "AIEDU365"
doc.save(OUT)
print(OUT)
