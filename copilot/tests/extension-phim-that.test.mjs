// 16/12 12:36 thầy gặp trên Pancake thật (0.7.18): gõ "à" vào ô "Lý do vào sớm" rồi Backspace không xoá được.
// Bài này gõ phím THẬT trong Chrome thật (Chrome chạy ẩn, điều khiển qua cổng gỡ lỗi): phím đi qua bộ máy bàn phím
// của trình duyệt như người gõ, kể cả chữ đang ghép của bộ gõ (Telex: "a" → "à" chưa chốt). Không gán thẳng giá trị vào ô.
// Khung Checklist vẽ trong shadow root như trên Pancake, có lớp chặn vẽ lại khi đang gõ, vòng đếm chạy thật mỗi giây.
// Máy không có Chrome thì bài này bỏ qua.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const GOC = path.resolve(import.meta.dirname, "../extension/content");
const coChrome = fs.existsSync(CHROME);
// the same book the server gives the extension (no student data in it)
const { soThuocChoTienIch } = await import("../server/so-thuoc.mjs");
const soThuoc = { ...soThuocChoTienIch(), gallery: [] };

// Trang thử: khung thật, dữ liệu giả, không tên học viên.
const TRANG = `<!doctype html><meta charset="utf-8"><body><script type="module">
const sent = (window.sent = []);
globalThis.chrome = { storage: { local: { get: async () => ({ phien: "p" }) } },
  runtime: { sendMessage: (m, cb) => { sent.push(m.path); setTimeout(() => cb(m.path.endsWith("/xem") ? window.xem : m.path.endsWith("/so-thuoc") ? window.soThuoc : { ok: true }), 0); } } };
window.soThuoc = await (await fetch("/__so-thuoc.json")).json();
const { appState } = await import("/shared/app-state.js");
const { createGuardedRender, installTypingGuard } = await import("/shared/typing-guard.js");
const { checklist, loadChecklist } = await import("/checklist/checklist-store.js");
const view = await import("/checklist/checklist-view.js");
const ub = await import("/checklist/undo-bar.js"); // thanh Hoàn tác chung, panel-header.js vẽ ngay dưới .header
const soan = await import("/drafting/tab.js");
const boiCanh = await import("/context/tab.js");
let ve = null; // what is on the panel now: the checklist, or a conversation's Soạn trả lời / Bối cảnh tab
const host = document.createElement("div"); document.body.append(host);
const root = host.attachShadow({ mode: "open" });
const panel = document.createElement("div"); panel.style.cssText = "width:460px;font:14px system-ui"; root.append(panel);
const draw = () => {
  if (ve) return ve();
  if (appState.user.vai === "sales") { panel.innerHTML = '<div id="askGv">' + view.renderAskGv() + "</div>"; view.bindAskGv(); }
  else { panel.innerHTML = view.renderChecklist(); view.bindChecklist(); }
};
const render = createGuardedRender(() => root, draw);
installTypingGuard(root, render);
Object.assign(appState, { root, render, activeConvId: "111_1" });
const now = Date.now(), H = 3600e3;
const row = { conv: "111_1", ten: "HV giả", ma: "A99001", loai: "Sửa bài", nhom: "ton", tu: now - 7 * H, han: now + 20 * 60e3, hoi: false, ghi: "" };
const base = { thu: false, dung: null, cu: false, loi: null, moi: null, ca: null, giu: [], ke: [], xong: [], sau: [], gvs: [], cho: 0, chuyen: [] };
// UỶ BAN 16/12 3a–3c: a conversation's tabs (banViet A = classic form, S = sổ thuốc, T = one-tap; "ctx" = Bối cảnh)
window.moPhien = async (kieu) => {
  appState.user = { id: "G1", ten: "GV giả", vai: "gv" };
  const s = (window.phien = { data: { card: { phien_moi: { tac_vu: "Sửa bài" } }, banViet: kieu === "ctx" ? ["A"] : [kieu] }, expanded: {} });
  s.form = soan.createInitialForm(s);
  s.form.tacVu = "Sửa bài";
  if (kieu === "ctx") {
    s.ask = { question: "Đã bảo lưu mấy lần?", response: { tra_loi: "Một lần." } };
    ve = () => { panel.innerHTML = boiCanh.renderContextTab(s, "Bài giả"); boiCanh.bindContextTabEvents(root, s, () => "111_1", render); };
  } else ve = () => { panel.innerHTML = soan.renderDraftingTab(s, "Bài giả", () => {}); soan.bindDraftingTabEvents(root, s, { getActiveId: () => "111_1", reloadConversation() {}, onRender: render }); };
  draw();
  // Sổ thuốc / Sửa bài: wait for the book, pick "Còn lỗi" and one error so the error-location field shows
  for (let i = 0; i < 50 && root.querySelector(".draft-form .muted")?.textContent.includes("Đang tải"); i++) { await new Promise((r) => setTimeout(r, 50)); draw(); }
  root.querySelector('[data-outcome="con_loi"]')?.click();
  root.querySelector("[data-error-chip]")?.click();
  await new Promise((r) => setTimeout(r, 30));
  return [...root.querySelectorAll("input:not([type=checkbox]), textarea")].map((x) => x.id || "(không id)");
};
window.toaDo = (id) => { root.getElementById(id).scrollIntoView({ block: "center" }); const r = root.getElementById(id).getBoundingClientRect(); return { x: r.x + Math.min(20, r.width / 2), y: r.y + r.height / 2 }; };
window.conTro = (id) => { const el = root.getElementById(id); return [el.selectionStart, el.selectionEnd]; };
window.mo = (o) => {
  ve = null;
  Object.assign(checklist, { exit: null, answer: null, ask: null, msg: "", error: "", busy: false, startNote: "", confirmEarly: false, startErr: false, open: true });
  if (o === "startNote") {
    appState.user = { id: "G1", ten: "GV giả", vai: "gv" };
    checklist.data = { ...base, sap: { tu: now + 75 * 60e3, den: now + 255 * 60e3, tuSom: now - H, hoiTu: now + 30 * 60e3, xin: null } };
  } else if (o === "exitNote" || o === "exitNoteKhong") {
    appState.user = { id: "G1", ten: "GV giả", vai: "gv" };
    checklist.data = { ...base, ca: { id: "G1", ten: "GV giả", tu: now - H, den: now + 3 * H, tre: 0, wu: 0, dich: 30 }, giu: [row] };
    checklist.exit = { conv: "111_1", kind: o === "exitNote" ? "hoi" : "khong", note: "" };
    if (o === "exitNoteKhong") o = "exitNote";
  } else if (o === "askSalesNote") {
    // BÍ THƯ 17/12: GV gửi yêu cầu cho Sales, chip "Gấp / Khác" bắt buộc ghi chú; khối này vẽ lại riêng
    appState.user = { id: "G1", ten: "GV giả", vai: "gv" };
    checklist.data = { ...base };
    Object.assign(checklist, { askSales: { conv: "111_1", group: "gap", note: "", handoff: false, err: "" }, pendingSales: null, salesMsg: "" });
    ve = () => { panel.innerHTML = '<div class="header">Trợ lý</div>' + ub.renderUndoBar() + view.renderAskSales(); view.bindAskSales(() => "HV giả"); ub.bindUndoBar(); };
  } else if (o === "followNoteInput") {
    // Sales sửa ghi chú ở tab Đang theo dõi (Uỷ ban 17/12: Esc đóng ô sau 1,5 giây)
    appState.user = { id: "S", ten: "Sales giả", vai: "sales" };
    checklist.data = { ...base, theoDoi: [{ conv: "111_1", ten: "HV giả", ghi: "", luc: now - H }] };
    checklist.followEdit = { conv: "111_1", note: "" };
    ve = () => { panel.innerHTML = view.renderSalesFollowingTab(); view.bindSalesFollowingTab(() => "HV giả"); };
  } else if (o === "askNote") {
    appState.user = { id: "S", ten: "Sales giả", vai: "sales" };
    checklist.data = { ...base, chuyen: [] };
    checklist.ask = { conv: "111_1", kind: "gap", note: "" };
  } else {
    appState.user = { id: "Q", ten: "QL giả", vai: "ql" };
    checklist.data = { ...base, chuyen: [{ ...row, conv: "111_2", ai: "GV giả", kieu: "hoi", ghi: "hỏi ý", luc: now - 60e3 }] };
    checklist.answer = { conv: "111_2", note: "" };
  }
  window.xem = checklist.data;
  draw();
  const el = root.getElementById(o); if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
// đổi sang tab khác (không có khối gốc của đếm ngược): chỉ còn phần đầu khung với thanh Hoàn tác chung
window.veGoc = () => { ve = null; draw(); }; // quay về khung Checklist, giữ nguyên trạng thái
window.doiTab = () => { ve = () => { panel.innerHTML = '<div class="header">Trợ lý</div>' + ub.renderUndoBar() + "<p>tab khác</p>"; ub.bindUndoBar(); }; draw(); };
// Uỷ ban 17/12 V7: đo bằng thứ thật sự hiện (display tính ra), không tin thuộc tính hidden
const hienThat = (x) => getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
window.thanh = () => { const b = root.getElementById("undoBar"); return b && { hien: hienThat(b), dong: [...b.querySelectorAll("[data-undo-row]")].filter(hienThat).map((x) => x.textContent.replace(/\\s+/g, " ").trim()) }; };
// TƯ 17/12: một đếm ngược giả thứ hai, để thử bấm đúng lúc thanh đang thêm dòng
window.gia = null;
ub.registerUndoSource(() => (window.gia && Date.now() < window.gia ? [{ key: "gia", label: "Việc giả", endsAt: window.gia, seconds: 10, cancel() { window.gia = null; return true; } }] : []));
// SỞ CÔNG THƯƠNG 17/12: nút "✓ Theo dõi" ở đầu khung Sales; bấm lần hai = đếm 10 giây gỡ, có Hoàn tác
window.moTheoDoi = () => {
  appState.user = { id: "S", ten: "Sales giả", vai: "sales" };
  checklist.data = { ...base, theoDoi: [{ conv: "111_1", ten: "HV giả", ghi: "hẹn gọi lại", luc: now - H }] };
  ve = () => { panel.innerHTML = '<div class="header">Trợ lý' + view.renderFollowHeaderBtn() + "</div>" + ub.renderUndoBar() + view.renderSalesFollowingTab(); view.bindFollowHeaderBtn(() => "HV giả"); view.bindSalesFollowingTab(() => "HV giả"); ub.bindUndoBar(); };
  draw();
};
window.tam = (sel) => { const r = root.querySelector(sel)?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
window.gia2 = null;
window.ub = ub;
ub.registerUndoSource(() => (window.gia2 && Date.now() < window.gia2 ? [{ key: "gia2", label: "Việc giả hai", endsAt: window.gia2, seconds: 10, cancel() { window.gia2 = null; return true; } }] : []));
window.oNut = (key) => { const r = root.querySelector('[data-undo-bar="' + key + '"]')?.getBoundingClientRect(); return r && { x: r.x + r.width / 2, y: Math.round(r.y + r.height / 2) }; };
// Sales: tab Yêu cầu đang chờ, một yêu cầu GV gửi, đang mở ô Dặn GV
window.moTraLoi = () => {
  appState.user = { id: "S", ten: "Sales giả", vai: "sales" };
  checklist.data = { ...base, guiSales: [{ conv: "111_1", ten: "HV giả", nhom: "gap", ai: "GV giả", luc: now - 60e3, ghi: "", xong: null }] };
  checklist.replySales = { conv: "111_1", note: "" };
  ve = () => { panel.innerHTML = '<div class="header">Trợ lý</div>' + ub.renderUndoBar() + view.renderSalesWaitingTab(); view.bindSalesWaitingTab(); ub.bindUndoBar(); };
  draw();
};
window.dangXuat = () => { appState.user = null; draw(); ub.syncUndoBar(); };
window.o = (id) => { const el = root.getElementById(id); return el && { value: el.value, focus: root.activeElement === el, dem: root.querySelectorAll("[data-han]").length }; };
// what the machine does by itself while the person types: the 15 s poll and any other redraw request
window.veLai = () => { loadChecklist(); render(); };
window.veLaiPhien = () => render(); // e.g. a student card saved elsewhere, the reservation block loading, a notice
window.trangThai = () => ({ startNote: checklist.startNote, exit: checklist.exit?.note, ask: checklist.ask?.note, answer: checklist.answer?.note });
// BÍ THƯ 16/12: every real key that reached the page, and whether something cancelled it (read after the field's handlers)
window.phimDaQua = [];
window.addEventListener("keydown", (e) => window.phimDaQua.push([e.key, e.defaultPrevented]));
window.san = true;
</script>`;

