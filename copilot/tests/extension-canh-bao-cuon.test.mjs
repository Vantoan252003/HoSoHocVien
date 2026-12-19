// 19/12 Uỷ ban lượt 23c (HỎNG): danh sách dài đã cuộn xuống cuối, bấm một dòng ⇒ cảnh báo "hội thoại chưa được Đánh dấu chưa
// đọc" có bật nhưng nằm khuất phía trên, người tưởng bấm không ăn. Trái lời thầy 19/12: "hiện liền ở vị trí công tác, bất cứ tab nào".
// Bài này dựng khung THẬT (panel.css thật, đầu khung thật, tầng chưa đọc thật) trong Chrome thật (chạy ẩn), cuộn bằng con lăn
// thật, bấm bằng chuột thật, rồi đo: ô cảnh báo nằm trọn trong khung đang thấy, không bị đầu khung che, bấm trúng được nút.
// Dữ liệu giả, không tên học viên. Máy không có Chrome thì bỏ qua.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const GOC = process.env.CANH_BAO_GOC || path.resolve(import.meta.dirname, "../extension/content"); // CANH_BAO_GOC: chỉ để chứng minh bài bắt được bản cũ
const coChrome = fs.existsSync(CHROME);
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));

// Khung như index.js mountShadowPanel: host cố định trên trang, shadow root, <link> panel.css, div.panel cuộn bên trong.
const TRANG = `<!doctype html><meta charset="utf-8"><body style="margin:0">
<div id="900000000000001_3"><div class="conversation-list-item">dòng Pancake giả</div></div>
<script type="module">
globalThis.chrome = { storage: { local: { get: async () => ({}), remove: () => {} }, onChanged: { addListener: () => {} } },
  runtime: { sendMessage: (m, cb) => setTimeout(() => cb({ loi: "không có" })) } };
const { appState } = await import("/shared/app-state.js");
const { createGuardedRender, installTypingGuard } = await import("/shared/typing-guard.js");
const { renderPanelHeader, bindPanelHeader } = await import("/panel-header.js");
const { openConversation } = await import("/shared/pancake-dom.js");
const G = await import("/shared/unread-guard.js");
const host = document.createElement("div");
host.style.cssText = "position:fixed;left:0;top:0;width:360px;height:600px;display:block";
document.body.append(host);
const root = host.attachShadow({ mode: "open" });
root.innerHTML = '<link rel="stylesheet" href="/styles/panel.css"><div class="panel" id="panel"></div>';
const panel = root.getElementById("panel");
await new Promise((r) => { const l = root.querySelector("link"); l.sheet ? r() : (l.onload = r); });
let kieu = { mode: "gv", tabsHtml: "" };
const draw = () => {
  const dong = Array.from({ length: 30 }, (_, i) => '<button type="button" class="link-btn" data-mo="900000000000001_3" style="display:block;width:100%;padding:8px 10px;text-align:left">Việc giả ' + (i + 1) + "</button>").join("");
  panel.innerHTML = renderPanelHeader(kieu) + dong;
  bindPanelHeader();
  root.querySelectorAll("[data-mo]").forEach((b) => (b.onclick = () => { window.ketQua = "cho"; openConversation(b.dataset.mo).then((v) => (window.ketQua = v)); }));
};
const render = createGuardedRender(() => root, draw);
installTypingGuard(root, render);
Object.assign(appState, { root, render, overlay: { isDocked: true }, user: { ten: "Người giả", id: "x", vai: "gv", tenVai: "GV" } });
G.configureUnreadGuard({
  api: async (p) => (p === "/api/chua-doc/che-do" ? { bat: true } : p === "/api/chua-doc/da-tra-loi" ? { daTraLoi: false } : { ok: true }),
  getPhien: async () => "phien-gia", onChange: () => render(), schedule: () => null, cancel: () => {},
});
window.batDau = async (k) => {
  kieu = k; window.ketQua = null; G.resetUnreadGuard();
  G.configureUnreadGuard({ api: async (p) => (p === "/api/chua-doc/che-do" ? { bat: true } : p === "/api/chua-doc/da-tra-loi" ? { daTraLoi: false } : { ok: true }) });
  await G.refreshUnreadGuardSwitch(true);
  G.rememberRowState("900000000000001_2", true); // hội thoại đang mở: lúc mở chưa đọc, chưa xử lý
  G.trackActiveConversation("900000000000001_2");
  panel.scrollTop = 0; render();
  return panel.scrollHeight > panel.clientHeight + 200;
};
window.cuon = () => ({ top: panel.scrollTop, max: panel.scrollHeight - panel.clientHeight });
const tam = (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
window.dongCuoi = () => tam([...root.querySelectorAll("[data-mo]")].at(-1));
// Đo ô cảnh báo: trọn trong khung đang thấy, nằm dưới đầu khung, tâm ô và tâm từng nút đều trúng chính nó (không bị che).
window.do = () => {
  const box = root.querySelector(".leave-confirm");
  if (!box) return null;
  const p = panel.getBoundingClientRect(), b = box.getBoundingClientRect(), h = root.querySelector(".header").getBoundingClientRect();
  const trung = (el) => { const c = tam(el); return root.elementFromPoint(c.x, c.y)?.closest?.(".leave-confirm") === box; };
  return { trongKhung: b.top >= p.top - 0.5 && b.bottom <= p.bottom + 0.5, duoiDau: b.top >= h.bottom - 0.5, tamTrung: trung(box),
    nut: [...box.querySelectorAll("[data-leave]")].map((n) => ({ ten: n.dataset.leave, trung: root.elementFromPoint(tam(n).x, tam(n).y) === n, ...tam(n) })) };
};
window.dongPancakeDaBam = 0;
document.getElementById("900000000000001_3").addEventListener("click", () => window.dongPancakeDaBam++);
window.san = true;
</script>`;

