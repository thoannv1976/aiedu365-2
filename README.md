# AIEDU365 – Chatbot tư vấn khóa tập huấn

Chatbot trả lời câu hỏi về các khóa tập huấn trên aiedu365.com, **chỉ dựa trên nội dung các thư mời** (K21–K28, K51–K59).

- Trang chat: https://aiedu365chat.web.app và https://aiedu365.web.app (Firebase Hosting, thư mục `web/`; trang gọi thẳng Cloud Run để chữ hiện dần)
- API: Cloud Run `aiedu365-chat` (asia-southeast1, thư mục `server/`), Hosting chuyển `/api/**` sang Cloud Run
- Mô hình: Gemini (`gemini-3-flash-preview`) qua Vertex AI, project GCP `aiedu365ferris`
- Lưu câu hỏi: Firestore, collection `questions` (đặt `hidden: true` cho câu nào không muốn hiện ở mục "Câu hỏi gần đây")

## Cập nhật khi có thư mời mới

1. Sửa đường dẫn trong `scripts/sources.json` (thêm khóa mới hoặc thay bằng bản FINAL).
2. Chép bản PDF vào `web/letters/<Mã khóa>.pdf` (chỉ khóa sắp khai giảng).
3. Chạy:
   ```
   npm run kb            # trích thư mời → knowledge/*.md, dựng chỉ mục server/data/index.json
   node eval/run_eval.mjs <URL>   # (tùy chọn) chấm bộ câu hỏi kiểm thử
   npm run deploy:server
   npm run deploy:web
   ```
   `npm run kb:index` cần đăng nhập gcloud bằng tài khoản có quyền Vertex AI trên project `aiedu365ferris`.

## Sửa nội dung trên trang

`web/data/site.json`: câu hỏi thường gặp, câu hỏi gợi ý, ưu đãi, kết quả sau tập huấn, danh sách trường, liên hệ. Sửa xong chạy `npm run deploy:web`.

## Gắn vào aiedu365.com

Nút chat nổi (mở khung chat ngay trên trang; trên điện thoại mở tab mới):

```html
<script src="https://aiedu365chat.web.app/widget.js" data-label="Hỏi đáp khóa học" defer></script>
```

Hoặc banner/link thường: `<a href="https://aiedu365.web.app" target="_blank">Hỏi đáp về khóa tập huấn</a>`.
Mở sẵn một câu hỏi: `https://aiedu365.web.app/?q=Lịch khai giảng tháng 01/2027`.

## Chạy thử trên máy

```
cd server && npm install
VERTEX_ACCESS_TOKEN=$(gcloud auth print-access-token) SERVE_WEB=1 STORE=memory PORT=8787 node src/index.js
```
Mở http://localhost:8787

## Bảo vệ, chi phí

- Giới hạn 30 câu/10 phút/IP, 4.000 câu/ngày/instance, tối đa 3 instance Cloud Run.
- CORS chỉ cho aiedu365.com, chat.aiedu365.com, aiedu365.web.app.
- Cảnh báo ngân sách 500.000 đ/tháng trên billing account của project.
