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
    else { const doi = force || !s.data || s.data.latestId !== r.latestId; s.data = r; if (doi) { s.form = null; s.out = null; s.tab = "ctx"; } }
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
  function kiemTra(bubbles, card, hen) {
    bubbles = bubbles.map((x) => x.trim()).filter(Boolean);
    const all = bubbles.join(" ").toLowerCase(); const res = [];
    const pron = String(card?.xung_ho?.cap || "").split(/[ –-]/)[0].toLowerCase();
    if (pron && pron !== "chưa") res.push([new RegExp(`(^|[^a-zà-ỹđ])${pron}([^a-zà-ỹđ]|$)`).test(all), `Gọi đúng “${pron}”`]);
    const h = ngayHen(Number(hen) || 3);
    const chu = { "thứ 2": "thứ hai", "thứ 3": "thứ ba", "thứ 4": "thứ tư", "thứ 5": "thứ năm", "thứ 6": "thứ sáu", "thứ 7": "thứ bảy" }[h.thu];
    res.push([all.includes(h.dm) || all.includes(h.thu.toLowerCase()) || (chu && all.includes(chu)) || (h.thu === "Chủ nhật" && all.includes("chủ nhật")), `Có hẹn ${h.thu} ${h.dm}`]);
    res.push([!/(\b[2-9]\d|\b\d{3,})\s*lần|bpm/.test(all), "Không bịa số lần tập, tốc độ"]);
    res.push([!/video riêng|quay riêng|tặng|miễn phí|bảo đảm|chắc chắn sẽ hết/.test(all), "Không hứa vượt thẩm quyền"]);
    res.push([bubbles.length >= 2 && bubbles.length <= 5, "Từ 2 đến 5 bong bóng"]);
    return res;
  }
  const chkHtml = (kt) => { const sai = kt.filter(([ok]) => !ok);
    return `<span class="${sai.length ? "n" : "y"}" title="${esc(kt.map(([ok, t]) => (ok ? "✓ " : "✗ ") + t).join("\n"))}"><b>Kiểm hình thức ${kt.length - sai.length}/${kt.length}</b></span>${sai.map(([, t]) => `<span class="n">✗ ${esc(t)}</span>`).join("")}<span class="sub">Chưa kiểm cảm xúc, rõ bệnh – rõ thuốc. Thầy tự rà trước khi gửi.</span>`; };
  const gio = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const yeu = (x) => (x?.nguonYeu ? `<span class="pill p-warn" title="Câu gốc kèm theo không khớp rõ với nội dung này">chưa khớp nguồn</span>` : "");

  function initForm(s) {
    const c = s.data.card;
    const tv = String(c?.phien_moi?.tac_vu || "").replace(/Giải đáp( ?\/ ?Xử lý( vấn đề)?)?/, "Giải đáp / Xử lý vấn đề");
    return { tacVu: TASKS.includes(tv) ? tv : "Sửa bài", flow: null, khen: "", loiMoi: "", canTap: "", extra: "", ghiChu: "", hen: null,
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
        body += `<div class="form">
          <div class="f"><span class="k">Bài này</span><div class="seg" id="flow">${["Chưa đạt", "Đạt, còn lưu ý", "Qua bài"].map((x, i) => `<button type="button" aria-pressed="${f.flow === i}" data-i="${i}">${x}</button>`).join("")}</div></div>
          ${f.loiCu.length ? `<div class="f" style="align-items:start"><span class="k" style="padding-top:1px">Lỗi cũ</span><div style="display:grid;gap:7px">${f.loiCu.map((e, i) => `<div><div class="ten">${esc(e.ten)}</div><div class="seg">${["Vẫn còn", "Đã hết", "Khác"].map((o) => `<button type="button" class="${o === "Vẫn còn" ? "red" : ""}" data-old="${i}" data-v="${o}" aria-pressed="${e.trangThai === o}">${o}</button>`).join("")}</div></div>`).join("")}</div></div>` : ""}
          <div class="f"><label class="k" for="khen">Khen</label><input id="khen" value="${esc(f.khen)}" placeholder="Điểm tốt hôm nay"></div>
          <div class="f"><label class="k" for="loiMoi">Lỗi mới</label><input id="loiMoi" value="${esc(f.loiMoi)}" placeholder="Nếu có"></div>
          <div class="f"><label class="k" for="canTap">Cần tập</label><input id="canTap" value="${esc(f.canTap)}" placeholder="Học viên cần tập gì tiếp"></div>
          ${extraKind ? `<div class="f"><label class="k" for="extra">${extraKind}</label><input id="extra" value="${esc(f.extra)}" placeholder="Ý chính thầy muốn nói"></div>` : ""}
          <div class="f"><span class="k">Hẹn</span><div class="seg days" id="days">${[1, 2, 3, 4, 5].map(ngay).map((x) => `<button type="button" aria-pressed="${f.hen === x.n}" data-n="${x.n}">${x.label}<small>${x.wd} ${x.dm}</small></button>`).join("")}</div></div>
          <div class="f"><label class="k" for="ghiChu">Ghi chú</label><input id="ghiChu" value="${esc(f.ghiChu)}" placeholder="Muốn dặn AI thêm gì không"></div>
          <div class="err" id="ferr">${esc(s.ferr || "")}</div>
          <button class="${s.out?.bubbles ? "" : "pri"}" style="width:100%;min-height:32px" id="gen" ${s.gen ? "disabled" : ""}>${s.gen ? "Đang viết…" : s.out?.bubbles ? "Viết lại" : "Viết câu trả lời"}</button></div>`;
      }
      if (s.out?.loi) body += `<p class="note err">${esc(s.out.loi)}</p>`;
      else if (s.out?.canCapNhat) body += `<div class="blk b-amber" style="cursor:default">Học viên vừa nhắn thêm ${esc(s.out.soTinMoi)} tin sau khi Trợ lý đọc. Trợ lý chưa viết để tránh trả lời thiếu ý.
        <div class="acts" style="margin-top:6px"><button class="pri" style="width:auto" id="capNhat">Cập nhật rồi viết</button></div></div>`;
      else if (s.out?.bubbles) body += `<div class="out">${s.out.bubbles.map((b, i) => `<div class="bub"><div contenteditable="true" data-b="${i}">${esc(b)}</div><button data-ins="${i}" title="Chèn riêng bong bóng này">Chèn</button></div>`).join("")}
        <div class="chk" id="chk">${chkHtml(kiemTra(s.out.bubbles, c, s.out.hen))}</div>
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
    f.khen = v("khen"); f.loiMoi = v("loiMoi"); f.canTap = v("canTap"); f.extra = v("extra"); f.ghiChu = v("ghiChu");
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
    root.querySelectorAll("[data-old]").forEach((b) => b.onclick = () => { readForm(s); s.form.loiCu[+b.dataset.old].trangThai = b.dataset.v; render(); });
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
      if (f.flow === null) { s.ferr = "Chọn “Bài này” trước nhé."; return render(); }
      if (f.flow !== 2 && !f.canTap.trim()) { s.ferr = "Điền ô “Cần tập” trước nhé."; return render(); }
      if (!f.hen) { s.ferr = "Chọn ngày hẹn nhé."; return render(); }
      s.ferr = ""; s.gen = true; render();
      const id = convId;
      const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/viet`, "POST", { form: f });
      s.gen = false; s.out = r.loi ? { loi: r.loi } : { ...r, hen: f.hen }; if (id === convId) render();
    };
    const gen = $("#gen"); if (gen) gen.onclick = doGen;
    // v0.2: học viên nhắn thêm ⇒ đọc lại thẻ, GIỮ những gì thầy đã điền (trừ Lỗi cũ và Phiên này, lấy theo thẻ mới), rồi viết.
    const cn = $("#capNhat");
    if (cn) cn.onclick = async () => {
      readForm(s); const cu = { ...s.form }; const id = convId;
      s.out = null; await load(id, false);
      if (!s.data || s.loi) return;
      s.form = { ...initForm(s), flow: cu.flow, khen: cu.khen, loiMoi: cu.loiMoi, canTap: cu.canTap, extra: cu.extra, ghiChu: cu.ghiChu, hen: cu.hen };
      s.tab = "viet";
      if (id !== convId) return;
      render();
      if (/Sửa bài/.test(s.form.tacVu)) doGen();
    };
    // v0.2: thầy sửa nháp ⇒ chạy lại kiểm hình thức ngay (không vẽ lại cả khung để không mất con trỏ).
    const rechk = () => { const el = $("#chk"); if (el) el.innerHTML = chkHtml(kiemTra(s.out.bubbles, s.data?.card, s.out.hen)); s.xacNhan = false; const m = $("#insMsg"); if (m) m.textContent = ""; };
    root.querySelectorAll("[data-b]").forEach((el) => el.oninput = () => { s.out.bubbles[+el.dataset.b] = el.innerText; rechk(); });
    // v0.2: còn mục ✗ ⇒ bấm chèn lần 1 chỉ nhắc, bấm lần 2 mới chèn.
    const ins = (text) => {
      const msg = $("#insMsg");
      const sai = kiemTra(s.out.bubbles, s.data?.card, s.out.hen).filter(([ok]) => !ok);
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