async function moChrome(t) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (url === "/__trang.html") return res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(TRANG);
    const file = path.join(GOC, url);
    if (!file.startsWith(GOC) || !fs.existsSync(file)) return res.writeHead(404).end();
    const loai = file.endsWith(".js") ? "text/javascript" : file.endsWith(".css") ? "text/css" : "text/plain";
    res.writeHead(200, { "content-type": `${loai}; charset=utf-8` }).end(fs.readFileSync(file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "canh-bao-cuon-"));
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", "--window-size=800,700", `--user-data-dir=${dir}`, "about:blank"]);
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
  await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/__trang.html` });
  for (let i = 0; i < 100 && !(await js("window.san === true")); i++) await ngu(100);
  assert.equal(await js("window.san === true"), true, "trang thử nạp xong");
  return { send, js };
}

const bam = async (send, c) => { for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: c.x, y: c.y, button: "left", clickCount: 1 }); };
async function cuonXuongCuoi(send, js) {
  for (let i = 0; i < 30; i++) {
    const c = await js("cuon()");
    if (c.top >= c.max - 1) return c;
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 180, y: 400, deltaX: 0, deltaY: 400 });
    await ngu(60);
  }
  return js("cuon()");
}
async function choCanhBao(js) {
  for (let i = 0; i < 40; i++) { const d = await js("window.do()"); if (d) return d; await ngu(50); }
  return null;
}

const CA = [
  ["GV, đầu khung có dải tab (Checklist)", { mode: "gv", tabsHtml: '<div class="tabs"><button class="tab">Bối cảnh</button><button class="tab">Soạn trả lời</button><button class="tab is-active">Checklist · 30</button></div>' }],
  ["CSKH, đầu khung không dải tab", { mode: "cskh" }],
  ["Sales, dải tab", { mode: "sales", tabsHtml: '<div class="tabs"><button class="tab">Hội thoại</button><button class="tab is-active">Chờ</button></div>' }],
];

for (const [ten, kieu] of CA) {
  test(`cuộn thật: ${ten}: cuộn xuống cuối 30 dòng, bấm dòng cuối ⇒ cảnh báo thấy ngay, không bị che; Quay lại thì ở yên chỗ cũ`, { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
    const { send, js } = await moChrome(t);
    assert.equal(await js(`batDau(${JSON.stringify(kieu)})`), true, "danh sách dài hơn khung");
    const cuoi = await cuonXuongCuoi(send, js);
    assert.ok(cuoi.top > 300, `đã cuộn xuống (${cuoi.top}/${cuoi.max})`);
    await bam(send, await js("dongCuoi()"));
    const d = await choCanhBao(js);
    assert.ok(d, "cảnh báo có bật");
    assert.equal(d.trongKhung, true, "ô cảnh báo nằm trọn trong khung đang thấy");
    assert.equal(d.duoiDau, true, "ô cảnh báo không chui dưới đầu khung");
    assert.equal(d.tamTrung, true, "không có gì đè lên ô cảnh báo");
    assert.deepEqual(d.nut.map((n) => [n.ten, n.trung]), [["quay-lai", true], ["chuyen", true]], "bấm trúng được cả hai nút");
    assert.equal(await js("window.ketQua"), "cho", "chưa chuyển khi người chưa chọn");
    const truoc = (await js("cuon()")).top;
    await bam(send, d.nut[0]); // Quay lại, chuột thật
    for (let i = 0; i < 20 && (await js("window.ketQua")) === "cho"; i++) await ngu(50);
    assert.equal(await js("window.ketQua"), false, "Quay lại ⇒ không chuyển");
    assert.equal(await js("window.do()"), null, "cảnh báo đã đóng");
    assert.equal(await js("dongPancakeDaBam"), 0, "không bấm dòng Pancake nào");
    assert.ok(Math.abs((await js("cuon()")).top - truoc) < 2, "khung đứng yên chỗ người đang làm");
  });
}

test("cuộn thật: Chuyển ⇒ mới bấm dòng hội thoại trong Pancake, đúng một lần", { skip: !coChrome && "máy không có Chrome", timeout: 60e3 }, async (t) => {
  const { send, js } = await moChrome(t);
  await js(`batDau(${JSON.stringify(CA[0][1])})`);
  await cuonXuongCuoi(send, js);
  await bam(send, await js("dongCuoi()"));
  const d = await choCanhBao(js);
  assert.ok(d?.trongKhung, "cảnh báo thấy được");
  await bam(send, d.nut[1]); // Chuyển
  for (let i = 0; i < 20 && (await js("window.dongPancakeDaBam")) === 0; i++) await ngu(50);
  assert.equal(await js("dongPancakeDaBam"), 1);
  assert.equal(await js("window.do()"), null);
});
