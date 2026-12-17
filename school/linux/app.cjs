// Điểm khởi động cho hosting cPanel ("Setup Node.js App", chạy bằng Phusion Passenger).
// Khi tạo ứng dụng trong cPanel, ô "Application startup file" ghi: app.cjs
// Nhật ký ghi vào ~/aiedu365-chatbot-data/logs/chatbot.log
process.env.AIEDU_LOG ??= "1";
process.env.TRUST_PROXY ??= "1";
import("./server/start.js").catch((e) => {
  console.error(e);
  process.exit(1);
});
