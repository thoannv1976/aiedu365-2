// Phiên bản: Miễn phí (mặc định) hoặc Advanced (mở bằng mã bản quyền – giai đoạn 4).
import { getSetting } from "./config.js";

export const FREE = { edition: "free", editionName: "Miễn phí", maxDocs: 50, maxUsers: 2, roles: ["admin"], features: [] };

/** Giới hạn đang áp dụng. Bản Advanced sẽ đọc mã bản quyền đã kích hoạt. */
export function limits() {
  const lic = getSetting("license", null);
  if (lic && lic.valid && (!lic.expires || lic.expires >= new Date().toISOString().slice(0, 10))) {
    return { edition: "advanced", editionName: "Advanced", maxDocs: 100000, maxUsers: 1000, roles: ["admin", "editor", "viewer"], features: lic.features || [], school: lic.school, expires: lic.expires };
  }
  return FREE;
}
