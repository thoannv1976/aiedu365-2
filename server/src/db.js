// Kết nối Firebase (Firestore, Auth, Cloud Storage) qua firebase-admin.
// Chạy trên Cloud Run: tự dùng tài khoản dịch vụ. STORE=memory: không dùng Firestore (chạy thử trên máy).
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";

export const PROJECT_ID = process.env.GCP_PROJECT || "aiedu365ferris";
export const BUCKET = process.env.LETTER_BUCKET || "aiedu365ferris-letters";
export const MEMORY = process.env.STORE === "memory";

let app = null;
if (!MEMORY) app = initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });

export const db = MEMORY ? null : getFirestore(app);
if (db) db.settings({ ignoreUndefinedProperties: true });
export const auth = MEMORY ? null : getAuth(app);
export const bucket = MEMORY ? null : getStorage(app).bucket(BUCKET);
export { FieldValue, Timestamp };

/** Ngày giờ theo múi Việt Nam. */
export const vnDate = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }); // YYYY-MM-DD
export const vnMonth = (d = new Date()) => vnDate(d).slice(0, 7); // YYYY-MM
export const vnHour = (d = new Date()) => `${vnDate(d)}T${d.toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })}`;
