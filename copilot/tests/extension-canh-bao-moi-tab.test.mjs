// 19/12 thầy: "cho ô cảnh báo hiện chỗ checklist, nói chung hiện liền ở vị trí công tác, bất cứ tab nào, sao cần đẩy qua tab
// bối cảnh làm gì". Cảnh báo "hội thoại chưa được Đánh dấu chưa đọc" nằm ở đầu khung chung: mọi khung, mọi tab đều thấy.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

globalThis.chrome = {
  storage: { local: { get: async () => ({}), remove: () => {} }, onChanged: { addListener: () => {} } },
  runtime: { sendMessage: (m, reply) => setTimeout(() => reply({ loi: "không có" })) },
};
const { appState } = await import("../extension/content/shared/app-state.js");
const { renderPanelHeader } = await import("../extension/content/panel-header.js");
const G = await import("../extension/content/shared/unread-guard.js");
const A = "900000000000001_1", B = "900000000000001_2";

test("cảnh báo đang chờ hiện ở đầu khung của mọi vai (GV, CSKH, Sales), với mọi dải tab", async () => {
  Object.assign(appState, { user: { ten: "Người giả", id: "x", vai: "ql", tenVai: "Quản lý" }, activeConvId: A, overlay: { isDocked: true } });
  G.configureUnreadGuard({
    api: async (path, method, body) => (path === "/api/chua-doc/che-do" ? { bat: true } : body && "tu" in body ? { daTraLoi: false } : { ok: true }),
    getPhien: async () => "phien-gia", schedule: () => null, cancel: () => {}, onChange: () => {},
  });
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState(A, true); G.trackActiveConversation(A);
  let ok = null;
  G.confirmLeaveBefore(B).then((v) => { ok = v; });
  await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
  for (const [mode, tabsHtml] of [["gv", '<div class="tabs">Checklist</div>'], ["gv", '<div class="tabs">Bối cảnh</div>'], ["gv", '<div class="tabs">Soạn trả lời</div>'], ["cskh", ""], ["sales", '<div class="tabs">Hội thoại</div>']]) {
    assert.match(renderPanelHeader({ mode, tabsHtml }), /Cảnh báo: hội thoại chưa được <b>Đánh dấu chưa đọc<\/b>/, `${mode} ${tabsHtml}`);
  }
  G.answerLeaveConfirm("quay-lai");
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(ok, false);
  G.resetUnreadGuard();
});

test("khung GV: mọi nhánh vẽ (Checklist, chưa chọn hội thoại, đang đọc, lỗi, Bối cảnh, Soạn) đều bắt đầu bằng đầu khung chung", () => {
  const src = fs.readFileSync(new URL("../extension/content/index.js", import.meta.url), "utf8");
  const ve = [...src.matchAll(/panelEl\.innerHTML = ([^;\n]+)/g)].map((m) => m[1]);
  assert.ok(ve.length >= 6);
  for (const v of ve) assert.match(v, /^(`\$\{headerHtml\}|headerHtml \+|renderSignedOutPanel\(renderPanelHeader\(\)\))/, v);
  for (const f of ["cskh/panel.js", "sales/panel.js", "sales/closing-slip.js"]) {
    assert.match(fs.readFileSync(new URL(`../extension/content/${f}`, import.meta.url), "utf8"), /renderPanelHeader\(/, f);
  }
});

test("Uỷ ban lượt 23c: đã cuộn xuống cuối danh sách rồi bấm ⇒ cảnh báo vẫn thấy: dính ngay dưới đầu khung (đầu khung cũng dính)", () => {
  const css = fs.readFileSync(new URL("../extension/content/styles/panel.css", import.meta.url), "utf8");
  const khoi = css.slice(css.indexOf(".leave-confirm {"), css.indexOf("}", css.indexOf(".leave-confirm {")));
  assert.match(khoi, /position: sticky;/);
  assert.match(khoi, /top: var\(--leave-top/);
  assert.match(khoi, /z-index: 1;/);
  const hd = fs.readFileSync(new URL("../extension/content/panel-header.js", import.meta.url), "utf8");
  assert.match(hd, /setProperty\("--leave-top", `\$\{headBox\.offsetHeight\}px`\)/);
});
