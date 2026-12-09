// Khung Trợ lý gắn vào Pancake. Selector lấy từ docs/m0/PANCAKE_DOM_NOTES.md (khảo sát 17/11/2026).
// Không bấm gửi, không đổi tag, không đánh dấu đọc. Chỉ chèn chữ vào ô soạn tin khi GV bấm.
(() => {
  const SEL = {
    dongDangChon: ".conversation-list-item.selected",
    maHoiThoai: /^\d+_\d+$/,
    cotPhai: ".info-view__wrapper",
    donHang: ".order-list",
    oSoanTin: "#replyBoxComposer",
  };
  const TEN_VIEC = { SUA_BAI: "Sửa bài", CHECK: "Check trình độ", TAM_SU: "Tâm sự", GIAI_DAP: "Giải đáp", XU_LY_VAN_DE: "Xử lý vấn đề", BAO_LUU: "Bảo lưu", GUI_TL: "Gửi tài liệu", RAU_RIA: "Râu ria" };
  const TASKS = ["Sửa bài", "Sửa bài + Tâm sự", "Sửa bài + Giải đáp / Xử lý vấn đề", "Tâm sự", "Giải đáp / Xử lý vấn đề", "Bảo lưu", "Gửi tài liệu", "Râu ria", "Check trình độ"];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const api = (path, method = "GET", body) => new Promise((ok) => {
    try { chrome.runtime.sendMessage({ type: "api", path, method, body }, (r) => ok(r || { loi: "Tiện ích mất kết nối, tải lại trang Pancake" })); }
    catch { ok({ loi: "Tiện ích vừa được cập nhật, tải lại trang Pancake (F5)" }); }
  });
  const ngay = (n) => { const d = new Date(Date.now() + n * 864e5); const w = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][d.getDay()]; return { n, label: n === 1 ? "Mai" : n + " ngày", wd: w, dm: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}` }; };

  // v0.3: giao diện gọn — 2 tab (Bối cảnh / Soạn trả lời), mỗi mảng thông tin một màu cố định.
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box}
  .p{font:13px/1.45 "Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif;color:#1f2328;background:#fff;border:1px solid #e3e6ea;border-radius:12px;margin:8px;max-height:calc(100% - 16px);overflow:auto}
  .float{position:fixed;right:16px;bottom:16px;width:400px;max-width:calc(100vw - 32px);max-height:80vh;overflow:auto;z-index:99999;box-shadow:0 8px 28px rgba(0,0,0,.18);margin:0}
  .fab{position:fixed;right:16px;bottom:16px;z-index:99999;background:#0F6E56;color:#fff;border:0;border-radius:999px;padding:10px 16px;font:600 13px system-ui;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.2)}
  button,input,select{font:inherit;color:inherit}
  button{cursor:pointer;border:1px solid #d0d5db;background:#fff;border-radius:8px;padding:0 9px;min-height:28px}
  button:hover{background:#f4f5f7}
  input,select{border:1px solid #d0d5db;border-radius:8px;padding:4px 8px;width:100%;min-width:0;background:#fff;height:30px}
  textarea{font:inherit;color:inherit;border:1px solid #d0d5db;border-radius:8px;padding:5px 8px;width:100%;min-width:0;background:#fff;resize:vertical;line-height:1.45}
  .chips2{display:flex;flex-wrap:wrap;gap:4px}
  .chips2 button{font-size:11.5px;min-height:24px;padding:0 7px}
  .chips2 button[aria-pressed=true]{background:#E1F5EE;color:#085041;border-color:#0F6E56;font-weight:600}
  .loiblk{border:1px solid #e3e6ea;border-radius:8px;padding:6px 8px;display:grid;gap:5px;background:#fafbfc}
  .gr{display:grid;gap:3px}
  .gk{font-size:11px;color:#5f6670;font-weight:600;margin-top:2px}
  .ck{display:flex;gap:6px;align-items:flex-start;font-size:12px;line-height:1.35;cursor:pointer}
  .ck input{width:auto;height:auto;margin:2px 0 0;flex:none}
  .buoc{display:flex;align-items:baseline;gap:6px;font-size:12.5px;font-weight:700;color:#085041;border-top:1px solid #e3e6ea;padding-top:7px;margin-top:3px}
  .buoc b{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:#0F6E56;color:#fff;font-size:11px;flex:none;align-self:center}
  .buoc span{font-weight:400;font-size:11.5px;color:#7a828c}
  .ltbox{background:#f4f5f7;border-radius:10px;padding:7px 9px;display:grid;gap:4px;font-size:12px}
  .ltbox .lb{color:#5f6670}
  .lcrow{display:flex;gap:8px;align-items:center;justify-content:space-between}
  .lcrow .seg{flex:none} .lcrow .seg button{min-width:44px}
  .pa{display:grid;grid-template-columns:1fr 1fr;gap:4px}
  .pa button{font-size:12px;min-height:30px;text-align:left;padding:3px 8px;line-height:1.25}
  .pa button[aria-pressed=true]{background:#E1F5EE;color:#085041;border-color:#0F6E56;font-weight:600}
  .ke{border:1px solid #e3e6ea;border-radius:8px;padding:6px 8px;background:#fafbfc;color:#1f2328}
  .ke div{margin-top:5px;line-height:1.4}
  .bt{font-size:10.5px;font-weight:700;letter-spacing:.04em;color:#0F6E56;text-transform:uppercase;margin-bottom:-3px}
  :focus-visible{outline:2px solid #378ADD;outline-offset:1px}
  .hd{position:sticky;top:0;z-index:1;background:#fff;display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid #eef0f2;border-radius:12px 12px 0 0}
  .hd b{font-weight:600;white-space:nowrap}
  .tabs{display:flex;gap:2px;background:#f1f3f5;border-radius:8px;padding:2px;flex:1;min-width:0}
  .tabs button{flex:1;border:0;background:transparent;min-height:26px;font-size:12px;color:#5f6670;border-radius:6px;padding:0 4px;white-space:nowrap}
  .tabs button[aria-selected=true]{background:#fff;color:#1f2328;font-weight:600;box-shadow:0 0 0 1px #e3e6ea}
  .ic{border:0;background:transparent;color:#5f6670;min-height:26px;padding:0 6px;font-size:12px;white-space:nowrap}
  .ic:hover{background:#f1f3f5}
  .st{display:flex;align-items:center;gap:8px;padding:7px 12px 0;font-size:11.5px;color:#5f6670}
  .dot{width:7px;height:7px;border-radius:50%;background:#1D9E75;flex:none}
  .dot.busy{background:#EF9F27}
  .st select{width:auto;max-width:55%;height:24px;padding:0 6px;font-size:11.5px;border-radius:999px;background:#EAF3DE;color:#27500A;border-color:#C0DD97;margin-left:auto}
  .who{padding:5px 12px 0;font-size:12px;color:#5f6670;cursor:pointer}
  .who b{color:#1f2328;font-weight:600}
  .blk{margin:8px 10px;padding:8px 10px;border-radius:10px;cursor:pointer}
  .lb{font-size:10.5px;font-weight:700;letter-spacing:.04em;margin-bottom:2px}
  .b-blue{background:#E6F1FB;color:#0C447C} .b-blue .lb,.b-blue .sb{color:#185FA5}
  .b-gray{background:#f4f5f7;color:#1f2328} .b-gray .lb{color:#5f6670}
  .b-red{background:#FCEBEB;color:#791F1F} .b-red .lb{color:#A32D2D}
  .b-amber{background:#FAEEDA;color:#633806} .b-amber .lb,.b-amber .sb{color:#854F0B}
  .ttl{font-size:15px;font-weight:600;line-height:1.3}
  .vt{display:flex;align-items:center;flex-wrap:wrap;gap:4px;font-size:12px;margin-top:4px;color:#185FA5}
  .tag{display:inline-block;font-size:11px;line-height:18px;padding:0 8px;border-radius:999px;border:1px solid #9cc3ea;background:#fff;color:#185FA5;white-space:nowrap}
  .vt .ic{min-height:20px;padding:0 5px;color:#185FA5;margin-left:auto}
  .vt-mo{color:#7a828c} .vt-me{color:#7a828c;font-size:11px}
  .vt-ed select{height:28px;font-size:12px}
  .b-green{background:#EAF3DE;color:#27500A} .b-green .lb{color:#3B6D11}
  .tag-n{display:inline-block;font-size:10.5px;font-weight:600;line-height:16px;padding:0 6px;border-radius:4px;white-space:nowrap}
  .tag-dv{background:#F7C1C1;color:#791F1F} .tag-ds{background:#FAC775;color:#412402} .tag-ok{background:#C0DD97;color:#27500A}
  .hc{margin:8px 10px 10px;padding:8px 10px;border:1px dashed #c9ced6;border-radius:10px} .hc .lb{color:#5f6670}
  .hc-seg{flex-wrap:wrap} .hc-seg button{font-size:11.5px;flex:1 1 auto}
  .sc{padding:3px 0;cursor:pointer;font-size:12.5px;line-height:1.4} .sc + .sc{border-top:1px solid rgba(163,45,45,.15)}
  .sb{font-size:12px}
  .pill{display:inline-block;font-size:11px;padding:1px 8px;border-radius:999px;margin-left:4px;white-space:nowrap}
  .p-amber{background:#FAC775;color:#412402} .p-blue{background:#B5D4F4;color:#042C53} .p-red{background:#F7C1C1;color:#791F1F} .p-green{background:#C0DD97;color:#27500A} .p-warn{background:#fff;color:#854F0B;border:1px solid #FAC775}
  .khen{color:#3B6D11;font-size:12px;margin-top:3px}
  .q{font-size:12px;color:#444;background:rgba(255,255,255,.75);border-radius:8px;padding:6px 8px;display:grid;gap:4px;margin-top:6px;cursor:default}
  .sub{color:#7a828c;font-size:12px}
  .note{font-size:12px;color:#7a828c;padding:8px 12px}
  .ask{margin:4px 10px 10px;display:grid;gap:6px}
  .ask form{display:flex;gap:6px}
  .chips{display:flex;flex-wrap:wrap;gap:4px}
  .chips button{min-height:22px;font-size:11.5px;border-radius:999px;color:#5f6670;padding:0 8px}
  .ans{background:#f4f5f7;border-radius:8px;padding:6px 8px}
  .go{margin:4px 10px 8px}
  .ctxline{font-size:12px;color:#5f6670;padding:7px 12px 0}
  .form{padding:6px 10px 10px;display:grid;gap:7px}
  .f{display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;align-items:center}
  .k{color:#5f6670;font-size:12px}
  .seg{display:flex;gap:4px}
  .seg button{flex:1;font-size:12px;padding:0 3px}
  .seg button[aria-pressed=true]{background:#E1F5EE;color:#085041;border-color:#0F6E56;font-weight:600}
  .seg button.red[aria-pressed=true]{background:#FCEBEB;color:#791F1F;border-color:#A32D2D}
  .ten{font-size:12px;color:#791F1F;margin-bottom:3px}
  .days button{display:flex;flex-direction:column;align-items:center;line-height:1.2;min-height:38px}
  .days small{font-size:10.5px;color:#7a828c}
  .pri{background:#0F6E56;color:#fff;border-color:#0F6E56;font-weight:600;min-height:34px;width:100%}
  .pri:hover{background:#085041}
  .err{color:#A32D2D;font-size:12px}
  .out{display:grid;gap:6px;padding:0 10px 10px}
  .bub{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:start}
  .bub div[contenteditable]{background:#E1F5EE;color:#04342C;border-radius:12px;padding:6px 10px;white-space:pre-wrap;outline:none}
  .bub div[contenteditable]:focus{box-shadow:0 0 0 2px #0F6E56}
  .bub button{font-size:11px;min-height:24px}
  .chk{font-size:12px;display:grid;gap:1px}
  .y{color:#3B6D11} .n{color:#A32D2D}
  .acts{display:flex;gap:6px;justify-content:flex-end}
  hr{border:0;border-top:1px solid #eef0f2;margin:0 10px}
  `;

  const host = document.createElement("div");
  host.id = "tro-ly-sua-bai";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${CSS}</style><div class="p" id="p"></div><button class="fab" id="fab" hidden>Trợ lý</button>`;
  const $ = (s) => root.querySelector(s);
  let docked = false, floatOpen = false, convId = null, hideOrders = true;
  const store = new Map(); // convId -> { data, loading, loi, form, out, ask }

  // KHÔNG chèn vào cây trang do Pancake (React) quản lý: từng làm hỏng trình phát video (17/11/2026).
  // Khung nằm ở lớp riêng gắn vào <body>, đặt đè đúng vị trí khu Đơn hàng; z-index thấp để cửa sổ video/hộp thoại của Pancake luôn nằm trên.
  document.body.appendChild(host);
  const pageCss = document.createElement("style");
  pageCss.id = "tro-ly-sua-bai-css";
  document.head.appendChild(pageCss);
  const setOrdersHidden = (h) => { pageCss.textContent = h ? `${SEL.cotPhai} > ${SEL.donHang}{visibility:hidden!important}` : ""; };

  function place() {
    const wrap = document.querySelector(SEL.cotPhai);
    const wr = wrap?.getBoundingClientRect();
    const wide = wr && wr.width > 220 && wr.height > 200;
    if (wide) {
      const order = wrap.querySelector(":scope > " + SEL.donHang);
      const top = Math.max(order ? order.getBoundingClientRect().top : wr.top + wr.height / 2, wr.top);
      Object.assign(host.style, { position: "fixed", left: wr.left + "px", width: wr.width + "px", top: top + "px",
        height: Math.max(160, wr.bottom - top) + "px", zIndex: "20", display: "block" });
      setOrdersHidden(hideOrders);
      if (!docked) { docked = true; $("#p").classList.remove("float"); $("#fab").hidden = true; $("#p").hidden = false; render(); }
    } else {
      Object.assign(host.style, { position: "static", left: "", width: "", top: "", height: "", zIndex: "", display: "block" });
      setOrdersHidden(false);
      if (docked || !$("#p").classList.contains("float")) { docked = false; $("#p").classList.add("float"); render(); }
      $("#p").hidden = !floatOpen; $("#fab").hidden = floatOpen;
    }
  }
  $("#fab").onclick = () => { floatOpen = true; place(); };

  function currentConv() {
    const d = document.querySelector(SEL.dongDangChon)?.closest("div[id]");
    return d && SEL.maHoiThoai.test(d.id) ? d.id : null;
  }

  // v0.2: `kiem` = chỉ kiểm tin mới (im lặng, giữ thẻ đang hiện). Thẻ chỉ thay khi có tin mới hoặc bấm Đọc lại.
  async function load(id, force, kiem) {
    const s = store.get(id) ?? {}; store.set(id, s);
    if (s.loading) return;
    s.loading = true; s.batDau = Date.now(); s.kiem = !!kiem; s.loi = null;
    if (s.hcRieng === undefined) { s.hcRieng = null; api(`/api/hoi-thoai/${encodeURIComponent(id)}/chemistry`).then((r) => { s.hcRieng = r.hieuChuan ?? null; if (id === convId && !s.data) render(); }); }
    if (id === convId) render();
    const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/the${force ? "?doc_lai=1" : ""}`);
    s.loading = false;
    if (r.loi) { if (!kiem || !s.data) s.loi = r.loi; }
    else { const doi = force || !s.data || s.data.latestId !== r.latestId; s.data = r; if (doi) { s.form = null; s.out = null; s.outs = {}; s.tab = "ctx"; } }
    if (id === convId) render();
  }

  function tick() {
    place();
    // v0.3: đếm giây khi đang đọc, để thầy biết Trợ lý còn chạy hay đã kẹt.
    const dem = $("#dem"), sd = convId && store.get(convId);
    if (dem && sd?.loading) { const n = Math.round((Date.now() - sd.batDau) / 1000); dem.textContent = `${n} giây${n > 30 ? " · AI bên bán đang chậm hơn thường lệ" : ""}`; }
    const id = currentConv();
    if (id && id !== convId) { convId = id; const s = store.get(id); if (!s?.data) { if (!s?.loading) load(id); else render(); } else { render(); load(id, false, true); } }
  }

  // v0.2: kiểm hình thức chạy ngay trên máy (bản sao của kiemTra ở server/prompts.mjs), để chạy lại khi thầy sửa nháp.
  const THU = { 0: "Chủ nhật", 1: "thứ 2", 2: "thứ 3", 3: "thứ 4", 4: "thứ 5", 5: "thứ 6", 6: "thứ 7" };
  const ngayHen = (n) => { const d = new Date(Date.now() + 7 * 3600e3 + n * 864e5); return { thu: THU[d.getUTCDay()], dm: `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}` }; };
  // 02/12: thêm hẹn kiểu "T5"/"CN"; bản C (ban "C"/"C+") cho 3–10 bong bóng, số lần tập/BPM có trong Ghi chú GV không tính là bịa.
  // 02/12 (DL-039): bản Sổ thuốc có nhãn bước của từng bong bóng ⇒ kiểm thêm thứ tự (bản sao THU_TU_BUOC, TEN_BUOC, kiemThuTu ở server/prompts.mjs).
  const THU_TU_BUOC = ["chao", "khen", "che", "ly_do", "sua", "hen"];
  const TEN_BUOC = { chao: "Chào", khen: "Khen", che: "Chê", ly_do: "Lý do", sua: "Sửa", hen: "Hẹn" };
  function kiemThuTu(buoc) {
    const ds = (Array.isArray(buoc) ? buoc : []).map((p, i) => ({ p, i })).filter((x) => THU_TU_BUOC.includes(x.p));
    if (!ds.length) return null;
    let cao = ds[0];
    for (const x of ds) {
      if (THU_TU_BUOC.indexOf(x.p) < THU_TU_BUOC.indexOf(cao.p)) return [false, `Sai thứ tự: bong bóng ${x.i + 1} (${TEN_BUOC[x.p]}) nằm sau bong bóng ${cao.i + 1} (${TEN_BUOC[cao.p]})`];
      cao = x;
    }
    return [true, "Đúng thứ tự Chào → Khen → Chê → Lý do → Sửa → Hẹn"];
  }
  // 02/12 (DL-041): bản 1 chạm — AI hay tự khen "lỗi lần trước đã sửa" dù thầy chưa xác nhận (bản sao kiemLoiCu ở server/prompts.mjs).
  const TU_DEM = /(^|[^a-zà-ỹđ])(nè|nha|nhé|nhen|nhe|hen|đó|á|luôn|ạ|nghen)([^a-zà-ỹđ]|$)/; // bản sao TU_DEM ở server/prompts.mjs
  function kiemLoiCu(bubbles, loiCu, coKhen = false) {
    if (!Array.isArray(loiCu)) return null;
    const SUA = /(sửa|fix|chỉnh|khắc phục) (được|đc|dc|đúng|xong|rồi)|đã (sửa|fix|hết|ổn|đúng)|hết (rồi|hẳn)|ko còn|không còn/;
    const TRUOC = /lần trước|video trước|clip trước|hôm trước|phiên trước|bữa trước|thầy (đã )?(dặn|nhắc)/;
    // 02/12 khuya (DL-048): chỉ tính là "khen lỗi cũ đã sửa" khi câu có nhắc tới lỗi hoặc có động từ sửa; câu nêu kết quả lần trước ("lần trước mình đã ổn 8 ô đầu") thì không.
    const NOI_LOI = /lỗi|chỗ sai|chỗ cũ|chỗ (lần|hôm|bữa) trước|vấn đề|tật|(sửa|fix|chỉnh|khắc phục) (được|đc|dc|đúng|xong|rồi)|đã (sửa|fix|khắc phục)/;
    const chuaXN = loiCu.filter((e) => e && e.ten && e.tt !== "het"), coHet = loiCu.some((e) => e?.tt === "het"); // chưa xác nhận, hoặc thầy bấm Còn
    const khoa = (ten) => { const t = String(ten).toLowerCase(); return [...new Set([...(t.match(/(đô|rê|mi|fa|sol|la|si)\s?[#b]/g) || []), ...(t.match(/ô\s?\d+(\s?[-–]\s?\d+)?/g) || [])])].map((x) => x.replace(/\s+/g, " ")); };
    for (const [i, b] of bubbles.entries()) {
      const t = String(b).toLowerCase(); if (!SUA.test(t)) continue;
      for (const e of chuaXN) if (khoa(e.ten).some((k) => t.includes(k))) return [false, `Bong bóng ${i + 1} nói lỗi cũ “${e.ten}” đã sửa, nhưng thầy ${e.tt === "con" ? "bấm Còn" : "chưa bấm Hết"}`];
      if (TRUOC.test(t) && NOI_LOI.test(t) && !coHet && !coKhen) return [false, `Bong bóng ${i + 1} khen lỗi lần trước đã sửa, nhưng thầy chưa xác nhận`];
    }
    return [true, "Không tự khen lỗi cũ đã sửa"];
  }
  // 03/12 (anh Dũng duyệt, DL-049): bản sao GOI_LON, keoDaiChu, nhacClip ở server/prompts.mjs
  const GOI_LON = ["chị", "anh", "cô", "chú", "bác", "mẹ", "ba"];
  const keoDaiChu = (text) => String(text || "").replace(/https?:\/\/\S+/g, " ").split(/[^\p{L}]+/u)
    .find((w) => !/^[IVX]+$/.test(w) && /([a-jl-z])\1{2,}/.test(w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))) || null;
  function nhacClip(all, i, n) {
    const CACH = { 1: "1|một|đầu|đầu tiên|thứ nhất|thứ 1", 2: "2|hai|thứ hai|thứ 2|sau", 3: "3|ba|thứ ba|thứ 3", 4: "4|bốn|thứ tư|thứ 4", 5: "5|năm|thứ năm|thứ 5", 6: "6|sáu|thứ sáu|thứ 6" };
    return new RegExp(`(clip|video|bài)( số)? (${CACH[i] || i}${i === n ? "|cuối" : ""})([^a-zà-ỹđ0-9]|$)`).test(String(all).toLowerCase());
  }
  function kiemTra(bubbles, card, hen, { ban = "A", ghiChuGV = "", buoc = null, loiCu = null, coKhen = false, giong = null, chao = null, clipGhi = null, linkDuoc = null, cauThat = false } = {}) {
    // nhãn bước đi cùng bong bóng: thầy xoá trắng bong bóng nào thì bỏ luôn nhãn của nó
    const cap = bubbles.map((x, i) => [String(x).trim(), Array.isArray(buoc) ? buoc[i] : null]).filter(([t]) => t);
    bubbles = cap.map(([t]) => t);
    // 03/12: link (clip Gallery do code chèn) không tham gia các luật dò chữ — bản sao luật của máy chủ
    const nguyen = bubbles.join(" "), all = nguyen.toLowerCase().replace(/https?:\/\/\S+/g, " "); const res = [];
    const pron = String(card?.xung_ho?.cap || "").split(/[ –-]/)[0].toLowerCase();
    if (pron && pron !== "chưa") res.push([new RegExp(`(^|[^a-zà-ỹđ])(${pron === "em" ? "em|e" : pron})([^a-zà-ỹđ]|$)`).test(all), `Gọi đúng “${pron}”`]);
    // 02/12 (DL-047): học viên gọi là chị / anh / cô / chú / bác mà nháp còn gọi "em" — bản sao luật của máy chủ
    if (ban === "T" && ["chị", "anh", "cô", "chú", "bác"].includes(pron)) res.push([!/(^|[^a-zà-ỹđ])em(?! bé)([^a-zà-ỹđ]|$)/.test(all), `Học viên gọi là “${pron}”: nháp không được gọi “em”`]);
    const h = ngayHen(Number(hen) || 3);
    const chu = { "thứ 2": "thứ hai", "thứ 3": "thứ ba", "thứ 4": "thứ tư", "thứ 5": "thứ năm", "thứ 6": "thứ sáu", "thứ 7": "thứ bảy" }[h.thu];
    const tat = new RegExp(`(^|[^a-zà-ỹđ0-9])${h.thu === "Chủ nhật" ? "cn" : "t" + h.thu.slice(-1)}([^a-zà-ỹđ0-9]|$)`);
    res.push([all.includes(h.dm) || all.includes(h.thu.toLowerCase()) || (chu && all.includes(chu)) || (h.thu === "Chủ nhật" && all.includes("chủ nhật")) || tat.test(all), `Có hẹn ${h.thu} ${h.dm}`]);
    const gc = String(ghiChuGV).toLowerCase(), soGV = new Set(gc.match(/\d+/g) || []);
    const biaSo = [...all.matchAll(/(?<!\d)(\d+)\s*lần/g)].some(([, n]) => Number(n) >= 20 && !soGV.has(n)) || (/bpm/.test(all) && !/bpm/.test(gc));
    res.push([!biaSo, "Không bịa số lần tập, tốc độ"]);
    res.push([!/video riêng|quay riêng|tặng|miễn phí|bảo đảm|chắc chắn sẽ hết|thầy hứa/.test(all), "Không hứa vượt thẩm quyền"]);
    // 02/12: từ của đội (bản sao doiTuDoi ở server/prompts.mjs)
    const doiTu = [...new Set([...[...all.matchAll(/(^|[^a-zà-ỹđ])làm (lại|tiếp|bài|đoạn|thêm|xong|hết|\d+)/g)].map((m) => `“làm ${m[2]}” → “tập ${m[2]}”`),
      ...(/nộp bài/.test(all) ? ["“nộp bài” → “trả bài”"] : []), ...(/máy đếm nhịp/.test(all) ? ["“máy đếm nhịp” → “metronome”"] : []), ...(/đoạn nhạc số/.test(all) ? ["“đoạn nhạc số…” → “ô nhịp…”"] : []),
      // 02/12 (DL-044): "đúng cao độ", "Q8", "heng" — bản sao ở server/prompts.mjs (doiTuDoi)
      ...(/(đúng|chuẩn) (hết )?cao độ/.test(all) ? ["“đúng cao độ” → “đúng nốt”"] : []), ...(/(^|[^a-zà-ỹđ0-9])q8([^a-zà-ỹđ0-9]|$)/.test(all) ? ["“Q8” → “quãng 8”"] : []), ...(/(^|[^a-zà-ỹđ])n?heng+([^a-zà-ỹđ]|$)/.test(all) ? ["“heng” → “hen”"] : []),
      // 02/12 tối (anh Dũng): tiếng lóng thiếu chuyên nghiệp — bản sao ở server/prompts.mjs (doiTuDoi)
      ...(/(^|[^a-zà-ỹđ])(ngó|nghía)([^a-zà-ỹđ]|$)/.test(all) ? ["“ngó / nghía” → “xem”"] : []),
      ...(/(^|[^a-zà-ỹđ])tám (chuyện|chút|nhẹ|xíu|tí|một chút|về bài|với (em|thầy|mình|chị|anh))|(^|[^a-zà-ỹđ])(ngồi|cùng|để) tám([^a-zà-ỹđ]|$)|buôn chuyện|chém gió/.test(all) ? ["“tám / buôn chuyện / chém gió” → “trao đổi”"] : [])])];
    res.push([!doiTu.length, doiTu.length ? `Đổi từ: ${doiTu.join("; ")}` : "Dùng từ của đội (tập, trả bài…)"]);
    const soLink = ban === "T" ? (linkDuoc || []).length : 0; // 03/12: bong bóng link clip Gallery không tính vào trần 12
    const [it, nhieu] = ban === "A" ? [2, 5] : ban === "T" ? [3, 12 + soLink] : [3, 10];
    res.push([bubbles.length >= it && bubbles.length <= nhieu, `Từ ${it} đến ${nhieu} bong bóng`]);
    // 02/12 (anh Dũng): từ đệm cuối câu — đếm trên lời thầy thật: Thầy Minh 67% bong bóng có từ đệm, Tuấn Vinh 77% ⇒ nháp phải từ một nửa trở lên.
    //   "ạ" thầy chỉ dùng với chị / anh / cô / chú; với học viên xưng em gần như 0%. Áp cho các bản dùng sổ giọng mới (C+, Sổ thuốc, 1 chạm).
    if (["C+", "S", "T"].includes(ban)) {
      const coDem = bubbles.filter((b) => TU_DEM.test(String(b).toLowerCase())).length;
      if (!cauThat) res.push([coDem * 2 >= bubbles.length, `Từ đệm (nè, nha, nhen…) ở ${coDem}/${bubbles.length} bong bóng${coDem * 2 >= bubbles.length ? "" : ", cần từ một nửa"}`]);
      if (pron === "em") res.push([!/(^|[^a-zà-ỹđ])ạ([^a-zà-ỹđ]|$)/.test(all), "Học viên xưng em: không dùng “ạ”"]);
    }
    const tt = Array.isArray(buoc) ? kiemThuTu(cap.map(([, p]) => p)) : null;
    if (tt) res.push(tt);
    // 02/12 (DL-048): khen chung chung khi thầy chưa cho điểm tốt nào — bản sao luật của máy chủ (KHEN_CHUNG)
    if (ban === "T" && Array.isArray(buoc) && !coKhen && !(loiCu || []).some((e) => e.tt === "het")) {
      const m = cap.filter(([, p]) => p === "khen").map(([t]) => t.toLowerCase().match(/đi đúng hướng|giữ được nhịp (học|tập|luyện)|đáng (ghi nhận|quý|khen|trân trọng)|giữ được việc (tập|học)|có cố gắng|chịu khó|tinh thần (này|học|tập)|rất tốt|tốt lắm|giỏi|tuyệt vời|xuất sắc/)?.[0]).find(Boolean);
      res.push([!m, m ? `Khen chung chung (“${m}”) khi thầy chưa bấm điểm tốt nào: bấm điểm tốt hoặc bỏ câu này` : "Không khen chung chung khi thầy chưa bấm điểm tốt"]);
    }
    const lc = ban === "T" ? kiemLoiCu(bubbles, loiCu, coKhen) : null;
    if (lc) res.push(lc);
    // 02/12 (DL-045): giọng lịch sự / nghiêm thì không “kkk”, không đùa (bản sao luật của máy chủ)
    if (ban === "T" && (giong === "lich_su" || giong === "cang")) res.push([!/(^|[^a-zà-ỹđ])(kk+|haha+|hihi+)([^a-zà-ỹđ]|$)|:\)\)/.test(all), `Giọng ${giong === "cang" ? "nghiêm" : "lịch sự"}: không “kkk”, không đùa`]);
    // 02/12 (DL-047): câu chào bám tin nhắn học viên gửi kèm (máy chủ đã dò; bản sao luật của máy chủ)
    if (ban === "T" && chao && chao.loai === "tin_kem") res.push([!!chao.khop, chao.khop ? "Câu chào đáp đúng tin nhắn học viên gửi kèm" : "Câu chào trích điều không có trong tin nhắn học viên gửi kèm: thầy soát lại"]);
    if (ban === "T" && chao && chao.loai === "binh_thuong" && chao.kemKhac) res.push([false, "Học viên có nhắn kèm điều khác bình thường nhưng câu chào chưa đáp lại: thầy soát lại"]);
    // 03/12 (DL-049): kéo dài chữ chỉ với học viên trẻ; ghi nhận riêng từng clip; link chỉ được là clip Gallery thầy tick — bản sao luật của máy chủ
    if (ban === "T" && GOI_LON.includes(pron)) { const kd = keoDaiChu(nguyen); res.push([!kd, `Học viên gọi là “${pron}”: không kéo dài chữ${kd ? ` (“${kd}”)` : ""}`]); }
    if (ban === "T" && Array.isArray(clipGhi) && clipGhi.length >= 2) {
      const coGhi = clipGhi.map((g, i) => (String(g || "").trim() ? i + 1 : 0)).filter(Boolean), thieu = coGhi.filter((i) => !nhacClip(all, i, clipGhi.length));
      if (coGhi.length) res.push([!thieu.length, thieu.length ? `Học viên gửi ${clipGhi.length} clip: nháp chưa có câu ghi nhận riêng cho clip ${thieu.join(", ")}` : `Có ghi nhận riêng cho từng clip thầy ghi (${coGhi.length}/${clipGhi.length} clip)`]);
    }
    if (ban === "T") { const duoc = new Set(linkDuoc || []), la = [...new Set(nguyen.match(/https?:\/\/[^\s)]+/g) || [])].filter((l) => !duoc.has(l.replace(/[.,;]+$/, "")));
      if (la.length || duoc.size) res.push([!la.length, la.length ? `Nháp có link không phải clip thầy chọn trong Gallery: ${la[0].slice(0, 60)}` : `Link clip đúng là clip thầy chọn trong Gallery (${duoc.size})`]); }
    return res;
  }
  const kt = (s) => kiemTra(s.out.bubbles, s.data?.card, s.out.hen, { ban: s.out.ban, ghiChuGV: s.out.ghiChuGV, buoc: s.out.buoc, loiCu: s.out.loiCu, coKhen: s.out.coKhen, giong: s.out.giong?.muc, chao: s.out.chao, clipGhi: s.out.clipGhi, linkDuoc: s.out.linkDuoc, cauThat: s.out.cauThat });
  // 02/12 (DL-045): giọng của nháp theo mức thân. "" = tool tự chọn (nhãn quản lý đã gán, không có thì AI tự xét qua tin nhắn).
  const GIONG_T = [["", "Tự động"], ["than", "Thân"], ["lich_su", "Lịch sự"], ["cang", "Nghiêm"]];
  // 02/12: các bản viết nháp (máy chủ chỉ mở C/C+ trên máy quản lý bật vietBanC).
  const TEN_BAN = { A: "A · cũ", C: "C", "C+": "C + giọng mới", S: "Sổ thuốc", T: "Sửa bài" };
  // 02/12 (anh Dũng, DL-043): máy có bản "Sửa bài" (ban "T", trước gọi là "1 chạm") thì chỉ hiện ĐÚNG MỘT tab đó.
  // A, C, C+, Sổ thuốc không hiện nữa (máy chủ vẫn còn code các bản này; máy không bật vietBanC vẫn chỉ có bản A như cũ).
  const dsBanHien = (s) => { const m = s.data?.banViet || ["A"]; return m.includes("T") ? ["T"] : m; };
  const chkHtml = (kt) => { const sai = kt.filter(([ok]) => !ok);
    return `<span class="${sai.length ? "n" : "y"}" title="${esc(kt.map(([ok, t]) => (ok ? "✓ " : "✗ ") + t).join("\n"))}"><b>Kiểm hình thức ${kt.length - sai.length}/${kt.length}</b></span>${sai.map(([, t]) => `<span class="n">✗ ${esc(t)}</span>`).join("")}<span class="sub">Chưa kiểm cảm xúc, rõ bệnh – rõ thuốc. Thầy tự rà trước khi gửi.</span>`; };
  const gio = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const yeu = (x) => (x?.nguonYeu ? `<span class="pill p-warn" title="Câu gốc kèm theo không khớp rõ với nội dung này">chưa khớp nguồn</span>` : "");

  function initForm(s) {
    const c = s.data.card;
    const tv = String(c?.phien_moi?.tac_vu || "").replace(/Giải đáp( ?\/ ?Xử lý( vấn đề)?)?/, "Giải đáp / Xử lý vấn đề");
    return { tacVu: TASKS.includes(tv) ? tv : "Sửa bài", flow: null, khen: "", loiMoi: "", canTap: "", extra: "", ghiChu: "", hen: null,
      ban: (s.data.banViet || []).includes("T") ? "T" : (s.data.banViet || []).includes("S") ? "S" : (s.data.banViet || []).includes("C") ? "C" : "A", ghiChuGV: "", khongDua: false,
      // 02/12: phương án Sổ thuốc
      giong: "", // 02/12 (DL-045): giọng thầy chọn tay cho lượt này ("" = tự động)
      loiChinh: "", clipGhi: [], clipGallery: [], // 03/12 (DL-049): lỗi chính thầy tự đặt, ghi nhận từng clip, clip Gallery thầy tick (tối đa 2)
      tLoiCu: {}, pa: null, // 02/12: bản 1 chạm — lỗi cũ thầy xác nhận (chỉ số → "con" | "het"), phương án nhanh đang chọn
      kq: null, sLoi: [], guiLai: "doan_loi", guiLaiO: "", giao: "", baiMoi: "", khoChon: [], quyTac: [], datLuuY: [], khenChon: [], dapHv: [],
      loiCu: (c?.loi_cu || []).map((e) => ({ ten: e.ten, trangThai: /xác nhận hết/.test(e.trang_thai || "") ? "Đã hết" : "Vẫn còn" })) };
  }

  function quotes(s, codes) {
    const n = s.data?.nguon || {};
    return quotesObj((codes || []).map((c) => n[c]).filter(Boolean));
  }
  // 19/11: câu gốc dạng đối tượng (sự cố của phần chat cũ lưu sẵn câu gốc, không có mã m…).
  const nhanVai = (v) => (v === "gv" ? "Thầy" : v === "note" ? "Ghi chú" : "HV");
  function quotesObj(arr) {
    const rows = (arr || []).map((m) => `<div><span class="sub">${esc(m.t)} · ${nhanVai(m.vai)}:</span> ${esc(m.text)}</div>`);
    return rows.length ? `<div class="q">${rows.join("")}</div>` : `<div class="q">Không có câu gốc kèm theo.</div>`;
  }

  // 19/11 (bản 2, quản lý duyệt): khối CẦN LƯU Ý — sự cố dịch vụ, chuyện đời sống (bệnh, tang, chia tay…), bảo lưu,
  // cột mốc/tin vui lớn, cả ý ngầm. Mặc định CHỈ HIỆN 1 MỤC: mục quan trọng nhất trong 30 ngày qua; 30 ngày không có gì
  // thì hiện mục gần nhất. Còn lại bấm "Xem thêm / Thu gọn". Không có gì: nói "không thấy" KÈM phạm vi đã xem.
  const MUC = { cao: 0, "vừa": 1, "nhẹ": 2 };
  const PIN_NGAY = 30;
  const gon = (t, n = 120) => (String(t).length > n ? String(t).slice(0, n).replace(/\s+\S*$/, "") + "…" : String(t));
  const ngaySo = (s) => { const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/); return m ? (+(m[3] || 0)) * 1e4 + +m[2] * 100 + +m[1] : 0; };
  const soNgayTruoc = (s) => { const m = String(s || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]); const h = new Date(); h.setHours(0, 0, 0, 0); return Math.round((h - d) / 864e5); };
  // 19/11 (bản 3, theo cố vấn): 4 nhãn ngắn ở đầu dòng; loại chi tiết xem khi rê chuột.
  const TICH_CUC = new Set(["Cột mốc/tin vui lớn", "Quay lại học/chuyển giai đoạn"]);
  const nhomCua = (loai) => TICH_CUC.has(loai) ? "Cột mốc"
    : loai === "Sức khoẻ/tai nạn/nhập viện" ? "Sức khoẻ"
    : ["Tang/mất mát", "Gia đình/tình cảm", "Tâm lý/nản/áp lực", "Bảo lưu/tạm dừng", "Biến cố đời sống"].includes(loai) ? "Đời sống"
    : loai === "Khác" ? "Khác" : "Dịch vụ";
  const ttCua = (x) => x.tinh_trang ?? x.trang_thai ?? "";
  const dangAnhHuong = (x) => /còn ảnh hưởng/i.test(ttCua(x));
  const chuaXong = (x) => !/xử lý xong|đã qua/i.test(ttCua(x)) && !TICH_CUC.has(x.loai);
  // 20/11 (quản lý duyệt, ca Hoang Hoang): chuyện LỚN của đời học viên không có hạn — mất người thân, bệnh nặng, mổ lớn…
  // Luôn hiện ở dạng thu gọn (tối đa 2 dòng, chuyện tang trước), xếp trên phàn nàn dịch vụ. Tang: không bao giờ hết hạn;
  // chuyện lớn khác (mức cao): trong 1 năm, hoặc chưa "đã qua".
  // Chỉ những cách nói chắc chắn là tang (không dùng "đã mất"/"mất rồi": dễ nhầm với "mất bài", "mất 2 tuần").
  const TANG = /qua đời|từ trần|tạ thế|đám tang|tang lễ|đám ma|mất đột ngột|bất ngờ mất|\bmất\b (mẹ|bố|cha|chồng|vợ|con trai|con gái|ông nội|ông ngoại|bà nội|bà ngoại|người thân)/i;
  const laTang = (x) => x.loai === "Tang/mất mát" || (!TICH_CUC.has(x.loai) && TANG.test(x.tom_tat || ""));
  const laChuyenLon = (x) => {
    const nhom = nhomCua(x.loai);
    if (nhom !== "Đời sống" && nhom !== "Sức khoẻ" && !laTang(x)) return false;
    if (laTang(x)) return true;
    return x.muc_do === "cao" && ((x.cach !== null && x.cach <= 365) || !/đã qua/i.test(ttCua(x)));
  };
  function pillTT(x) {
    if (TICH_CUC.has(x.loai)) return `<span class="pill p-green">mốc đáng ghi nhận</span>`;
    // Chuyện tang không có "đã xử lý": luôn nhớ.
    if (laTang(x)) return `<span class="pill p-red">nhớ lâu dài</span>`;
    const tt = ttCua(x);
    // Chuyện đời sống không dùng nhãn của sự cố dịch vụ ("đã xử lý", "chưa rõ đã xử lý dứt điểm").
    if (nhomCua(x.loai) !== "Dịch vụ" && nhomCua(x.loai) !== "Khác") {
      const n = /xử lý xong|đã qua/i.test(tt) ? "đã qua" : /còn ảnh hưởng/i.test(tt) ? "đang ảnh hưởng" : "chưa rõ";
      return `<span class="pill ${n === "đã qua" ? "p-green" : "p-red"}">${n}</span>`;
    }
    const tot = /xử lý xong|đã qua/i.test(tt);
    const nhan = /xử lý xong/i.test(tt) ? "đã xử lý" : /đã qua/i.test(tt) ? "đã qua" : /còn ảnh hưởng/i.test(tt) ? "đang ảnh hưởng" : /đã xử lý/i.test(tt) ? "chưa rõ đã xử lý dứt điểm" : "chưa rõ";
    return `<span class="pill ${tot ? "p-green" : "p-red"}">${esc(nhan)}</span>`;
  }
  // 19/11 (cách 5): phần chat cũ đọc chọn lọc ⇒ nói rõ, không để trông như đã đọc kỹ toàn bộ.
  const chonLocHtml = (pv) => (pv?.chonLoc ? `<div class="sub" style="margin-top:3px" title="Học viên chat rất dài: Trợ lý chỉ gửi AI các đoạn có dấu hiệu (phàn nàn, tạm dừng, sức khoẻ, tin vui, tin dài…) để tiết kiệm chi phí. Chuyện chỉ nói ngầm ở phần còn lại có thể bị sót.">Phần chat cũ đọc chọn lọc: ${esc(pv.chonLoc.doc)}/${esc(pv.chonLoc.tong)} tin, quanh các đoạn có dấu hiệu.</div>` : "");
  function luuYHtml(s) {
    const d = s.data, c = d.card || {}, pv = d.phamVi;
    if (!pv) return "";
    const tat = [...(d.suCoCu || []).map((x) => ({ ...x, cauGoc: x.nguon })), ...(c.su_co || []).map((x) => ({ ...x, maNguon: x.nguon }))]
      .map((x) => ({ ...x, cach: soNgayTruoc(x.ngay) }));
    // Được xét ghim: trong 30 ngày, HOẶC còn tác động dù đã lâu — chuyện "còn ảnh hưởng", hoặc phàn nàn dịch vụ MỨC CAO
    // (kể cả đã xử lý xong: quản lý 19/11 "dù đã xử xong vẫn là cái cần lưu tâm"). Bài học Casey Khuc: không để tin vui gần đây che mất vụ phàn nàn lớn.
    const conTacDong = (x) => dangAnhHuong(x) || (nhomCua(x.loai) === "Dịch vụ" && x.muc_do === "cao");
    // 19/11 (ca Hanh Quyen Le): "quan trọng nhất" = chuyện sẽ quyết định cách thầy nhắn ở lần tới. Xếp theo BẬC rồi mới tới thời gian:
    //   bậc 0: đang ảnh hưởng (mức vừa trở lên), ví dụ đợt xả nản về bài luyện ngón 14/11;
    //   bậc 1: chưa xong (mức vừa trở lên), phàn nàn dịch vụ mức cao (kể cả đã xử lý), cột mốc lớn mức cao;
    //   bậc 2: còn lại (đã qua, nhẹ, tin vui thường).
    // Trong cùng bậc: MỚI NHẤT trước, rồi nặng trước. (Trước đây xếp "mức cao" lên đầu ⇒ ghim nhầm 12/11 thay cho đợt xả 14/11.)
    const bac = (x) => {
      const nang = (MUC[x.muc_do] ?? 1) <= 1;
      if (dangAnhHuong(x) && nang) return 0;
      if ((chuaXong(x) && nang) || (nhomCua(x.loai) === "Dịch vụ" && x.muc_do === "cao") || (TICH_CUC.has(x.loai) && x.muc_do === "cao")) return 1;
      return 2;
    };
    const gan = tat.filter((x) => (x.cach !== null && x.cach <= PIN_NGAY) || conTacDong(x))
      // Mới nhất theo GIỜ PHÚT câu gốc (lucGoc); dữ liệu cũ chưa có thì theo ngày.
      .sort((a, b) => bac(a) - bac(b) || String(b.lucGoc || ngaySo(b.ngay) * 1e4).localeCompare(String(a.lucGoc || ngaySo(a.ngay) * 1e4)) || (MUC[a.muc_do] ?? 1) - (MUC[b.muc_do] ?? 1));
    // Xa hơn 30 ngày: gần nhất trước. Nếu 30 ngày qua không có gì, mục được hiện là chuyện GẦN NHẤT CÒN CHƯA XONG và mức vừa trở lên
    // (vd vụ phàn nàn chưa rõ đã xử lý), không phải một lần bảo lưu đã qua; không có mục như vậy mới lấy mục gần nhất bất kỳ.
    const xa = tat.filter((x) => !gan.includes(x)).sort((a, b) => ngaySo(b.ngay) - ngaySo(a.ngay) || (MUC[a.muc_do] ?? 1) - (MUC[b.muc_do] ?? 1));
    if (!gan.length) {
      const i = xa.findIndex((x) => chuaXong(x) && (MUC[x.muc_do] ?? 1) <= 1);
      if (i > 0) xa.unshift(...xa.splice(i, 1));
    }
    const ds0 = [...gan, ...xa];
    // Chuyện lớn lên đầu (tối đa 2), sau đó mới tới mục ghim theo luật cũ. Tang trước, và trong các mục tang thì CŨ NHẤT trước:
    // lần đầu nhắc là chính sự việc (29/03 mẹ mất, 02/04 con trai mất); các mục sau chỉ nhắc lại ("hơn 100 ngày kể từ khi…").
    // Chuyện lớn khác: mới nhất trước.
    const lon = tat.filter(laChuyenLon).sort((a, b) => (laTang(b) - laTang(a)) || (laTang(a) ? ngaySo(a.ngay) - ngaySo(b.ngay) : ngaySo(b.ngay) - ngaySo(a.ngay))).slice(0, 2);
    const ds = [...lon, ...ds0.filter((x) => !lon.includes(x))];
    const soThuGon = Math.min(ds.length, lon.length + 1);
    const dh = d.dauHieuChuaXep || [];
    // Lượt quét CẦN LƯU Ý trên các tin gần bị lỗi ⇒ nói rõ, không để trông như "không có gì".
    if (!ds.length && !dh.length && pv.loiLuuY) return `<div class="blk b-amber" style="cursor:default"><div class="lb">CHƯA KIỂM HẾT</div>${esc(pv.loiLuuY)}</div>`;
    if (!ds.length && !dh.length) {
      return pv.daXemHet ?`<div class="note" style="padding-top:4px">Không thấy điều cần lưu ý trong toàn bộ ${esc(pv.tongTin)} tin (từ ${esc(pv.tuNgay)}).${chonLocHtml(pv)}</div>`
        : `<div class="blk b-amber" style="cursor:default"><div class="lb">CHƯA KIỂM HẾT</div>${pv.dangDocCu ? `Trợ lý đang đọc phần chat cũ trước ${esc(pv.chiTietTu)} (chạy nền, học viên chat dài có thể mất vài phút). Bấm ↻ sau ít phút để xem đủ.` : `Trợ lý chưa xem chat trước ${esc(pv.chiTietTu)}, nên chưa biết học viên có chuyện gì cần lưu ý hay không.`}${pv.loi ? `<div class="sb" style="margin-top:3px">${esc(pv.loi)}</div>` : ""}</div>`;
    }
    const hien = s.scAll ? ds : ds.slice(0, soThuGon);
    const dong = hien.map((x, i) => {
      const mo = s.open["sc" + i];
      const khi = x.cach === null ? "" : x.cach <= 0 ? " · hôm nay" : ` · ${x.cach} ngày trước`;
      const nhom = nhomCua(x.loai);
      const cn = x.capNhat ? ` <span class="sub" title="Trạng thái cũ: ${esc(x.capNhat.truoc || "chưa rõ")}">· cập nhật ${esc(String(x.capNhat.luc || "").split(" ")[0].replace(/\/\d{4}$/, ""))}</span>` : "";
      return `<div class="sc" data-sc="${i}" title="${esc(x.loai)} · bấm để xem đầy đủ và câu gốc"><span class="tag-n tag-${nhom === "Cột mốc" ? "ok" : nhom === "Dịch vụ" ? "dv" : "ds"}">${esc(nhom)}</span> <span class="sub">${esc(String(x.ngay).replace(/\/\d{4}$/, ""))}${esc(khi)}</span>: <span${x.muc_do === "cao" && !TICH_CUC.has(x.loai) ? ' style="font-weight:600"' : ""}>${esc(mo ? x.tom_tat : gon(x.tom_tat))}</span>
      ${pillTT(x)}${cn}${yeu(x)}${mo && x.goi_y ? `<div class="sb" style="margin-top:3px;color:#633806"><b>Nên:</b> ${esc(x.goi_y)}</div>` : ""}
      ${mo ? (x.cauGoc ? quotesObj(x.cauGoc) : quotes(s, x.maNguon)) : ""}${mo && x.capNhat?.nguon?.length ? `<div class="sub" style="margin-top:4px">Căn cứ cập nhật trạng thái:</div>${quotesObj(x.capNhat.nguon)}` : ""}</div>`;
    }).join("");
    const conLai = ds.length - soThuGon + (dh.length ? 1 : 0);
    const soGan = gan.filter((x) => !ds.slice(0, soThuGon).includes(x)).length;
    const them = conLai > 0 ? `<button type="button" class="ic" id="scAll" style="padding:0;min-height:20px">${s.scAll ? "Thu gọn" : `Xem thêm ${conLai} mục${soGan ? ` (${soGan} trong 30 ngày qua)` : ""}`}</button>` : "";
    const dhHtml = dh.length && s.scAll ? `<div class="sc" data-sc="dh"><span class="sub">Câu học viên có thể cần lưu ý, Trợ lý chưa xếp loại:</span> ${dh.map((x) => `${esc(x.ngay)} (${x.so} câu)`).join(", ")}
      ${s.open.scdh ? quotesObj(dh.flatMap((x) => x.mau)) : ""}</div>` : "";
    const ghiChuKhung = !gan.length && ds.length ? ` · 30 ngày qua không có chuyện mới` : "";
    // 20/11: chưa đọc đủ chat cũ ⇒ dòng VÀNG rõ ràng ở đầu khối (trước đây chỉ là chữ nhỏ trên tiêu đề, khối trông như đã kiểm đủ).
    const ln = pv.loiNen;
    const canhBao = !pv.daXemHet
      ? `<div style="background:#FAEEDA;color:#633806;border-radius:6px;padding:5px 7px;margin:2px 0 6px;font-weight:600">⚠ Chưa đọc đủ chat cũ trước ${esc(pv.chiTietTu)}: có thể còn chuyện quan trọng chưa hiện ở đây.${pv.dangDocCu ? " Trợ lý đang đọc (chạy nền), bấm ↻ sau ít phút." : ""}${ln ? `<div style="font-weight:400;margin-top:2px">Lần đọc gần nhất bị lỗi: ${esc(ln.loi)}${ln.thuLaiLuc ? ` Sẽ tự thử lại lúc ${esc(new Date(ln.thuLaiLuc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }))}.` : ""}</div>` : ""}</div>`
      : pv.banCu ? `<div class="sub" style="margin:0 0 4px">Chat cũ (đến ${esc(pv.banCu.denNgay)}) đang dùng bản tóm trước đây; Trợ lý ${pv.dangDocCu ? "đang đọc lại bản mới" : ln ? `đọc lại bản mới chưa được (${esc(ln.loi)})` : "sẽ đọc lại bản mới"}.</div>` : "";
    // Mục được ghim là cột mốc tích cực ⇒ khối màu xanh trung tính, tránh cảm giác "đỏ = chuyện xấu".
    const mauKhoi = ds.length && TICH_CUC.has(ds[0].loai) ? "b-green" : "b-red";
    return `<div class="blk ${mauKhoi}" style="cursor:default"><div class="lb">CẦN LƯU Ý${esc(ghiChuKhung)}</div>${canhBao}${dong}${dhHtml}${them}${pv.loiLuuY ? `<div class="sb" style="color:#854F0B;margin-top:3px">${esc(pv.loiLuuY)}</div>` : ""}${chonLocHtml(pv)}</div>`;
  }

  // P1: vị trí bài trong giáo trình. Một dòng ngắn; chi tiết (bản sách, trang PDF) khi rê chuột; ✎ để thầy chọn tay.
  let dsGiaoTrinh = null;
  // P1 (19/11): tiêu đề ĐANG TẬP ghép từ danh mục theo mẫu quản lý duyệt: "BÀI HỌC 11: BT LUYỆN QUÃNG 8 (Trang 27)",
  // dưới là thẻ (Grade 1) (Chương 2). Không dùng dấu "+": nhiều bài cùng bài học thì nối bằng dấu phẩy, khác bài học thì mỗi bài học một dòng.
  // Chưa tra được ⇒ giữ tên bài AI đọc từ chat + ghi "chưa xác định". Chi tiết (bản sách, trang PDF) khi rê chuột; ✎ để thầy chọn tay.
  const trangHien = (t) => (t ? ` (Trang ${t[0] === t[1] ? t[0] : t[0] + "–" + t[1]})` : "");
  function dangTapHtml(s, tenBai, sub) {
    const v = s.data?.viTri;
    const nut = `<button type="button" class="ic vt-ed" id="vtEdit" title="Sửa vị trí giáo trình" aria-label="Sửa vị trí giáo trình">✎</button>`;
    const kq = v && !v.ngoai ? v.ketQua : [];
    const ro = kq.filter((k) => k.trangThai === "ro" || k.trangThai === "bai_hoc");
    const nhieu = kq.filter((k) => k.trangThai === "nhieu");
    let html;
    if (ro.length) {
      const nhom = new Map();
      for (const k of ro) { const key = k.baiHoc ?? "_" + (k.ma || k.ten); if (!nhom.has(key)) nhom.set(key, []); nhom.get(key).push(k); }
      html = [...nhom.values()].map((g) => {
        const ten = g.map((k) => (k.trangThai === "bai_hoc" ? k.tenBaiHoc : k.ten).toUpperCase() + trangHien(k.trang)).join(", ");
        return `<div class="ttl" title="${esc(g.map((k) => k.chiTiet).join("\n"))}">${g[0].baiHoc ? `BÀI HỌC ${g[0].baiHoc}: ` : ""}${esc(ten)}</div>`;
      }).join("");
    } else html = tenBai ? `<div class="ttl">${esc(tenBai)}</div>` : `<span class="sb">Chat không ghi rõ tên bài</span>`;
    if (sub) html += `<div class="sb">${esc(sub)}</div>`;
    if (!v) return html;
    const the = [...new Set(ro.flatMap((k) => [k.grade ? `Grade ${k.grade}` : null,
      k.chuong ? `Chương ${k.chuong}` : k.loai === "tong_hop" ? "Luyện tập tổng hợp" : k.loai === "de_thi" ? "Đề thi" : null]).filter(Boolean))];
    const phan = the.map((t) => `<span class="tag">${esc(t)}</span>`);
    if (ro.some((k) => k.tuThay) || v.ngoai) phan.push(`<span class="vt-me">thầy chọn</span>`);
    if (v.ngoai) phan.unshift(`<span>Ngoài giáo trình ${esc(v.tenBan.replace(/ tái bản.*/, ""))}</span>`);
    for (const k of nhieu) phan.push(`<span title="${esc(k.lua.map((x) => x.viTri + " · " + x.ten).join("\n"))}">${ro.length || nhieu.length > 1 ? esc(k.ten) + ": " : ""}${k.lua.length} vị trí có thể · bấm ✎ chọn</span>`);
    if (!ro.length && !nhieu.length && !v.ngoai) phan.push(`<span class="vt-mo">Vị trí giáo trình: chưa xác định</span>`);
    html += `<div class="vt">${phan.join("")}${nut}</div>`;
    if (s.vtOpen) {
      const goiY = nhieu.flatMap((k) => k.lua);
      const nhomDs = dsGiaoTrinh?.nhom || [];
      html += `<div class="vt-ed" style="margin-top:4px"><select id="vtSel" aria-label="Chọn bài trong giáo trình">
        <option value="">${dsGiaoTrinh ? `Chọn bài trong ${esc(dsGiaoTrinh.tenBan)}…` : "Đang tải danh mục…"}</option>
        ${goiY.length ? `<optgroup label="Gợi ý từ tên bài">${goiY.map((x) => `<option value="${esc(x.ma)}">${esc(x.viTri)} · ${esc(x.ten)}</option>`).join("")}</optgroup>` : ""}
        ${nhomDs.map((g) => `<optgroup label="${esc(g.nhan)}">${g.muc.map((x) => `<option value="${esc(x.ma)}">${esc(x.nhan)}</option>`).join("")}</optgroup>`).join("")}
        <optgroup label="Khác"><option value="ngoai">Không thuộc giáo trình này</option>${v.tuThay ? `<option value="bo">Bỏ lựa chọn của thầy (để Trợ lý tự nhận)</option>` : ""}</optgroup>
      </select>${s.vtLoi ? `<div class="err">${esc(s.vtLoi)}</div>` : ""}</div>`;
    }
    return html;
  }

  // 19/11: CHẾ ĐỘ HIỆU CHUẨN CHEMISTRY — chỉ hiện trên máy quản lý (máy chủ trả hieuChuan = null ở máy khác).
  // Gán MÙ: không hiện màu AI (Trợ lý chưa chấm Chemistry). Nhãn chỉ để đo độ khớp của AI về sau, không đổi gì trên thẻ.
  const MAU_HC = { xanh: "🟢 Xanh", vang: "🟡 Vàng", do: "🔴 Đỏ", chua_ro: "⚪ Chưa đủ căn cứ" };
  const gioNgay = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${gio(iso)} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`; };
  function hieuChuanHtml(s) {
    const h = s.data?.hieuChuan ?? s.hcRieng; if (!h) return "";
    const n = h.nhan;
    const theoMau = Object.entries(h.theoMau || {}).map(([k, v]) => `${MAU_HC[k]}: ${v}`).join(" · ");
    const dangSua = !n || s.hcSua;
    return `<div class="hc"><div class="lb" title="${esc(theoMau)}">${h.blind ? `BLIND TEST ${esc(h.blind)} · gán theo cảm nhận, Claude đã khoá dự đoán` : "HIỆU CHUẨN CHEMISTRY · chỉ máy quản lý"} · đã gán ${esc(h.daGan)}/${esc(h.mucTieu)}</div>
      ${dangSua ? `<div class="seg hc-seg">${Object.entries(MAU_HC).map(([k, v]) => `<button type="button" data-hc="${k}" aria-pressed="${n?.mau === k}">${v}</button>`).join("")}</div>
        <input id="hcLyDo" style="margin-top:5px" placeholder="Lý do ngắn (không bắt buộc), bấm màu để lưu" value="${esc(s.hcLyDo ?? n?.lyDo ?? "")}">
        ${s.hcLoi ? `<div class="err">${esc(s.hcLoi)}</div>` : ""}`
      : `<div class="sb">Ông đã gán <b>${esc(MAU_HC[n.mau])}</b> lúc ${esc(gioNgay(n.luc))}${n.lyDo ? ` · ${esc(n.lyDo)}` : ""} <button type="button" class="ic" id="hcSua" style="min-height:20px">Gán lại</button></div>`}
      <div class="sub" style="margin-top:4px">Gán theo cảm nhận của ông (Framework Chemistry v0.3). Trợ lý chưa chấm màu, nên ông không bị dẫn dắt.</div></div>`;
  }

  function bindHC(s) {
    if (!s) return;
    const hcSua = $("#hcSua"); if (hcSua) hcSua.onclick = () => { s.hcSua = true; render(); };
    const hcLyDo = $("#hcLyDo"); if (hcLyDo) hcLyDo.oninput = () => { s.hcLyDo = hcLyDo.value; };
    root.querySelectorAll("[data-hc]").forEach((b) => b.onclick = async () => {
      const id = convId, mau = b.dataset.hc, lyDo = $("#hcLyDo")?.value ?? "";
      const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/chemistry`, "POST", { mau, lyDo });
      if (r.loi) s.hcLoi = r.loi; else { s.hcRieng = r.hieuChuan; if (s.data) s.data.hieuChuan = r.hieuChuan; s.hcSua = false; s.hcLoi = ""; s.hcLyDo = undefined; }
      if (id === convId) render();
    });
  }

  function render() {
    const p = $("#p");
    const s = convId ? store.get(convId) : null;
    const tab = s?.tab || "ctx";
    const head = `<div class="hd"><b>Trợ lý</b>${s?.data ? `<div class="tabs" role="tablist"><button role="tab" data-tab="ctx" aria-selected="${tab === "ctx"}">Bối cảnh</button><button role="tab" data-tab="viet" aria-selected="${tab === "viet"}">Soạn trả lời</button></div>` : `<span style="flex:1"></span>`}
      ${s?.data ? `<button class="ic" id="reread" title="Đọc lại toàn bộ chat" aria-label="Đọc lại">↻</button>` : ""}
      ${docked ? `<button class="ic" id="orders" title="${hideOrders ? "Hiện" : "Ẩn"} khu Đơn hàng của Pancake">${hideOrders ? "Đơn hàng" : "Ẩn đơn"}</button>` : `<button class="ic" id="close" title="Thu gọn" aria-label="Thu gọn">✕</button>`}</div>`;
    if (!convId) { p.innerHTML = head + `<p class="note">Bấm vào một hội thoại học viên để Trợ lý đọc lịch sử.</p>`; return bindHead(); }
    if (s?.loading && !s.data) { p.innerHTML = head + `<p class="note">Đang đọc lịch sử chat và tóm tắt… <b id="dem">0 giây</b><br>Thường mất 10–20 giây. Học viên có lịch sử rất dài thì lần đầu lâu hơn.</p>` + hieuChuanHtml(s); bindHead(); return bindHC(s); }
    if (s?.loi && !s.data) { p.innerHTML = head + `<p class="note err">${esc(s.loi)}</p><p class="note"><button id="retry">Thử lại</button></p>` + hieuChuanHtml(s); bindHead(); bindHC(s); $("#retry").onclick = () => load(convId, false); return; }
    if (!s?.data) { p.innerHTML = head; return bindHead(); }

    const d = s.data, c = d.card || {}; s.form ??= initForm(s); s.open ??= {};
    const f = s.form, dt = c.dang_tap || {}, lt = c.lan_truoc, cl = c.can_luu_y;
    const q = (k, codes) => (s.open[k] ? quotes(s, codes) : "");
    const tenBai = dt.bai ? String(dt.bai).split(/:\s*/)[0] : "";

    // Trạng thái: 1 dòng ngắn; chi tiết (tin cuối, phạm vi, model) khi rê chuột.
    const chiTiet = [d.tinCuoi ? `Tin cuối ${d.tinCuoi.t} (${d.tinCuoi.vai === "gv" ? "thầy" : "học viên"})` : "", `Đọc ${d.soTin} tin${d.tuNgay ? `, từ ${String(d.tuNgay).split(" ")[0]}` : ""}`, d.ai ? `AI: ${d.ai.model}` : ""].filter(Boolean).join(" · ");
    // 19/11: báo PHẠM VI THẬT đã đọc (thẻ cũ chưa có phamVi thì giữ cách báo cũ). Chưa xem hết ⇒ chữ màu cam, không để trông như "sạch".
    const pv = d.phamVi;
    const stText = s.loading ? (s.kiem ? "Đang kiểm tin mới…" : "Đang đọc lại…")
      : pv ? `${pv.daXemHet ? `Đã xem toàn bộ ${pv.tongTin} tin (từ ${pv.tuNgay})` : `Chưa xem tin trước ${pv.chiTietTu}`} · ${gio(d.luc)}${d.tinMoiNhe ? ` · +${d.tinMoiNhe} tin ngắn, chưa cần đọc lại` : ""}`
      : `${d.soTin < 240 ? "Đã đọc đủ chat" : `Đã đọc ${d.soTin} tin gần nhất`} · ${gio(d.luc)}`;
    const lechModel = d.ai?.modelThat && !String(d.ai.modelThat).replace(/^.*\//, "").startsWith(String(d.ai.model).replace(/^.*\//, ""));
    const st = `<div class="st" title="${esc(chiTiet + (pv ? ` · AI xem chi tiết ${pv.soChiTiet} tin từ ${pv.chiTietTu}${pv.coTomCu ? ", phần trước đó qua bản tóm sự cố" : ""}` : ""))}"><span class="dot${s.loading ? " busy" : ""}"${pv && !pv.daXemHet ? ' style="background:#EF9F27"' : ""}></span><span${pv && !pv.daXemHet && !s.loading ? ' style="color:#854F0B;font-weight:600"' : ""}>${esc(stText)}</span>
      <select id="task" title="Loại phiên này (Trợ lý đoán, thầy đổi được)">${TASKS.map((t) => `<option value="${esc(t)}" ${t === f.tacVu ? "selected" : ""}>Phiên này: ${esc(t)}</option>`).join("")}</select></div>
      ${lechModel ? `<div class="st" style="color:#854F0B">Nơi bán AI báo đã chạy ${esc(d.ai.modelThat)} (yêu cầu ${esc(d.ai.model)})</div>` : ""}
      ${s.loi ? `<div class="st err">${esc(s.loi)}</div>` : ""}`;

    let body = "";
    if (tab === "ctx") {
      if (c.phien_moi?.tac_vu === "Chưa có yêu cầu mới") body += `<div class="note" style="padding-bottom:0">${esc(c.phien_moi.ly_do)}</div>`;
      body += `<div class="who" data-k="xh" title="Bấm để xem câu gốc">Gọi: <b>${esc(c.xung_ho?.cap || "chưa rõ")}</b> · ${esc(c.xung_ho?.tep || "chưa rõ")}${q("xh", c.xung_ho?.nguon)}</div>`;
      const viec = c.phien_moi?.viec || [];
      if (viec.length) body += `<div class="who" data-k="pm" title="Bấm để xem câu gốc">Cần làm: ${viec.map((x) => `<b>${esc(TEN_VIEC[x.luong] || TEN_VIEC[x.nhom] || x.nhom)}</b>${x.tom_tat ? ` <span class="sub">(${esc(x.tom_tat)})</span>` : ""}`).join(" · ")}
        ${(c.phien_moi.ghi_chu_luat || []).length ? `<div class="sub" style="margin-top:2px" title="${esc(c.phien_moi.ghi_chu_luat.join("\n"))}">Đã áp luật Quy cách: ${esc(c.phien_moi.ghi_chu_luat.map((s) => s.split(":")[0]).join(", "))}</div>` : ""}${q("pm", viec.flatMap((x) => x.nguon || []))}</div>`;
      body += luuYHtml(s);
      if (!d.phamVi && cl && !cl.da_qua) body += `<div class="blk b-amber" data-k="cl"><div class="lb">CẦN LƯU Ý</div>${esc(cl.noi_dung)}${yeu(cl)}${cl.goi_y ? `<div class="sb" style="margin-top:3px"><b>Nên:</b> ${esc(cl.goi_y)}</div>` : ""}${q("cl", cl.nguon)}</div>`;
      {
        const sub = dt.bai ? String(dt.bai).split(/:\s*/).slice(1).join(": ") : "";
        const lau = Number(dt.so_ngay) >= 21 || Number(dt.so_phien) >= 4;
        body += `<div class="blk b-blue" data-k="dt"><div class="lb">ĐANG TẬP</div>${dangTapHtml(s, tenBai, sub)}
          ${dt.bai && dt.bat_dau ? `<div style="margin-top:5px"><span class="pill ${lau ? "p-amber" : "p-blue"}" style="margin-left:0">${esc(dt.so_ngay)} ngày · ${esc(dt.so_phien)} lần sửa</span> <span class="sb">từ ${esc(dt.bat_dau)}</span></div>` : ""}${yeu(dt)}${q("dt", dt.nguon)}</div>`;
      }
      body += lt ? `<div class="blk b-gray" data-k="lt"><div class="lb">LẦN TRƯỚC${lt.ngay ? " · " + esc(lt.ngay) : ""}</div>${esc(lt.giao)}${lt.khen ? `<div class="khen">Khen: ${esc(lt.khen)}</div>` : ""}${yeu(lt)}${q("lt", lt.nguon)}</div>`
        : `<div class="blk b-gray" style="cursor:default"><div class="lb">LẦN TRƯỚC</div><span class="sub">Chưa có lần sửa trước</span></div>`;
      if ((c.loi_cu || []).length) body += `<div class="blk b-red" data-k="lc"><div class="lb">LỖI CŨ</div>${c.loi_cu.map((e) => `<div>${esc(e.ten)}<span class="pill ${/xác nhận hết/.test(e.trang_thai || "") ? "p-green" : "p-red"}">${esc(e.trang_thai)}</span>${yeu(e)}</div>`).join("")}${q("lc", c.loi_cu.flatMap((e) => e.nguon || []))}</div>`;
      if (c.canh_bao_lap) body += `<div class="blk b-red" style="cursor:default"><div class="lb">CÂN NHẮC BÁO CASE KHÓ</div>${esc(c.canh_bao_lap)}</div>`;
      if (!d.phamVi && cl && cl.da_qua) body += `<div class="note" data-k="cl" style="cursor:pointer;padding-top:0">Chuyện đã qua: ${esc(cl.noi_dung)}${q("cl", cl.nguon)}</div>`;
      if (/Sửa bài/.test(f.tacVu)) body += `<div class="go"><button class="pri" data-tab="viet">Soạn trả lời →</button></div>`;
      const pron = String(c.xung_ho?.cap || "").split(/[ –-]/)[0] || "học viên";
      body += `<hr><div class="ask" style="margin-top:8px"><form id="askf"><input id="askq" placeholder="Hỏi về ${esc(pron)} này…" value="${esc(s.ask?.q || "")}"><button>Hỏi</button></form>
        <div class="chips">${["Đã bảo lưu mấy lần?", "Lỗi lặp nhiều nhất là gì?", "Lần đầu gặp lỗi này khi nào?"].map((x) => `<button type="button" data-q="${esc(x)}">${esc(x)}</button>`).join("")}</div>
        ${s.ask?.loading ? `<div class="ans sub">Đang tìm trong lịch sử…</div>` : s.ask?.r ? `<div class="ans">${esc(s.ask.r.traLoi || s.ask.r.loi)}${s.ask.r.nguon && Object.keys(s.ask.r.nguon).length ? `<div class="q">${Object.values(s.ask.r.nguon).map((m) => `<div><span class="sub">${esc(m.t)} · ${m.vai === "gv" ? "Thầy" : "HV"}:</span> ${esc(m.text)}</div>`).join("")}</div>` : ""}</div>` : ""}</div>`;
      body += hieuChuanHtml(s);
    } else {
      body += `<div class="ctxline">${esc(tenBai || "Chưa rõ tên bài")}${(c.loi_cu || []).length ? ` · lỗi cũ: ${esc(c.loi_cu.map((e) => e.ten).join(", "))}` : ""}</div>`;
      if (!/Sửa bài/.test(f.tacVu)) body += `<p class="note">Bản thử nghiệm mới hỗ trợ soạn cho phiên có Sửa bài. Đổi “Phiên này” ở trên nếu Trợ lý đoán sai.</p>`;
      else {
        const extraKind = /Tâm sự/.test(f.tacVu) ? "Tâm sự" : /Giải đáp/.test(f.tacVu) ? "Giải đáp / Xử lý" : "";
        // 02/12: máy quản lý bật vietBanC ⇒ chọn bản A / C / C+. Bản C: một ô Ghi chú GV gõ nhanh thay cho Khen / Lỗi mới / Cần tập.
        const dsBan = dsBanHien(s);
        if (!dsBan.includes(f.ban)) f.ban = dsBan[0]; // bản đang chọn không còn hiện ⇒ về bản duy nhất
        const laC = f.ban !== "A";
        // 02/12 (DL-039): bản Sổ thuốc tự đặt dòng Hẹn vào bước 6 của khung; các bản khác giữ chỗ cũ.
        const henRow = `<div class="f"><span class="k">${f.ban === "S" || f.ban === "T" ? "Ngày hẹn" : "Hẹn"}</span><div class="seg days" id="days">${[1, 2, 3, 4, 5].map(ngay).map((x) => `<button type="button" aria-pressed="${f.hen === x.n}" data-n="${x.n}">${x.label}<small>${x.wd} ${x.dm}</small></button>`).join("")}</div></div>`;
        body += `<div class="form">
          ${dsBan.length > 1 ? `<div class="f"><span class="k">Bản thử</span><div class="seg" id="ban">${dsBan.map((b) => `<button type="button" aria-pressed="${f.ban === b}" data-ban="${esc(b)}" title="${s.outs?.[b]?.bubbles ? "Đã có nháp của bản này" : ""}">${esc(TEN_BAN[b] || b)}${s.outs?.[b]?.bubbles ? " ✓" : ""}</button>`).join("")}</div></div>`
            : dsBan[0] === "T" ? `<div class="seg" id="ban"><button type="button" aria-pressed="true" data-ban="T">${esc(TEN_BAN.T)}</button></div>` : ""}
          ${f.ban === "S" ? formS(s, henRow) : f.ban === "T" ? formT(s, henRow) : `<div class="f"><span class="k">Bài này</span><div class="seg" id="flow">${["Chưa đạt", "Đạt, còn lưu ý", "Qua bài"].map((x, i) => `<button type="button" aria-pressed="${f.flow === i}" data-i="${i}">${x}</button>`).join("")}</div></div>`}
          ${f.ban === "S" || f.ban === "T" ? "" : laC ? `<div class="f" style="align-items:start"><label class="k" for="ghiChuGV" style="padding-top:5px">Ghi chú GV</label><textarea id="ghiChuGV" rows="5" placeholder="Gõ nhanh như ghi nháp: lỗi gì, ở đâu, cách tập, giao gì tiếp. VD: ô 5-8 tay trái chạy nhịp, đếm to ra; tập chậm từng tay rồi ghép; đạt thì qua 8 ô tiếp">${esc(f.ghiChuGV)}</textarea></div>` : `
          ${f.loiCu.length ? `<div class="f" style="align-items:start"><span class="k" style="padding-top:1px">Lỗi cũ</span><div style="display:grid;gap:7px">${f.loiCu.map((e, i) => `<div><div class="ten">${esc(e.ten)}</div><div class="seg">${["Vẫn còn", "Đã hết", "Khác"].map((o) => `<button type="button" class="${o === "Vẫn còn" ? "red" : ""}" data-old="${i}" data-v="${o}" aria-pressed="${e.trangThai === o}">${o}</button>`).join("")}</div></div>`).join("")}</div></div>` : ""}
          <div class="f"><label class="k" for="khen">Khen</label><input id="khen" value="${esc(f.khen)}" placeholder="Điểm tốt hôm nay"></div>
          <div class="f"><label class="k" for="loiMoi">Lỗi mới</label><input id="loiMoi" value="${esc(f.loiMoi)}" placeholder="Nếu có"></div>
          <div class="f"><label class="k" for="canTap">Cần tập</label><input id="canTap" value="${esc(f.canTap)}" placeholder="Học viên cần tập gì tiếp"></div>
          ${extraKind ? `<div class="f"><label class="k" for="extra">${extraKind}</label><input id="extra" value="${esc(f.extra)}" placeholder="Ý chính thầy muốn nói"></div>` : ""}`}
          ${f.ban === "S" || f.ban === "T" ? "" : henRow}
          ${laC ? `<div class="f"><span class="k"></span><label class="sub" style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="khongDua" ${f.khongDua ? "checked" : ""} style="width:auto;height:auto;margin:0"> Không đùa lượt này</label></div>`
            : `<div class="f"><label class="k" for="ghiChu">Ghi chú</label><input id="ghiChu" value="${esc(f.ghiChu)}" placeholder="Muốn dặn AI thêm gì không"></div>`}
          <div class="err" id="ferr">${esc(s.ferr || "")}</div>
          <button class="${s.out?.bubbles ? "" : "pri"}" style="width:100%;min-height:32px" id="gen" ${s.gen ? "disabled" : ""}>${s.gen ? "Đang viết…" : s.out?.bubbles ? "Viết lại" : "Viết câu trả lời"}</button></div>`;
      }
      if (s.out?.loi) body += `<p class="note err">${esc(s.out.loi)}</p>`;
      else if (s.out?.canCapNhat) body += `<div class="blk b-amber" style="cursor:default">${s.out.soTinHv == null ? `Có ${s.out.soTinMoi === "nhiều" ? "nhiều" : esc(s.out.soTinMoi)} tin mới sau khi Trợ lý đọc` : `Học viên vừa nhắn thêm ${esc(s.out.soTinHv)} tin sau khi Trợ lý đọc${s.out.soTinMoi > s.out.soTinHv ? ` (cả hội thoại có ${esc(s.out.soTinMoi)} tin mới)` : ""}`}. Trợ lý chưa viết để tránh trả lời thiếu ý.
        ${(s.out.tinHv || []).length ? `<div class="sub" style="margin-top:4px">${s.out.tinHv.map((m) => `<div>${m.t ? `<b>${esc(String(m.t).split(" ").pop())}</b> ` : ""}${esc(m.x)}</div>`).join("")}</div>` : ""}
        <div class="acts" style="margin-top:6px"><button class="pri" style="width:auto" id="capNhat">Cập nhật rồi viết</button></div></div>`;
      else if (s.out?.bubbles) body += `<div class="out">${dsBanHien(s).length > 1 ? `<div class="sub" style="margin-bottom:4px">Nháp bản ${esc(TEN_BAN[s.out.ban] || s.out.ban || "A")}${s.out.caMau?.length ? ` · ca mẫu ${esc(s.out.caMau.join(", "))}` : ""}</div>` : ""}${s.out.noiDung ? `<details class="sub" style="margin-bottom:6px"><summary style="cursor:pointer">${s.out.cauThat ? "Nguồn từng câu (câu thật của thầy nào, phiên nào)" : s.out.ban === "T" ? "Tủ thuốc đã gửi cho AI" : "Nội dung thầy đã chọn (gửi cho AI)"}</summary><div style="white-space:pre-wrap;margin-top:4px">${esc(s.out.noiDung)}</div></details>` : ""}${s.out.ban === "T" && s.out.giong?.ten ? `<div class="sub" style="margin-bottom:6px">Giọng lượt này: <b>${esc(s.out.giong.ten)}</b> · ${esc(s.out.giong.nguon || "")}${s.out.giong.viSao ? ` (${esc(s.out.giong.viSao)})` : ""}. Chưa hợp thì bấm mức khác ở hàng Giọng rồi viết lại.</div>` : ""}${s.out.ban === "T" && s.out.chao?.ten ? `<div class="sub" style="margin-bottom:6px">Câu chào bám theo: <b>${esc(s.out.chao.ten)}</b>${s.out.chao.canCu ? ` · “${esc(s.out.chao.canCu)}”${s.out.chao.khop ? "" : " (tool không tìm thấy đoạn này trong tin nhắn gửi kèm)"}` : ""}${s.out.chao.lyDo ? `<br>Tool dò lượt này: ${s.out.chao.kemKhac ? "<b>khác bình thường</b>" : "bình thường"} (${esc(s.out.chao.lyDo)})` : ""}</div>` : ""}${s.out.thieu?.length ? `<div class="blk b-amber" style="cursor:default;margin-bottom:6px">Kho chưa có câu thật cho: ${esc(s.out.thieu.join("; "))}. Thầy tự gõ thêm nếu cần.</div>` : ""}${s.out.ban === "T" && s.out.loiChinh?.tuDua ? `<div class="sub" style="margin-bottom:6px">Lỗi chính: <b>${esc(s.out.loiChinh.ten)}</b> · tool đưa lỗi về tay lên trước. Muốn lỗi khác làm lỗi chính thì bấm “Đặt làm lỗi chính” ở lỗi đó rồi viết lại.</div>` : ""}${s.out.ban === "T" && s.out.clipGallery?.length ? `<div class="sub" style="margin-bottom:6px">Clip Gallery gửi kèm: ${s.out.clipGallery.map((g) => `<b>${esc(g.nhan)}</b> (bong bóng ${g.o + 1}${g.tuThem ? ", tool tự thêm link vì AI không đặt chỗ" : ""})`).join(" · ")}. Link do tool chèn; thầy bấm thử link trước khi gửi.</div>` : ""}${s.out.ban === "T" && s.out.ke?.length ? `<details class="sub ke" open><summary style="cursor:pointer"><b>Đơn AI kê</b> · AI không xem clip, thầy soát lại</summary>${s.out.ke.map((k) => `<div><b>${esc(k.ten)}</b><br>Nguyên nhân: ${esc(k.nguyen_nhan || "(không ghi)")}<br>Cách tập: ${esc((k.cach_tap || []).join(" · ") || "(không ghi)")}<br>Liều: ${esc(k.lieu || "(không ghi)")}</div>`).join("")}
          ${dsBanHien(s).includes("S") ? `<div class="acts" style="margin-top:6px"><button type="button" id="sangS" title="Mở Sổ thuốc với đúng các dòng AI đã chọn để thầy chỉnh tay">Chỉnh tay trong Sổ thuốc</button></div>` : ""}</details>` : ""}${s.out.bubbles.map((b, i) => { const p = s.out.buoc?.[i], nhan = p && p !== s.out.buoc?.[i - 1] ? TEN_BUOC[p] : ""; // nhãn bước chỉ để thầy soát thứ tự, KHÔNG chèn vào ô chat
          return `${nhan ? `<div class="bt">${esc(nhan)}</div>` : ""}<div class="bub"><div contenteditable="true" data-b="${i}">${esc(b)}</div><button data-ins="${i}" title="Chèn riêng bong bóng này">Chèn</button></div>`; }).join("")}
        <div class="chk" id="chk">${chkHtml(kt(s))}</div>
        <div class="acts"><button class="pri" style="width:auto" id="insAll">Chèn tất cả vào ô chat</button></div>
        <span class="sub" id="insMsg"></span></div>`;
    }
    p.innerHTML = head + st + body;
    bindHead(); bind(s);
  }

  function bindHead() {
    const o = $("#orders"); if (o) o.onclick = () => { hideOrders = !hideOrders; place(); render(); };
    const cl = $("#close"); if (cl) cl.onclick = () => { floatOpen = false; place(); };
    const rr = $("#reread"); if (rr) rr.onclick = () => load(convId, true);
  }

  function readForm(s) {
    const f = s.form; const v = (id) => $("#" + id)?.value ?? f[id];
    f.khen = v("khen"); f.loiMoi = v("loiMoi"); f.canTap = v("canTap"); f.extra = v("extra"); f.ghiChu = v("ghiChu"); f.ghiChuGV = v("ghiChuGV") ?? "";
    const kd = $("#khongDua"); if (kd) f.khongDua = kd.checked;
    // 02/12: phương án Sổ thuốc — ô vị trí từng lỗi, ô gửi lại, bài mới.
    root.querySelectorAll("[data-vt]").forEach((el) => { const x = (f.sLoi || []).find((y) => y.ma === el.dataset.vt); if (x) x.viTri = el.value; });
    f.guiLaiO = v("guiLaiO") ?? ""; f.baiMoi = v("baiMoi") ?? "";
    root.querySelectorAll("[data-cg]").forEach((el) => { (f.clipGhi ??= [])[+el.dataset.cg] = el.value; }); // 03/12 (DL-049): ghi nhận từng clip
  }

  // ===== 02/12 · PHƯƠNG ÁN SỔ THUỐC (ban "S"): 3 kết quả, tool gợi ý các dòng thầy thường kê, GV bấm chọn =====
  let soThuoc = null, soThuocDang = false;
  const KQ_S = { con_loi: "Còn lỗi", dat_luu_y: "Đạt, lưu ý", qua_bai: "Qua bài" };
  const FLOW_S = { con_loi: 0, dat_luu_y: 1, qua_bai: 2 };
  const chuanTi = (x) => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // Bảng chỗ khó do CODE tra (giống timBai ở server/so-thuoc.mjs); không khớp thì không gợi ý gì.
  // Giống timBaiTrong ở server/so-thuoc.mjs: khớp tên và tên khác; trùng nhiều bài ⇒ null (trungNhieu=true thì trả true khi bị trùng).
  const timBaiTi = (ten, trungNhieu = false) => {
    const k = chuanTi(ten); if (k.length < 3 || !soThuoc) return null;
    const tenCua = (b) => [b.ten, ...(b.ten_khac || [])].map(chuanTi);
    const dung = soThuoc.bai.filter((b) => tenCua(b).includes(k));
    const ds = dung.length ? dung : soThuoc.bai.filter((b) => tenCua(b).some((t) => t.length >= 4 && (t.includes(k) || k.includes(t))));
    if (trungNhieu) return ds.length > 1;
    return ds.length === 1 ? ds[0] : null;
  };
  function napSoThuoc() {
    if (soThuoc || soThuocDang) return; soThuocDang = true;
    api("/api/so-thuoc").then((r) => { soThuocDang = false; if (!r.loi) soThuoc = r; else { const s = store.get(convId); if (s) s.ferr = r.loi; } render(); });
  }
  // 02/12 (anh Dũng duyệt kiểu A, DL-039): khung xếp đúng 6 bước Chào → Khen → Chê → Lý do phải tập → Sửa → Hẹn.
  // Nhiều lỗi: chê hết → lý do → sửa, nên mỗi lỗi đã chọn hiện ở cả 3 mục Chê / Lý do / Sửa.
  // NHOM_BUOC giống NHOM_THEO_BUOC, NHOM_KQ giống NHOM_THEO_KQ ở server/so-thuoc.mjs.
  const NHOM_BUOC = { che: ["nguyen_nhan", "tran_an"], ly_do: ["vi_sao"], sua: ["song_song", "cach_tap", "lieu"] };
  const NHOM_KQ = { con_loi: ["nguyen_nhan", "vi_sao", "cach_tap", "lieu", "tran_an"], dat_luu_y: ["song_song", "vi_sao", "cach_tap", "lieu", "tran_an"], qua_bai: [] };
  function formS(s, henRow = "") {
    const f = s.form, st = soThuoc;
    if (!st) { napSoThuoc(); return `<p class="sub" style="margin:0">Đang tải sổ thuốc…</p>`; }
    // DL-040: rê chuột lên một dòng ⇒ thấy LỜI THẦY (câu nguyên văn của Thầy Minh / Tuấn Vinh / thầy Dũng mà AI sẽ bám theo) và mã ca nguồn.
    const tip = (nguon, lt) => esc([...(lt || []).map((x) => `Thầy nói: “${x.q}” (${x.n})`), nguon?.length ? "Nguồn: " + nguon.join(", ") : ""].filter(Boolean).join("\n"));
    const ck = (attr, val, on, text, nguon, lt) => `<label class="ck" title="${tip(nguon, lt)}"><input type="checkbox" ${attr}="${esc(val)}" ${on ? "checked" : ""}><span>${esc(text)}</span></label>`;
    const buoc = (n, ten, phu = "") => `<div class="buoc"><b>${n}</b>${esc(ten)}${phu ? `<span>${esc(phu)}</span>` : ""}</div>`;
    let h = `<div class="f"><span class="k">Kết quả</span><div class="seg" id="kq">${Object.entries(KQ_S).map(([k, t]) => `<button type="button" aria-pressed="${f.kq === k}" data-kq="${k}">${t}</button>`).join("")}</div></div>`;
    if (!f.kq) return h + `<p class="sub" style="margin:0">Chọn kết quả để tool gợi ý các dòng thầy thường kê, xếp theo 6 bước: Chào → Khen → Chê → Lý do phải tập → Sửa → Hẹn.</p>`;
    const laLoi = f.kq === "con_loi", coLoi = f.kq !== "qua_bai";
    const so = (i) => (laLoi ? i + 1 + "." : String.fromCharCode(97 + i) + ")");
    const ds = coLoi ? f.sLoi.map((x, i) => ({ x, i, l: st.dsLoi.find((y) => y.ma === x.ma) })).filter((y) => y.l) : [];
    // các nhóm dòng của một lỗi thuộc một bước (chỉ nhóm được hiện ở kết quả đang chọn)
    const nhomCua = (y, b) => NHOM_BUOC[b].filter((g) => NHOM_KQ[f.kq].includes(g) && (y.l[g] || []).length)
      .map((g) => `<div class="gr"><div class="gk">${esc(st.nhom[g])}</div>${y.l[g].map((d, j) => ck("data-l", `${y.l.ma}|${g}.${j}`, y.x.chon.includes(`${g}.${j}`), d.t, d.n, d.lt)).join("")}</div>`).join("");
    const khoi = (b) => ds.map((y) => { const n = nhomCua(y, b); return n ? `<div class="loiblk"><b>${so(y.i)} ${esc(y.l.ten)}</b>${n}</div>` : ""; }).join("");

    // 1 · CHÀO
    h += buoc(1, "Chào", "đáp điều học viên vừa nói") + `<div class="gr">${st.dap_hv.map((d) => ck("data-dap", d.ma, f.dapHv.includes(d.ma), d.t, d.n, d.lt)).join("")}</div>`;
    // 2 · KHEN
    h += buoc(2, "Khen") + `<div class="gr"><input id="khen" value="${esc(f.khen)}" placeholder="Điểm tốt thầy thấy trong clip">${st.khen.map((d) => ck("data-khen", d.ma, f.khenChon.includes(d.ma), d.t, d.n, d.lt)).join("")}</div>`;
    if (coLoi) {
      // 3 · CHÊ: chọn lỗi, vị trí, nguyên nhân, trấn an
      h += buoc(3, laLoi ? "Chê" : "Chê nhẹ", laLoi ? "chọn lỗi nặng nhất trước" : "các lưu ý thành a, b, c… theo thứ tự chọn")
        + `<div class="chips2">${st.dsLoi.map((l) => `<button type="button" data-loi="${esc(l.ma)}" aria-pressed="${f.sLoi.some((x) => x.ma === l.ma)}">${esc(l.ten)}</button>`).join("")}</div>`;
      h += ds.map((y) => `<div class="loiblk"><b>${so(y.i)} ${esc(y.l.ten)}</b>
          <input data-vt="${esc(y.l.ma)}" value="${esc(y.x.viTri || "")}" placeholder="Cụ thể: ô nào, tay nào, bị sao (vd cổ tay trái thấp, ô 9–12)">${nhomCua(y, "che")}</div>`).join("");
      const chuaChon = `<p class="sub" style="margin:0">Chọn ${laLoi ? "lỗi" : "lưu ý"} ở bước 3 trước. Rê chuột lên một dòng để xem ca nguồn.</p>`;
      // 4 · LÝ DO PHẢI TẬP
      h += buoc(4, "Lý do phải tập", "vì sao phải sửa") + (ds.length ? khoi("ly_do") : chuaChon);
      // 5 · SỬA
      h += buoc(5, "Sửa", laLoi ? "cách tập, liều và điều kiện đi tiếp" : "sửa song song, không bắt quay lại") + (ds.length ? khoi("sua") : chuaChon);
      if (f.kq === "dat_luu_y") h += `<div class="gr"><div class="gk">Cho đi tiếp</div>${st.dat_luu_y.map((d, j) => (d.buoc === "hen" ? "" : ck("data-dly", j, f.datLuuY.includes(String(j)), d.t, d.n, d.lt))).join("")}</div>`;
    } else h += `<p class="sub" style="margin:0">Qua bài: không có bước Chê, Lý do phải tập, Sửa.</p>`;
    // 6 · HẸN: gửi lại gì (còn lỗi) hoặc giao phần tiếp (đạt, qua bài), rồi ngày hẹn
    h += buoc(6, "Hẹn", laLoi ? "lần sau gửi gì, ngày nào" : "giao phần tiếp, ngày nào");
    if (laLoi) {
      h += `<div class="f" style="align-items:start"><span class="k" style="padding-top:3px">Gửi lại</span><div class="gr">${st.gui_lai.map((g) => `<label class="ck" title="${tip(g.n, g.lt)}"><input type="radio" name="guiLai" data-gl="${esc(g.ma)}" ${f.guiLai === g.ma ? "checked" : ""}><span>${esc(g.t)}</span></label>`).join("")}
        <input id="guiLaiO" value="${esc(f.guiLaiO)}" placeholder="Ô cần gửi lại, vd ô 9–12"></div></div>`;
    } else {
      h += `<div class="f"><span class="k">Giao tiếp</span><div class="seg" id="giao">${st.giao.map((g) => `<button type="button" data-giao="${esc(g.ma)}" aria-pressed="${f.giao === g.ma}">${esc(g.t.replace(" nhịp tiếp theo", "").replace(" tiếp theo", ""))}</button>`).join("")}</div></div>
        <div class="f"><label class="k" for="baiMoi">Bài mới</label><input id="baiMoi" list="dsBaiS" value="${esc(f.baiMoi)}" placeholder="Để trống nếu đi tiếp bài đang tập"><datalist id="dsBaiS">${st.bai.map((b) => `<option value="${esc(b.ten)}">`).join("")}</datalist></div>`;
      const bai = timBaiTi(f.baiMoi);
      // 02/12: vị trí trong giáo trình + chia đoạn của sách + lưu ý quản lý (không gửi AI) do code tra.
      if (bai) h += `<div class="f" style="align-items:start"><span class="k">Chỗ khó</span><div class="gr">
          <div class="sub">${esc([bai.vi_tri, bai.kiem === "sach" ? "đã đối chiếu sách" : "chưa đối chiếu sheet"].filter(Boolean).join(" · "))}${bai.chia_doan ? `<br>Sách chia đoạn: ${esc(bai.chia_doan)}` : ""}</div>
          ${bai.luu_y_ql ? `<div class="sub" style="color:#854F0B">⚠ ${esc(bai.luu_y_ql)}</div>` : ""}
          ${bai.kho.map((d, j) => ck("data-kho", j, f.khoChon.includes(String(j)), d.t, d.n, d.lt)).join("")}</div></div>`;
      else if (String(f.baiMoi || "").trim()) h += `<p class="sub" style="margin:0">${timBaiTi(f.baiMoi, true) ? "Tên này trùng nhiều bài (vd Passacaglia, Cánh rừng buồn): chọn đúng bài trong danh sách gợi ý." : "Bài này chưa có trong bảng chỗ khó nên tool không gợi ý chỗ khó."}</p>`;
      h += `<div class="f" style="align-items:start"><span class="k">Cách tập</span><div class="gr">${st.quy_tac_bai_moi.map((d, j) => ck("data-qt", j, f.quyTac.includes(String(j)), d.t, d.n, d.lt)).join("")}</div></div>`;
      const glHen = f.kq === "dat_luu_y" ? st.dat_luu_y.map((d, j) => (d.buoc === "hen" ? ck("data-dly", j, f.datLuuY.includes(String(j)), d.t, d.n, d.lt) : "")).join("") : "";
      if (glHen) h += `<div class="f" style="align-items:start"><span class="k" style="padding-top:3px">Gửi lại</span><div class="gr">${glHen}</div></div>`;
    }
    h += henRow;
    h += `<div class="f" style="align-items:start"><label class="k" for="ghiChu" style="padding-top:5px">Ghi thêm</label><textarea id="ghiChu" rows="2" placeholder="Điều sổ chưa có mà thầy muốn nói (không bắt buộc)">${esc(f.ghiChu)}</textarea></div>`;
    return h;
  }
  // ===== 02/12 · BẢN 1 CHẠM (ban "T", DL-041): thầy chỉ cho BỆNH (bấm lỗi + ghi vị trí), AI tự kê từ tủ thuốc rồi viết =====
  // Tool đọc phiên sửa gần nhất trong thẻ (lần trước giao gì, khen gì, lỗi đang theo dõi; thẻ đã gồm ghi chú ghim của GV trước)
  // rồi bày sẵn vài PHƯƠNG ÁN để thầy bấm một cái. AI không xem clip nên lỗi cũ còn hay hết vẫn phải do thầy bấm.
  // Đoán loại lỗi (chip) từ tên lỗi cũ, để phương án "lỗi cũ còn" bấm sẵn đúng lỗi. Không khớp thì không bấm sẵn.
  const DOAN_LOI = [["chay_nhip", /chay nhip|nhanh dan|di nhanh|bi voi|vao som/], ["toc_do_lech", /toc do khong deu|toc do lech|cham lai|cham hon doan/], ["khung", /khung|vap|ngat quang|troi chay|ngap ngung/],
    ["truong_do", /truong do|dau lang|dau noi|thieu phach|du phach|ngan du|ngan chua/], ["gay_ngon", /gay ngon|gay khop|dep ngon|bep ngon/], ["co_tay", /co tay/], ["chia_ngon", /chia ngon|ngon mua|dinh ngon|venh ngon|dinh phim/],
    ["gong_tay", /gong|cung tay/], ["nhay_xa", /nhay xa|chuyen tay|chuyen vi tri|nhay quang/], ["ghep_tay", /ghep 2 tay|ghep hai tay|rap 2 tay|rap hai tay|ghep tay|rap tay/], ["chum_not", /chum not|quang 8|hop am|rai/],
    ["tiet_tau_moi", /moc don|moc ba|6 8|cham doi|tiet tau/], ["ky_thuat", /staccato|legato|sac thai|ky hieu|manh nhe/], ["pedal", /pedal/], ["goc_quay", /goc quay|tu the ngoi|camera/],
    ["sai_not", /sai not|nham not|dau hoa|thang|giang|sai quang|thieu o/]];
  const doanLoi = (ten) => (/#/.test(String(ten)) ? "sai_not" : (DOAN_LOI.find(([, re]) => re.test(chuanTi(ten))) || [null])[0]);
  // Vị trí (ô, dòng) nhắc tới ở phiên trước và bài đang tập, để thầy bấm thay vì gõ.
  const goiYViTri = (c) => [...new Set((([c?.dang_tap?.bai, c?.lan_truoc?.giao, ...(c?.loi_cu || []).map((e) => e.ten)].join(" ")).match(/ô\s?\d+(?:\s?[-–]\s?\d+)?|dòng\s?\d+/gi) || []).map((x) => x.replace(/\s+/g, " ").toLowerCase()))].slice(0, 6);
  const phuongAnT = (f) => ((f.loiCu || []).length
    ? [{ k: "het_qua", t: "Lỗi cũ hết, đạt phần đã giao", kq: "qua_bai", lc: "het" }, { k: "het_luu_y", t: "Lỗi cũ hết, còn lưu ý nhỏ", kq: "dat_luu_y", lc: "het" },
      { k: "con", t: "Lỗi cũ vẫn còn, tập lại", kq: "con_loi", lc: "con", them: true }, { k: "het_moi", t: "Lỗi cũ hết, có lỗi mới", kq: "con_loi", lc: "het" }]
    : [{ k: "dat", t: "Đạt phần đã giao, đi tiếp", kq: "qua_bai" }, { k: "luu_y", t: "Đạt, còn vài lưu ý", kq: "dat_luu_y" }, { k: "chua", t: "Chưa đạt, có lỗi", kq: "con_loi" }]);
  // 03/12 (anh Dũng duyệt, DL-049): bản sao LOI_TAY và xepLoi ở server/so-thuoc.mjs (máy chủ mới là nơi quyết thứ tự gửi cho AI).
  const LOI_TAY = ["gay_ngon", "co_tay", "chia_ngon", "gong_tay"];
  function xepLoiTi(ds, loiChinh = "") {
    const a = [...(ds || [])];
    if (a.length < 2) return { ds: a, tuDua: false };
    const dua = (i) => { const [x] = a.splice(i, 1); a.unshift(x); };
    const iGV = a.findIndex((x) => x.ma === loiChinh);
    if (loiChinh && iGV >= 0) { dua(iGV); return { ds: a, tuDua: false }; }
    const iTay = a.findIndex((x) => LOI_TAY.includes(x.ma));
    if (iTay > 0 && !LOI_TAY.includes(a[0].ma)) { dua(iTay); return { ds: a, tuDua: true }; }
    return { ds: a, tuDua: false };
  }
  // Clip Gallery (bảng do máy chủ tra, gửi kèm /api/so-thuoc): theo lỗi thầy bấm, hoặc theo bài (clip của bài cụ thể chỉ gợi ý khi đúng bài).
  const galTheoLoi = (ma) => (soThuoc?.gallery || []).filter((g) => !(g.bai || []).length && (g.loi || []).includes(ma));
  const galTheoBai = (dsTen) => { const ten = dsTen.map(chuanTi).filter(Boolean); return (soThuoc?.gallery || []).filter((g) => (g.bai || []).some((b) => { const k = chuanTi(b); return k && ten.some((t) => t.includes(k)); })); };
  const nutClip = (g) => { const f = store.get(convId)?.form; return `<button type="button" data-clip="${esc(g.id)}" title="${esc([g.van_de, g.khi].filter(Boolean).join(" · "))}" aria-pressed="${(f?.clipGallery || []).includes(g.id)}">Clip: ${esc(g.nhan)}</button>`; };
  function formT(s, henRow = "") {
    const f = s.form, st = soThuoc, c = s.data.card || {};
    if (!st) { napSoThuoc(); return `<p class="sub" style="margin:0">Đang tải sổ thuốc…</p>`; }
    const lt = c.lan_truoc, lc = f.loiCu || [];
    // Từ lần trước: tool tự lấy trong thẻ bối cảnh
    let h = `<div class="ltbox"><div class="lb">TỪ LẦN TRƯỚC${lt?.ngay ? " · " + esc(lt.ngay) : ""}</div>
      ${lt ? `<div>Giao: ${esc(lt.giao || "(không rõ)")}${lt.khen ? ` · Khen: ${esc(lt.khen)}` : ""}</div>` : `<div class="sub">Chưa thấy phiên sửa nào trước đó.</div>`}
      ${lc.map((e, i) => `<div class="lcrow"><span class="ten" style="margin:0">Lỗi cũ: ${esc(e.ten)}</span><span class="seg">${[["con", "Còn"], ["het", "Hết"]].map(([v, t]) => `<button type="button" class="${v === "con" ? "red" : ""}" data-lc="${i}" data-v="${v}" aria-pressed="${f.tLoiCu?.[i] === v}">${t}</button>`).join("")}</span></div>`).join("")}
      ${lc.length ? `<div class="sub">Lỗi cũ còn hay hết phải do thầy bấm, không bấm thì tool không nhắc.</div>` : ""}</div>
      <div class="gk">Phương án nhanh (bấm một cái, tool điền sẵn)</div>
      <div class="pa">${phuongAnT(f).map((p) => `<button type="button" data-pa="${p.k}" aria-pressed="${f.pa === p.k && f.kq === p.kq}">${esc(p.t)}</button>`).join("")}</div>
      <div class="f"><span class="k">Kết quả</span><div class="seg" id="kq">${Object.entries(KQ_S).map(([k, t]) => `<button type="button" aria-pressed="${f.kq === k}" data-kq="${k}">${t}</button>`).join("")}</div></div>`;
    if (!f.kq) return h + `<p class="sub" style="margin:0">Chọn phương án hoặc kết quả, bấm lỗi và ghi vị trí. Tool chọn câu thật của các thầy theo đúng điều thầy bấm.</p>`;
    if (f.kq !== "qua_bai") {
      const laLoi = f.kq === "con_loi", gy = goiYViTri(c);
      h += `<div class="gk">${laLoi ? "Lỗi thầy thấy trong clip (lỗi nặng nhất bấm trước)" : "Lưu ý thầy thấy trong clip"}</div>
        <div class="chips2">${st.dsLoi.map((l) => `<button type="button" data-loi="${esc(l.ma)}" aria-pressed="${f.sLoi.some((x) => x.ma === l.ma)}">${esc(l.ten)}</button>`).join("")}</div>`;
      // 03/12 (DL-049): Còn lỗi, từ 2 lỗi ⇒ lỗi về tay (kỹ thuật gốc) lên làm lỗi chính; thầy bấm "Đặt làm lỗi chính" để đổi.
      if (f.loiChinh && !f.sLoi.some((x) => x.ma === f.loiChinh)) f.loiChinh = "";
      const xep = laLoi ? xepLoiTi(f.sLoi, f.loiChinh) : { ds: f.sLoi, tuDua: false }, nhieuLoi = laLoi && xep.ds.length >= 2;
      if (xep.tuDua) h += `<div class="sub">Tool đưa lỗi về tay lên làm lỗi chính (kỹ thuật gốc sửa trước). Muốn lỗi khác làm lỗi chính thì bấm “Đặt làm lỗi chính” ở lỗi đó.</div>`;
      h += xep.ds.map((x, i) => { const l = st.dsLoi.find((y) => y.ma === x.ma); if (!l) return "";
        const cg = galTheoLoi(x.ma);
        return `<div class="loiblk"><div style="display:flex;gap:6px;align-items:center;justify-content:space-between"><b>${laLoi ? i + 1 + "." : String.fromCharCode(97 + i) + ")"} ${esc(l.ten)}</b>${nhieuLoi ? (i === 0 ? `<span class="pill p-green" style="margin:0">Lỗi chính</span>` : `<button type="button" data-chinh="${esc(l.ma)}" style="font-size:11px;min-height:22px;padding:0 6px">Đặt làm lỗi chính</button>`) : ""}</div>
          <input data-vt="${esc(l.ma)}" value="${esc(x.viTri || "")}" placeholder="Ở đâu, bị sao (vd ô 9–12, chỗ chuyển tay trái)">
          ${gy.length ? `<div class="chips2">${gy.map((v) => `<button type="button" data-gvt="${esc(v)}" data-ma="${esc(l.ma)}">${esc(v)}</button>`).join("")}</div>` : ""}
          ${cg.length ? `<div class="sub">Clip Gallery cho lỗi này (bấm để gửi kèm, cả lượt tối đa 2 clip):</div><div class="chips2">${cg.map(nutClip).join("")}</div>` : ""}</div>`; }).join("");
    } else h += `<p class="sub" style="margin:0">Qua bài: khen theo điểm tốt thầy bấm, giao phần mới, kèm một câu về bài đó nếu kho có.</p>`;
    // 03/12 (DL-049): clip Gallery theo BÀI đang tập / bài mới (vd Passacaglia, Sonatina); link do máy chủ chèn, AI không gõ link.
    const cgBai = galTheoBai([c.dang_tap?.bai, f.baiMoi]);
    if (cgBai.length) h += `<div class="gk">Clip Gallery theo bài (bấm để gửi kèm, cả lượt tối đa 2 clip)</div><div class="chips2">${cgBai.map(nutClip).join("")}</div>`;
    { const duoc = new Set([...cgBai, ...(f.kq !== "qua_bai" ? f.sLoi.flatMap((x) => galTheoLoi(x.ma)) : [])].map((g) => g.id)); f.clipGallery = (f.clipGallery || []).filter((id) => duoc.has(id)); }
    // 03/12 (DL-049): học viên gửi từ 2 clip một lượt ⇒ mỗi clip một ô ghi nhận nhanh; ô bỏ trống thì không nói riêng clip đó.
    const nClip = Math.min(6, Number(s.data.luotClip) || 0);
    if (nClip >= 2) { f.clipGhi = Array.from({ length: nClip }, (_, i) => (f.clipGhi || [])[i] || "");
      h += `<div class="gk">Học viên gửi ${nClip} clip lượt này · ghi nhận từng clip (ô bỏ trống thì không nói riêng clip đó)</div>
        ${f.clipGhi.map((g, i) => `<div class="f"><label class="k" for="cg${i}">Clip ${i + 1}</label><input id="cg${i}" data-cg="${i}" value="${esc(g)}" placeholder="vd ổn, đều nhịp / còn khựng ô 5"></div>`).join("")}`;
    } else f.clipGhi = [];
    // 02/12 (DL-048): điểm tốt thầy thấy trong clip — bấm nút cho nhanh; không bấm, không gõ thì AI không khen chung chung
    h += `<div class="gk">Điểm tốt thầy thấy trong clip (bấm tối đa 4; không bấm thì không khen)</div>
      <div class="chips2">${(st.diemTot || []).map((d) => `<button type="button" data-dt="${esc(d.ma)}" title="${esc(d.t)}" aria-pressed="${(f.khenChon || []).includes(d.ma)}">${esc(d.nhan)}</button>`).join("")}</div>
      <div class="f"><label class="k" for="khen">Khen thêm</label><input id="khen" value="${esc(f.khen)}" placeholder="Điểm tốt khác, ghi cụ thể (không bắt buộc)"></div>`;
    if (f.kq !== "con_loi") h += `<div class="f"><span class="k">Giao tiếp</span><div class="seg" id="giao">${st.giao.map((g) => `<button type="button" data-giao="${esc(g.ma)}" aria-pressed="${f.giao === g.ma}">${esc(g.t.replace(" nhịp tiếp theo", "").replace(" tiếp theo", ""))}</button>`).join("")}</div></div>
        <div class="f"><label class="k" for="baiMoi">Bài mới</label><input id="baiMoi" list="dsBaiS" value="${esc(f.baiMoi)}" placeholder="Để trống nếu đi tiếp bài đang tập"><datalist id="dsBaiS">${st.bai.map((b) => `<option value="${esc(b.ten)}">`).join("")}</datalist></div>`;
    h += henRow;
    h += `<div class="f"><span class="k">Giọng</span><div class="seg" id="giong">${GIONG_T.map(([v, t]) => `<button type="button" data-giong="${v}" aria-pressed="${(f.giong || "") === v}"${v ? "" : ' title="Tool tự chọn theo mức thân của học viên; thầy bấm mức khác nếu thấy chưa hợp"'}>${t}</button>`).join("")}</div></div>`;
    h += `<div class="f" style="align-items:start"><label class="k" for="ghiChu" style="padding-top:5px">Ghi thêm</label><textarea id="ghiChu" rows="2" placeholder="Gõ đúng câu muốn gửi học viên, tool đưa nguyên văn vào nháp">${esc(f.ghiChu)}</textarea></div>`;
    return h;
  }
  function bindT(s) {
    root.querySelectorAll("[data-giong]").forEach((b) => b.onclick = () => { readForm(s); s.form.giong = b.dataset.giong; render(); });
    // 03/12 (DL-049): thầy tự đặt lỗi chính; tick / bỏ tick clip Gallery (tối đa 2 clip một lượt)
    root.querySelectorAll("[data-chinh]").forEach((b) => b.onclick = () => { readForm(s); s.form.loiChinh = b.dataset.chinh; render(); });
    root.querySelectorAll("[data-clip]").forEach((b) => b.onclick = () => { readForm(s); const ds = (s.form.clipGallery ??= []), id = b.dataset.clip, i = ds.indexOf(id);
      if (i >= 0) ds.splice(i, 1); else if (ds.length < 2) ds.push(id); render(); });
    root.querySelectorAll("[data-dt]").forEach((b) => b.onclick = () => { readForm(s); const f = s.form, ma = b.dataset.dt, ds = (f.khenChon ??= []), i = ds.indexOf(ma);
      if (i >= 0) ds.splice(i, 1); else if (ds.length < 4) ds.push(ma); render(); });
    root.querySelectorAll("[data-lc]").forEach((b) => b.onclick = () => { readForm(s); const f = s.form, i = b.dataset.lc; f.tLoiCu ??= {}; if (f.tLoiCu[i] === b.dataset.v) delete f.tLoiCu[i]; else f.tLoiCu[i] = b.dataset.v; f.pa = null; render(); });
    root.querySelectorAll("[data-pa]").forEach((b) => b.onclick = () => {
      readForm(s); const f = s.form, p = phuongAnT(f).find((x) => x.k === b.dataset.pa); if (!p) return;
      f.kq = p.kq; f.pa = p.k; f.tLoiCu = {}; if (p.lc) (f.loiCu || []).forEach((e, i) => { f.tLoiCu[i] = p.lc; });
      // "lỗi cũ còn" ⇒ bấm sẵn chip của lỗi cũ (nếu đoán được loại), vị trí lấy luôn chữ của lỗi cũ; thầy sửa được.
      if (p.them) for (const e of f.loiCu || []) { const ma = doanLoi(e.ten); if (ma && !f.sLoi.some((x) => x.ma === ma)) f.sLoi.push({ ma, viTri: e.ten, chon: [] }); }
      if (!f.hen) f.hen = 3; // bấm phương án thì hẹn sẵn 3 ngày (thầy đổi được ngay ở hàng Ngày hẹn)
      s.ferr = ""; render();
    });
    root.querySelectorAll("[data-gvt]").forEach((b) => b.onclick = () => { readForm(s); const x = s.form.sLoi.find((y) => y.ma === b.dataset.ma), v = b.dataset.gvt; if (!x) return;
      const cu = String(x.viTri || "").trim(); if (!cu.toLowerCase().includes(v)) x.viTri = cu ? `${cu}, ${v}` : v; render(); });
    // Mở sang Sổ thuốc với đúng các dòng AI đã chọn, để thầy chỉnh tay rồi viết lại.
    const sang = $("#sangS"); if (sang) sang.onclick = () => {
      readForm(s); const f = s.form, c = s.out?.chon || {};
      for (const x of f.sLoi) if (c.sLoi?.[x.ma]) x.chon = c.sLoi[x.ma].slice();
      if (c.dapHv?.length) f.dapHv = c.dapHv.slice(); if (c.guiLai) f.guiLai = c.guiLai;
      if (c.quyTac?.length) f.quyTac = c.quyTac.slice(); if (c.datLuuY?.length) f.datLuuY = c.datLuuY.slice(); if (c.khoChon?.length) f.khoChon = c.khoChon.slice();
      f.ban = "S"; s.out = (s.outs ??= {}).S || null; s.ferr = ""; s.xacNhan = false; render();
    };
  }
  function bindS(s) {
    const tog = (arr, val, on) => { const i = arr.indexOf(val); if (on && i < 0) arr.push(val); if (!on && i >= 0) arr.splice(i, 1); };
    root.querySelectorAll("#kq button").forEach((b) => b.onclick = () => { readForm(s); s.form.kq = b.dataset.kq; s.ferr = ""; render(); });
    root.querySelectorAll("[data-loi]").forEach((b) => b.onclick = () => {
      readForm(s); const f = s.form, ma = b.dataset.loi, i = f.sLoi.findIndex((x) => x.ma === ma);
      if (i >= 0) { f.sLoi.splice(i, 1); if (f.loiChinh === ma) f.loiChinh = ""; }
      else { // chọn sẵn 1 dòng "vì sao" + 1 dòng liều (hoặc cách nói sửa song song); thầy bỏ được
        const l = soThuoc.dsLoi.find((y) => y.ma === ma);
        const san = (f.kq === "con_loi" ? ["vi_sao.0", "lieu.0"] : ["song_song.0", "vi_sao.0"]).filter((id) => { const [g, j] = id.split("."); return l?.[g]?.[+j]; });
        f.sLoi.push({ ma, viTri: "", chon: san });
      }
      s.ferr = ""; render();
    });
    root.querySelectorAll("[data-l]").forEach((c) => c.onchange = () => { const [ma, id] = c.dataset.l.split("|"); const x = s.form.sLoi.find((y) => y.ma === ma); if (x) tog(x.chon, id, c.checked); });
    for (const [attr, key] of [["data-kho", "khoChon"], ["data-qt", "quyTac"], ["data-dly", "datLuuY"], ["data-khen", "khenChon"], ["data-dap", "dapHv"]])
      root.querySelectorAll(`[${attr}]`).forEach((c) => c.onchange = () => tog(s.form[key], c.getAttribute(attr), c.checked));
    root.querySelectorAll("[data-gl]").forEach((c) => c.onchange = () => { if (c.checked) s.form.guiLai = c.dataset.gl; });
    root.querySelectorAll("#giao button").forEach((b) => b.onclick = () => { readForm(s); s.form.giao = s.form.giao === b.dataset.giao ? "" : b.dataset.giao; s.ferr = ""; render(); });
    const bm = $("#baiMoi"); if (bm) bm.onchange = () => { readForm(s); s.form.khoChon = []; render(); };
  }

  function chen(text) {
    const ta = document.querySelector(SEL.oSoanTin);
    if (!ta) return "Không thấy ô soạn tin trên trang";
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(ta, ta.value ? ta.value + "\n" + text : text);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.focus();
    return "Đã chèn vào ô chat. Đọc lại rồi tự bấm gửi.";
  }

  function bind(s) {
    root.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { readForm(s); s.tab = b.dataset.tab; render(); });
    root.querySelectorAll("[data-k]").forEach((el) => el.onclick = (e) => { if (e.target.closest(".q, .vt-ed")) return; const k = el.dataset.k; s.open[k] = !s.open[k]; render(); });
    root.querySelectorAll("[data-sc]").forEach((el) => el.onclick = (e) => { if (e.target.closest(".q")) return; const k = "sc" + el.dataset.sc; s.open[k] = !s.open[k]; render(); });
    const scAll = $("#scAll"); if (scAll) scAll.onclick = () => { s.scAll = !s.scAll; render(); };
    bindHC(s);
    const vtEdit = $("#vtEdit");
    if (vtEdit) vtEdit.onclick = async () => {
      s.vtOpen = !s.vtOpen; s.vtLoi = ""; render();
      if (s.vtOpen && !dsGiaoTrinh) { const r = await api("/api/giao-trinh"); if (!r.loi) dsGiaoTrinh = r; else s.vtLoi = r.loi; render(); }
    };
    const vtSel = $("#vtSel");
    if (vtSel) vtSel.onchange = async () => {
      if (!vtSel.value) return;
      const id = convId, ma = vtSel.value === "bo" ? null : vtSel.value;
      const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/vi-tri`, "POST", { ma });
      if (r.loi) { s.vtLoi = r.loi; } else { s.data.viTri = r.viTri; s.vtOpen = false; s.vtLoi = ""; }
      if (id === convId) render();
    };
    const task = $("#task"); if (task) task.onchange = () => { readForm(s); s.form.tacVu = task.value; render(); };
    root.querySelectorAll("#flow button").forEach((b) => b.onclick = () => { readForm(s); s.form.flow = +b.dataset.i; s.ferr = ""; render(); });
    // 02/12: đổi bản ⇒ giữ nguyên ghi chú đã gõ, hiện lại nháp gần nhất của bản đó (để so các bản trên cùng một ghi chú).
    root.querySelectorAll("#ban button").forEach((b) => b.onclick = () => { readForm(s); s.form.ban = b.dataset.ban; s.out = (s.outs ??= {})[s.form.ban] || null; s.ferr = ""; s.xacNhan = false; render(); });
    root.querySelectorAll("[data-old]").forEach((b) => b.onclick = () => { readForm(s); s.form.loiCu[+b.dataset.old].trangThai = b.dataset.v; render(); });
    if (s.form?.ban === "S" || s.form?.ban === "T") bindS(s);
    bindT(s);
    root.querySelectorAll("#days button").forEach((b) => b.onclick = () => { readForm(s); s.form.hen = +b.dataset.n; s.ferr = ""; render(); });
    const askf = $("#askf");
    const doAsk = async (q) => {
      if (!q.trim()) return; s.ask = { q, loading: true }; render();
      const r = await api(`/api/hoi-thoai/${encodeURIComponent(convId)}/hoi`, "POST", { cauHoi: q });
      s.ask = { q, r }; render();
    };
    if (askf) askf.onsubmit = (e) => { e.preventDefault(); doAsk($("#askq").value); };
    root.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => doAsk(b.dataset.q));
    const doGen = async () => {
      readForm(s); const f = s.form;
      if (f.ban === "T") { // 02/12: bản 1 chạm — chỉ cần kết quả + lỗi (hoặc ghi thêm) + phần giao
        if (!f.kq) { s.ferr = "Chọn một phương án hoặc “Kết quả” trước nhé."; return render(); }
        if (f.kq !== "qua_bai" && !f.sLoi.length && !String(f.ghiChu || "").trim()) { s.ferr = f.kq === "con_loi" ? "Bấm ít nhất một lỗi nhé." : "Bấm ít nhất một lưu ý nhé."; return render(); }
        if (f.kq !== "con_loi" && !f.giao && !String(f.baiMoi || "").trim()) { s.ferr = "Chọn phần giao tiếp nhé."; return render(); }
        f.flow = FLOW_S[f.kq];
      } else if (f.ban === "S") { // 02/12: phương án Sổ thuốc
        if (!f.kq) { s.ferr = "Chọn “Kết quả” trước nhé."; return render(); }
        if (f.kq !== "qua_bai" && !f.sLoi.length && !String(f.ghiChu || "").trim()) { s.ferr = f.kq === "con_loi" ? "Chọn ít nhất một lỗi nhé." : "Chọn ít nhất một lưu ý nhé."; return render(); }
        if (f.kq !== "con_loi" && !f.giao && !String(f.baiMoi || "").trim()) { s.ferr = "Chọn phần giao tiếp nhé."; return render(); }
        f.flow = FLOW_S[f.kq];
      } else {
        if (f.flow === null) { s.ferr = "Chọn “Bài này” trước nhé."; return render(); }
        if (f.ban && f.ban !== "A") { if (!String(f.ghiChuGV || "").trim()) { s.ferr = "Gõ “Ghi chú GV” trước nhé."; return render(); } }
        else if (f.flow !== 2 && !f.canTap.trim()) { s.ferr = "Điền ô “Cần tập” trước nhé."; return render(); }
      }
      if (!f.hen) { s.ferr = "Chọn ngày hẹn nhé."; return render(); }
      s.ferr = ""; s.gen = true; render();
      const id = convId, ban = f.ban || "A";
      const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/viet`, "POST", { form: f });
      s.gen = false; s.out = r.loi ? { loi: r.loi } : { ...r, hen: f.hen, ban: r.ban || ban, ghiChuGV: ban === "S" || ban === "T" ? r.noiDung || "" : f.ghiChuGV };
      (s.outs ??= {})[ban] = s.out; if (id === convId) render();
    };
    const gen = $("#gen"); if (gen) gen.onclick = doGen;
    // v0.2: học viên nhắn thêm ⇒ đọc lại thẻ, GIỮ những gì thầy đã điền (trừ Lỗi cũ và Phiên này, lấy theo thẻ mới), rồi viết.
    const cn = $("#capNhat");
    if (cn) cn.onclick = async () => {
      readForm(s); const cu = { ...s.form }; const id = convId;
      s.out = null; await load(id, false);
      if (!s.data || s.loi) return;
      s.form = { ...initForm(s), flow: cu.flow, khen: cu.khen, loiMoi: cu.loiMoi, canTap: cu.canTap, extra: cu.extra, ghiChu: cu.ghiChu, hen: cu.hen, ban: cu.ban, ghiChuGV: cu.ghiChuGV, khongDua: cu.khongDua,
        kq: cu.kq, giong: cu.giong, sLoi: cu.sLoi, guiLai: cu.guiLai, guiLaiO: cu.guiLaiO, giao: cu.giao, baiMoi: cu.baiMoi, khoChon: cu.khoChon, quyTac: cu.quyTac, datLuuY: cu.datLuuY, khenChon: cu.khenChon, dapHv: cu.dapHv, loiChinh: cu.loiChinh, clipGhi: cu.clipGhi, clipGallery: cu.clipGallery };
      s.tab = "viet";
      if (id !== convId) return;
      render();
      if (/Sửa bài/.test(s.form.tacVu)) doGen();
    };
    // v0.2: thầy sửa nháp ⇒ chạy lại kiểm hình thức ngay (không vẽ lại cả khung để không mất con trỏ).
    const rechk = () => { const el = $("#chk"); if (el) el.innerHTML = chkHtml(kt(s)); s.xacNhan = false; const m = $("#insMsg"); if (m) m.textContent = ""; };
    root.querySelectorAll("[data-b]").forEach((el) => el.oninput = () => { s.out.bubbles[+el.dataset.b] = el.innerText; rechk(); });
    // v0.2: còn mục ✗ ⇒ bấm chèn lần 1 chỉ nhắc, bấm lần 2 mới chèn.
    const ins = (text) => {
      const msg = $("#insMsg");
      const sai = kt(s).filter(([ok]) => !ok);
      if (sai.length && !s.xacNhan) { s.xacNhan = true; msg.className = "err"; msg.textContent = `Còn ${sai.length} mục chưa đạt (${sai.map(([, t]) => t).join("; ")}). Sửa lại, hoặc bấm chèn lần nữa nếu thầy vẫn muốn chèn.`; return; }
      s.xacNhan = false; msg.className = "sub"; msg.textContent = chen(text);
    };
    root.querySelectorAll("[data-ins]").forEach((b) => b.onclick = () => ins(s.out.bubbles[+b.dataset.ins].trim()));
    const all = $("#insAll"); if (all) all.onclick = () => ins(s.out.bubbles.map((x) => x.trim()).filter(Boolean).join("\n"));
  }

  // Kiểm tra định kỳ thay vì theo dõi mọi thay đổi trên trang (nhẹ hơn, không can thiệp trình phát video).
  render(); tick();
  setInterval(tick, 700);
  window.addEventListener("resize", place);
})();