async function moChrome(t) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (url === "/__phim.html") return res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(TRANG);
    if (url === "/__so-thuoc.json") return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(soThuoc));
    const file = path.join(GOC, url);
    if (!file.startsWith(GOC) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": file.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/plain" }).end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "phim-that-"));
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "about:blank"]);
  const ws = await new Promise((ok, fail) => {
    let buf = "";
    chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) ok(m[1]); });
    setTimeout(() => fail(new Error("Chrome không mở cổng gỡ lỗi")), 15e3);
  });
  const port = new URL(ws).port;
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page");
  const sock = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (sock.onopen = r));
  let id = 0; const wait = new Map();
  sock.onmessage = (e) => { const m = JSON.parse(e.data); const w = m.id && wait.get(m.id); if (w) { wait.delete(m.id); m.error ? w.fail(new Error(m.error.message)) : w.ok(m.result); } };
  const send = (method, params = {}) => new Promise((ok, fail) => { const i = ++id; wait.set(i, { ok, fail }); sock.send(JSON.stringify({ id: i, method, params })); });
  t.after(async () => {
    sock.close(); server.close();
    const het = new Promise((r) => chrome.once("exit", r));
    chrome.kill(); await het;
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });
  const js = async (expr) => (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result.value;
  await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/__phim.html` });
  for (let i = 0; i < 100 && !(await js("window.san === true")); i++) await ngu(100);
  return { send, js };
}
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));

// one real key: keyDown (with its text) + keyUp
async function phim(send, key) {
  const dac = { Backspace: { code: "Backspace", windowsVirtualKeyCode: 8 }, Escape: { code: "Escape", windowsVirtualKeyCode: 27 }, Enter: { code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }, " ": { code: "Space", windowsVirtualKeyCode: 32, text: " " } };
  const p = dac[key] || { code: `Key${key.toUpperCase()}`, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0), text: key };
  await send("Input.dispatchKeyEvent", { type: p.text ? "keyDown" : "rawKeyDown", key, ...p });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key, code: p.code, windowsVirtualKeyCode: p.windowsVirtualKeyCode });
}
// Telex on the IME: "a" then "f" shows "à" still being composed; commit at the end
async function ghep(send, buoc, chot = true) {
  for (const text of buoc) await send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
  if (chot) await send("Input.insertText", { text: buoc.at(-1) });
}

const O = [
  ["startNote", "ô Lý do vào sớm (vòng đếm chạy mỗi giây)", "startNote"],
  ["exitNote", "ô lý do ở ⋯ của GV (đồng hồ hạn chạy)", "exit"],
  ["askNote", "ô Gửi yêu cầu cho GV (Sales)", "ask"],
  ["answerNote", "ô trả lời ở GV cần hỗ trợ / Đã chuyển (Quản lý)", "answer"],
];

for (const [o, ten, kho] of O)
  test(`gõ phím thật: ${ten}: chữ thường, chữ có dấu đang ghép, Backspace trong lúc máy tự vẽ lại`, { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
    const { send, js } = await moChrome(t);
    const c = await js(`window.mo(${JSON.stringify(o)})`);
    assert.ok(c, `có ${o}`);
    for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
    if (o === "startNote") assert.ok((await js(`o("${o}")`)).dem > 0, "vòng đếm đang chạy");

    await js("phimDaQua.length = 0");
    for (const k of "lop ") await phim(send, k);
    assert.ok((await js("phimDaQua")).every(([, chan]) => !chan), "chữ thường: không phím nào bị chặn");
    await ghep(send, ["a", "à"]); // Telex: a + f
    assert.equal((await js(`o("${o}")`)).value, "lop à");

    // thầy 12:36: "à" rồi Backspace
    await js("phimDaQua.length = 0");
    await phim(send, "Backspace");
    assert.deepEqual(await js("phimDaQua"), [["Backspace", false]], "Backspace thật: không bị chặn (defaultPrevented false)");
    assert.equal((await js(`o("${o}")`)).value, "lop ", "Backspace xoá được chữ có dấu");

    // máy tự vẽ lại (đọc lại mỗi 15 giây, vòng đếm) trong lúc người còn trong ô: chữ, con trỏ, Backspace vẫn đúng
    await js("veLai()"); await ngu(1800); await js("veLai()"); await ngu(1200);
    let s = await js(`o("${o}")`);
    assert.deepEqual([s.value, s.focus], ["lop ", true], "vẽ lại không mất chữ, không mất ô");
    await phim(send, "Backspace"); await phim(send, "Backspace");
    assert.equal((await js(`o("${o}")`)).value, "lo");

    // đang ghép dở chữ "ư" (u + w, chưa chốt) thì máy xin vẽ lại: không cắt ngang, ghép xong vẫn xoá được
    await ghep(send, ["u", "ư"], false);
    await js("veLai()"); await ngu(1800);
    await send("Input.insertText", { text: "ư" });
    s = await js(`o("${o}")`);
    assert.deepEqual([s.value, s.focus], ["loư", true], "chữ đang ghép không bị vẽ lại cắt ngang");
    await phim(send, "Backspace");
    await ngu(50);
    assert.equal((await js(`o("${o}")`)).value, "lo");
    assert.equal((await js("trangThai()"))[kho], "lo", "khung nhớ đúng chữ trong ô");
  });


// Uỷ ban 16/12: gõ lý do rồi nhấn Enter thì khối hỏi lại chờ ~1,5 giây mới hiện, bấm nút thì hiện ngay ⇒ Enter phải như bấm nút.
test("gõ phím thật: ô Lý do vào sớm, nhấn Enter: khối hỏi lại (sớm hơn 45 phút) hiện ngay; lý do trống thì đỏ ngay, về lại ô", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("startNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });

  // lý do trống: Enter ⇒ viền đỏ + "Cần ghi lý do" ngay, ô vẫn được chọn để gõ tiếp
  await phim(send, "Enter"); await ngu(250);
  const trong = await js('(() => { const r = document.querySelector("div").shadowRoot; const el = r.getElementById("startNote"); return { err: !!r.getElementById("startNoteErr"), bad: el.getAttribute("aria-invalid"), focus: r.activeElement === el }; })()');
  assert.deepEqual(trong, { err: true, bad: "true", focus: true }, "lý do trống: đỏ ngay, ô còn được chọn");

  for (const k of "lop dong") await phim(send, k);
  await js("sent.length = 0");
  const luc = await js("performance.now()");
  await phim(send, "Enter");
  let hien = null;
  for (let i = 0; i < 40 && !hien; i++) {
    hien = await js('(() => { const r = document.querySelector("div").shadowRoot; return r.getElementById("startAlways") ? performance.now() : null; })()');
    if (!hien) await ngu(25);
  }
  assert.ok(hien, "Enter: khối hỏi lại có hiện");
  assert.ok(hien - luc < 600, `Enter: khối hỏi lại hiện ngay như bấm nút (${Math.round(hien - luc)} ms), không chờ 1,5 giây`);
  assert.deepEqual(await js("sent.filter((p) => p.endsWith('/batDau'))"), [], "sớm hơn 45 phút: Enter chỉ hỏi lại, chưa vào ca");
  assert.equal(await js('document.querySelector("div").shadowRoot.getElementById("startNote").value'), "lop dong", "lý do còn nguyên");
});

const bam = async (send, js, id) => {
  const c = await js(`toaDo("${id}")`);
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
};
const go = async (send, chu) => { for (const k of chu) await phim(send, k); };

// UỶ BAN 16/12 3a + 3c: Soạn trả lời, ba kiểu form. Gõ Khen, sang ô khác gõ tiếp, khung vẽ lại: chữ ô Khen còn,
// ô đang gõ giữ chỗ con trỏ; ô vị trí lỗi (nay có id) vẽ lại không mất con trỏ.
for (const [kieu, ten, o2] of [["A", "form cũ", "loiMoi"], ["S", "Sổ thuốc", "ghiChu"], ["T", "Sửa bài một chạm", "ghiChu"]])
  test(`gõ phím thật: Soạn trả lời (${ten}): gõ, rời ô, khung vẽ lại thì chữ và con trỏ còn nguyên`, { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
    const { send, js } = await moChrome(t);
    const oCo = await js(`moPhien("${kieu}")`);
    assert.ok(oCo.includes("khen") && oCo.includes(o2), "có ô Khen và ô thứ hai");

    await bam(send, js, "khen"); await go(send, "tot "); await ghep(send, ["d", "đ"]);
    await bam(send, js, o2); await go(send, "sai");
    await js("veLaiPhien()"); await ngu(1800); // chờ qua lúc vừa gõ: khung vẽ lại thật
    let s = await js(`[o("khen"), o("${o2}"), conTro("${o2}")]`);
    assert.equal(s[0].value, "tot đ", "ô Khen đã rời vẫn còn chữ sau khi vẽ lại");
    assert.deepEqual([s[1].value, s[1].focus, s[2]], ["sai", true, [3, 3]], "ô đang gõ còn chữ, còn con trỏ");
    assert.equal(await js("phien.form.khen"), "tot đ", "phiên nhớ đúng chữ");

    if (kieu !== "A") {
      await bam(send, js, "viTri-chay_nhip"); await go(send, "o 9");
      await js("veLaiPhien()"); await ngu(1800);
      s = await js(`[o("viTri-chay_nhip"), conTro("viTri-chay_nhip")]`);
      assert.deepEqual([s[0].value, s[0].focus, s[1]], ["o 9", true, [3, 3]], "ô vị trí lỗi: vẽ lại không mất con trỏ");
      await phim(send, "Backspace");
      assert.equal((await js(`o("viTri-chay_nhip")`)).value, "o ");
    }
  });

// UỶ BAN 16/12 3b: Bối cảnh, ô "Hỏi về học viên…": đã hỏi một câu, gõ câu mới, dừng tay rồi khung vẽ lại.
test("gõ phím thật: Bối cảnh, ô Hỏi: câu đang gõ không bị thay bằng câu đã hỏi khi khung vẽ lại", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  await js(`moPhien("ctx")`);
  assert.equal((await js(`o("quickAskInput")`)).value, "Đã bảo lưu mấy lần?");
  await bam(send, js, "quickAskInput");
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "a", code: "KeyA", modifiers: 4, commands: ["selectAll"] });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", modifiers: 4 });
  await phim(send, "Backspace");
  await go(send, "co hoc "); await ghep(send, ["d", "đ"]);
  await ngu(1700); await js("veLaiPhien()"); await ngu(1800);
  let s = await js(`[o("quickAskInput"), conTro("quickAskInput")]`);
  assert.deepEqual([s[0].value, s[0].focus, s[1]], ["co hoc đ", true, [8, 8]], "dừng tay 1,7 giây, vẽ lại: câu mới còn, con trỏ còn");
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 5, y: 5, button: "left", clickCount: 1 }); // rời ô
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 5, y: 5, button: "left", clickCount: 1 });
  await js("veLaiPhien()"); await ngu(300);
  assert.equal((await js(`o("quickAskInput")`)).value, "co hoc đ", "rời ô rồi vẽ lại: câu mới vẫn còn");
});

// BÍ THƯ 17/12: Gửi yêu cầu cho Sales, nhấn Enter khi ghi chú còn thiếu: báo đỏ, con trỏ còn trong ô đúng chỗ, gõ tiếp được.
test("gõ phím thật: Gửi yêu cầu cho Sales, Enter khi thiếu ghi chú: đỏ, con trỏ còn trong ô, gõ tiếp được, chưa gửi gì", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("askSalesNote")');
  assert.ok(c, "có ô askSalesNote");
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await phim(send, "Enter"); await ngu(150);
  let s = await js('[o("askSalesNote"), !!document.querySelector("div").shadowRoot.getElementById("askSalesNoteErr")]');
  assert.deepEqual([s[0].value, s[0].focus, s[1]], ["", true, true], "ô trống: đỏ, ô vẫn được chọn");
  await go(send, "ab");
  await phim(send, "Enter"); await ngu(150);
  s = await js('[o("askSalesNote"), conTro("askSalesNote")]');
  assert.deepEqual([s[0].value, s[0].focus, s[1]], ["ab", true, [2, 2]], "thiếu chữ: còn chữ, còn ô, con trỏ cuối chữ");
  await go(send, "c");
  assert.equal((await js('o("askSalesNote")')).value, "abc", "gõ tiếp ngay được");
  assert.deepEqual(await js("sent.filter((p) => p.includes('nhoSales'))"), [], "chưa gửi gì");
});

// Uỷ ban 17/12: bấm nút "Gửi Sales" (chuột) khi thiếu ghi chú thì ô mất con trỏ, chữ gõ tiếp rơi ra ngoài khung.
test("gõ phím thật: Gửi yêu cầu cho Sales, BẤM NÚT khi thiếu ghi chú: đỏ, con trỏ về cuối ô, gõ tiếp vào đúng ô", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("askSalesNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "ab");
  await bam(send, js, "askSalesSend"); await ngu(150);
  let s = await js('[o("askSalesNote"), conTro("askSalesNote"), !!document.querySelector("div").shadowRoot.getElementById("askSalesNoteErr")]');
  assert.deepEqual([s[0].value, s[0].focus, s[1], s[2]], ["ab", true, [2, 2], true], "báo đỏ, ô được chọn lại, con trỏ cuối chữ");
  await go(send, "c");
  assert.equal((await js('o("askSalesNote")')).value, "abc", "chữ gõ tiếp vào đúng ô");
  assert.deepEqual(await js("sent.filter((p) => p.includes('nhoSales'))"), [], "chưa gửi gì");
});

// Uỷ ban 17/12: Enter ở ô lý do của ⋯ hiện bước xác nhận chậm tới 1,5 giây (như ô "Bắt đầu ca ngay" trước đây).
test("gõ phím thật: ô lý do ⋯ (Bỏ qua), Enter: thiếu lý do thì giữ ô; đủ thì bước xác nhận hiện ngay", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("exitNoteKhong")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "ab");
  await phim(send, "Enter"); await ngu(250);
  let s = await js('[o("exitNote"), conTro("exitNote")]');
  assert.deepEqual([s[0].value, s[0].focus, s[1]], ["ab", true, [2, 2]], "thiếu lý do: ô còn chữ, còn được chọn");
  await go(send, "c");
  const luc = await js("performance.now()");
  await phim(send, "Enter");
  let hien = null;
  for (let i = 0; i < 40 && !hien; i++) {
    hien = await js('(() => { const r = document.querySelector("div").shadowRoot; return r.getElementById("exitConfirmYes") ? performance.now() : null; })()');
    if (!hien) await ngu(25);
  }
  assert.ok(hien, "Enter: bước xác nhận có hiện");
  assert.ok(hien - luc < 600, `Enter: bước xác nhận hiện ngay (${Math.round(hien - luc)} ms), không chờ 1,5 giây`);
  assert.deepEqual(await js("sent.filter((p) => p.endsWith('/thoat'))"), [], "mới xác nhận, chưa gửi");
});

// BÍ THƯ 17/12 (bài học 6): đang đếm 10 giây Gửi Sales mà đổi tab thì thanh Hoàn tác chung hiện; bấm (chuột thật) là huỷ.
test("bấm thật: thanh Hoàn tác chung: ẩn khi khối gốc có nút; đổi tab thì hiện; bấm Hoàn tác thì hết 10 giây không gửi gì", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("askSalesNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "can goi");
  await phim(send, "Enter"); await ngu(400);
  assert.ok(await js('!!document.querySelector("div").shadowRoot.getElementById("askSalesCancelSend")'), "khối gốc đang đếm, có nút Hoàn tác riêng");
  assert.ok(!(await js("thanh()"))?.hien, "khối gốc đang hiện nút ⇒ thanh chung ẩn, không hai chỗ");
  await js("doiTab()"); await ngu(300);
  const th = await js("thanh()");
  assert.ok(th?.hien && th.dong.length === 1 && /Gửi Sales: Gấp \/ Khác \(HV giả\)/.test(th.dong[0]) && /Hoàn tác/.test(th.dong[0]), `đổi tab: thanh hiện (${JSON.stringify(th)})`);
  const b = await js('(() => { const r = document.querySelector("div").shadowRoot.querySelector("[data-undo-bar]").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: b.x, y: b.y, button: "left", clickCount: 1 });
  await ngu(300);
  assert.equal(await js("thanh()"), null, "bấm Hoàn tác: thanh mất");
  await ngu(10_500);
  assert.deepEqual(await js("sent.filter((p) => p.includes('nhoSales'))"), [], "hết 10 giây vẫn không gửi gì");
});

// Uỷ ban 17/12: Esc ở ô ghi chú Đang theo dõi không lọt ra Pancake, nhưng ô chỉ đóng sau 1,5 giây.
test("gõ phím thật: ô ghi chú Đang theo dõi, Esc: đóng ô ngay, không lọt ra trang", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("followNoteInput")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "goi lai");
  await js("window.phimDaQua.length = 0");
  const luc = await js("performance.now()");
  await phim(send, "Escape");
  let dong = null;
  for (let i = 0; i < 40 && !dong; i++) {
    dong = await js('document.querySelector("div").shadowRoot.getElementById("followNoteInput") ? null : performance.now()');
    if (!dong) await ngu(25);
  }
  assert.ok(dong, "Esc: ô có đóng");
  assert.ok(dong - luc < 600, `Esc: ô đóng ngay (${Math.round(dong - luc)} ms), không chờ 1,5 giây`);
  assert.deepEqual(await js("window.phimDaQua.filter(([k]) => k === 'Escape')"), [], "Esc không lọt ra trang");
});

// TƯ 17/12 (4 điều khi gắn thanh vào phần đầu khung)
test("bấm thật: thanh Hoàn tác chung theo 4 điều của TƯ: nút không bị thay mỗi nhịp, bấm lúc thanh đang thêm dòng vẫn trúng, nút trong khối bị ẩn thì thanh hiện, chưa đăng nhập thì không có thanh", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("askSalesNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "can goi");
  await phim(send, "Enter"); await ngu(400);
  // điều 4: nút trong khối có trên trang nhưng không hiện (vd khối đang bị hoãn vẽ, bị che) ⇒ thanh phải hiện, không để cả hai chỗ cùng không có
  await js('document.querySelector("div").shadowRoot.getElementById("askSalesCancelSend").style.display = "none"'); await ngu(400);
  assert.ok((await js("thanh()"))?.hien, "nút trong khối không hiện ⇒ thanh hiện");
  await js("doiTab()"); await ngu(300);
  // điều 2: nhịp 250 ms không thay nút
  await js('window.nut = document.querySelector("div").shadowRoot.querySelector("[data-undo-bar]")');
  await ngu(800);
  assert.ok(await js('window.nut === document.querySelector("div").shadowRoot.querySelector("[data-undo-bar]")'), "sau 3 nhịp vẫn là đúng nút cũ");
  // bấm đúng lúc thanh vừa thêm dòng: dòng Gửi Sales vẫn được huỷ, dòng mới còn nguyên
  await js("window.gia = Date.now() + 10e3");
  const b = await js('(() => { const r = window.nut.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()');
  await ngu(260); // nhịp kế tiếp chèn dòng "Việc giả"
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: b.x, y: b.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: b.x, y: b.y, button: "left", clickCount: 1 });
  await ngu(300);
  const th = await js("thanh()");
  assert.deepEqual(th?.dong.map((x) => x.replace(/^\d+ /, "")), ["Việc giảHoàn tác"], `chỉ còn dòng việc giả (${JSON.stringify(th)})`);
  // điều 1: chưa đăng nhập thì không có thanh
  await js("dangXuat()"); await ngu(300);
  assert.equal(await js("thanh()"), null, "đăng xuất: không có thanh");
  await js("window.gia = null");
  await ngu(10_500);
  assert.deepEqual(await js("sent.filter((p) => p.includes('nhoSales'))"), [], "Gửi Sales đã huỷ: không gửi gì");
});

test("bấm thật: ✓ Theo dõi bấm lần hai: thành Hoàn tác đếm giây; bấm Hoàn tác thì không gỡ, ghi chú còn; để hết 10 giây mới gỡ", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const bam1 = async (sel) => { const c = await js(`tam(${JSON.stringify(sel)})`); for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 }); };
  await js("moTheoDoi()");
  await bam1("#followToggleBtn"); await ngu(300);
  const so1 = await js('Number(document.querySelector("div").shadowRoot.querySelector(".header [data-unfollow-undo] [data-undo-ends]")?.textContent)');
  assert.ok(so1 >= 9 && so1 <= 10, `nút thành Hoàn tác có số giây (${so1})`);
  await ngu(1300);
  const so2 = await js('Number(document.querySelector("div").shadowRoot.querySelector(".header [data-unfollow-undo] [data-undo-ends]")?.textContent)');
  assert.ok(so2 < so1, `số giây tự giảm (${so1} → ${so2})`);
  assert.ok(!(await js("thanh()"))?.hien, "nút đang hiện ngay chỗ bấm ⇒ thanh chung ẩn, không hai chỗ");
  const soNut = await js('[...document.querySelector("div").shadowRoot.querySelectorAll("button")].filter((b) => /Hoàn tác/.test(b.textContent) && getComputedStyle(b).display !== "none" && b.getClientRects().length).length');
  assert.equal(soNut, 1, "V7: cả khung chỉ một nút Hoàn tác (đầu khung)");
  await bam1(".header [data-unfollow-undo]"); await ngu(300);
  assert.ok(await js('!!document.querySelector("div").shadowRoot.querySelector("#followToggleBtn[data-following]")'), "Hoàn tác: nút về ✓ Theo dõi");
  await ngu(10_000);
  assert.deepEqual(await js("sent.filter((p) => p.includes('theoDoi'))"), [], "Hoàn tác: không gỡ, ghi chú còn");
  await bam1("#followToggleBtn"); await ngu(10_800);
  const di = await js("sent.filter((p) => p.includes('theoDoi'))");
  assert.equal(di.length, 1, `hết 10 giây gỡ một lần (${JSON.stringify(di)})`);
});

// Uỷ ban 17/12 V7: dòng trùng phải ẩn THẬT (trước: display:flex viết thẳng đè thuộc tính hidden ⇒ hai nút Hoàn tác)
test("bấm thật: V7: khối gốc đang có nút Hoàn tác thì trên màn hình chỉ có MỘT nút Hoàn tác (thanh chung ẩn thật)", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("askSalesNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "can goi"); await phim(send, "Enter"); await ngu(400);
  const nut = await js('[...document.querySelector("div").shadowRoot.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Hoàn tác" && getComputedStyle(b).display !== "none" && b.getClientRects().length).length');
  assert.equal(nut, 1, "chỉ một nút Hoàn tác hiện");
  assert.ok(!(await js("thanh()"))?.hien, "thanh chung ẩn thật");
  await js("doiTab()"); await ngu(300);
  assert.equal((await js("thanh()"))?.dong.length, 1, "đổi tab: thanh hiện dòng đó");
});

// Uỷ ban 17/12 V8: hai đếm ngược chồng nhau; dòng trên hết giờ thì dòng dưới KHÔNG nhảy lên ngay (bấm hụt)
test("bấm thật: V8: dòng trên hết giờ thì giữ chỗ (mờ, khoá) thêm 1 giây, kể cả khi cả khung vẽ lại; nút dòng dưới không xê dịch, bấm đúng chỗ cũ vẫn huỷ đúng việc", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  await js('window.mo("askSalesNote"); doiTab(); window.gia = Date.now() + 1500; window.gia2 = Date.now() + 10e3; ub.syncUndoBar()');
  await ngu(300);
  const truoc = await js('oNut("gia2")');
  assert.deepEqual((await js("thanh()")).dong.map((x) => x.replace(/^\d+ ?/, "")), ["Việc giảHoàn tác", "Việc giả haiHoàn tác"]);
  await ngu(1550); // dòng trên vừa hết giờ (nhịp 250 ms đã thấy)
  await js("veLaiPhien()"); // cả khung vẽ lại đúng lúc đó
  const sau = await js('oNut("gia2")');
  assert.deepEqual(sau, truoc, "nút dòng dưới đứng yên");
  assert.ok(await js('(() => { const r = document.querySelector("div").shadowRoot.querySelector(\'[data-undo-row="gia"]\'); return r && r.dataset.undoGone && r.querySelector("button").disabled; })()'), "dòng hết giờ mờ, nút khoá");
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: truoc.x, y: truoc.y, button: "left", clickCount: 1 });
  await ngu(100);
  assert.equal(await js("window.gia2"), null, "bấm chỗ cũ: huỷ đúng việc dưới");
  await js("window.gia = null");
});

// Uỷ ban 18/12 lượt 6: ba dòng chồng, dòng trên hết giờ, 4–5 giây sau mới bấm dòng thứ hai: trước đây dòng dưới đã
// nhảy lên, bấm trúng người khác. Nay dòng hết giờ giữ chỗ chừng nào bên dưới còn dòng đang đếm.
test("bấm thật: lượt 6: dòng trên hết giờ giữ chỗ suốt khi dòng dưới còn đếm; bấm chậm 4 giây vẫn đúng người; hết cả thì thanh rút", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  await js('window.mo("askSalesNote"); doiTab(); window.gia = Date.now() + 1000; window.gia2 = Date.now() + 9e3; ub.syncUndoBar()');
  await ngu(300);
  const truoc = await js('oNut("gia2")');
  await ngu(1400);
  assert.ok(await js('!!document.querySelector("div").shadowRoot.querySelector(\'[data-undo-row="gia"][data-undo-gone]\')'), "hết giờ: mờ, giữ chỗ");
  await ngu(3000); // quá xa mốc 1 giây cũ
  await js("veLaiPhien()");
  assert.ok(await js('!!document.querySelector("div").shadowRoot.querySelector(\'[data-undo-row="gia"][data-undo-gone]\')'), "dòng dưới còn đếm: dòng trên vẫn giữ chỗ");
  assert.deepEqual(await js('oNut("gia2")'), truoc, "nút dòng dưới không nhảy lên");
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: truoc.x, y: truoc.y, button: "left", clickCount: 1 });
  await ngu(100);
  assert.equal(await js("window.gia2"), null, "bấm chỗ cũ sau 4 giây: huỷ đúng việc");
  await ngu(600);
  assert.equal(await js("thanh()"), null, "không còn gì đang đếm: thanh rút");
});

test("bấm thật: dòng hết giờ ở dưới cùng được rút sau khoảng 1 giây (không ai bị dời chỗ)", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { js } = await moChrome(t);
  await js('window.mo("askSalesNote"); doiTab(); window.gia = Date.now() + 10e3; window.gia2 = Date.now() + 1000; ub.syncUndoBar()');
  await ngu(1400);
  assert.ok(await js('!!document.querySelector("div").shadowRoot.querySelector(\'[data-undo-row="gia2"][data-undo-gone]\')'), "còn giữ chỗ trong 1 giây");
  await ngu(1300);
  assert.ok(await js('!document.querySelector("div").shadowRoot.querySelector(\'[data-undo-row="gia2"]\')'), "sau đó rút");
  assert.equal((await js("thanh()")).dong.length, 1);
  await js("window.gia = null");
});

// Uỷ ban 17/12 (ĐẸP): Hoàn tác "Đã lo xong" thì ô Dặn GV mở lại còn chữ, con trỏ về cuối ô
test("bấm thật: Sales Đã lo xong → Hoàn tác: ô Dặn GV còn chữ, con trỏ ở cuối ô, gõ tiếp được; không gửi gì", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  await js("moTraLoi()");
  const c = await js('toaDo("salesReplyNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "goi lai");
  const b = await js('tam(\'[data-sales-reply="xong"]\')');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: b.x, y: b.y, button: "left", clickCount: 1 });
  await ngu(400);
  const u = await js('tam("#salesReplyCancel")');
  assert.ok(u, "có nút Hoàn tác");
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: u.x, y: u.y, button: "left", clickCount: 1 });
  await ngu(300);
  const o1 = await js('[o("salesReplyNote"), conTro("salesReplyNote")]');
  assert.deepEqual([o1[0].value, o1[0].focus, o1[1]], ["goi lai", true, [7, 7]], "còn chữ, con trỏ cuối ô");
  await go(send, "x");
  assert.equal((await js('o("salesReplyNote")')).value, "goi laix");
  // Uỷ ban lượt 4c: gõ nhanh rồi bấm ngay (lớp giữ chữ còn hoãn vẽ), chờ qua các lần vẽ lại rồi mới gõ tiếp
  await go(send, "y");
  const b2 = await js('tam(\'[data-sales-reply="tra"]\')');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: b2.x, y: b2.y, button: "left", clickCount: 1 });
  await ngu(200);
  const u2 = await js('tam("#salesReplyCancel")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: u2.x, y: u2.y, button: "left", clickCount: 1 });
  await ngu(1800);
  await js("veLaiPhien()"); await ngu(100);
  await go(send, "d");
  assert.equal((await js('o("salesReplyNote")')).value, "goi laixyd", "chữ gõ tiếp nằm ở CUỐI ô");
  await ngu(10_500);
  assert.deepEqual(await js("sent.filter((p) => p.includes('xongSales'))"), [], "không gửi gì");
});

// Uỷ ban 17/12 lượt 4d: Hoàn tác "Phản hồi gấp" của Sales mở lại ô TRỐNG, mất chữ vừa gõ
test("bấm thật: Sales Phản hồi gấp → Enter → Hoàn tác: ô mở lại còn nguyên chữ, con trỏ cuối ô, gõ tiếp được; không gửi gì", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const c = await js('window.mo("askNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await go(send, "goi gap");
  await phim(send, "Enter"); await ngu(400);
  const u = await js('tam("#askCancelSend")');
  assert.ok(u, "đang đếm, có nút Hoàn tác");
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: u.x, y: u.y, button: "left", clickCount: 1 });
  await ngu(1800);
  await js("veLaiPhien()"); await ngu(100);
  const s = await js('[o("askNote"), conTro("askNote")]');
  assert.deepEqual([s[0]?.value, s[0]?.focus, s[1]], ["goi gap", true, [7, 7]], "còn chữ, con trỏ cuối ô");
  await go(send, "d");
  assert.equal((await js('o("askNote")')).value, "goi gapd");
  await ngu(9_000);
  assert.deepEqual(await js("sent.filter((p) => p.endsWith('/nho'))"), [], "không gửi gì");
});

// Thầy 18/12: "cả hai bên cùng chặn dưới 3 ký tự". Mỗi ô ghi chú qua lại GV ↔ Sales/CSKH/Quản lý: gõ 2 ký tự rồi gửi
// thì không gửi, không đếm ngược; lỗi hiện ngay dưới ô; chữ còn, con trỏ cuối ô; gõ thêm 1 ký tự thì lỗi tự tắt.
const O_NGAN = [
  ["askNote", "Sales/CSKH Phản hồi gấp cho GV", "Enter", "/nho", "Ghi ngắn nội dung cần GV xử lý"],
  ["askSalesNote", "GV gửi Sales (Gấp / Khác)", "Enter", "nhoSales", "Ghi ngắn nội dung cần Sales xử lý"],
  ["answerNote", "Quản lý trả lại GV", '[data-answer-send="tra"]', "/nhan", "Ghi ngắn điều GV cần làm tiếp"],
  ["salesReplyNote", "Sales Trả lại GV", '[data-sales-reply="tra"]', "xongSales", "Ghi ngắn điều GV cần làm tiếp"],
  ["salesReplyNote", "Sales Đã lo xong", '[data-sales-reply="xong"]', "xongSales", "Ghi ít nhất 3 ký tự, hoặc để trống"],
];
for (const [id, ten, gui, duong, loi] of O_NGAN)
  test(`bấm thật: thầy 18/12: ${ten}: ghi 2 ký tự thì không gửi, lỗi dưới ô, chữ và con trỏ giữ nguyên; gõ đủ 3 thì lỗi tắt`, { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
    const { send, js } = await moChrome(t);
    const c = id === "salesReplyNote" ? (await js("moTraLoi()"), await js(`toaDo("${id}")`)) : await js(`window.mo("${id}")`);
    for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
    await js("sent.length = 0");
    await go(send, " ab ");
    if (gui === "Enter") await phim(send, "Enter");
    else {
      const b = await js(`tam(${JSON.stringify(gui)})`);
      for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: b.x, y: b.y, button: "left", clickCount: 1 });
    }
    await ngu(600);
    const s = await js(`[o("${id}"), conTro("${id}"), document.querySelector("div").shadowRoot.getElementById("${id}Err")?.textContent || "", !!document.querySelector("div").shadowRoot.querySelector("#undoBar [data-undo-row], [data-undo-ends], .countdown-ring-row")]`);
    assert.deepEqual([s[0]?.value, s[0]?.focus, s[1], s[2], s[3]], [" ab ", true, [4, 4], loi, false], "chữ còn, con trỏ cuối ô, lỗi dưới ô, không đếm ngược");
    // Uỷ ban lượt 7 (ĐẸP): câu đỏ sát ngay dưới ô, thẳng mép trái ô, không rơi xuống dưới hàng nút
    const vt = await js(`(() => { const r = document.querySelector("div").shadowRoot, a = r.getElementById("${id}").getBoundingClientRect(), b = r.getElementById("${id}Err").getBoundingClientRect(); return [Math.round(b.top - a.bottom), Math.round(b.left - a.left)]; })()`);
    assert.ok(vt[0] >= 0 && vt[0] <= 6 && Math.abs(vt[1]) <= 2, `câu đỏ ngay dưới ô (cách ${vt[0]}px, lệch ${vt[1]}px)`);
    await go(send, "c");
    await ngu(100);
    const s2 = await js(`[o("${id}").value, !!document.querySelector("div").shadowRoot.getElementById("${id}Err")]`);
    assert.deepEqual(s2, [" ab c", false], "gõ đủ 3 ký tự: lỗi tự tắt");
    assert.deepEqual(await js(`sent.filter((p) => p.includes(${JSON.stringify(duong)}))`), [], "không gửi gì");
  });

// Thầy 18/12: "Trả lại GV" "bắt buộc ghi chú nhé": để trống bấm Trả lại GV thì chặn; "Đã lo xong" để trống vẫn chạy
test("bấm thật: thầy 18/12: Sales để trống ô Dặn GV: Trả lại GV bị chặn, lỗi dưới ô, con trỏ ở ô; Đã lo xong vẫn chạy đếm ngược", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  await js("moTraLoi()"); await js("sent.length = 0");
  const bam = async (sel) => { const b = await js(`tam(${JSON.stringify(sel)})`); for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: b.x, y: b.y, button: "left", clickCount: 1 }); };
  await bam('[data-sales-reply="tra"]'); await ngu(600);
  const s = await js('[o("salesReplyNote"), document.querySelector("div").shadowRoot.getElementById("salesReplyNoteErr")?.textContent || "", !!document.querySelector("div").shadowRoot.getElementById("salesReplyCancel")]');
  assert.deepEqual([s[0]?.value, s[0]?.focus, s[1], s[2]], ["", true, "Ghi ngắn điều GV cần làm tiếp", false], "Trả lại GV để trống: chặn, không đếm ngược");
  await bam('[data-sales-reply="xong"]'); await ngu(400);
  assert.ok(await js('!!document.querySelector("div").shadowRoot.getElementById("salesReplyCancel")'), "Đã lo xong để trống: chạy đếm ngược");
  await bam("#salesReplyCancel"); await ngu(300);
  assert.deepEqual(await js("sent.filter((p) => p.includes('xongSales'))"), [], "không gửi gì");
});

// BÍ THƯ 18/12 (Uỷ ban lượt 8): Quản lý trả lời ca GV chuyển: 10 giây Hoàn tác như mọi nút gửi khác
test("bấm thật: Quản lý Trả lại GV → vòng đếm 10 giây, một nút Hoàn tác; đổi tab thì thanh chung có dòng; Hoàn tác: ô mở lại còn chữ, con trỏ cuối ô; không gửi gì", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  const bam = async (sel) => { const b = await js(`tam(${JSON.stringify(sel)})`); assert.ok(b, `có ${sel}`); for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: b.x, y: b.y, button: "left", clickCount: 1 }); };
  const c = await js('window.mo("answerNote")');
  for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 });
  await js("sent.length = 0");
  await go(send, "goi lai");
  await bam('[data-answer-send="tra"]'); await ngu(400);
  assert.equal(await js('o("answerNote")'), null, "ô đóng, thay bằng vòng đếm");
  const nut = await js('[...document.querySelector("div").shadowRoot.querySelectorAll("button")].filter((b) => b.textContent.trim().startsWith("Hoàn tác") && getComputedStyle(b).display !== "none" && b.getClientRects().length).length');
  assert.equal(nut, 1, "chỉ một nút Hoàn tác hiện");
  await js("doiTab()"); await ngu(300);
  assert.deepEqual((await js("thanh()"))?.dong.map((x) => x.replace(/^\d+ ?/, "")), ["Trả lại GV (HV giả)Hoàn tác"], "tab khác: thanh chung có dòng");
  await bam('[data-undo-bar="answer"]'); await ngu(1800);
  await js("veGoc()"); await ngu(200);
  const s = await js('[o("answerNote"), conTro("answerNote")]');
  assert.deepEqual([s[0]?.value, s[0]?.focus, s[1]], ["goi lai", true, [7, 7]], "còn chữ, con trỏ cuối ô");
  await ngu(9_000);
  assert.deepEqual(await js("sent.filter((p) => p.endsWith('/nhan'))"), [], "không gửi gì");
});
