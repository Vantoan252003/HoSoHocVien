// Fixed addresses used by the background worker. Read-only links; no tokens or keys live here.

// Local Copilot server (same as api-proxy.js).
export { COPILOT_SERVER_URL } from "./api-proxy.js";

// 21/12 thầy: the panel still opened the old static web of 27/11 (127.0.0.1:8765), without the new features.
// Web Hồ sơ học viên is the app at localhost:3000; an open tab counts under either host spelling.
// Đăng ký ca (/dang-ky-ca) and Giám đốc (/giam-doc) share the port but are other apps: never hand a student to them.
export const PROFILE_SITE_URL = "http://localhost:3000/";
export const PROFILE_SITE_TABS = ["http://localhost:3000/*", "http://127.0.0.1:3000/*"];
export const PROFILE_SITE_OTHER_APPS = /^\/(dang-ky-ca|giam-doc)(\/|$)/;
// A fresh tab finds what to show here (profile-site/bridge.js reads it once, within a minute): no data in the URL.
export const FRESH_TAB_KEY = "mo-web";

// Evaluation-sheet images the CSKH panel may copy to the clipboard (30/11). Only this folder is readable.
// 21/12: kept on 8765 on purpose. The Trợ lý server (viec-cskh.mjs) still writes these links, and the app's
// /phieu/ needs the web's sign-in, which the extension does not hold. This is an image read, not a page the panel opens.
export const EVALUATION_IMAGE_PATTERN = /^http:\/\/127\.0\.0\.1:8765\/phieu\/[^/]+\.png(\?[\w.-]*)?$/;

// 28/11–29/11: Google Sheets downloaded READ-ONLY as .xlsx with the Chrome user's Google session.
const exportUrl = (sheetId) => `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
export const SHEETS = {
  profiles: exportUrl("1soErz33EHoXO1arfTAkH_fG83_aPeM-3GAszDogywtQ"), // HỒ SƠ HỌC VIÊN
  shifts: exportUrl("1B6YjUDFH9B0Exu8Q5tQo4uvsaiqzJ1YGgT6Yd6n-kiI"), // Đăng ký ca
  sales: exportUrl("1sEnZwO4SimkC_wfemX6683Y6QC3fhOBLLouHmzqcFrs"), // Sales LEGATO → "Chờ hồ sơ"
};

// 06/12 (approved): the Hồ sơ + Đăng ký ca sheets are owned by one Google account. Chrome may be signed in to
// several accounts and the authuser numbers shuffle, so the owner is tried by e-mail first, then authuser 0–3.
// The owner's Gmail is NOT kept in the code: set it once on the machine in extension storage under this key
// (see MERGE-NOTES.md §5). Without it the sync still tries authuser 0–3 like before 06/12.
export const SHEET_OWNER_STORAGE_KEY = "tk-chu-sheet";

// Daily sync: once a day after 07:00 (Chrome must be open), checked every 30 minutes.
export const DAILY_SYNC_HOUR = 7;
