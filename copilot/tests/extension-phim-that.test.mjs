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
  } else if (o === "exitNote") {
    appState.user = { id: "G1", ten: "GV giả", vai: "gv" };
    checklist.data = { ...base, ca: { id: "G1", ten: "GV giả", tu: now - H, den: now + 3 * H, tre: 0, wu: 0, dich: 30 }, giu: [row] };
    checklist.exit = { conv: "111_1", kind: "hoi", note: "" };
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
  const dac = { Backspace: { code: "Backspace", windowsVirtualKeyCode: 8 }, Enter: { code: "Enter", windowsVirtualKeyCode: 13, text: "\r" }, " ": { code: "Space", windowsVirtualKeyCode: 32, text: " " } };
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
