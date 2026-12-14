// 12/12/2026 thầy: luật gói ở một file chung (data/luat-goi.json). Mã nào cần biết gói thì nhập từ đây, không viết cứng.
import fs from "node:fs";

export const LUAT_GOI = JSON.parse(fs.readFileSync(new URL("../data/luat-goi.json", import.meta.url), "utf8"));
export const GOI = LUAT_GOI.goi; // { "20W": { ten, dong, ngay, fp, bl }, ... }
export const GOI_MD = LUAT_GOI.goi_mac_dinh; // gói dùng khi gặp tên lạ
export const TUAN_GOI = Object.fromEntries(Object.entries(GOI).map(([g, x]) => [g, (x.ngay + x.fp) / 7])); // 20W→24, 12W→14, 8W→8
