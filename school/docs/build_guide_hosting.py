# -*- coding: utf-8 -*-
"""Dựng "Hướng dẫn cài Chatbot AIEDU365 lên hosting cPanel và máy chủ Linux" (.docx).
   python docs/build_guide_hosting.py → docs/Huong-dan-cai-dat-hosting-cPanel.docx
   Dùng chung kiểu chữ, bảng, ô ghi chú với build_guide.py (phần trước dòng "BÌA").
   Ảnh minh họa trong docs/img/hosting/ (chụp từ lần cài thật, đã thay tên tài khoản/tên miền)."""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(HERE, "build_guide.py"), encoding="utf-8").read()
exec(_src.split("# ---------------- BÌA ----------------")[0])  # doc, p, bullet, num, table, image, note…

IMG = os.path.join(HERE, "img", "hosting")
OUT = os.path.join(HERE, "Huong-dan-cai-dat-hosting-cPanel.docx")
VERSION = "1.3.1"
ZIP = f"AIEDU365-Chatbot-Linux-{VERSION}.zip"


def img(name, caption, width=16.0):
    global IMG
    f = os.path.join(IMG, name)
    if not os.path.exists(f):
        f = os.path.join(HERE, "img", name)  # ảnh dùng chung với hướng dẫn Windows
    if not os.path.exists(f):
        return
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    para.paragraph_format.keep_with_next = True
    para.add_run().add_picture(f, width=Cm(width))
    p(caption, italic=True, size=10.5, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=8)


def code(text):
    """Lệnh gõ trong Terminal: chữ đơn cách trên nền xám."""
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = t.cell(0, 0)
    c.width = Cm(16.5)
    shade(c, "EEF1F5")
    c.paragraphs[0].text = ""
    for k, line in enumerate(text.split("\n")):
        para = c.paragraphs[0] if k == 0 else c.add_paragraph()
        para.paragraph_format.space_after = Pt(0)
        para.paragraph_format.line_spacing = 1.0
        r = para.add_run(line)
        r.font.name = "Consolas"
        r._element.rPr.rFonts.set(qn("w:eastAsia"), "Consolas")
        r.font.size = Pt(10)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def step(title):
    doc.add_heading(title, level=2)


