#!/bin/sh
# Đặt lại mật khẩu quản trị Chatbot AIEDU365.
#   sh tools/reset-password.sh            (tài khoản quản trị đầu tiên)
#   sh tools/reset-password.sh <tên>      (tài khoản <tên>)
# Trên hosting cPanel: trước đó chạy lệnh "source …/bin/activate" hiện ở đầu trang Setup Node.js App.
cd "$(dirname "$0")/.." || exit 1
exec node server/main.js --reset-password "$@"
