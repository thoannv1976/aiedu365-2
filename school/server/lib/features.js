// Danh sách chức năng bản Advanced (mã bản quyền ghi "all" hoặc một phần danh sách này).
export const FEATURES = {
  multibot: "Nhiều chatbot (mỗi phòng/khoa một chatbot), không giới hạn tài liệu",
  admissions: "Tuyển sinh: phiếu đăng ký trong chat, gửi email cho cán bộ",
  channels: "Kênh nhắn tin Zalo OA, Facebook Messenger",
  handoff: "Chuyển cán bộ trực trả lời (live chat)",
  sync: "Đồng bộ tài liệu tự động từ thư mục / website",
  roles: "Phân quyền, nhiều tài khoản, nhật ký thao tác",
  reports: "Báo cáo nâng cao, báo cáo tháng tự động",
  voice: "Giọng nói, đa ngôn ngữ",
  api: "API và webhook kết nối hệ thống",
};

/** Chức năng đã có trong phiên bản này (các chức năng khác của mã bản quyền tự mở khi cập nhật phiên bản). */
export const AVAILABLE = ["multibot", "admissions"];