# ---------------- BÌA ----------------
p("CÔNG TY TNHH PHÁT TRIỂN THƯƠNG MẠI ĐIỆN TỬ VIỆT (AIEDU365)", bold=True, size=12, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=0)
p("www.aiedu365.com · aiedu247@gmail.com · 0944 455 086", size=11, color=GREY, align=WD_ALIGN_PARAGRAPH.CENTER, after=50)
p("HƯỚNG DẪN CÀI ĐẶT", bold=True, size=22, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("CHATBOT AIEDU365 LÊN HOSTING cPANEL", bold=True, size=22, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("và máy chủ Linux của trường", bold=True, size=16, color=NAVY, align=WD_ALIGN_PARAGRAPH.CENTER, after=10)
p("Chạy chatbot hỏi đáp theo tài liệu của Nhà trường trên gói hosting đang dùng cho website,", italic=True, size=13, align=WD_ALIGN_PARAGRAPH.CENTER, after=0)
p("có tên miền riêng, HTTPS, không cần máy chủ đặt tại trường", italic=True, size=13, align=WD_ALIGN_PARAGRAPH.CENTER, after=30)
img("h10-chat.jpg", "Chatbot chạy trên hosting cPanel – dữ liệu mẫu \"Trường Đại học AIEDu365\" với 3 chương trình đào tạo", 16)
p(f"Phiên bản {VERSION} · Tháng 12/2026", bold=True, size=12, align=WD_ALIGN_PARAGRAPH.CENTER, after=4)
p("Dùng cho bản Miễn phí và bản Advanced", size=12, align=WD_ALIGN_PARAGRAPH.CENTER)
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

# ---------------- 1 ----------------
doc.add_heading("1. Ba cách chạy Chatbot AIEDU365", level=1)
p("Cùng một chương trình, cùng tài khoản, tài liệu và mã bản quyền; Nhà trường chọn nơi chạy phù hợp:")
table([
    ["Cách chạy", "Gói cài", "Phù hợp khi", "Nguồn AI"],
    ["Máy chủ / máy tính Windows của trường", "AIEDU365-Chatbot-Setup-<phiên bản>.exe", "Muốn dữ liệu nằm tại trường, dùng trong mạng nội bộ, có thể dùng AI nội bộ", "Gemini, Claude, OpenAI, Local AI"],
    ["Hosting cPanel (inet, PA Vietnam, Mắt Bão…) – tài liệu này", ZIP, "Đã có hosting cho website, muốn có địa chỉ Internet riêng (vd. chatbot.truong.edu.vn) với chi phí thấp", "Gemini, Claude, OpenAI"],
    ["Máy chủ Linux / VPS (Ubuntu, Debian, Rocky…)", ZIP, "Có cán bộ CNTT quản trị Linux, muốn toàn quyền máy chủ", "Gemini, Claude, OpenAI, Local AI"],
], [4.2, 3.9, 5.2, 3.2], size=10.5)
p("Tài liệu này hướng dẫn **cách 2 – hosting cPanel** theo đúng các bước đã cài thật trên một gói hosting của inet (CloudLinux, cPanel 138, Node.js 22.24) – chatbot chạy cùng hosting với một website Moodle mà không ảnh hưởng website. Phụ lục cuối hướng dẫn **cách 3 – máy chủ Linux**.")
p("Xem chatbot mẫu chạy trên hosting: **https://chatbot.aieduvstep.vn** (\"Trường Đại học AIEDu365\" với 3 chatbot cho 3 chương trình Thương mại điện tử, AI ứng dụng trong kinh doanh, Marketing số).")

# ---------------- 2 ----------------
doc.add_heading("2. Chuẩn bị", level=1)
doc.add_heading("2.1. Kiểm tra gói hosting", level=2)
p("Đăng nhập cPanel (thường là https://<tên máy chủ>:2083, thông tin do nhà cung cấp hosting gửi) và kiểm tra:")
table([
    ["Hạng mục", "Yêu cầu", "Xem ở đâu trong cPanel"],
    ["Chạy ứng dụng Node.js", "Có mục **Setup Node.js App** với **Node.js 22.13 trở lên**", "Tools → Software → Setup Node.js App → Create Application → ô Node.js version"],
    ["Tên miền con", "Tạo được tên miền con (vd. chatbot.truong.edu.vn)", "Domains"],
    ["Cron Jobs", "Có mục Cron Jobs", "Tools → Advanced → Cron Jobs"],
    ["SSL", "Có AutoSSL (Let's Encrypt / Sectigo) – hầu hết gói hosting đều có", "Security → SSL/TLS Status"],
    ["Terminal (nên có)", "Để kiểm tra file, đặt lại mật khẩu, xem nhật ký", "Tools → Advanced → Terminal"],
    ["Dung lượng", "Chương trình ~50 MB; dữ liệu tùy số tài liệu (thường dưới 500 MB); RAM dùng 100 – 200 MB", "Cột phải trang chủ cPanel (Statistics)"],
], [3.4, 6.3, 6.8], size=10.5)
note("Gói hosting **không có** \"Setup Node.js App\" thì không chạy được chatbot: hỏi nhà cung cấp gói có Node.js (thường gọi là hosting CloudLinux/Node.js), hoặc dùng VPS (phụ lục) hay máy chủ Windows của trường.")
doc.add_heading("2.2. Khóa API nguồn AI", level=2)
p("Hosting không đủ sức chạy AI nội bộ, nên chatbot dùng AI qua Internet. Khuyên dùng **Google Gemini**: vào **aistudio.google.com/apikey** → đăng nhập Google → **Create API key** → sao chép. Khóa miễn phí giới hạn số lượt mỗi phút và mỗi ngày – đủ để chạy thử; khi dùng chính thức nên **bật thanh toán (Billing)** cho khóa trong Google AI Studio (khoảng vài trăm đồng mỗi câu hỏi) và đặt trần chi phí tháng trong chatbot. Claude hoặc OpenAI dùng tương tự.")
doc.add_heading("2.3. Gói cài đặt", level=2)
p(f"Tải **{ZIP}** (khoảng 13 MB) và file **.sha256.txt** kèm theo từ link AIEDU365 gửi. Trong gói đã có sẵn thư viện (không cần chạy npm install), file khởi động **app.cjs** cho cPanel, công cụ đặt lại mật khẩu và hướng dẫn.")

# ---------------- 3 ----------------
doc.add_heading("3. Các bước cài đặt trên hosting cPanel", level=1)
p("Trong ví dụ dưới đây tên miền của trường là **truong.edu.vn**, chatbot đặt ở **chatbot.truong.edu.vn**, tài khoản cPanel là **tentaikhoan** – thay bằng tên của trường. Toàn bộ mất khoảng 20 – 30 phút.")

step("Bước 1. Tạo tên miền con")
num("cPanel → **Domains** → **Create A New Domain**.", restart=True)
num("Ô **Domain**: nhập **chatbot.truong.edu.vn**.")
num("**Bỏ đánh dấu \"Share document root\"** – để tên miền con có thư mục riêng, không dùng chung với website chính. Ô Document Root tự điền /public_html/chatbot.truong.edu.vn (thư mục này để trống, chương trình chatbot nằm ở thư mục khác).")
num("Bấm **Submit**.")
img("h01-domain.png", "Tạo tên miền con – nhớ bỏ đánh dấu \"Share document root\"", 13.5)

step("Bước 2. Trỏ tên miền con về hosting (DNS)")
p("Nếu tên miền chính đang trỏ về chính hosting này và **DNS do cPanel quản lý**, cPanel đã tự tạo bản ghi – bỏ qua bước này. Nếu DNS quản lý ở **nơi mua tên miền** (vd. trang quản lý tên miền của inet, PA Vietnam, Mắt Bão, hay Cloudflare): vào trang quản lý DNS của tên miền, thêm bản ghi:")
table([
    ["Loại", "Tên (Host)", "Giá trị", "TTL"],
    ["A", "chatbot", "Địa chỉ IP của hosting (cột phải trang chủ cPanel: Shared IP Address)", "Mặc định (300 – 3600)"],
], [2.0, 3.0, 8.5, 3.0], size=10.5)
p("Nếu nhà cung cấp có lớp bảo vệ/proxy (vd. OneShield, Cloudflare \"proxied\"), tắt cho bản ghi này đến khi cấp SSL xong. Chờ 5 – 15 phút cho bản ghi có hiệu lực (kiểm tra: mở http://chatbot.truong.edu.vn thấy trang trống/mặc định của hosting là được).")

step("Bước 3. Bật SSL (HTTPS)")
p("cPanel → **SSL/TLS Status** → đánh dấu chatbot.truong.edu.vn → **Run AutoSSL**. Nếu trang không có nút này, mở **Terminal** và chạy:")
code("uapi SSL start_autossl_check")
p("Sau vài phút, mở https://chatbot.truong.edu.vn không còn cảnh báo bảo mật là xong. Lưu ý: AutoSSL chỉ cấp chứng chỉ khi bản ghi DNS ở bước 2 đã có hiệu lực – nếu chạy sớm sẽ nhận chứng chỉ tự ký, chạy lại sau khi DNS đã trỏ đúng.")

step("Bước 4. Tải gói lên và giải nén")
num("cPanel → **File Manager** → thư mục nhà **/home/tentaikhoan** (biểu tượng ngôi nhà, không phải public_html).", restart=True)
num(f"Bấm **Upload** → **Select File** → chọn **{ZIP}**; chờ báo 100%.")
num("Quay lại File Manager, chọn file .zip → **Extract** → giữ thư mục /home/tentaikhoan → **Extract Files**. Được thư mục **aiedu365-chatbot**.")
img("h02-upload.png", "Tải gói cài lên thư mục nhà của tài khoản hosting", 13)
num("(Không bắt buộc) Kiểm tra gói không bị lỗi khi tải: mở Terminal, so mã với file .sha256.txt:")
code(f"cd ~ && sha256sum {ZIP}\nls ~/aiedu365-chatbot")
p("Thư mục aiedu365-chatbot gồm: app.cjs, server, web, node_modules, tools, docs, README-LINUX.txt. Dữ liệu của chatbot (cơ sở dữ liệu, tài liệu tải lên, nhật ký) sẽ tự tạo ở **~/aiedu365-chatbot-data**, nằm ngoài thư mục chương trình nên không mất khi nâng cấp.")

step("Bước 5. Tạo ứng dụng Node.js")
num("cPanel → **Setup Node.js App** → **Create Application**, điền:", restart=True)
table([
    ["Ô", "Giá trị"],
    ["Node.js version", "Bản 22.x cao nhất (vd. 22.24.0 – recommended); tối thiểu 22.13"],
    ["Application mode", "Production"],
    ["Application root", "aiedu365-chatbot"],
    ["Application URL", "chọn chatbot.truong.edu.vn, ô bên cạnh để trống"],
    ["Application startup file", "app.cjs"],
], [5.0, 11.5], size=11)
num("Phần **Environment variables** → **Add Variable**: Name **PUBLIC_URL**, Value **https://chatbot.truong.edu.vn** (địa chỉ ghi trong email gửi cán bộ và mã nhúng website).")
num("Bấm **Create**. Ứng dụng chuyển sang trạng thái **started**. **Không cần** bấm \"Run NPM Install\" (thư viện đã có sẵn trong gói).")
img("h04-node-app.png", "Cấu hình ứng dụng Node.js – dòng trên cùng là lệnh vào môi trường Node.js (dùng ở mục 4)", 16)
img("h05-node-env.png", "Biến môi trường PUBLIC_URL", 14)
img("h03-node-list.png", "Ứng dụng đã chạy (started)", 15)
p("Kiểm tra nhanh: mở **https://chatbot.truong.edu.vn/api/health** – thấy dòng {\"ok\":true,\"version\":\"1.3.1\",…} là chatbot đã chạy.")

step("Bước 6. Thêm Cron Job giữ chatbot luôn sẵn sàng")
p("Hosting có thể tạm dừng ứng dụng khi lâu không có người truy cập; khi đó việc gửi email báo cán bộ tuyển sinh, báo cáo cuối ngày và tạo chỉ mục tài liệu bị chậm lại. Cron Job gọi chatbot 5 phút một lần để tránh việc này:")
num("cPanel → **Cron Jobs** → **Common Settings**: chọn **Once Per Five Minutes (*/5 * * * *)**.", restart=True)
num("Ô **Command**:")
code("curl -s -m 30 https://chatbot.truong.edu.vn/api/health > /dev/null 2>&1")
num("Bấm **Add New Cron Job**. Không sửa/xóa các Cron Job có sẵn của website.")
img("h06-cron.png", "Cron Job gọi chatbot 5 phút/lần", 12)

step("Bước 7. Cài đặt lần đầu trên trình duyệt")
note("**Làm ngay sau bước 5:** đến khi tạo tài khoản quản trị, trang cài đặt lần đầu mở công khai trên Internet – người khác có thể vào trước và tạo tài khoản.")
p("Mở **https://chatbot.truong.edu.vn/admin/**, điền 3 phần: **Tài khoản quản trị** (tên đăng nhập, mật khẩu từ 8 ký tự có chữ và số), **Thông tin Nhà trường** (tên, tên viết tắt, màu, điện thoại, email, website), **Nguồn AI** (chọn Google Gemini, dán khóa API, bấm Tải danh sách model, chọn model) → **Hoàn tất cài đặt**.")
img("setup.png", "Màn hình cài đặt lần đầu", 10.5)

step("Bước 8. Tải tài liệu, (bản Advanced) tạo các chatbot, hỏi thử")
num("**Tài liệu** → chọn nhiều file .docx/.pdf có chữ → nhập **Nhóm** → **Tải lên**. Trạng thái \"sẵn sàng\" là dùng được; \"đang xử lý\" là chatbot đang tạo chỉ mục tìm kiếm (xem mục 4.4).", restart=True)
num("**Bản Advanced:** Sao lưu & hệ thống → **Bản quyền** → dán mã AIEDU365-ADV1… do AIEDU365 cấp → **Kích hoạt**. Mã kiểm tra ngay trên hosting, không cần kết nối máy chủ AIEDU365.")
img("h07-license.png", "Kích hoạt mã bản quyền Advanced; dưới là thông tin hệ thống (thư mục dữ liệu trên hosting)", 16)
num("**Bản Advanced – Các chatbot:** nhập tên và mã (vd. tuyensinh, ecom52) → **Thêm**; bấm **Sửa** để đặt lời chào, phạm vi, câu hỏi gợi ý, màu riêng. Ở trang Tài liệu, cột **Chatbot** chọn tài liệu dùng cho chatbot nào (\"Mọi chatbot\" = dùng chung). Mỗi chatbot có link riêng dạng https://chatbot.truong.edu.vn/?bot=ecom52.")
img("h09-bots.png", "Ví dụ 4 chatbot: chatbot chung và 3 chatbot cho 3 chương trình đào tạo", 16)
img("h08-documents.png", "Trang Tài liệu: nhóm, chatbot dùng tài liệu, trạng thái", 16)
num("Mở https://chatbot.truong.edu.vn/ hỏi thử 10 – 20 câu, đối chiếu với văn bản. Gắn lên website trường bằng đoạn mã ở **Sao lưu & hệ thống → Gắn chatbot lên website** (nút chat nổi) hoặc đặt link/banner.")
p("Cách dùng trang quản trị hằng ngày (Hội thoại, Cần hỗ trợ, Tuyển sinh, Giới hạn & chi phí, Tài khoản…) giống bản Windows – xem \"Hướng dẫn cài đặt và sử dụng Chatbot AIEDU365 cho Trường\", mục 5 – 8.", italic=True, color=GREY)

# ---------------- 4 ----------------
doc.add_heading("4. Vận hành trên hosting", level=1)
doc.add_heading("4.1. Sao lưu", level=2)
p("Trang quản trị → **Sao lưu & hệ thống** → **Tải bản sao lưu** (1 file .zip gồm cài đặt, tài khoản, tài liệu, hội thoại). Nên tải hằng tuần và trước mỗi lần nâng cấp. Có thể thêm thư mục **~/aiedu365-chatbot-data** vào bản sao lưu tự động của hosting (JetBackup…) nếu có.")
doc.add_heading("4.2. Nâng cấp phiên bản mới", level=2)
num("Tải bản sao lưu (4.1).", restart=True)
num("File Manager → tải gói .zip mới lên /home/tentaikhoan → **Extract** (đồng ý ghi đè). Thư mục aiedu365-chatbot được thay bằng bản mới; dữ liệu ở aiedu365-chatbot-data giữ nguyên.")
num("Setup Node.js App → ứng dụng chatbot → **Restart**. Mở /api/health kiểm tra số phiên bản mới.")
p("Hoặc làm trong Terminal (thay tên file theo phiên bản):")
code("cd ~ && unzip -o -q AIEDU365-Chatbot-Linux-1.3.1.zip -d ~\nmkdir -p ~/aiedu365-chatbot/tmp && touch ~/aiedu365-chatbot/tmp/restart.txt\ncurl -s https://chatbot.truong.edu.vn/api/health")
doc.add_heading("4.3. Quên mật khẩu quản trị", level=2)
p("cPanel → **Terminal**. Sao chép lệnh **source …/activate && cd …** ở đầu trang ứng dụng Node.js (hình ở bước 5), dán vào Terminal, Enter; rồi chạy lệnh dưới và nhập tên đăng nhập – chương trình in mật khẩu mới:")
code("source /home/tentaikhoan/nodevenv/aiedu365-chatbot/22/bin/activate && cd /home/tentaikhoan/aiedu365-chatbot\nsh tools/reset-password.sh")
doc.add_heading("4.4. Tạo chỉ mục tài liệu với khóa API miễn phí", level=2)
p("Khi tải tài liệu, chatbot gọi nguồn AI để tạo **vector tìm kiếm** cho từng đoạn (giúp hiểu câu hỏi diễn đạt khác chữ trong văn bản). Khóa Gemini miễn phí giới hạn số lượt mỗi phút và mỗi ngày, nên với nhiều tài liệu (hàng nghìn đoạn) việc này có thể kéo dài nhiều phút hoặc sang ngày hôm sau. Chatbot **tự làm lần lượt, tự chờ khi bị giới hạn và tự làm tiếp** (nhờ Cron Job ở bước 6); trong lúc chờ, tài liệu vẫn dùng được bằng tìm kiếm theo từ khóa. Trang Tài liệu ghi rõ số đoạn đã xong. Bật thanh toán cho khóa API sẽ hết giới hạn này.")
doc.add_heading("4.5. Nhật ký và theo dõi", level=2)
bullet("Nhật ký chương trình: **~/aiedu365-chatbot-data/logs/chatbot.log** (xem bằng File Manager hoặc Terminal: tail -n 50 ~/aiedu365-chatbot-data/logs/chatbot.log).")
bullet("Lỗi khởi động ứng dụng: **~/aiedu365-chatbot/stderr.log**.")
bullet("Trang quản trị → Sao lưu & hệ thống → **Thông tin hệ thống**: phiên bản, Node.js, thư mục dữ liệu, \"Chạy sau proxy (hosting): có\", địa chỉ công khai.")

# ---------------- 5 ----------------
doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)
doc.add_heading("5. Xử lý sự cố thường gặp", level=1)
table([
    ["Hiện tượng", "Cách xử lý"],
    ["Mở chatbot.truong.edu.vn báo không tìm thấy máy chủ", "Bản ghi DNS (bước 2) chưa có hoặc chưa hiệu lực: kiểm tra lại tên, IP; chờ thêm 15 – 30 phút."],
    ["Trình duyệt cảnh báo kết nối không an toàn", "Chưa có SSL hợp lệ: chạy lại AutoSSL (bước 3) sau khi DNS đã trỏ đúng."],
    ["Lỗi 503 / \"Incomplete response received from application\"", "Ứng dụng chưa chạy hoặc lỗi khởi động: Setup Node.js App → Restart; xem ~/aiedu365-chatbot/stderr.log. Kiểm tra Node.js version ≥ 22.13 và startup file là app.cjs."],
    ["Trang hiện nội dung website chính thay vì chatbot", "Tên miền con đang dùng chung thư mục với website (đã đánh dấu Share document root): xóa tên miền con, tạo lại và bỏ đánh dấu; kiểm tra Application URL của ứng dụng Node.js."],
    ["Câu trả lời không hiện dần mà hiện một lần", "Do máy chủ web của hosting gom dữ liệu; chatbot vẫn đúng. Báo nhà cung cấp hosting nếu cần, hoặc dùng VPS (phụ lục)."],
    ["Trang Tài liệu báo \"giới hạn số lượt\" / lỗi 429", "Khóa API miễn phí bị giới hạn: chờ chatbot tự làm tiếp (mục 4.4) hoặc bật thanh toán cho khóa."],
    ["Email báo cán bộ / báo cáo ngày gửi trễ", "Kiểm tra Cron Job ở bước 6 (đúng địa chỉ https, chạy */5)."],
    ["Quên mật khẩu quản trị", "Mục 4.3."],
], [5.4, 11.1], size=10.5)

# ---------------- PHỤ LỤC ----------------
doc.add_heading("Phụ lục. Cài trên máy chủ Linux / VPS", level=1)
p("Dùng cùng gói .zip. Các lệnh dưới đây cho Ubuntu/Debian (Rocky/AlmaLinux tương tự), chạy bằng tài khoản có quyền sudo.")
num("Cài Node.js 22 (theo nodejs.org hoặc NodeSource), kiểm tra: node -v (≥ 22.13).", restart=True)
num("Giải nén gói vào /opt và tạo người dùng, thư mục dữ liệu cho dịch vụ:")
code(f"sudo unzip -q {ZIP} -d /opt\nsudo useradd -r -s /usr/sbin/nologin aiedu365\nsudo mkdir -p /var/lib/aiedu365-chatbot && sudo chown aiedu365 /var/lib/aiedu365-chatbot")
num("Cài dịch vụ systemd (tự chạy khi bật máy, tự khởi động lại khi lỗi):")
code("sudo cp /opt/aiedu365-chatbot/tools/aiedu365-chatbot.service /etc/systemd/system/\nsudo systemctl daemon-reload\nsudo systemctl enable --now aiedu365-chatbot\nsystemctl status aiedu365-chatbot")
num("Mở http://<địa chỉ máy chủ>:8787/admin/ để cài đặt lần đầu (như bước 7).")
num("Dùng tên miền và HTTPS: đặt Nginx (hoặc Apache) phía trước, chuyển tiếp tới cổng 8787, bật TRUST_PROXY=1 và PUBLIC_URL trong file dịch vụ (dòng Environment=…), rồi sudo systemctl daemon-reload && sudo systemctl restart aiedu365-chatbot. Cấu hình Nginx tối thiểu:")
code("server {\n  server_name chatbot.truong.edu.vn;\n  location / {\n    proxy_pass http://127.0.0.1:8787;\n    proxy_set_header Host $host;\n    proxy_set_header X-Forwarded-For $remote_addr;\n    proxy_set_header X-Forwarded-Proto $scheme;\n    proxy_buffering off;   # để câu trả lời hiện dần\n    client_max_body_size 100m;\n  }\n}")
p("Cấp SSL bằng certbot (sudo certbot --nginx -d chatbot.truong.edu.vn). Máy chủ có GPU có thể dùng **Local AI** (LocalAI/Ollama) như bản Windows.")
bullet("Quên mật khẩu: sudo -u aiedu365 AIEDU_DATA=/var/lib/aiedu365-chatbot sh /opt/aiedu365-chatbot/tools/reset-password.sh")
bullet("Nhật ký: /var/lib/aiedu365-chatbot/logs/chatbot.log hoặc journalctl -u aiedu365-chatbot")
bullet("Nâng cấp: sudo systemctl stop aiedu365-chatbot → giải nén gói mới đè vào /opt → sudo systemctl start aiedu365-chatbot.")
p("Ghi chú: gói cài đã được chạy thử trên Linux ở dạng ứng dụng hosting (CloudLinux); cách cài dịch vụ systemd ở phụ lục này chưa được chạy thử trên máy chủ Ubuntu thật – AIEDU365 hỗ trợ khi trường triển khai.", italic=True, size=11, color=GREY)

doc.add_heading("Liên hệ hỗ trợ", level=1)
p("**Công ty TNHH Phát triển Thương mại điện tử Việt (AIEDU365)** – Ông Nguyễn Hùng Cường 0944 455 086 · Ông Nguyễn Duy Thanh 0909 683 666 · Ông Nguyễn Hoàng Hải 0947 601 161 · aiedu247@gmail.com · www.aiedu365.com")
p("Khi cần hỗ trợ, vui lòng gửi kèm: phiên bản (trang Sao lưu & hệ thống), ảnh chụp màn hình lỗi, 50 dòng cuối của nhật ký (mục 4.5).", italic=True, size=11.5, color=GREY)

for s in doc.sections:
    fp = s.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("Hướng dẫn cài Chatbot AIEDU365 lên hosting cPanel · trang ")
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

doc.core_properties.title = "Hướng dẫn cài Chatbot AIEDU365 lên hosting cPanel và máy chủ Linux"
doc.core_properties.author = "AIEDU365"
doc.save(OUT)
print(OUT)
