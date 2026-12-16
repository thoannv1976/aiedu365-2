# Chatbot AIEDU365 cho trường (bản cài trên máy chủ nội bộ)

Chatbot hỏi đáp **theo tài liệu của chính Nhà trường** (đề án tuyển sinh, quy chế, thông báo, sổ tay sinh viên…). Chạy trên máy tính / máy chủ Windows của trường, dữ liệu lưu tại chỗ.

- Node.js ≥ 22.13 (dùng `node:sqlite` có sẵn), không cần cơ sở dữ liệu riêng.
- Nguồn AI: **Gemini** (khóa Google AI Studio), **OpenAI**, **Claude** (SDK `@anthropic-ai/sdk`, mặc định `claude-opus-5-5`, có `fallbacks` phía máy chủ), **Local AI** – Giải pháp AI riêng, AI nội bộ (máy chủ chuẩn OpenAI: LocalAI, Ollama, LM Studio, vLLM).
- Tài liệu: .docx, .pdf (có lớp chữ), .txt, .md. Tìm kiếm kết hợp vector + từ khóa (BM25, có cặp âm tiết tiếng Việt); không có nguồn vector thì chỉ dùng từ khóa.
- Trang chat: `/` · Quản trị: `/admin/` · Nút chat nhúng: `/widget.js`.

## Chạy thử

```
cd school
npm install
AIEDU_DATA=./data PORT=8787 node server/main.js
```

Mở http://localhost:8787/admin/ → màn hình **Cài đặt lần đầu** (tạo tài khoản quản trị, tên trường, nguồn AI) → tải tài liệu → hỏi ở http://localhost:8787/.

Biến môi trường: `AIEDU_DATA` (thư mục dữ liệu; mặc định Windows `C:\ProgramData\AIEDU365Chatbot`), `PORT` (8787), `HOST` (0.0.0.0), `AIEDU_WEB` (thư mục giao diện).

Quên mật khẩu: `node server/main.js --reset-password <tên đăng nhập>` (in mật khẩu mới).

## Dữ liệu

`chatbot.db` (SQLite: cài đặt, tài khoản, tài liệu, đoạn + vector, hội thoại, người cần hỗ trợ, thống kê) và `uploads/` (file gốc + bản chữ). Sao lưu / khôi phục 1 file .zip trong trang Quản trị → Sao lưu & hệ thống.

## Bản Miễn phí / Advanced

- **Miễn phí:** 1 chatbot, tối đa 50 tài liệu, 2 tài khoản quản trị.
- **Advanced:** mở bằng mã bản quyền do AIEDU365 cấp (Quản trị → Sao lưu & hệ thống → Bản quyền). Mã ghi tên trường, hạn dùng, số chatbot tối đa và các chức năng; chatbot kiểm tra chữ ký số Ed25519 ngay trên máy, không cần Internet. Hết hạn thì tự về bản Miễn phí, dữ liệu giữ nguyên.
- Chức năng đã có trong v1.1.0: **nhiều chatbot** (mỗi phòng/khoa một chatbot với lời chào, phạm vi, câu hỏi gợi ý, màu, kho tài liệu, link `/?bot=<mã>` và nút chat `data-bot="<mã>"` riêng), không giới hạn tài liệu. Danh sách chức năng: `server/lib/features.js` (`AVAILABLE` = đã có).

### Cấp mã bản quyền (chỉ tại máy AIEDU365)

Khóa bí mật **không** nằm trong repo (`*.pem` bị bỏ qua). Tạo một lần bằng `node tools/license/keygen.mjs "<thư mục>"` (ghi khóa công khai vào `server/lib/license-key.js`). Cấp mã:

```
node tools/license/issue.mjs --school "Trường Đại học ABC" --expires 2027-12-31 [--bots 20] [--features all] [--note "HĐ số …"]
```

Mỗi mã được ghi vào `da-cap-ma.csv` cạnh khóa bí mật (`--test` ghi vào `ma-thu-nghiem.csv`). Mất khóa bí mật thì không cấp được mã mới cho các bản đã phát hành.

## Ghi chú Local AI

- Gửi `reasoning_effort: "none"` để tắt phần "suy nghĩ" của model (Qwen3…), nhanh hơn nhiều; máy chủ không nhận thì tự gửi lại không có tham số này.
- Máy chủ AI chỉ giữ 1 model mỗi lúc (VRAM nhỏ) thì việc đổi qua lại giữa model nhúng và model trả lời rất chậm → chọn "chỉ tìm theo từ khóa", hoặc cấu hình máy chủ AI giữ đồng thời 2 model.
- Đo trên laptop RTX 4060 8 GB, LocalAI, qwen3.8-4b-q4: chỉ tìm theo từ khóa ≈ 17 giây tới chữ đầu tiên; có đổi model nhúng ≈ 100 giây.
