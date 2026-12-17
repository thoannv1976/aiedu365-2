CHATBOT AIEDU365 – GÓI CÀI CHO HOSTING cPanel VÀ MÁY CHỦ LINUX
================================================================

Yêu cầu: Node.js 22.13 trở lên. Thư viện đã có sẵn trong thư mục node_modules,
không cần chạy "npm install". Không chạy được Local AI trên hosting: dùng khóa API
Gemini, Claude hoặc OpenAI.

Dữ liệu (cơ sở dữ liệu, tài liệu tải lên, bản sao lưu, nhật ký) lưu ở
~/aiedu365-chatbot-data, nằm ngoài thư mục chương trình. Khi nâng cấp, chỉ chép
đè thư mục chương trình; dữ liệu giữ nguyên.


A. HOSTING cPanel (có mục "Setup Node.js App")
----------------------------------------------
1. Domains: tạo tên miền con, ví dụ chatbot.truong.edu.vn. Bật SSL (AutoSSL).
2. File Manager: tải file .zip này lên thư mục nhà (/home/<tài khoản>), bấm Extract.
   Được thư mục aiedu365-chatbot.
3. Setup Node.js App > Create Application:
     Node.js version ............ 22.x (bản cao nhất)
     Application mode ........... Production
     Application root ........... aiedu365-chatbot
     Application URL ............ chatbot.truong.edu.vn
     Application startup file ... app.cjs
   Bấm Create, rồi Start (hoặc Restart).
   (Không cần bấm "Run NPM Install".)
4. Cron Jobs: thêm lệnh chạy 5 phút/lần (*/5 * * * *) để chatbot không bị "ngủ"
   và gửi email, báo cáo đúng giờ:
     curl -s https://chatbot.truong.edu.vn/api/health > /dev/null
5. Mở https://chatbot.truong.edu.vn/admin/ để cài đặt lần đầu: tạo tài khoản quản
   trị, nhập khóa API nguồn AI, tải tài liệu của trường lên.

Biến môi trường (không bắt buộc, khai báo trong Setup Node.js App):
     PUBLIC_URL = https://chatbot.truong.edu.vn   (địa chỉ ghi trong email gửi cán bộ)

Quên mật khẩu quản trị: cPanel > Terminal, chạy lệnh "source …/bin/activate" hiện ở
đầu trang Setup Node.js App, rồi:
     sh ~/aiedu365-chatbot/tools/reset-password.sh

Nâng cấp phiên bản: Setup Node.js App > Stop App; tải gói mới lên, giải nén đè vào
thư mục aiedu365-chatbot; Start App.


B. MÁY CHỦ LINUX (Ubuntu / Debian / Rocky …)
--------------------------------------------
1. Cài Node.js 22 (https://nodejs.org hoặc NodeSource).
2. Giải nén vào /opt/aiedu365-chatbot; tạo người dùng chạy dịch vụ:
     sudo useradd -r -s /usr/sbin/nologin aiedu365
     sudo mkdir -p /var/lib/aiedu365-chatbot && sudo chown aiedu365 /var/lib/aiedu365-chatbot
3. Cài dịch vụ:
     sudo cp /opt/aiedu365-chatbot/tools/aiedu365-chatbot.service /etc/systemd/system/
     sudo systemctl daemon-reload
     sudo systemctl enable --now aiedu365-chatbot
4. Mở http://<địa chỉ máy chủ>:8787/admin/ để cài đặt lần đầu. Muốn dùng tên miền và
   HTTPS: đặt Nginx/Apache phía trước (reverse proxy tới cổng 8787), bật TRUST_PROXY=1
   và PUBLIC_URL trong file dịch vụ. Với Nginx, thêm "proxy_buffering off;" để câu trả
   lời hiện dần.

Quên mật khẩu:  sudo -u aiedu365 AIEDU_DATA=/var/lib/aiedu365-chatbot sh /opt/aiedu365-chatbot/tools/reset-password.sh
Nhật ký:        /var/lib/aiedu365-chatbot/logs/chatbot.log  (hoặc journalctl -u aiedu365-chatbot)

Hỗ trợ: Ban tổ chức AIEDU365 – https://aiedu365.com
