// 15/12/2026 thầy: "4tr9 là giá đồng hành, tự học cho đại 800k. Mốt sửa sau" ⇒ gói DH, TH thêm vào data/luat-goi.json.
// Tiện ích nhận mọi gói trong luật gói chung qua máy chủ, không liệt kê cứng. Chrome giả, máy chủ giả.
import { test } from "node:test";
import assert from "node:assert/strict";

const goi = { "20W": { ten: "Khoá 24 tuần", ngay: 140, fp: 28, bl: true }, DH: { ten: "Khoá Đồng hành", ngay: 140, fp: 28, bl: true }, TH: { ten: "Khoá Tự học", ngay: 168, fp: 0, bl: false } };
const goi_ = [];
let tra = () => ({ loi: "Trợ lý chưa chạy" });
globalThis.chrome = { runtime: { sendMessage: (m, reply) => { goi_.push(m.path); setTimeout(() => reply(tra())); } } };

test("Tiện ích hỏi máy chủ /api/luat-goi một lần, nhận đủ gói mới; máy chủ tắt thì giữ trống, không tự bịa gói", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const C = await import("../extension/content/shared/constants.js");
  const { loadPackageRules } = await import("../extension/content/shared/package-rules.js");
  const lan1 = loadPackageRules(); t.mock.timers.tick(1);
  assert.equal(await lan1, false); assert.deepEqual({ ...C.PACKAGE_DAYS }, {});
  assert.deepEqual(goi_, ["/api/luat-goi"]);
  tra = () => ({ macDinh: "20W", goi });
  t.mock.timers.tick(30e3); t.mock.timers.tick(1); await new Promise((r) => setImmediate(r));
  assert.deepEqual(goi_, ["/api/luat-goi", "/api/luat-goi"]); // máy chủ tắt ⇒ thử lại sau 30 giây
  assert.deepEqual({ ...C.PACKAGE_DAYS }, { "20W": 168, DH: 168, TH: 168 });
  assert.equal(C.packageAllowsReservation("DH"), true); assert.equal(C.packageAllowsReservation("TH"), false);
  await loadPackageRules(); assert.equal(goi_.length, 2); // đã có thì không hỏi lại
});
