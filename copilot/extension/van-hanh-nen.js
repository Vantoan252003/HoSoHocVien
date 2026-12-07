// CẢNH BÁO VẬN HÀNH – bộ đọc Pancake chạy ở PHẦN NỀN của tiện ích (bản 28/11/2026 tối).
// Thay cho bản chạy trong tab robots.txt: tab chạy nền bị Chrome cho "ngủ" (28/11 đứng 2 tiếng từ 16:35).
// Hẹn giờ chrome.alarms mỗi phút đánh thức phần nền kể cả khi không mở tab nào. Dùng phiên đăng nhập Pancake sẵn có của Chrome (xem vhTimToken).
// CHỈ ĐỌC (GET API). Không mở hội thoại, không đổi trạng thái đã đọc, không gửi tin, không đổi tag, không ghi Ghi chú.
/* global chrome */
const VH_MAY_CHU = "http://127.0.0.1:8787";
const VH_PANCAKE = "https://pancake.vn";
const VH_TAB = "nen";
const vhSl = (ms) => new Promise((r) => setTimeout(r, ms));

async function vhApi(path, method = "GET", body) {
  try {
    const r = await fetch(VH_MAY_CHU + path, { method, headers: { "X-Tro-Ly": "1", "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({ loi: "Máy chủ trả dữ liệu lạ" }));
    return r.ok ? j : { loi: j.loi || "Lỗi " + r.status };
  } catch { return { loi: "Máy chủ Trợ lý chưa chạy (npm run chay)" }; }
}

// Đọc lịch đăng ký ca (chỉ đọc) từ Google Sheet bằng phiên đăng nhập Google của Chrome.
// 02/12 tối (0.3.28): lấy BẢNG HTML (htmlview) thay cho CSV gviz. gviz tự đoán kiểu cột và xoá chữ ở cột phần lớn là số
// → mất tên Th.Vinh, T.Vinh, Nhiên, Mỹ (sheet 45 giờ, tool thấy 23). CSV chỉ còn là dự phòng khi không lấy được HTML.
const vhGiaiTen = (s) => String(s).replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\\//g, "/");
async function vhLayLichCa(sheetId, tabs) {
  const out = { html: {}, csv: {}, loi: [] };
  if (!/^[\w-]{20,80}$/.test(String(sheetId))) { out.loi.push("Mã sheet lạ"); return out; }
  const goc = `https://docs.google.com/spreadsheets/d/${sheetId}`;
  let gid = {};
  try { // danh sách tab → gid (trang htmlview có dạng name: "Tháng 12\/2026" … gid: "561287058")
    const ds = await (await fetch(`${goc}/htmlview`, { credentials: "include" })).text();
    for (const m of ds.matchAll(/name:\s*"([^"]+)"[^}]*?gid:\s*"?(\d+)"?/g)) gid[vhGiaiTen(m[1])] = m[2];
  } catch (e) { out.loi.push("htmlview: " + String(e?.message || e)); }
  for (const tab of tabs || []) {
    if (!/^Tháng \d{1,2}\/\d{4}$/.test(String(tab))) { out.loi.push("Tên tab lạ"); continue; }
    if (gid[tab]) {
      try {
        const h = await (await fetch(`${goc}/htmlview/sheet?headers=false&gid=${gid[tab]}`, { credentials: "include" })).text();
        const a = h.indexOf("<table"), b = h.lastIndexOf("</table>");
        if (a >= 0 && b > a) { out.html[tab] = h.slice(a, b + 8).replace(/\s(style|id|dir)="[^"]*"/g, ""); continue; }
      } catch (e) { out.loi.push(`${tab} HTML: ${String(e?.message || e)}`); }
    }
    try {
      const u = `${goc}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(tab)}&range=A1:DZ400`;
      out.csv[tab] = await (await fetch(u, { credentials: "include" })).text();
    } catch (e) { out.loi.push(`${tab} CSV: ${String(e?.message || e)}`); }
  }
  return out;
}

// Phiên đăng nhập Pancake: Chrome không tự gửi cookie đăng nhập khi phần nền gọi API (Pancake trả "Invalid access_token").
// Cách 28/11 tối (bản 0.3.4): mỗi lượt đọc, lấy bộ cookie pancake.vn của chính Chrome rồi đặt một luật mạng tạm (chỉ trong phiên,
// chỉ cho yêu cầu do tiện ích này gửi tới pancake.vn/api) để gửi kèm đúng bộ cookie đó, giống hệt trang Pancake.
// Bản 0.3.3 dùng 1 cookie làm access_token: cookie đó chỉ sống ~1 giờ nên 20:00 hết hạn. Giá trị không ghi ra đâu, chỉ tới pancake.vn.
const VH_LUAT_COOKIE = 9101;
async function vhGanCookie() {
  const ds = await chrome.cookies.getAll({ url: VH_PANCAKE + "/api/v1/" });
  if (!ds.length) return false;
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [VH_LUAT_COOKIE], addRules: [{
    id: VH_LUAT_COOKIE, priority: 1,
    action: { type: "modifyHeaders", requestHeaders: [{ header: "cookie", operation: "set", value: ds.map((c) => `${c.name}=${c.value}`).join("; ") }] },
    condition: { urlFilter: "|https://pancake.vn/api/", initiatorDomains: [chrome.runtime.id], resourceTypes: ["xmlhttprequest", "other"] },
  }] });
  return true;
}

// Bản 0.3.6: gọi API NGAY TRONG tab https://pancake.vn/robots.txt (cùng nguồn với Pancake nên Chrome gửi phiên đăng nhập như trang Pancake).
// 0.3.4 (luật mạng gắn cookie) và 0.3.5 (credentials) đều bị Pancake trả "Invalid access_token" khi gọi từ phần nền.
// Phần nền vẫn là bên hẹn giờ (chrome.alarms), tab chỉ là "cửa" để gọi. Tab ghim, Chrome không được tự dỡ; đóng mất thì lượt sau tự mở lại.
let vhTabId = null;
async function vhTabDoc() {
  if (vhTabId != null) {
    try { const t = await chrome.tabs.get(vhTabId); if (String(t.url || "").startsWith(VH_PANCAKE + "/robots.txt") && !t.discarded && t.status === "complete") return t.id; } catch { /* tab đã đóng */ }
  }
  const ds = await chrome.tabs.query({ url: VH_PANCAKE + "/robots.txt*" });
  let t = ds.find((x) => !x.discarded);
  if (!t && ds[0]) { await chrome.tabs.reload(ds[0].id); t = ds[0]; }
  if (!t) t = await chrome.tabs.create({ url: VH_PANCAKE + "/robots.txt", active: false, pinned: true });
  for (let i = 0; i < 40; i++) { const x = await chrome.tabs.get(t.id); if (x.status === "complete") break; await vhSl(500); }
  try { await chrome.tabs.update(t.id, { autoDiscardable: false }); } catch { /* bỏ qua */ }
  vhTabId = t.id; return t.id;
}
async function vhFetchTab(path) {
  const id = await vhTabDoc();
  const chay = chrome.scripting.executeScript({ target: { tabId: id }, args: [VH_PANCAKE + path],
    func: async (u) => { const r = await fetch(u, { method: "GET", credentials: "same-origin", cache: "no-store" }); let j = null; try { j = await r.json(); } catch { /* không phải JSON */ } return { status: r.status, j }; } });
  // 30/11: tab rơi vào trang lỗi mạng ("Frame with ID 0 is showing error page") thì executeScript báo lỗi mãi, đứng từ 29/11 11:43.
  // Lỗi kiểu này hoặc tab không phản hồi: tải lại tab rồi để lượt thử lại sau.
  let kq;
  try { kq = await Promise.race([chay, vhSl(30e3).then(() => null)]); }
  catch (e) { vhTabId = null; try { await chrome.tabs.reload(id); } catch { /* bỏ qua */ } await vhSl(3000); throw new Error("Tab robots.txt lỗi, đã tải lại tab: " + String(e?.message || e).slice(0, 80)); }
  if (!kq) { vhTabId = null; try { await chrome.tabs.reload(id); } catch { /* bỏ qua */ } throw new Error("Tab robots.txt không phản hồi (đã tải lại tab)"); }
  return kq[0]?.result || { status: 0, j: null };
}

// Chỉ GET. Chốt chặn: không có đường nào khác GET đi tới Pancake trong file này.
async function vhGet(path) {
  for (let k = 0; k < 12; k++) {
    try {
      const { status, j } = await vhFetchTab(path);
      if (status === 429) { await vhSl(3000 * (k + 1)); continue; }
      if (status !== 200) throw new Error("HTTP " + status);
      if (!j) throw new Error("Pancake trả dữ liệu lạ");
      await vhSl(200);
      if (j && j.success === false) {
        const msg = String(j.message || j.error_code || "không rõ");
        // Phiên đổi: lấy lại bộ cookie 1 lần; vẫn lỗi thì dừng cả lượt (không để lượt rỗng bị coi là đọc xong).
        if (/access_token|đăng nhập/i.test(msg) && !/quyền hạn/i.test(msg)) { throw Object.assign(new Error("Chrome chưa đăng nhập Pancake: " + msg), { dung: true }); }
        // Lỗi riêng một trang (ví dụ không có quyền): ghi lỗi trang đó, các trang khác vẫn đọc.
        throw new Error("Pancake từ chối: " + msg);
      }
      return j;
    } catch (e) { if (e.dung || k >= 3) throw e; await vhSl(1500 * (k + 1)); }
  }
  throw new Error("Pancake không phản hồi");
}

const vhTrangThai = (c) => ({ seen: !!c.seen, unread: c.unread_count ?? 0, luc: new Date().toISOString().slice(0, 19),
  rsu: (c.recent_seen_users || []).map((u) => ({ n: u.fb_name || u.name || (u.user && (u.user.fb_name || u.user.name)) || "", at: String(u.seen_at || u.updated_at || "").slice(0, 19) })) });
// Phần nền không có DOM: bỏ thẻ HTML bằng mẫu chữ.
const vhTxt = (m) => {
  let t = m.original_message;
  if (t == null) t = String(m.message || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return String(t || "").trim().slice(0, 800);
};

async function vhDocPancake(r) {
  if (!(await vhGanCookie())) throw Object.assign(new Error("Chrome chưa đăng nhập Pancake (không có cookie pancake.vn)"), { dung: true });
  const t0 = Date.now(), batDau = new Date().toISOString().slice(0, 19), loi = [], want = [];
  // Bỏ hội thoại chỉ cập nhật vì tin gửi hàng loạt (BF): học viên không nhắn trong 24 giờ và tin cuối không phải nhân viên gửi từ Pancake.
  const moc24 = new Date(Date.parse(r.since + "Z") - 24 * 3600e3).toISOString().slice(0, 19);
  let boLoat = 0;
  for (const pid of r.pages) {
    let cc = 0, last = "", cu = 0; const seen = new Set();
    try {
      for (let p = 0; p < 200; p++) {
        const j = await vhGet(`/api/v1/pages/${pid}/conversations?current_count=${cc}` + (last ? `&last_conversation_id=${last}` : ""));
        const L = j.conversations || []; if (!L.length) break;
        let trong = 0;
        for (const c of L) {
          if (seen.has(c.id)) continue; seen.add(c.id);
          if ((c.updated_at || "") < r.since) continue;
          trong++;
          const lci = (c.last_customer_interactive_at || "").slice(0, 19), nv = !!(c.last_sent_by && c.last_sent_by.admin_name);
          if (lci < moc24 && !nv) { boLoat++; continue; }
          want.push([pid, c, c.customers && c.customers[0] ? c.customers[0].id : ""]);
        }
        cc += L.length; last = L[L.length - 1].id;
        if (!trong) { if (++cu >= 2) break; } else cu = 0;
      }
    } catch (e) { if (e.dung) throw e; loi.push(`${pid}: ${e.message}`); }
  }
  if (loi.length === r.pages.length) throw new Error("Không đọc được danh sách hội thoại: " + loi.join("; "));
  const ctx = new Date(Date.parse(r.since + "Z") - 6 * 3600e3).toISOString().slice(0, 19);
  let idx = 0, goi = [];
  const gui = async (cuoi) => { const phan = goi; goi = []; if (phan.length || cuoi) await vhApi("/api/van-hanh/du-lieu", "POST", { tab: VH_TAB, batDau, phan, xong: !!cuoi, soHoiThoai: want.length, loi, giay: Math.round((Date.now() - t0) / 1000), boLoat }); };
  const worker = async () => {
    while (idx < want.length) {
      const [pid, c, cust, tuRieng] = want[idx++];
      // Hội thoại đọc lại (0.3.10): lấy tin từ 1 giờ trước lúc HV bắt đầu chờ, không chỉ 6 giờ gần nhất (tin GV trả lời có thể từ 2–3 ngày trước).
      const ctxC = tuRieng ? new Date(Date.parse(tuRieng + "Z") - 3600e3).toISOString().slice(0, 19) : ctx;
      try {
        let all = [], cc = 0, notes = null;
        for (let p = 0; p < (tuRieng ? 8 : 4); p++) {
          const j = await vhGet(`/api/v1/pages/${pid}/conversations/${c.id}/messages?customer_id=${cust}` + (cc ? `&current_count=${cc}` : ""));
          const ms = j.messages || []; if (notes == null) notes = j.notes || [];
          if (!ms.length) break; all = ms.concat(all); cc += ms.length;
          if (ms[0].inserted_at < ctxC || ms.length < 25) break;
        }
        const msgs = all.filter((m) => m.inserted_at >= ctxC).map((m) => {
          const laPage = m.from && (m.from.id == pid || m.from.id == c.page_id);
          return { id: m.id, at: m.inserted_at, w: laPage ? (m.from.admin_name || "PAGE?") : "HV", x: vhTxt(m), a: (m.attachments || []).map((a) => a && a.type).filter(Boolean) };
        });
        const hv = (c.from && c.from.name) || (c.customers && c.customers[0] && c.customers[0].name) || "";
        goi.push({ pid, cid: c.id, cust, hv, tt: vhTrangThai(c), msgs, notes: (notes || []).filter((n) => !n.removed_at).map((n) => ({ at: n.created_at, by: n.created_by && n.created_by.fb_name, x: String(n.message || "").slice(0, 300) })) });
        if (goi.length >= 40) await gui(false);
      } catch (e) { loi.push(`${c.id}: ${e.message}`); }
    }
  };
  await Promise.all([1, 2, 3].map(worker));
  // Hội thoại HV còn chờ mà lượt này không cập nhật: đọc lại trạng thái đã xem / chưa đọc (để bắt tin trôi).
  const daDoc = new Set(want.map((x) => x[1].id)), capNhatTT = [];
  const can = (r.theoDoi || []).filter(([, cid]) => !daDoc.has(cid));
  let j2 = 0;
  // 30/11 (bản 0.3.9): hội thoại có cập nhật MỚI HƠN tin cuối máy chủ đang giữ (moc) thì đọc lại cả tin nhắn.
  // Lý do: 28–29/11 bộ đọc đứt quãng, lỡ tin GV trả lời; hội thoại không có tin mới nên không bao giờ được đọc lại → bot tưởng HV còn chờ, ghim nhầm.
  const docLai = [];
  const w2 = async () => { while (j2 < can.length) { const [pid, cid, moc, cust, tuCho] = can[j2++];
    try { const c = await vhGet(`/api/v1/pages/${pid}/conversations/${cid}`);
      if (c && c.id) {
        capNhatTT.push({ cid, tt: vhTrangThai(c) });
        if (moc && String(c.updated_at || "").slice(0, 19) > moc && docLai.length < 150) docLai.push([pid, c, cust || (c.customers && c.customers[0] ? c.customers[0].id : ""), tuCho || moc]);
      }
    } catch (e) { loi.push(`${cid}: ${e.message}`); } } };
  if (can.length) await Promise.all([1, 2, 3].map(w2));
  if (docLai.length) { want.push(...docLai); await Promise.all([1, 2, 3].map(worker)); await gui(false); }
  await vhApi("/api/van-hanh/du-lieu", "POST", { tab: VH_TAB, batDau, phan: [], capNhatTT });
  // HV đang chờ mà máy chủ chưa có mã khoá: đọc trang tin đầu để lấy Ghi chú (mã khoá nằm trong Ghi chú, có khi từ vài tháng trước).
  const canMa = (r.canMa || []).filter(([, cid]) => !daDoc.has(cid)), phanMa = [];
  let j3 = 0;
  const w3 = async () => { while (j3 < canMa.length) { const [pid, cid, cust] = canMa[j3++];
    try { const j = await vhGet(`/api/v1/pages/${pid}/conversations/${cid}/messages?customer_id=${cust}`);
      phanMa.push({ pid, cid, msgs: [], notes: (j.notes || []).filter((n) => !n.removed_at).map((n) => ({ at: n.created_at, by: n.created_by && n.created_by.fb_name, x: String(n.message || "").slice(0, 300) })) });
    } catch (e) { loi.push(`${cid}: ${e.message}`); } } };
  if (canMa.length) { await Promise.all([1, 2, 3].map(w3)); await vhApi("/api/van-hanh/du-lieu", "POST", { tab: VH_TAB, batDau, phan: phanMa }); }
  await gui(true);
}

// 01/12 (anh Dũng chốt): mỗi lượt đọc Pancake, đọc thêm 2 nhóm Messenger nội bộ (GV ↔ Sales) để biết ca nào đã bàn giao Sales.
// CHỈ ĐỌC: mở nhóm trong tab nền, kéo lên để tải tin cũ, lấy chữ + dấu ❤️, đóng tab. Không gõ, không gửi, không thả cảm xúc.
async function vhDocMessenger(nhom) {
  for (const g of nhom || []) {
    let tab = null, cuaSo = null;
    try {
      // 01/12 (0.3.13, anh Dũng duyệt): tab nền (active:false) không tải thêm tin cũ khi cuộn → mở bằng cửa sổ phụ
      // không lấy focus (state "normal" để trang ở trạng thái hiện; thu nhỏ thì trang lại bị coi là ẩn). Đọc xong đóng cả cửa sổ.
      try {
        cuaSo = await chrome.windows.create({ url: `https://www.facebook.com/messages/t/${g.id}/`, focused: false, state: "normal", type: "normal", width: 900, height: 900, left: 0, top: 0 });
        tab = cuaSo.tabs?.[0] || (await chrome.tabs.query({ windowId: cuaSo.id }))[0] || null;
      } catch { cuaSo = null; }
      if (!tab) tab = await chrome.tabs.create({ url: `https://www.facebook.com/messages/t/${g.id}/`, active: false }); // dự phòng: cách cũ
      for (let i = 0; i < 40; i++) { const x = await chrome.tabs.get(tab.id); if (x.status === "complete") break; await vhSl(500); }
      const kq = await Promise.race([chrome.scripting.executeScript({ target: { tabId: tab.id }, func: async () => {
        const sl = (ms) => new Promise((r) => setTimeout(r, ms));
        let log = null; for (let i = 0; i < 40 && !log; i++) { log = document.querySelector('[role="log"]'); if (!log) await sl(500); }
        if (!log) return { loi: "không thấy khung tin (chưa đăng nhập Facebook?)" };
        await sl(1500);
        const thay = new Map();
        const gom = () => { let moc = null; for (const e of log.querySelectorAll('[data-scope="messages_table"], [data-scope="date_break"]')) {
          if (e.getAttribute("data-scope") === "date_break") { moc = e.innerText.trim(); continue; }
          const dong = e.innerText.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12);
          const k = (moc || "") + "|" + dong.join("¦");
          const tim = !!e.querySelector('[aria-label*="reaction with ❤"]');
          if (!thay.has(k)) thay.set(k, { moc, dong, tim }); else if (tim) thay.get(k).tim = true;
        } };
        gom();
        // Kéo lên bằng scrollTop của khung cuộn (01/12: scrollIntoView không tải thêm khi tab chạy nền; scrollTop tải được ~1 ngày / 8 lần).
        let sc = log.querySelector('[data-scope="messages_table"]');
        while (sc && !(sc.scrollHeight > sc.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
        for (let i = 0; i < 14; i++) {
          if (sc) { sc.scrollTop = 0; sc.dispatchEvent(new Event("scroll")); }
          else { const f = log.querySelector('[data-scope="messages_table"], [data-scope="date_break"]'); if (f) f.scrollIntoView({ block: "start" }); }
          await sl(1500); gom();
        }
        return { khoi: [...thay.values()] };
      } }), vhSl(90e3).then(() => null)]);
      const r = kq?.[0]?.result;
      if (r?.khoi) await vhApi("/api/van-hanh/messenger", "POST", { id: g.id, ten: g.ten, khoi: r.khoi });
    } catch { /* lượt sau đọc lại */ }
    finally {
      if (cuaSo) try { await chrome.windows.remove(cuaSo.id); } catch { /* đã đóng */ }
      else if (tab) try { await chrome.tabs.remove(tab.id); } catch { /* đã đóng */ }
    }
  }
}

let vhDangDoc = false;
async function vhVong() {
  if (vhDangDoc) return;
  const r = await vhApi("/api/van-hanh/luot", "POST", { tab: VH_TAB });
  if (r.loi || !r.duoc) return;
  if (r.lich) {
    const k = await vhLayLichCa(r.lich.sheetId, r.lich.tabs);
    await vhApi("/api/van-hanh/lich-ca", "POST", { html: k.html, csv: k.csv });
  }
  if (!r.can) return;
  vhDangDoc = true;
  // Chrome tắt phần nền sau ~30 giây nếu không có lời gọi API Chrome nào; fetch không tính. Lượt đọc kéo dài vài phút
  // nên cứ 20 giây gọi một API rẻ để giữ phần nền thức tới khi xong (28/11: lượt đọc bù bị cắt giữa chừng vì lý do này).
  const giuThuc = setInterval(() => chrome.runtime.getPlatformInfo(() => {}), 20e3);
  // Lượt hỏng (chưa đăng nhập, Pancake lỗi): báo máy chủ nhưng KHÔNG dời mốc đọc, lượt sau đọc bù.
  // Messenger đọc TRƯỚC Pancake: bản tin dựng ngay sau lượt Pancake sẽ có sổ bàn giao mới nhất.
  try { if (r.messenger) await vhDocMessenger(r.messenger); } catch { /* không chặn lượt Pancake */ }
  try { await vhDocPancake(r); } catch (e) { await vhApi("/api/van-hanh/du-lieu", "POST", { tab: VH_TAB, xong: true, thatBai: true, loi: [String(e.message || e)] }); }
  finally { vhDangDoc = false; clearInterval(giuThuc); }
}

chrome.alarms.onAlarm.addListener((a) => { if (a.name === "van-hanh") vhVong(); });
const vhHenGio = () => chrome.alarms.get("van-hanh", (a) => { if (!a) chrome.alarms.create("van-hanh", { periodInMinutes: 1, delayInMinutes: 0.1 }); });
chrome.runtime.onInstalled.addListener(vhHenGio);
chrome.runtime.onStartup.addListener(vhHenGio);
vhHenGio();
