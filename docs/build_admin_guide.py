# -*- coding: utf-8 -*-
"""Dựng "Hướng dẫn sử dụng trang quản trị Chatbot AIEDU365" (bản cloud aiedu365chat.web.app), dùng nội bộ.
   python docs/build_admin_guide.py → docs/Huong-dan-su-dung-quan-tri-Chatbot-AIEDU365.docx
   Dùng chung kiểu chữ, bảng, ô ghi chú với school/docs/build_guide.py (phần trước dòng "BÌA").
   Ảnh trong docs/img/ (chụp trang thật, đã che email, số điện thoại, tên người)."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(HERE, "..", "school", "docs", "build_guide.py"), encoding="utf-8").read()
exec(_src.split("# ---------------- BÌA ----------------")[0])

IMG = os.path.join(HERE, "img")
OUT = os.path.join(HERE, "Huong-dan-su-dung-quan-tri-Chatbot-AIEDU365.docx")


def img(name, caption, width=16.0):
    f = os.path.join(IMG, name)
    if not os.path.exists(f):
        return
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    para.paragraph_format.keep_with_next = True
    para.add_run().add_picture(f, width=Cm(width))
    p(caption, italic=True, size=10.5, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=8)


# ---------------- BÌA ----------------
p("CÔNG TY TNHH PHÁT TRIỂN THƯƠNG MẠI ĐIỆN TỬ VIỆT (AIEDU365)", bold=True, size=12, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=0)
p("TÀI LIỆU NỘI BỘ – dành cho người quản trị chatbot", italic=True, size=11, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=50)
p("HƯỚNG DẪN SỬ DỤNG", bold=True, size=22, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("TRANG QUẢN TRỊ CHATBOT AIEDU365", bold=True, size=22, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=10)
p("Trợ lý tư vấn các khóa tập huấn tại aiedu365chat.web.app", italic=True, size=14, align=WD_ALIGN_PARAGRAPH.CENTER, after=30)
img("a02-overview.jpg", "Trang Tổng quan của trang quản trị", 16)
p("Tháng 12/2026", bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("Ảnh chụp từ trang quản trị thật; email, số điện thoại và tên người hỏi đã được che hoặc thay bằng tên mẫu.", italic=True, size=10.5, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------------- 1 ----------------
doc.add_heading("1. Tổng quan hệ thống", level=1)
table([
    ["Thành phần", "Địa chỉ / nơi chạy", "Ghi chú"],
    ["Trang chat (người hỏi)", "https://aiedu365chat.web.app\n(tên khác: https://aiedu365.web.app)", "Gắn lên aiedu365.com bằng banner/link hoặc nút chat nổi"],
    ["Trang quản trị", "https://aiedu365chat.web.app/admin/\n(hoặc link 🔒 Quản trị cuối cột phải trang chat)", "Đăng nhập bằng tài khoản Google có trong danh sách quản trị"],
    ["Máy chủ, AI, dữ liệu", "Google Cloud – project aiedu365ferris (Cloud Run, Firestore, Vertex AI Gemini)", "Chi phí thật xem trong Google Cloud Billing của project"],
], [3.6, 7.0, 5.9], size=10.5)
p("Trang chat gồm 3 cột: **Câu hỏi thường gặp** và **Câu hỏi gần đây** (trái), **khung hỏi đáp** (giữa), **Ưu đãi, Lịch khai giảng, Kết quả sau tập huấn, Tặng Chatbot cho trường, Liên hệ** (phải). Mỗi câu trả lời có nút tải thư mời PDF, 3 câu hỏi gợi ý tiếp theo, nút 👍/👎 và nút để lại thông tin. Trên điện thoại, 3 cột chuyển thành 3 tab ở cuối màn hình.")
img("c01-chat.jpg", "Trang chat trên máy tính", 16)
img("c02-chat-mobile.jpg", "Trang chat trên điện thoại", 6.0)

# ---------------- 2 ----------------
doc.add_heading("2. Đăng nhập", level=1)
num("Mở **https://aiedu365chat.web.app/admin/** (hoặc bấm 🔒 Quản trị cuối cột phải trang chat).", restart=True)
num("Bấm **Đăng nhập bằng Google**, chọn tài khoản Google có trong danh sách quản trị (mục 9). Tài khoản khác sẽ bị từ chối.")
num("Dùng xong trên máy dùng chung: bấm **Đăng xuất** ở góc dưới bên trái.")
img("a01-login.jpg", "Màn hình đăng nhập", 6.5)
note("Thêm người quản trị: vào **Cài đặt & giới hạn → Quản trị viên**, thêm email Google của người đó (mỗi dòng một email) → **Lưu cài đặt**. Người đó đăng nhập bằng đúng email này.")

# ---------------- 3 ----------------
doc.add_heading("3. Tổng quan – xem tình hình hằng ngày", level=1)
p("Trang mở đầu sau khi đăng nhập. Bấm **Làm mới** để cập nhật số liệu, **Mở trang chat** để xem trang người hỏi thấy.")
table([
    ["Ô số liệu", "Ý nghĩa"],
    ["Lượt truy cập hôm nay / tháng", "Số lần mở trang chat hoặc nút chat; \"người\" = số trình duyệt khác nhau (không lưu tên, IP)"],
    ["Đăng ký nhận phần mềm (mới)", "Số trường mới đăng ký nhận Chatbot – bấm Xem danh sách (mục 6)"],
    ["Câu hỏi tháng", "Số câu hỏi trong tháng, kèm số câu hôm nay"],
    ["Chi phí AI ước tính tháng", "Chi phí ước tính so với trần tháng (thanh tiến độ); chạm trần → chế độ tiết kiệm (mục 9)"],
    ["Chi phí trung bình / câu, Token", "Khoảng 200 đồng/câu; token vào (đọc tài liệu), ra (trả lời), suy nghĩ"],
    ["Người quan tâm mới", "Người để lại thông tin chưa xử lý – bấm Xem danh sách (mục 5)"],
    ["Chưa trả lời được", "Câu chatbot báo \"chưa có thông tin\" – bấm Xem để lọc (mục 4)"],
    ["Đánh giá, Thời gian trả lời TB", "Số 👍/👎 người hỏi chấm; thời gian trả lời trung bình"],
], [5.2, 11.3], size=10.5)
p("Phía dưới là biểu đồ 30 ngày (lượt truy cập, số câu hỏi, chi phí – bấm **Xem dạng bảng** để xem số), **nguồn truy cập** (mở trực tiếp, nút chat trên website, từ aiedu365.com, trang khác), **khóa được hỏi nhiều nhất**, **giờ cao điểm** và **trang người hỏi đến từ**.")
img("a03-overview2.jpg", "Biểu đồ, khóa được hỏi nhiều nhất, giờ cao điểm, trang nguồn", 16)

# ---------------- 4 ----------------
doc.add_heading("4. Hội thoại – đọc câu hỏi, ghim, ẩn", level=1)
num("Ô lọc ở góc trên: **Tất cả / Chưa trả lời được / Bị chấm 👎 / Được chấm 👍 / Đã ghim / Đã ẩn**; ô tìm kiếm tìm trong câu hỏi và câu trả lời.", restart=True)
num("**Bấm vào một dòng** để xem câu trả lời đầy đủ và thông số: token vào/ra/suy nghĩ, thời gian trả lời, độ liên quan của tài liệu tìm được, trang người hỏi đến từ.")
num("**Ghim**: câu luôn hiện ở mục \"Câu hỏi gần đây\" trên trang chat (dùng cho câu hỏi hay, câu trả lời chuẩn). **Ẩn**: không hiện công khai (câu ngoài chủ đề, có thông tin cá nhân…). Câu có số điện thoại, email hoặc ngoài chủ đề đã được tự lọc.")
num("**Xuất CSV** để lưu hoặc phân tích bằng Excel.")
img("a04-questions.jpg", "Danh sách hội thoại; dòng đang mở hiện câu trả lời và thông số", 16)
note("**Cách dùng hiệu quả:** mỗi tuần lọc **Chưa trả lời được** và **Bị chấm 👎**. Nếu thông tin có trong thư mời nhưng chatbot trả lời thiếu → sửa thư mời (mục 7) hoặc thêm vào **Ghi chú riêng cho chatbot** (mục 9). Nếu là thông tin mới → bổ sung vào thư mời hoặc Nội dung trang.")

# ---------------- 5 ----------------
doc.add_heading("5. Người quan tâm – liên hệ tư vấn", level=1)
p("Danh sách người bấm **\"Để lại thông tin để được tư vấn\"** trên trang chat: thời gian, họ tên, đơn vị · chức vụ, điện thoại · email, khóa quan tâm, nội dung. Số người mới hiện ở biểu tượng cạnh tên mục.")
num("Gọi điện / gửi email cho người quan tâm, ghi kết quả vào ô **Ghi chú nội bộ** (người hỏi không thấy).", restart=True)
num("Đổi **Trạng thái**: Mới → Đã liên hệ → Đã đăng ký (hoặc Đóng). Ô lọc trạng thái ở góc trên.")
num("**Xuất Excel (CSV)** để chuyển cho bộ phận tuyển sinh/khóa học.")
img("a05-leads.jpg", "Người quan tâm (tên, liên hệ đã thay bằng dữ liệu mẫu)", 16)

# ---------------- 6 ----------------
doc.add_heading("6. Đăng ký phần mềm – gửi Chatbot cho các trường", level=1)
p("Danh sách trường đăng ký nhận phần mềm Chatbot (thẻ \"Tặng Chatbot AI cho các trường\" trên trang chat). Hệ thống tự đối chiếu tên trường với danh sách các trường đã tham dự: **✔ Có trong danh sách** = khớp danh sách trong thư mời; **Tự khai** = người đăng ký tự chọn khóa đã tham dự.")
num("Lọc theo trạng thái hoặc **Chỉ trường đã tham dự**; tìm theo tên, trường, email.", restart=True)
num("Bấm **✉ Gửi phần mềm** ở dòng trường: máy mở email soạn sẵn trong hộp thư của Thầy/Cô (link thư mục Drive bộ cài + hướng dẫn); xem lại rồi bấm Gửi. Trạng thái tự chuyển **Đã gửi phần mềm**.")
num("Cập nhật trạng thái tiếp theo: **Đã cài**, **Quan tâm Advanced** (chuyển bộ phận kinh doanh), **Không phù hợp**; ghi chú; **Xuất Excel (CSV)**.")
num("**Email gửi phần mềm** (phía dưới): link thư mục Drive bộ cài, tiêu đề, nội dung; biến **{ho_ten}**, **{truong}**, **{link}** được thay tự động. Sửa xong bấm **Lưu mẫu email**.")
img("a06-software.jpg", "Đăng ký phần mềm và mẫu email gửi phần mềm", 16)
note("Khi có bộ cài phiên bản mới, sửa **tên file bộ cài** trong nội dung email (vd. AIEDU365-Chatbot-Setup-1.3.3.exe) cho khớp file trên Drive. Thư mục Drive phải để chế độ **\"Bất kỳ ai có đường liên kết – Người xem\"**.")

# ---------------- 7 ----------------
doc.add_heading("7. Thư mời & khóa học – cập nhật nguồn trả lời", level=1)
p("Chatbot trả lời theo nội dung các thư mời trong bảng này. Cập nhật thư mời là việc quan trọng nhất để chatbot trả lời đúng.")
num("**Thêm khóa mới / thay bản thư mời mới:** chọn **File thư mời .docx** (bắt buộc – chatbot đọc nội dung) và **File PDF** (không bắt buộc – để người hỏi tải về); **Mã khóa** (tự nhận từ thư mời, vd. K60), **Tên ngắn**, **Trạng thái** → **Tải lên & cập nhật**. Mất khoảng 20 – 60 giây. Nếu khóa đã có, nội dung cũ được thay hoàn toàn.", restart=True)
num("**Sửa nhanh** trong bảng: tên ngắn, thời gian, học phí, hạn đăng ký, trạng thái (**Sắp khai giảng / Đã diễn ra**) → bấm **Lưu** ở dòng đó.")
num("**Tắt**: tạm không dùng khóa để trả lời (giữ dữ liệu). **Xóa**: xóa hẳn khóa (xác nhận trước khi xóa). Cột **Nguồn** cho biết bản thư mời đang dùng và link PDF.")
img("a07-courses.jpg", "Bảng thư mời & khóa học", 16)
note("Khóa đã diễn ra: chuyển trạng thái **Đã diễn ra** – chatbot giới thiệu như khóa đã tổ chức và gợi ý khóa mới tương ứng, không mời đăng ký.")

# ---------------- 8 ----------------
doc.add_heading("8. Nội dung trang chat", level=1)
p("Sửa các nội dung hiển thị trên trang chat mà không cần lập trình: **Thương hiệu** (tên, khẩu hiệu, website), **Người liên hệ** (tên, số điện thoại gọi, số hiển thị), **Câu hỏi gợi ý**, **Câu hỏi thường gặp** (theo nhóm), **Ưu đãi** (nhãn, tiêu đề, nội dung, hạn ưu đãi để đếm ngược, ghi chú dưới phần ưu đãi), **Kết quả sau tập huấn** (con số nổi bật, điểm nhấn), **Các trường đã tham dự**. Riêng **Lịch khai giảng** lấy tự động từ bảng Thư mời & khóa học (mục 7).")
num("Sửa trực tiếp trong các ô; dùng nút **↑ ↓** để đổi thứ tự, **✕** để xóa một mục, **+ Thêm** để thêm mục.", restart=True)
num("Bấm **Lưu nội dung** (góc trên). Trang chat cập nhật trong khoảng 1 phút (tải lại trang để xem).")
num("**Khôi phục bản gốc**: quay về nội dung mặc định ban đầu (dùng khi sửa nhầm nhiều chỗ).")
img("a08-content.jpg", "Nội dung trang chat", 16)

# ---------------- 9 ----------------
doc.add_heading("9. Cài đặt & giới hạn", level=1)
table([
    ["Mục", "Ý nghĩa và khuyến nghị"],
    ["Số câu hỏi tối đa mỗi giờ / người hỏi", "Mặc định 20 – chống hỏi liên tục, spam"],
    ["Số câu hỏi tối đa mỗi giờ / địa chỉ IP", "Mặc định 60 – một trường dùng chung mạng có thể nhiều người, nên đặt cao hơn mức trên"],
    ["Trần chi phí AI mỗi tháng (đồng)", "Mặc định 500.000 đ; 0 = không giới hạn. Chạm trần → chế độ tiết kiệm đến hết tháng"],
    ["Cảnh báo khi đạt (% trần)", "Mặc định 80% – hiện cảnh báo trên trang Tổng quan"],
    ["Bật chế độ tiết kiệm ngay", "Tạm dừng gọi AI: trang chat chỉ hiện thông báo bên dưới (câu hỏi thường gặp, thư mời PDF, hotline vẫn dùng được)"],
    ["Bảng giá để ước tính chi phí", "Giá đầu vào, đầu ra + suy nghĩ, nhúng vector (USD / 1 triệu token), tỷ giá. Chỉ dùng để ước tính – số tiền thật xem Google Cloud Billing"],
    ["Quản trị viên", "Email Google được vào trang quản trị (mỗi dòng 1 email)"],
    ["Hiện nút để lại thông tin; hiện bộ đếm \"Hôm nay…\"", "Bật/tắt các thành phần trên trang chat"],
    ["Ghi chú riêng cho chatbot", "Chatbot đọc trước khi trả lời, vd. \"Nhấn mạnh ưu đãi đăng ký trước 31/12/2026\", \"Khóa 57 đã đủ chỗ, gợi ý Khóa 58\". Chatbot vẫn chỉ trả lời theo thư mời"],
], [5.4, 11.1], size=10.5)
p("Sửa xong bấm **Lưu cài đặt** (góc trên).")
img("a09-settings.jpg", "Cài đặt & giới hạn (email quản trị đã che)", 16)

# ---------------- 10 ----------------
doc.add_heading("10. Việc cần làm định kỳ", level=1)
table([
    ["Khi nào", "Việc", "Mục"],
    ["Hằng ngày (5 phút)", "Xem Tổng quan; xử lý Người quan tâm mới; gửi phần mềm cho trường mới đăng ký", "3, 5, 6"],
    ["Hằng tuần", "Lọc câu Chưa trả lời được và bị 👎 → sửa thư mời / ghi chú; ghim 3 – 5 câu hay; ẩn câu không phù hợp; xuất CSV lưu trữ", "4, 7, 9"],
    ["Khi có khóa mới / đổi lịch, học phí", "Tải thư mời mới (.docx + .pdf); chuyển khóa cũ sang Đã diễn ra; cập nhật Ưu đãi, Câu hỏi gợi ý, Câu hỏi thường gặp", "7, 8"],
    ["Khi có bộ cài Chatbot mới", "Tải bộ cài lên thư mục Drive; sửa tên file trong mẫu email gửi phần mềm", "6"],
    ["Hằng tháng", "So chi phí ước tính với Google Cloud Billing; điều chỉnh trần chi phí, giới hạn câu hỏi", "3, 9"],
], [3.8, 10.4, 2.3], size=10.5)

# ---------------- 11 ----------------
doc.add_heading("11. Xử lý tình huống thường gặp", level=1)
table([
    ["Tình huống", "Cách xử lý"],
    ["Đăng nhập báo không có quyền", "Đăng nhập đúng email trong danh sách Quản trị viên; nhờ người quản trị khác thêm email (mục 9)"],
    ["Chatbot trả lời sai học phí, ngày học", "Kiểm tra bảng Thư mời & khóa học: sửa nhanh ô thời gian/học phí hoặc tải bản thư mời mới (mục 7)"],
    ["Chatbot trả lời theo khóa đã cũ", "Chuyển khóa cũ sang Đã diễn ra hoặc Tắt (mục 7)"],
    ["Trang chat chỉ hiện thông báo tạm nghỉ", "Đã chạm trần chi phí hoặc bật chế độ tiết kiệm: nâng trần / bỏ chọn chế độ tiết kiệm (mục 9)"],
    ["Sửa Nội dung trang nhưng chưa thấy thay đổi", "Chờ khoảng 1 phút rồi tải lại trang chat (Ctrl + F5)"],
    ["Câu hỏi lạ, có thông tin cá nhân hiện ở Câu hỏi gần đây", "Mục Hội thoại → bấm Ẩn ở dòng đó (mục 4)"],
    ["Trường báo không mở được link bộ cài", "Kiểm tra thư mục Drive để chế độ \"Bất kỳ ai có đường liên kết\" và link trong mẫu email đúng (mục 6)"],
], [5.6, 10.9], size=10.5)
p("Hỗ trợ kỹ thuật: gửi ảnh chụp màn hình, thời gian xảy ra và nội dung câu hỏi (nếu có) cho người phụ trách kỹ thuật của AIEDU365.", italic=True, size=11.5, color=GREY)

for s in doc.sections:
    fp = s.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("Hướng dẫn sử dụng trang quản trị Chatbot AIEDU365 · Tài liệu nội bộ · trang ")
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

doc.core_properties.title = "Hướng dẫn sử dụng trang quản trị Chatbot AIEDU365"
doc.core_properties.author = "AIEDU365"
doc.save(OUT)
print(OUT)
