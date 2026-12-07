// Khung Trợ lý gắn vào Pancake. Selector lấy từ docs/m0/PANCAKE_DOM_NOTES.md (khảo sát 17/11/2026).
// Không bấm gửi, không đổi tag, không đánh dấu đọc. Chỉ chèn chữ vào ô soạn tin khi GV bấm.
(() => {
  const SEL = {
    dongDangChon: ".conversation-list-item.selected",
    maHoiThoai: /^\d+_\d+$/,
    cotPhai: ".info-view__wrapper",
    donHang: ".order-list",
    oSoanTin: "#replyBoxComposer",
    oGhiChu: "#infoview-customer-note textarea#note-content, textarea#note-content", // ô "Nhập ghi chú" cột phải (DOM notes 17/11)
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
  .hd{flex-wrap:wrap;row-gap:6px}
  .tabs{display:flex;gap:2px;background:#f1f3f5;border-radius:8px;padding:2px;flex:1 0 100%;min-width:0;order:9}
  .hv{margin:8px 10px 2px;padding:0 12px 10px;border:1.5px solid var(--vien);border-radius:10px;font-size:12.5px;font-variant-numeric:tabular-nums;--vien:#c9ced6;--nen:#f4f5f7;--chu:#5f6670;overflow:hidden}
  .k-ok{--vien:#97C459;--nen:#EAF3DE;--chu:#3B6D11} .k-bl{--vien:#C3A0E6;--nen:#F3ECFA;--chu:#7B4AA8} .k-moi{--vien:#85B7EB;--nen:#E6F1FB;--chu:#185FA5} .k-warn{--vien:#EF9F27;--nen:#FAEEDA;--chu:#854F0B} .k-bad{--vien:#E24B4A;--nen:#FCEBEB;--chu:#A32D2D}
  .hv-lb{font-size:10.5px;font-weight:700;letter-spacing:.04em;color:var(--chu);margin-bottom:2px}
  .hv-d{display:flex;align-items:flex-start;gap:8px;margin:0 -12px;padding:8px 12px 9px;background:var(--nen);border-bottom:1px solid var(--vien)}
  .hv-ma{font-size:16px;font-weight:600;line-height:1.2;background:none;border:0;padding:0;color:inherit;cursor:copy;font-family:inherit}.hv-ma:hover{text-decoration:underline dotted}.hv-mr{display:flex;align-items:center;gap:6px}.hv-mo{display:inline-grid;place-items:center;width:20px;height:20px;padding:0;border:1px solid transparent;border-radius:5px;background:none;color:#888;cursor:pointer}.hv-mo:hover{color:#185FA5;border-color:#cfd8e3;background:#fff}
  .hv-kh{font-size:11.5px;color:#7a828c;margin-top:1px}
  .nb{padding:4px 10px 10px;font-size:12.5px}
  .nb-h{display:flex;align-items:baseline;gap:6px;margin:10px 0 3px;font-size:10.5px;font-weight:700;letter-spacing:.04em;color:#7a828c}.nb-h .lk{margin-left:auto;font-weight:400;letter-spacing:0}
  .nb-r{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 8px;width:100%;text-align:left;border:0;border-top:1px solid #f0f1f3;border-radius:0;background:none;padding:6px 2px;min-height:0;font:inherit;color:#1f2328;cursor:pointer}
  .nb-r:hover{background:#f6f8fa}.nb-r.on{background:#E6F1FB}.nb-r b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nb-r .sub{grid-column:1}.nb-r .np{grid-row:1/3;grid-column:2;align-self:center}
  .nb-r.xong b{color:#7a828c;font-weight:500}
  .nb-w{margin:8px 0 4px;padding:9px 10px;border:1.5px solid #85B7EB;border-radius:10px;background:#fff}
  .nb-w .t{display:flex;align-items:baseline;gap:6px}.nb-w .t b{font-size:14px}.nb-w .t .np{margin-left:auto}
  .nb-cau{margin:7px 0;padding:7px 8px;background:#f6f8fa;border-radius:8px;font-size:12px;line-height:1.45;max-height:74px;overflow:hidden}
  .nb-canh{margin:6px 0 0;padding:5px 8px;border-radius:7px;font-size:11.5px;line-height:1.4}.nb-canh.do{background:#F9E3E0;color:#8A2A22}.nb-canh.cam{background:#FBF1DC;color:#7A5410}
  .nb-nut{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:7px}.nb-nut .lk{font-size:11.5px}
  .nb-khoa{margin:8px 0 4px;padding:10px;border-radius:10px;border:1.5px solid #E24B4A;background:#FCEBEB;color:#791F1F}.nb-khoa.tam{border-color:#EF9F27;background:#FAEEDA;color:#633806}.nb-khoa>b{font-size:12.5px;letter-spacing:.03em}.nb-khoa .sub{color:inherit;opacity:.85}
  .nb-luot{margin:8px 0;padding:8px 10px;border-radius:10px;background:#E6F1FB;border:1px solid #85B7EB}.nb-luot>b{font-size:12.5px}
  .nb-f{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}.nb-f input{height:26px;border:1px solid #d0d5db;border-radius:6px;padding:0 6px;font:inherit;font-size:12px}
  .nb-day{display:flex;flex-wrap:wrap;gap:3px;margin-top:6px}.nb-day button{min-height:22px;font-size:11px;padding:0 7px;border-radius:999px}.nb-day button[aria-pressed=true]{background:#185FA5;color:#fff;border-color:#185FA5}
  .nb textarea{width:100%;min-height:64px;border:1px solid #d0d5db;border-radius:8px;padding:6px 8px;font:inherit;resize:vertical}
  .hv-tt{margin-left:auto;display:flex;flex-direction:column;align-items:flex-end;gap:3px;white-space:nowrap;padding-top:13px}
  .hv-tt small{font-size:11px;color:#5f6670}
  .np{display:inline-flex;align-items:center;border-radius:999px;padding:2px 8px;font-size:11.5px;font-weight:600;line-height:16px;white-space:nowrap}
  .np.tt-ok{background:#E3EFE9;color:#2F6B5A} .np.tt-bl{background:#EEE4F6;color:#7B4AA8} .np.tt-moi{background:#E2ECF8;color:#2C64A8} .np.tt-warn{background:#FBF1DC;color:#7A5410} .np.tt-bad{background:#F9E3E0;color:#8A2B20} .np.tt-mute{background:#EEF0F2;color:#5f6670}
  .np.vien-bl{background:#fff;color:#7B4AA8;box-shadow:inset 0 0 0 1px #C3A0E6}
  .tt-ok{color:#3B6D11} .tt-bl{color:#7B4AA8} .tt-moi{color:#185FA5} .tt-warn{color:#B4650A} .tt-bad{color:#A32D2D} .tt-mute{color:#7a828c}
  .hv-g{display:grid;grid-template-columns:64px minmax(0,1fr);gap:5px 10px;margin:10px 0 0}
  .hv-gm{border:0;background:none;padding:0;min-height:0;font:inherit;color:#1f2328;text-align:left;overflow-wrap:anywhere;cursor:copy} .hv-gm:hover{background:none;text-decoration:underline}
  .hv-g dt{color:#7a828c;font-size:11.5px;line-height:18px}
  .hv-g dd{margin:0;line-height:18px;color:#1f2328;overflow-wrap:anywhere}
  .hv-g dd.nhat{color:#7a828c}
  .hv-cam{color:#B4650A;font-weight:600} .hv-do{color:#A32D2D;font-weight:600}
  .hv-n{display:flex;align-items:center;gap:8px;margin-top:10px}
  .hv-n button{font-size:12px;min-height:28px}
  .hv-n .lk{margin-left:auto;font-size:11.5px}
  /* 30/11 thầy: ghi chú Pancake thiếu mã khoá ⇒ 1 dòng + nút điền sẵn (người nhấn Enter) */
  .vh-n{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid #E5E3DA}.vh-n .ten-n{flex:1;cursor:pointer;background:none;border:0;padding:0;text-align:left;font:inherit;color:inherit}.vh-n .ten-n b{font-weight:600}.vh-n small{color:#5F5E5A}
  .vh-r{display:flex;gap:6px;align-items:baseline;padding:4px 0 4px 10px;font-size:12px;border-top:1px dashed #E5E3DA}.vh-r .ten-n{flex:1;background:none;border:0;padding:0;text-align:left;font:inherit;color:#185FA5;cursor:pointer}.vh-r.xong{opacity:.6}
  .vh-b{font-size:12px;padding:2px 0}.vh-b.dang{font-weight:600}.vh-ngu{margin:8px 0;padding:8px 10px;border-radius:10px;background:#F1EFE8}
  .hv-th{display:flex;align-items:center;gap:8px;margin-top:10px;padding:6px 8px;border-radius:8px;background:#FBF1DC;color:#7A5410;font-size:12px}
  .hv-th button{margin-left:auto;font-size:12px;min-height:26px;white-space:nowrap}
  .hv-ds{margin-top:10px;padding-top:8px;border-top:1px solid #eef0f2}
  .hv-lb2{font-size:10.5px;font-weight:700;letter-spacing:.04em;color:#7a828c;margin-bottom:2px}
  .hv-blk{grid-column:1/-1;margin:2px 0 2px}
  .hv-blh{display:flex;align-items:baseline;gap:10px;line-height:18px}.hv-blh dt{width:64px;flex:none}
  .hv-blh .so{margin-left:auto;font-size:11.5px;color:#5f6670}.hv-blh .so b{color:#1f2328}
  .hv-bar{height:4px;border-radius:2px;background:#EEF0F2;margin:4px 0 6px 74px;overflow:hidden}.hv-bar i{display:block;height:100%;background:#9B72C8;border-radius:2px}
  .hv-bar.cam i{background:#EF9F27}.hv-bar.do i{background:#E24B4A}
  .hv-bl{margin-left:74px;padding:5px 8px;border-radius:7px;border:1px solid #EEF0F2;background:#fff;line-height:17px}
  .hv-bl + .hv-bl{margin-top:4px}
  .hv-bl1{display:flex;align-items:center;gap:6px}.hv-bl1 b{font-weight:600}.hv-bl1 .np{margin-left:auto}
  .hv-bl2{font-size:11.5px;color:#5f6670;margin-top:1px}
  .hv-bl.dang{border-color:#C3A0E6;background:#F3ECFA}.hv-bl.dang .hv-bl1 b{color:#7B4AA8}.hv-bl.dang .hv-bl2{color:#5B3A80}
  .hv-bl.hen{border-style:dashed;border-color:#C3A0E6}
  .hv-bl.xong{background:#FAFBFB}.hv-bl.xong .hv-bl1 b{color:#5f6670}
  .hv-blk .lk{margin:4px 0 0 74px}
  .hv-kn{grid-column:1/-1}
  .hv-k{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 8px;align-items:baseline;line-height:1.35;width:100%;border:0;border-bottom:1px solid #f3f4f6;background:none;text-align:left;padding:5px 6px;min-height:0;font-size:12px;border-radius:0}
  .hv-k:hover{background:#f7f8f9} .hv-k b{font-weight:600} .hv-k.on{background:var(--nen);border-radius:6px} .hv-k .sub{font-size:11.5px}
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
  .go.hs .sub{margin-top:4px}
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
  .dn{padding:12px;display:grid;gap:8px}
  #maThu{padding:0 12px 12px}
  .dn-thu summary{cursor:pointer;font-size:12px;color:#5f6670}
  .dn-vai{font-size:10.5px;font-weight:700;letter-spacing:.04em;color:#7a828c;margin:8px 0 2px;text-transform:uppercase}
  .dn-ds{display:grid;grid-template-columns:1fr 1fr;gap:2px 8px}
  .dn-ds button{border:0;background:transparent;display:flex;justify-content:space-between;gap:6px;padding:2px 4px;min-height:22px;font-size:12px}
  .dn-ds button:hover{background:#f1f3f5}
  .dn-ds .k{color:#5f6670;font-variant-numeric:tabular-nums}
  .tl-v{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:8px;align-items:start;padding:6px 0;border-top:1px solid #f0f1f3}
  .tl-v:first-child{border-top:0}
  .tl-ic{width:16px;height:16px;border-radius:50%;border:1.5px solid #d0d5db;margin-top:2px;display:grid;place-items:center;font-size:10px;color:#fff}
  .tl-v.ok .tl-ic{background:#0F6E56;border-color:#0F6E56}
  .tl-v:not(.ok) .tl-ic{color:#5f6670;font-weight:600}
  .tl-v.cho{opacity:.6}
  .tl-dong{margin-top:4px;padding:4px 8px;background:#f4f5f7;border-radius:6px;font-weight:600;font-size:12px;overflow-wrap:anywhere}
  .tl-v button{font-size:12px;white-space:nowrap}
  .lk{border:0;background:none;padding:0;min-height:0;color:#185FA5;text-decoration:underline;font-size:11.5px}
  .lk:hover{background:none}
  .dn .k{font-size:12px;color:#5f6670}
  .dn input{font-size:18px;letter-spacing:.3em;text-align:center;height:40px}
  `;

  const host = document.createElement("div");
  host.id = "tro-ly-sua-bai";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${CSS}</style><div class="p" id="p"></div><button class="fab" id="fab" hidden>Trợ lý</button>`;
  const $ = (s) => root.querySelector(s);
  let docked = false, floatOpen = true, convId = null, hideOrders = true; // 29/11 thầy: mở Pancake là thấy khung ngay (đăng nhập / danh sách CSKH)
  // 28/11: đăng nhập mã 6 số. toi = { ten, id, vai, tenVai } khi đã vào; null = chưa (khung chỉ hiện ô nhập mã, không đọc hội thoại).
  let toi = null, kiemPhien = true, dnLoi = "", dnDang = false;
  chrome.storage.local.get("phien").then(async ({ phien }) => {
    if (phien) { const r = await api("/api/toi", "POST", { phien }); if (!r.loi) toi = r; else if (!/chưa chạy|mất kết nối|cập nhật/.test(r.loi)) chrome.storage.local.remove("phien"); else dnLoi = r.loi; }
    kiemPhien = false; render();
  });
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
    else {
      const doi = force || !s.data || s.data.latestId !== r.latestId; s.data = r;
      // 30/11: lần tự hỏi lại (kiem) mà thầy đang điền form/đã có nháp ⇒ giữ nguyên chữ thầy đã gõ, chỉ thay thẻ.
      if (doi && !(kiem && (s.form || s.out))) { s.form = null; s.out = null; s.outs = {}; s.tab = "ctx"; }
    }
    // 30/11: server trả thẻ đã lưu trong lúc còn đọc tin mới ngầm ⇒ 8 giây sau tự hỏi lại (tối đa ~4 phút), không hiện thêm chữ.
    if (!r.loi && r.dangCapNhat) { s.hoiLai = (s.hoiLai ?? 0) + 1; if (s.hoiLai <= 30) setTimeout(() => load(id, false, true), 8000); }
    else s.hoiLai = 0;
    if (id === convId) render();
  }

  function tick() {
    place();
    // v0.3: đếm giây khi đang đọc, để thầy biết Trợ lý còn chạy hay đã kẹt.
    const dem = $("#dem"), sd = convId && store.get(convId);
    if (dem && sd?.loading) { const n = Math.round((Date.now() - sd.batDau) / 1000); dem.textContent = `${n} giây${n > 30 ? " · AI bên bán đang chậm hơn thường lệ" : ""}`; }
    if (!toi) return;
    const id = currentConv();
    if (id && id !== convId && cheDo() !== "gv") { convId = id; return render(); }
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
    const [it, nhieu] = ban === "A" ? [2, 9] : ban === "T" ? [3, 12 + soLink] : [3, 10]; // bản A 2–9 (thầy 22/11)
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
  // Luôn được xếp lên đầu (thu gọn chỉ hiện 1 mục, từ 21/11), trên phàn nàn dịch vụ. Tang: không bao giờ hết hạn;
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
    // Chuyện lớn lên đầu, sau đó mới tới mục ghim theo luật cũ. Tang trước chuyện lớn khác; cùng loại thì MỚI NHẤT trước.
    // 21/11 (founder, ca Hoang Hoang): dạng thu gọn CHỈ HIỆN 1 MỤC, bất kể có bao nhiêu chuyện lớn; còn lại vào "Xem thêm".
    const moiHon = (a, b) => String(b.lucGoc || ngaySo(b.ngay) * 1e4).localeCompare(String(a.lucGoc || ngaySo(a.ngay) * 1e4));
    const lon = tat.filter(laChuyenLon).sort((a, b) => (laTang(b) - laTang(a)) || moiHon(a, b));
    const ds = [...lon, ...ds0.filter((x) => !lon.includes(x))];
    const soThuGon = Math.min(ds.length, 1);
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

  // Bản thử: mã của từng người theo nhóm (GV, CSKH, Sales, Quản lý), bấm để điền. Bản thật không có ô này.
  let maThuDS = null, maThuMo = false;
  function maThuVe() {
    const el = $("#maThu"); if (!el) return;
    if (!maThuDS) { maThuDS = []; api("/api/ma-thu").then((r) => { maThuDS = r.nhom || []; maThuVe(); }); return; }
    if (!maThuDS.length) return;
    el.innerHTML = `<details class="dn-thu"${maThuMo ? " open" : ""}><summary>Bản thử: mã của từng người</summary>${maThuDS.map((n) => `<div class="dn-vai">${esc(n.ten)}</div><div class="dn-ds">${n.ds.map((x) => `<button type="button" data-ma="${esc(x.ma)}"><span>${esc(x.ten)}</span><span class="k">${esc(x.ma)}</span></button>`).join("")}</div>`).join("")}<div class="sub" style="margin-top:6px">Bấm một dòng để điền mã. Bản thật không có ô này.</div></details>`;
    el.querySelector("details").ontoggle = (e) => { maThuMo = e.target.open; };
    el.querySelectorAll("[data-ma]").forEach((b) => b.onclick = () => { const i = $("#maDN"); if (i) { i.value = b.dataset.ma; i.focus(); } });
  }
  // ===== 28/11: THẺ HỌC VIÊN (thầy: "bảo lưu xong phải điền note Pancake rất thủ công") =====
  // Lấy từ Hồ sơ học viên (máy chủ đọc the-hoc-vien.json), web Hồ sơ lưu xong thì cập nhật ngay qua "the:<mã>".
  // Tool KHÔNG ghi vào Pancake: chỉ có nút chép ghi chú, người dùng tự dán.
  const THV = new Map(); // conv -> { dang, loi, data, chon, msg }
  let theDe = {}, theConv = {}; // the:<k> (Hồ sơ vừa lưu), thc:<conv> (mã mới của hội thoại)
  // 30/11: web Hồ sơ bấm "Tìm trên Pancake" một khoá chưa tìm được hội thoại ⇒ cất "cho-ma" 30 phút; hội thoại chưa có mã thì thẻ mời điền mã đó.
  let choMa = null; chrome.storage.local.get("cho-ma").then((r) => { choMa = r["cho-ma"] || null; });
  chrome.storage.local.get(null).then((all) => { const cu = Object.keys(all).filter((k) => k.startsWith("the:") && Date.now() - (all[k]?.luc || 0) > 45 * NGAY); if (cu.length) chrome.storage.local.remove(cu); for (const [k, v] of Object.entries(all)) { if (k.startsWith("the:") && !cu.includes(k)) theDe[k.slice(4)] = v; if (k.startsWith("thc:")) theConv[k.slice(4)] = v; } if (convId) render(); });
  chrome.storage.onChanged.addListener((ch, vung) => {
    if (vung !== "local") return; let ve = false;
    for (const [k, v] of Object.entries(ch)) {
      if (k.startsWith("the:")) { if (v.newValue) theDe[k.slice(4)] = v.newValue; else delete theDe[k.slice(4)]; ve = true; }
      if (k.startsWith("thc:")) { theConv[k.slice(4)] = v.newValue || []; ve = true; }
      if (k === "cho-ma") { choMa = v.newValue || null; ve = true; }
    }
    if (ve && convId) render();
  });
  const NGAY = 864e5;
  const homNay = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / NGAY); };
  const d2 = (x) => String(x).padStart(2, "0");
  const ngD = (n) => new Date(n * NGAY);
  const fNg = (n) => n == null ? "—" : `${d2(ngD(n).getUTCDate())}/${d2(ngD(n).getUTCMonth() + 1)}/${ngD(n).getUTCFullYear()}`;
  const fNgN = (n) => `${d2(ngD(n).getUTCDate())}/${d2(ngD(n).getUTCMonth() + 1)}`;
  // Giống trangThai() của web Hồ sơ
  function ttHV(t, T) {
    if (t.sd == null) return ["Chưa kích hoạt", "tt-mute"];
    if (t.sd > T) return ["Đã hẹn ngày học", "tt-moi"];
    if (t.bl.some(([s, e]) => s <= T && T < e)) return ["Đang bảo lưu", "tt-bl"];
    if (T > t.ed) return ["Đã hết hạn", "tt-mute"];
    if (T === t.ed) return ["Hết hạn hôm nay", "tt-bad"];
    if (t.ed - T <= 10) return ["Sắp hết hạn", "tt-warn"];
    return ["Đang học", "tt-ok"];
  }
  // Ghi chú Pancake đúng mẫu đội đang ghi (máy chủ cũng đọc lại được mẫu này):
  // "A05403 (11/09/2026 - 26/02/2027) - GRADE 1" rồi mỗi đợt "BL1: 14d (19/07 - 02/08) => 28/12/2026"
  function ghiChuHV(t) {
    const gr = (String(t.khoa || "").match(/GRADE \d+/) || [""])[0];
    if (t.sd == null) return `${t.ma} (chưa kích hoạt)${gr ? " - " + gr : ""}`;
    const dong = [`${t.ma} (${fNg(t.sd)} - ${fNg(t.goc)})${gr ? " - " + gr : ""}`];
    if (t.blTinh) { let c = 0; t.bl.forEach(([s, e], i) => { c += e - s; dong.push(`BL${i + 1}: ${e - s}d (${fNgN(s)} - ${fNgN(e)}) => ${fNg(t.goc + c)}`); }); }
    return dong.join("\n");
  }
  async function taiHV(id) {
    const v = THV.get(id) ?? {}; THV.set(id, v);
    if (v.dang) return; v.dang = true; v.loi = null;
    const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/the-hv`);
    v.dang = false; if (r.loi) v.loi = r.loi; else v.data = r;
    if (id === convId) render();
  }
  function dsHV(id) {
    const v = THV.get(id); if (!v?.data) return [];
    const ngay = v.data.ngay, ds = v.data.the.map((t) => { const o = theDe[t.k]; return o && o.ngay >= ngay ? { ...t, ...o.the, k: t.k, laCuaHoiThoai: t.laCuaHoiThoai, moi: true } : t; });
    for (const k of theConv[id] || []) if (!ds.some((t) => t.k === k) && theDe[k]) ds.unshift({ ...theDe[k].the, k, laCuaHoiThoai: true, moi: true });
    return ds;
  }
  // 29/11 thầy: khối CẦN LƯU Ý (biến cố, phàn nàn, chuyện đời sống của học viên) cho cả Sales và CSKH, giống bên GV.
  // Chỉ đọc khi hội thoại là của học viên đã có hồ sơ (thẻ học viên có mã), để không đọc AI các cuộc chat khách mới.
  function luuYCho() {
    if (!convId || cheDo() === "gv") return "";
    if (!dsHV(convId).length) return "";
    const s = store.get(convId) ?? {}; store.set(convId, s); s.open ??= {};
    if (!s.data && !s.loading && !s.loi) { load(convId); return `<div class="blk b-gray" style="cursor:default"><div class="lb">CẦN LƯU Ý</div><div class="sub">Đang đọc lịch sử chat… <b id="dem">0 giây</b></div></div>`; }
    if (s.data) return luuYHtml(s);
    if (s.loading) return `<div class="blk b-gray" style="cursor:default"><div class="lb">CẦN LƯU Ý</div><div class="sub">Đang đọc lịch sử chat… <b id="dem">0 giây</b></div></div>`;
    return `<div class="blk b-gray" style="cursor:default"><div class="lb">CẦN LƯU Ý</div><div class="sub err">${esc(s.loi)}</div><button class="lk" id="luuYLai">Thử lại</button></div>`;
  }
  function theHVHtml() {
    if (!convId) return "";
    const v = THV.get(convId);
    if (!v) { taiHV(convId); return ""; }
    if (v.loi) return `<div class="hv"><span class="sub">Thẻ học viên: ${esc(v.loi)}</span></div>`;
    if (!v.data) return "";
    const T = homNay(), ds = dsHV(convId);
    if (!ds.length) {
      const cm = choMa && Date.now() - (choMa.luc || 0) < 30 * 60e3 && /^[A-Z]\d{5}$/.test(choMa.ma || "") ? choMa : null;
      return `<div class="hv"><span class="sub">Chưa thấy mã khoá của học viên này trong Hồ sơ (ghi chú Pancake chưa có mã, hoặc chưa nối).</span>${cm ? `<div class="hv-th"><span>Có phải <b>${esc(cm.ten || "")}</b> · ${esc(cm.ma)}? (vừa chọn ở web Hồ sơ)</span><button id="hvDienCho">Điền mã vào ghi chú</button></div>` : ""}<span class="sub" id="hvMsg">${esc(v.msg || "")}</span></div>`;
    }
    const uuTien = ["Đang bảo lưu", "Đang học", "Sắp hết hạn", "Hết hạn hôm nay", "Đã hẹn ngày học", "Chưa kích hoạt"];
    const cua = ds.filter((t) => t.laCuaHoiThoai);
    // Khoá đang chạy trước; mã đăng ký đã lâu (>60 ngày) mà chưa kích hoạt xếp sau khoá đã hết hạn; cùng mức thì khoá mới hơn trước.
    const hang = (t) => { const x = ttHV(t, T)[0]; if (x === "Chưa kích hoạt" && (t.rd == null || T - t.rd > 60)) return 8; const i = uuTien.indexOf(x); return i < 0 ? 7 : i; };
    // 29/11 thầy: dòng to trên đầu = khoá đang chạy (đang học / đang bảo lưu / sắp hết hạn). Khoá đã hẹn chỉ lên đầu khi không còn khoá nào đang chạy
    // (đã hết hạn, hoặc chỉ có 1 khoá). Mã của chính hội thoại chỉ để phân xử khi cùng mức.
    const chinh = ds.find((t) => t.k === v.chon) || ds.slice().sort((a, b) => hang(a) - hang(b) || (cua.includes(b) - cua.includes(a)) || (b.ed ?? b.rd ?? 0) - (a.ed ?? a.rd ?? 0))[0];
    const [tt, lop] = ttHV(chinh, T);
    const dung = chinh.bl.reduce((a, [s, e]) => a + (e - s), 0), bl = chinh.bl, cuoi = bl[bl.length - 1];
    const dangBL = cuoi && cuoi[0] <= T && T < cuoi[1];
    const conLai = chinh.sd != null && chinh.sd <= T && T <= chinh.ed && !dangBL ? chinh.ed - T : null;
    const phuTT = dangBL ? `học lại ${fNgN(cuoi[1])}` : conLai != null ? `còn ${conLai} ngày` : "";
    const mauBL = dung > 90 ? "hv-do" : dung >= 72 ? "hv-cam" : "";
    const dong = (nhan, gt, nhat) => `<dt>${nhan}</dt><dd${nhat ? ' class="nhat"' : ""}>${gt}</dd>`;
    let g = chinh.sd == null ? dong("Thời gian", `Chưa kích hoạt${chinh.rd != null ? ` · đăng ký ${fNg(chinh.rd)}` : ""}`, 1)
      : dong("Thời gian", `${fNg(chinh.sd)} → <b>${fNg(chinh.ed)}</b>`);
    if (chinh.blTinh) {
      // 29/11 thầy: khối bảo lưu phải nhìn là hiểu: mỗi đợt ghi rõ đang bảo lưu / đã kết thúc / đã hẹn, ngày nghỉ và ngày học lại;
      // màu theo web Hồ sơ (bảo lưu = tím). Thanh dưới cho thấy đã dùng bao nhiêu trong 90 ngày. Ngày hết hạn mới sau mỗi đợt để trong chú thích khi trỏ chuột.
      if (!bl.length) g += dong("Bảo lưu", "Chưa bảo lưu · còn 90 ngày", 1);
      else {
        let c = 0; const dot = bl.map(([s, e], i) => { c += e - s; return { i: i + 1, s, e, n: e - s, han: chinh.goc + c }; }).reverse();
        const ttDot = (d) => d.e === T ? ["Kết thúc hôm nay", "tt-bad", "dang"] : d.s > T ? ["Đã hẹn", "vien-bl", "hen"] : d.s <= T && T < d.e ? ["Đang bảo lưu", "tt-bl", "dang"] : ["Đã kết thúc", "tt-mute", "xong"];
        const phu = (d) => d.s > T ? `bắt đầu sau ${d.s - T} ngày` : d.s <= T && T < d.e ? `còn ${d.e - T} ngày` : "";
        const hang = (d) => { const [x, c2, k] = ttDot(d), p = phu(d);
          return `<div class="hv-bl ${k}" title="Hết hạn mới sau đợt này: ${fNg(d.han)}"><div class="hv-bl1"><b>BL${d.i}</b><span>${d.n} ngày</span><span class="np ${c2}">${x}</span></div><div class="hv-bl2">Nghỉ ${fNgN(d.s)} → học lại ${fNg(d.e)}${p ? ` · <b>${p}</b>` : ""}</div></div>`; };
        // đợt đang chạy / đã hẹn luôn hiện; đợt đã kết thúc chỉ hiện đợt mới nhất, còn lại "Xem thêm"
        const conHan = dot.filter((d) => d.e >= T), gon = conHan.length ? conHan : dot.slice(0, 1), hien = v.blMo ? dot : gon, an = dot.length - gon.length;
        g += `<div class="hv-blk"><div class="hv-blh"><dt>Bảo lưu</dt><span>${bl.length} đợt</span><span class="so">đã dùng <b class="${mauBL}">${dung}</b>/90 ngày · còn ${Math.max(0, 90 - dung)}</span></div>
          <div class="hv-bar${dung > 90 ? " do" : dung >= 72 ? " cam" : ""}"><i style="width:${Math.min(100, Math.round(dung / 90 * 100))}%"></i></div>
          ${hien.map(hang).join("")}${an > 0 ? `<button class="lk" id="hvBL">${v.blMo ? "Thu gọn" : `Xem thêm ${an} đợt trước`}</button>` : ""}</div>`;
      }
    } else if (bl.length) g += dong("Bảo lưu", `Gói ${esc(chinh.goi)} không cộng ngày bảo lưu`, 1);
    if (chinh.them.length) g += dong("Cộng thêm", `<span title="${esc(chinh.them.map((x) => x[0] + " " + x[1] + " ngày").join("\n"))}">${chinh.them.reduce((a, x) => a + x[1], 0)} ngày</span>`);
    if (chinh.gh) g += dong("Gia hạn", esc(chinh.gh));
    if (chinh.gm) g += dong("Gmail", `<button class="hv-gm" id="hvGm" title="Bấm để chép Gmail">${esc(chinh.gm)}</button>`);
    if (chinh.blgc) g += dong("Ghi chú", esc(chinh.blgc));
    // 28/11 thầy: luôn cho thấy người này từng có những mã nào (cùng Gmail trong Hồ sơ), mới → cũ, để thay được note Pancake.
    const tatCa = ds.slice().sort((a, b) => (b.sd ?? b.rd ?? 0) - (a.sd ?? a.rd ?? 0));
    const lan = (t) => /gia hạn/i.test(t.loai) ? "Gia hạn" : /lần đầu/i.test(t.loai) ? "Đăng ký lần đầu" : esc(t.loai || "");
    const dsKhoa = tatCa.map((t) => { const [x, c] = ttHV(t, T); return `<button class="hv-k${t === chinh ? " on" : ""}" data-hvk="${esc(t.k)}" title="${t === chinh ? "Đang xem khoá này · bấm lần nữa để chép mã" : "Bấm để xem khoá này"}"><span><b>${esc(t.ma)}</b> <span class="sub">· ${lan(t)}${t.nguon ? " · sổ " + esc(t.nguon) : ""}</span></span><span class="${c}">${x}</span><span class="sub hv-kn">${t.sd == null ? "chưa kích hoạt" : fNg(t.sd) + " → " + fNg(t.ed)}</span></button>`; }).join("");
    const chuTim = tatCa.length === 1 ? (/gia hạn/i.test(chinh.loai) ? "Sổ ghi là gia hạn nhưng chưa tìm thấy mã trước (Gmail có thể khác)." : "Chỉ có khoá này · đăng ký lần đầu") : "";
    let h = `<div class="hv ${lop.replace("tt-", "k-")}" title="Theo Hồ sơ học viên${chinh.moi ? " · vừa lưu bên Hồ sơ" : ` · dữ liệu ngày ${fNg(v.data.ngay)}`}">
      <div class="hv-d"><div><div class="hv-lb">HỒ SƠ HỌC VIÊN</div><div class="hv-mr"><button class="hv-ma" id="hvMa" title="Bấm để chép mã khoá">${esc(chinh.ma)}</button><button class="hv-mo" id="hvMo" data-ma="${esc(chinh.ma)}" title="Mở hồ sơ ${esc(chinh.ma)} trên web Hồ sơ học viên" aria-label="Mở hồ sơ ${esc(chinh.ma)} trên web Hồ sơ"><svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M9 2h5v5M14 2 7.5 8.5M12 9.5V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><div class="hv-kh">${esc([chinh.khoa, chinh.goi].filter(Boolean).join(" · "))}</div></div>
        <div class="hv-tt"><span class="np ${lop}">${tt}</span>${phuTT ? `<small>${phuTT}</small>` : ""}</div></div>
      <dl class="hv-g">${g}</dl>
      <div class="hv-ds"><div class="hv-lb2">CÁC KHOÁ ĐÃ ĐĂNG KÝ · ${tatCa.length}</div>${tatCa.length > 1 ? dsKhoa : ""}${chuTim ? `<div class="sub" style="padding:2px 0 0">${chuTim}</div>` : ""}</div>
      ${(() => { const th = tatCa.filter((t) => (v.data.thieu || []).includes(t.k) && !v.daDien); return th.length ? `<div class="hv-th" title="${esc(th.slice().reverse().map(ghiChuHV).join("\n"))}"><span>Ghi chú Pancake chưa có mã <b>${th.map((t) => esc(t.ma)).join(", ")}</b></span><button id="hvDien">Điền mã vào ghi chú</button></div>` : ""; })()}
      <div class="hv-n"><button id="hvChep" title="${esc(tatCa.slice().reverse().map(ghiChuHV).join("\n"))}">Chép ghi chú</button><span class="sub" id="hvMsg">${esc(v.msg || "")}</span>${toi?.vai === "ql" ? `<button class="lk" id="hvDB" title="Tải lại sheet Hồ sơ và sheet Đăng ký ca thật rồi dựng lại dữ liệu (tự chạy mỗi sáng sau 7:00)"${dbHS.dang ? " disabled" : ""}>${dbHS.dang ? "Đang cập nhật…" : "Cập nhật từ sheet"}</button>` : ""}</div>${dbHS.msg ? `<div class="sub${dbHS.loi ? " err" : ""}" style="margin-top:4px">${esc(dbHS.msg)}</div>` : ""}`;
    return h + `</div>`;
  }
  // 28/11: quản lý bấm "Cập nhật từ sheet" ⇒ tiện ích tải sheet Hồ sơ thật, máy chủ dựng lại; xong thì đọc lại thẻ.
  const dbHS = { dang: false, msg: "", loi: false };
  async function capNhatHS() {
    dbHS.dang = true; dbHS.loi = false; dbHS.msg = "Đang tải sheet…"; render();
    const r = await new Promise((ok) => { try { chrome.runtime.sendMessage({ type: "dong-bo-ho-so", ai: toi?.ten }, (x) => ok(x || { loi: "Tiện ích mất kết nối, tải lại trang" })); } catch { ok({ loi: "Tiện ích vừa cập nhật, tải lại trang (F5)" }); } });
    if (r.loi && !r.caXong) { dbHS.dang = false; dbHS.loi = true; dbHS.msg = r.loi; return render(); }
    dbHS.msg = "Đã tải sheet, đang dựng lại dữ liệu (khoảng 1 phút)…"; render();
    for (let i = 0; i < 100; i++) {
      await new Promise((ok) => setTimeout(ok, 3000));
      const t = await api("/api/ho-so/dong-bo"); if (t.loi && !("dang" in t)) continue;
      if (!t.dang) {
        dbHS.dang = false; dbHS.loi = !!t.loi;
        const loiCa = r.loiCa || (r.caXong ? null : t.ca?.loi && !(t.ca.lanCuoi > t.ca.loiTu) ? "Đăng ký ca: " + t.ca.loi : null);
        dbHS.loi = !!(t.loi || r.loi || loiCa);
        dbHS.msg = (r.loi ? r.loi : t.loi ? "Chưa dựng lại được: " + t.loi : `Xong: ${t.ketQua?.hoSo || "?"} hồ sơ, sheet ngày ${t.ketQua?.ngaySheet || "?"}; Đăng ký ca cũng đã cập nhật. F5 hai web là thấy.`) + (loiCa ? " " + loiCa : "");
        THV.clear(); render(); setTimeout(() => { if (!dbHS.dang) { dbHS.msg = ""; render(); } }, 15000); return;
      }
    }
    dbHS.dang = false; dbHS.msg = "Dựng lại lâu bất thường, xem Terminal máy chủ."; dbHS.loi = true; render();
  }
  function bindHV() {
    const db = $("#hvDB"); if (db) db.onclick = () => capNhatHS();
    const v = convId && THV.get(convId); if (!v) return;
    const b = $("#hvChep");
    // 30/11 thầy: chỉ ĐIỀN dòng mã vào ô ghi chú bên phải, người dùng nhấn Enter để lưu (không tự lưu, không gọi API ghi Pancake).
    const dienMa = (text, xong) => { const r = dienGhiChu(text, convId); v.msg = r.loi || "Đã điền. Nhấn Enter ở ô ghi chú để lưu."; if (!r.loi) xong(); render(); };
    const hd = $("#hvDien"); if (hd) hd.onclick = () => dienMa(hd.parentElement.title, () => { v.daDien = true; });
    const hc = $("#hvDienCho"); if (hc && choMa) hc.onclick = () => dienMa(choMa.dong || choMa.ma, () => { chrome.storage.local.remove("cho-ma"); });
    if (b) b.onclick = async () => { const t = b.title; v.msg = (await chepChu(t)) ? "Đã chép. Dán vào ghi chú Pancake." : "Không chép được, bôi đen chữ trong ô rê chuột."; render(); setTimeout(() => { if (v.msg) { v.msg = ""; if (THV.get(convId) === v) render(); } }, 4000); };
    const gm = $("#hvGm"); if (gm) gm.onclick = async () => { v.msg = (await chepChu(gm.textContent)) ? "Đã chép Gmail." : "Không chép được Gmail."; render(); setTimeout(() => { if (v.msg) { v.msg = ""; if (THV.get(convId) === v) render(); } }, 3000); };
    const kb = $("#hvBL"); if (kb) kb.onclick = () => { v.blMo = !v.blMo; render(); };
    // 29/11 thầy: chép được mã khoá để sang Hồ sơ tìm. Bấm mã to, hoặc bấm lần nữa vào khoá đang xem.
    const chepMa = async (ma) => { v.msg = (await chepChu(ma)) ? `Đã chép mã ${ma}.` : "Không chép được mã."; render(); setTimeout(() => { if (v.msg) { v.msg = ""; if (THV.get(convId) === v) render(); } }, 3000); };
    const hm = $("#hvMa"); if (hm) hm.onclick = () => chepMa(hm.textContent.trim());
    // 29/11 thầy: nút nhỏ mở đúng hồ sơ này bên web Hồ sơ (trang đang mở sẵn thì chuyển sang đó, chưa có thì mở trang mới).
    const mo = $("#hvMo"); if (mo) mo.onclick = () => { try { chrome.runtime.sendMessage({ type: "mo-hv", ma: mo.dataset.ma }, (r) => { if (r?.loi) { v.msg = r.loi; render(); } }); } catch { v.msg = "Tiện ích vừa cập nhật, tải lại trang (F5)."; render(); } };
    root.querySelectorAll("[data-hvk]").forEach((x) => { x.onclick = () => { if (x.classList.contains("on")) return chepMa(x.querySelector("b")?.textContent.trim() || ""); v.chon = x.dataset.hvk; v.blMo = false; render(); }; });
  }

  function render() {
    const p = $("#p");
    if (!toi) {
      const hd = `<div class="hd"><b>Trợ lý</b><span style="margin-left:auto"></span>${docked ? "" : `<button class="ic" id="close" title="Thu gọn" aria-label="Thu gọn">✕</button>`}</div>`;
      if (kiemPhien) { p.innerHTML = hd + `<p class="note">Đang kiểm đăng nhập…</p>`; return bindHead(); }
      p.innerHTML = hd + `<form class="dn" id="dn"><div class="k">Mã đăng nhập (dùng chung mã Đăng ký ca)</div><input id="maDN" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••"${dnDang ? " disabled" : ""}>${dnLoi ? `<div class="err">${esc(dnLoi)}</div>` : ""}<button class="pri"${dnDang ? " disabled" : ""}>${dnDang ? "Đang kiểm…" : "Vào"}</button></form><div id="maThu"></div>`;
      bindHead();
      const inp = $("#maDN"); if (inp && !dnDang) setTimeout(() => inp.focus(), 0);
      $("#dn").onsubmit = async (e) => {
        e.preventDefault(); const ma = inp.value.trim();
        if (!/^\d{6}$/.test(ma)) { dnLoi = "Mã gồm 6 số."; return render(); }
        dnDang = true; dnLoi = ""; render();
        const r = await api("/api/dang-nhap", "POST", { ma }); dnDang = false;
        if (r.loi) { dnLoi = r.loi; return render(); }
        const { phien, ...ng } = r; toi = ng; chrome.storage.local.set({ phien }); convId = null; render();
      };
      maThuVe();
      return;
    }
    if (cheDo() === "sales") return renderSales(p);
    if (cheDo() === "cskh") return renderCSKH(p);
    const s = convId ? store.get(convId) : null;
    const tab = s?.tab || "ctx";
    const head = `<div class="hd"><b>Trợ lý</b>${s?.data ? `<div class="tabs" role="tablist"><button role="tab" data-tab="ctx" aria-selected="${tab === "ctx"}">Bối cảnh</button><button role="tab" data-tab="viet" aria-selected="${tab === "viet"}">Soạn trả lời</button></div>` : `<span style="flex:1"></span>`}
      ${s?.data ? `<button class="ic" id="reread" title="Đọc lại toàn bộ chat" aria-label="Đọc lại">↻</button>` : ""}
      ${toi.vai === "ql" ? `<button class="ic" id="xemNhu" title="Xem khung Trợ lý như Sales thấy">Xem như Sales</button>` : ""}
      <button class="ic" id="ra" title="${esc(toi.ten)} · ${esc(toi.id)} · ${esc(toi.tenVai)}. Bấm để thoát">${esc(toi.ten)}</button>
      ${docked ? `<button class="ic" id="orders" title="${hideOrders ? "Hiện" : "Ẩn"} khu Đơn hàng của Pancake">${hideOrders ? "Đơn hàng" : "Ẩn đơn"}</button>` : `<button class="ic" id="close" title="Thu gọn" aria-label="Thu gọn">✕</button>`}</div>` + (tab === "ctx" ? theHVHtml() : ""); // 28/11 thầy: tab Soạn trả lời không cần thẻ hồ sơ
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
      // 27/11: một nút chuyển dữ liệu học viên sang web Hồ sơ học viên, khi Trợ lý đoán phiên này là Bảo lưu hoặc Gửi tài liệu.
      {
        const viecHS = viecHoSo(f, viec);
        if (viecHS) body += `<div class="go hs"><button class="pri" id="moHS" ${s.hs?.dang ? "disabled" : ""}>${s.hs?.dang ? "Đang gom thông tin…" : viecHS === "bl" ? "Bảo lưu bên Hồ sơ học viên →" : "Điền hồ sơ mới / gia hạn →"}</button>${s.hs?.loi ? `<div class="sub err">${esc(s.hs.loi)}</div>` : `<div class="sub">Tự điền tên, Gmail, SĐT, mã khoá. Kiểm tra lại rồi mới lưu.</div>`}</div>`;
      }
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
      else if (s.out?.canCapNhat) body += `<div class="blk b-amber" style="cursor:default">Học viên vừa nhắn thêm ${esc(s.out.soTinMoi)} tin sau khi Trợ lý đọc. Trợ lý chưa viết để tránh trả lời thiếu ý.
        <div class="acts" style="margin-top:6px"><button class="pri" style="width:auto" id="capNhat">Cập nhật rồi viết</button></div></div>`;
      else if (s.out?.bubbles) body += `<div class="out">${dsBanHien(s).length > 1 ? `<div class="sub" style="margin-bottom:4px">Nháp bản ${esc(TEN_BAN[s.out.ban] || s.out.ban || "A")}${s.out.caMau?.length ? ` · ca mẫu ${esc(s.out.caMau.join(", "))}` : ""}</div>` : ""}${s.out.noiDung ? `<details class="sub" style="margin-bottom:6px"><summary style="cursor:pointer">${s.out.cauThat ? "Nguồn từng câu (câu thật của thầy nào, phiên nào)" : s.out.ban === "T" ? "Tủ thuốc đã gửi cho AI" : "Nội dung thầy đã chọn (gửi cho AI)"}</summary><div style="white-space:pre-wrap;margin-top:4px">${esc(s.out.noiDung)}</div></details>` : ""}${s.out.ban === "T" && s.out.giong?.ten ? `<div class="sub" style="margin-bottom:6px">Giọng lượt này: <b>${esc(s.out.giong.ten)}</b> · ${esc(s.out.giong.nguon || "")}${s.out.giong.viSao ? ` (${esc(s.out.giong.viSao)})` : ""}. Chưa hợp thì bấm mức khác ở hàng Giọng rồi viết lại.</div>` : ""}${s.out.ban === "T" && s.out.chao?.ten ? `<div class="sub" style="margin-bottom:6px">Câu chào bám theo: <b>${esc(s.out.chao.ten)}</b>${s.out.chao.canCu ? ` · “${esc(s.out.chao.canCu)}”${s.out.chao.khop ? "" : " (tool không tìm thấy đoạn này trong tin nhắn gửi kèm)"}` : ""}${s.out.chao.lyDo ? `<br>Tool dò lượt này: ${s.out.chao.kemKhac ? "<b>khác bình thường</b>" : "bình thường"} (${esc(s.out.chao.lyDo)})` : ""}</div>` : ""}${s.out.thieu?.length ? `<div class="blk b-amber" style="cursor:default;margin-bottom:6px">Kho chưa có câu thật cho: ${esc(s.out.thieu.join("; "))}. Thầy tự gõ thêm nếu cần.</div>` : ""}${s.out.ban === "T" && s.out.loiChinh?.tuDua ? `<div class="sub" style="margin-bottom:6px">Lỗi chính: <b>${esc(s.out.loiChinh.ten)}</b> · tool đưa lỗi về tay lên trước. Muốn lỗi khác làm lỗi chính thì bấm “Đặt làm lỗi chính” ở lỗi đó rồi viết lại.</div>` : ""}${s.out.ban === "T" && s.out.clipGallery?.length ? `<div class="sub" style="margin-bottom:6px">Clip Gallery gửi kèm: ${s.out.clipGallery.map((g) => `<b>${esc(g.nhan)}</b> (bong bóng ${g.o + 1}${g.tuThem ? ", tool tự thêm link vì AI không đặt chỗ" : ""})`).join(" · ")}. Link do tool chèn; thầy bấm thử link trước khi gửi.</div>` : ""}${s.out.ban === "T" && s.out.ke?.length ? `<details class="sub ke" open><summary style="cursor:pointer"><b>Đơn AI kê</b> · AI không xem clip, thầy soát lại</summary>${s.out.ke.map((k) => `<div><b>${esc(k.ten)}</b><br>Nguyên nhân: ${esc(k.nguyen_nhan || "(không ghi)")}<br>Cách tập: ${esc((k.cach_tap || []).join(" · ") || "(không ghi)")}<br>Liều: ${esc(k.lieu || "(không ghi)")}</div>`).join("")}
          ${dsBanHien(s).includes("S") ? `<div class="acts" style="margin-top:6px"><button type="button" id="sangS" title="Mở Sổ thuốc với đúng các dòng AI đã chọn để thầy chỉnh tay">Chỉnh tay trong Sổ thuốc</button></div>` : ""}</details>` : ""}${s.out.bubbles.map((b, i) => { const p = s.out.buoc?.[i], nhan = p && p !== s.out.buoc?.[i - 1] ? TEN_BUOC[p] : ""; // nhãn bước chỉ để thầy soát thứ tự, KHÔNG chèn vào ô chat
          return `${nhan ? `<div class="bt">${esc(nhan)}</div>` : ""}<div class="bub"><div contenteditable="true" data-b="${i}">${esc(b)}</div><button data-ins="${i}" title="Chèn riêng bong bóng này">Chèn</button></div>`; }).join("")}
        <div class="chk" id="chk">${chkHtml(kt(s))}</div>
        <div class="acts"><button class="pri" style="width:auto" id="insAll">Chèn tất cả vào ô chat</button></div>
        <span class="sub" id="insMsg"></span></div>`;
    }
    if (tab === "ctx") body += khoaGV();
    p.innerHTML = head + st + body;
    bindHead(); bind(s); bindNB();
    const hsb = $("#moHS"); if (hsb) hsb.onclick = () => moHoSo(s);
  }

  // 27/11: phiên Bảo lưu / Gửi tài liệu ⇒ nút sang Hồ sơ học viên. "bl" = bảo lưu, "tl" = hồ sơ mới hoặc gia hạn.
  function viecHoSo(f, viec) {
    const ma = viec.map((x) => x.luong || x.nhom);
    if (/Bảo lưu/.test(f.tacVu) || ma.includes("BAO_LUU")) return "bl";
    if (/Gửi tài liệu/.test(f.tacVu) || ma.includes("GUI_TL")) return "tl";
    return null;
  }
  async function moHoSo(s) {
    const id = convId, c = s.data?.card || {}, viec = c.phien_moi?.viec || [], loai = viecHoSo(s.form, viec);
    s.hs = { dang: true }; render();
    const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/ho-so`);
    if (r.loi) { s.hs = { loi: r.loi }; if (id === convId) render(); return; }
    const tl = viec.find((x) => (x.luong || x.nhom) === (loai === "bl" ? "BAO_LUU" : "GUI_TL"));
    const data = { ...r, viec: loai, troLy: tl?.tom_tat || "", xungHo: c.xung_ho?.cap || "", luc: Date.now() };
    chrome.runtime.sendMessage({ type: "mo-ho-so", data }, (k) => { s.hs = k?.loi ? { loi: k.loi } : null; if (id === convId) render(); });
  }

  // ===== 28/11: khung Sales — nút Gửi tài liệu. Không dùng AI: chỉ đọc Pancake qua /ho-so (gmail, mã trong ghi chú, gói, ngày bắt đầu).
  // Chưa nối Drive và chưa ghi được ghi chú Pancake: 2 bước đó là nút Chép. Tin nhắn chỉ ĐIỀN SẴN vào ô soạn, Sales tự bấm gửi.
  let xemNhu = null; // Quản lý: null = xem như GV, "sales" = xem như Sales
  chrome.storage.local.get("xemNhu").then((r) => { xemNhu = r.xemNhu || null; });
  // 29/11 thầy: CSKH không dùng khung GV (đọc chat bằng AI, soạn nhận xét). CSKH có khung riêng.
  const cheDo = () => (toi?.vai === "sales" || (toi?.vai === "ql" && xemNhu === "sales") ? "sales" : toi?.vai === "cskh" || (toi?.vai === "ql" && xemNhu === "cskh") ? "cskh" : "gv");
  const NGAY_GOI = { "20W": 168, "12W": 98, "8W": 56 }; // ngày gói + tuần tặng, giống sổ Hồ sơ học viên
  const p2 = (n) => String(n).padStart(2, "0");
  const dmy = (iso) => { const [y, m, d] = String(iso).split("-"); return `${d}/${m}/${y}`; };
  const isoCong = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  const homNayIso = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const tuDmy = (s) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s).trim()); return m ? `${m[3]}-${p2(m[2])}-${p2(m[1])}` : null; };
  // Hạn kích hoạt: 6 tháng kể từ ngày đăng ký (tháng thiếu ngày thì lấy ngày cuối tháng), giống web Hồ sơ.
  const hanKH = (iso) => { const [y, m, d] = iso.split("-").map(Number), mm = m + 6, yy = y + Math.floor((mm - 1) / 12), m2 = ((mm - 1) % 12) + 1, cuoi = new Date(Date.UTC(yy, m2, 0)).getUTCDate(); return `${yy}-${p2(m2)}-${p2(Math.min(d, cuoi))}`; };
  const dmyIso = (s) => { const [d, m, y] = String(s).split("/"); return `${y}-${p2(m)}-${p2(d)}`; };
  // Mẫu thật trên page lớn (đọc 28/11). gtl2, gtl4 có ảnh ⇒ điền "/gtl2" để Pancake tự hiện phím tắt kèm ảnh.
  const GTL1 = (bd, kt) => `Mình kiểm tra gmail để nhận file tài liệu "NHẠC LÝ CƠ BẢN" thầy đã gửi nhé. Khóa học của mình có thời hạn là ${bd} – ${kt}\n\n📝 Chính sách BẢO LƯU (chỉ áp dụng với học viên đăng ký khoá 20 tuần) ✨\nNếu mình có việc bận không tập đàn được từ 7 ngày trở lên thì có thể báo lại thầy. Thầy sẽ bảo lưu khoá học cho mình để tránh bị mất ngày học. Tổng thời hạn bảo lưu TỐI ĐA của một khoá học sẽ là 90 ngày (không giới hạn số lần bảo lưu).`;
  const GTL3 = (bai) => `Chúng ta bắt đầu từ video BÀI HỌC ${bai} nhé. Nếu có bất kỳ vấn đề gì cứ thoải mái nhắn thầy nha. Chúc mình giữ vững đam mê và kiên trì tập luyện để đàn được một ngày không xa ^^`;
  const TXN = (ngay, tuan) => `thầy xác nhận ngày ${ngay} mình gia hạn thêm ${tuan} tuần học tiếp cùng thầy nha, khóa này sẽ ở trạng thái chưa kích hoạt ạ`;
  const tinTL = (f) => f.gh
    ? [{ ma: "txn", t: TXN(dmy(homNayIso()), NGAY_GOI[f.goi] / 7) }]
    : [{ ma: "gtl1", t: GTL1(dmy(f.sd), dmy(isoCong(f.sd, NGAY_GOI[f.goi]))) }, { ma: "gtl2", t: "/gtl2", anh: 1 }, { ma: "gtl3", t: GTL3(f.bai) }, { ma: "gtl4", t: "/gtl4", anh: 1 }];

  // 30/11 thầy (kẽ hở 3, BẮT BUỘC, không có đường vòng): chỉ ghi vào ô soạn / ô ghi chú khi khung tin bên phải ĐÚNG là hội thoại cần điền.
  // Dấu nhận: ảnh đại diện khách ở đầu khung tin (lớp customer-avatar-<mã khách> = đuôi mã hội thoại, đổi theo khung tin thật, không theo danh sách bên trái).
  // Dòng đang chọn bên trái (nếu có) cũng phải trùng. Không thấy dấu ⇒ KHÔNG điền (đóng cửa khi không chắc).
  const SEL_DAU_KHUNG = "#messageCol .selected-customer [class*='customer-avatar-']";
  const khachKhung = () => { const e = document.querySelector(SEL_DAU_KHUNG), m = e && /customer-avatar-(\d+)/.exec(String(e.className)); return m ? m[1] : null; };
  function dungKhung(conv) {
    if (!SEL.maHoiThoai.test(String(conv || ""))) return false;
    if (khachKhung() !== String(conv).split("_")[1]) return false;
    const c = currentConv(); return !c || c === conv;
  }
  const LECH = "Khung tin bên phải chưa phải hội thoại này (Pancake còn đang tải). Máy không điền, đợi mở xong rồi bấm lại.";
  // Ghi chữ vào ô (ô phải trống) rồi kiểm lại ngay sau đó: khung đã đổi sang người khác mà chữ còn nguyên ⇒ xoá chữ vừa điền.
  function ghiO(ta, text, conv, Proto) {
    Object.getOwnPropertyDescriptor(Proto.prototype, "value").set.call(ta, text);
    ta.dispatchEvent(new Event("input", { bubbles: true })); ta.focus();
    setTimeout(() => { if (!dungKhung(conv) && ta.isConnected && ta.value === text) { Object.getOwnPropertyDescriptor(Proto.prototype, "value").set.call(ta, ""); ta.dispatchEvent(new Event("input", { bubbles: true })); NB.lech = Date.now(); render(); } }, 400);
  }
  // Điền vào ô soạn trống (không nối thêm vào chữ đang có, để không gửi nhầm 2 tin dính nhau).
  function dienSoan(text, conv) {
    if (!dungKhung(conv)) return { loi: LECH };
    const ta = document.querySelector(SEL.oSoanTin);
    if (!ta) return { loi: "Không thấy ô soạn tin trên trang" };
    if (ta.value.trim()) return { loi: "Ô soạn còn chữ. Gửi hoặc xoá tin đó trước." };
    ghiO(ta, text, conv, HTMLTextAreaElement);
    return {};
  }
  // 29/11 thầy: "Thử điền sẵn" ghi chú Pancake. Chỉ ĐIỀN vào ô ghi chú (ô phải trống), người dùng tự nhấn Enter để lưu.
  // Không tự lưu, không gọi API Pancake. Ghi chú mang tên tài khoản Pancake của người đang dùng.
  function dienGhiChu(text, conv) {
    if (!dungKhung(conv)) return { loi: LECH };
    const ta = document.querySelector(SEL.oGhiChu);
    if (!ta) return { loi: "Không thấy ô ghi chú bên phải. Mở khung Ghi chú của khách rồi bấm lại." };
    if (ta.value.trim()) return { loi: "Ô ghi chú đang có chữ. Lưu hoặc xoá chữ đó trước." };
    ghiO(ta, text, conv, HTMLTextAreaElement);
    try { ta.setSelectionRange(text.length, text.length); } catch {}
    return {};
  }
  async function chepChu(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }
  // 29/11 thầy "cắt gọn": Sales bấm Chốt 1 lần ⇒ Hồ sơ tự lưu ngầm, ghi chú + tin 1 tự điền sẵn; gửi xong tin nào thì tự điền tin sau.
  // Vẫn KHÔNG tự lưu ghi chú, KHÔNG tự gửi: người dùng nhấn Enter ở ô ghi chú và bấm gửi trên Pancake.
  const demTinPage = () => (document.querySelector(".message-list") || document).querySelectorAll(".media-message-from-page").length;
  function dienTin(f) {
    const t = tinTL(f)[f.tin]; if (!t) return false;
    const r = dienSoan(t.t, convId); if (r.loi) { f.msg = r.loi; return false; }
    f.dien = true; f.n0 = demTinPage(); f.msg = ""; return true;
  }
  function moHoSo(f, d, ngam) {
    const id = convId;
    const data = { ...d, viec: "tl", troLy: "", xungHo: "", luc: Date.now(), sales: { gmail: f.gmail, goi: f.goi, sd: f.gh || f.chuaKH ? "" : f.sd, gh: f.gh, tuLuu: ngam } };
    chrome.storage.local.remove("hsl:" + id);
    if (ngam) { f.hsTT = "dang"; f.hsLuc = Date.now(); f.hsLy = ""; }
    chrome.runtime.sendMessage({ type: "mo-ho-so", data, ngam }, (r) => {
      if (r?.loi) { f.hsTT = "loi"; f.hsLy = r.loi; } else { f.moHS = true; if (!ngam) f.hsTT = "mo"; }
      if (id === convId) render();
    });
  }
  function dienGCNgay(f) { const r = dienGhiChu(f.gcDong || "", convId); if (r.loi) { f.msg = r.loi; return false; } f.xong.gc = true; f.gcTT = "dien"; return true; }
  setInterval(() => {
    const f = convId && store.get(convId)?.f; if (!f || f.buoc !== "lam") return; let ve = false;
    if (f.dien) {
      const ta = document.querySelector(SEL.oSoanTin);
      if (ta && !ta.value.trim() && demTinPage() > f.n0) {
        f.dien = false; f.tin++; ve = true; const n = tinTL(f).length;
        if (f.tin < n) setTimeout(() => { if (convId && store.get(convId)?.f === f && f.buoc === "lam" && !f.dien && f.tin < n) { dienTin(f); render(); } }, 900);
      }
    }
    if (f.gcTT === "dien") { const g = document.querySelector(SEL.oGhiChu); if (g && !g.value.trim()) { f.gcTT = "luu"; ve = true; } }
    if (f.hsTT === "dang" && Date.now() - f.hsLuc > 25e3) { f.hsTT = "loi"; f.hsLy = "Chưa thấy trang Hồ sơ trả lời."; ve = true; }
    if (ve) render();
  }, 800);

  // Hồ sơ học viên lưu xong ⇒ gửi về mã khoá mới + dòng ghi chú Pancake (qua nhan-ho-so.js, cất tạm trong tiện ích).
  function nhanGC(conv, v) {
    const s = store.get(conv); if (!s?.f || !v?.ghiChu) return false;
    s.f.gcDong = v.ghiChu; s.f.maMoi = v.ma || ""; s.f.xong.hs = true; s.f.hsTT = "xong";
    chrome.storage.local.remove("gc:" + conv);
    if (conv === convId && s.f.buoc === "lam" && !s.f.xong.gc) dienGCNgay(s.f); // ô ghi chú bên phải là của hội thoại đang mở ⇒ chỉ điền khi đúng hội thoại
    if (conv === convId) render(); return true;
  }
  // Hồ sơ báo không tự lưu được (thiếu ô, trùng gmail, chưa đăng nhập…) ⇒ trang Hồ sơ đã tự lên trước để Sales sửa.
  function nhanHSL(conv, v) { const f = store.get(conv)?.f; if (!f || f.xong.hs || v.ok) return; f.hsTT = "loi"; f.hsLy = v.ly || ""; if (conv === convId) render(); }
  chrome.storage.onChanged.addListener((ch, vung) => { if (vung !== "local") return; for (const [k, v] of Object.entries(ch)) { if (k.startsWith("gc:") && v.newValue) nhanGC(k.slice(3), v.newValue); if (k.startsWith("hsl:") && v.newValue) nhanHSL(k.slice(4), v.newValue); } });
  async function loadTL(id) {
    const s = store.get(id) ?? {}; store.set(id, s);
    if (s.tl?.dang) return;
    s.tl = { dang: true }; if (id === convId) render();
    const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/ho-so`);
    s.tl = r.loi ? { loi: r.loi } : { data: r };
    if (id === convId) render();
  }
  function moiTL(d) {
    const cu = (d.ghiMa || []).slice().sort((a, b) => dmyIso(a.den).localeCompare(dmyIso(b.den))).pop() || (d.ma.length ? { ma: d.ma[d.ma.length - 1] } : null);
    return { buoc: "phat", gh: !!cu, cu, gmail: d.gmail[0] || "", goi: d.goi || "20W", sd: d.bd?.sd || isoCong(homNayIso(), 1), sdCau: d.bd?.cau || "", bai: 1, xong: {}, tin: 0, msg: "" };
  }

  function renderSales(p) {
    const s = convId ? (store.get(convId) ?? {}) : null; if (s) store.set(convId, s);
    const laQL = toi.vai === "ql";
    const head = `<div class="hd"><b>Trợ lý</b><span class="pill p-blue">Sales</span><span style="margin-left:auto"></span>
      ${s?.tl?.data ? `<button class="ic" id="tlDoc" title="Đọc lại hội thoại" aria-label="Đọc lại">↻</button>` : ""}
      ${laQL ? `<button class="ic" id="xemNhu" title="Đang xem như Sales. Bấm để xem khung CSKH">Xem như CSKH</button>` : ""}
      <button class="ic" id="ra" title="${esc(toi.ten)} · ${esc(toi.id)} · ${esc(toi.tenVai)}. Bấm để thoát">${esc(toi.ten)}</button>
      ${docked ? "" : `<button class="ic" id="close" title="Thu gọn" aria-label="Thu gọn">✕</button>`}</div>` + theHVHtml() + luuYCho();
    const xong = () => { bindHead(); const tl = $("#tlDoc"); if (tl) tl.onclick = () => { s.tl = null; s.f = null; render(); }; };
    if (!convId) { p.innerHTML = head + `<p class="note">Bấm vào hội thoại của học viên vừa chuyển khoản.</p>`; return xong(); }
    if (!s.tl) loadTL(convId);
    if (!s.tl || s.tl.dang) { p.innerHTML = head + `<p class="note">Đang đọc hội thoại…</p>`; return xong(); }
    if (s.tl.loi) { p.innerHTML = head + `<p class="note err">${esc(s.tl.loi)}</p><p class="note"><button id="retry">Thử lại</button></p>`; xong(); $("#retry").onclick = () => { s.tl = null; render(); }; return; }
    const d = s.tl.data; s.f ??= moiTL(d); const f = s.f;
    if (f.moHS && !f.gcDong && !f.hoiGC) { f.hoiGC = true; chrome.storage.local.get("gc:" + convId).then((r) => { f.hoiGC = false; const v = r["gc:" + convId]; if (v) nhanGC(convId, v); }); }
    // Chỉ coi là phiên gửi tài liệu khi đã chuyển khoản (7 ngày gần nhất). Có mã cũ thì phải có nói chuyện gia hạn mới là gia hạn.
    const phien = d.ck && !d.ck.daGui ? (f.cu ? (d.ghTin ? "gh" : null) : "moi") : null;
    if (!phien && f.buoc === "phat") {
      const tt = f.cu ? `Mã ${esc(f.cu.ma)}${f.cu.den ? ` · hết hạn ${esc(f.cu.den)}` : ""}` : "Chưa có mã khoá trong ghi chú";
      p.innerHTML = head + `<div class="blk b-gray"><div class="lb">KHÔNG CÓ VIỆC GỬI TÀI LIỆU</div><div class="sb">${tt}</div><div class="sb">${d.ck?.daGui ? "Đã gửi tài liệu / xác nhận gia hạn sau lần chuyển khoản gần nhất." : d.ck ? "Có chuyển khoản nhưng chưa thấy nói chuyện gia hạn." : "Chưa thấy học viên chuyển khoản."}</div></div><p class="note" style="padding-top:0"><button class="lk" id="tlTay">Vẫn gửi tài liệu</button></p>`;
      xong(); const b = $("#tlTay"); if (b) b.onclick = () => { f.buoc = "xem"; render(); }; return;
    }
    if (phien && !f.daChon) { f.gh = phien === "gh"; f.daChon = true; }
    const ly = [phien ? d.ck.ly : "làm thủ công", d.gmail.length ? "có gmail" : "chưa thấy gmail", f.cu ? `ghi chú có mã ${f.cu.ma}` : "ghi chú chưa có mã khoá"].join(" · ");
    const blk = `<div class="blk ${phien ? "b-green" : "b-gray"}"><div class="lb">${f.gh ? "PHIÊN GIA HẠN" : "PHIÊN GỬI TÀI LIỆU"}</div><div class="ttl">${f.gh ? "Gia hạn · mã cũ " + esc(f.cu.ma) : "Học viên mới"}</div><div class="sb">${esc(ly)}</div></div>`;
    const kt = isoCong(f.sd, NGAY_GOI[f.goi]);
    let body = "";
    if (f.buoc === "phat") body = `<div class="form"><button class="pri" id="tlMo">${f.gh ? "Cập nhật gia hạn" : "Gửi tài liệu"}</button></div>`;
    else if (f.buoc === "xem") {
      const goiSeg = `<div class="seg" id="tlGoi">${Object.keys(NGAY_GOI).map((g) => `<button data-g="${g}" aria-pressed="${f.goi === g}">${g}</button>`).join("")}</div>${d.goi ? `<div class="sub">đọc từ tin: gói ${esc(d.goi)}</div>` : ""}`;
      const dong = (k, v) => `<div class="f"><div class="k">${k}</div><div>${v}</div></div>`;
      body = `<div class="form">
        ${dong("Loại", `<div class="seg" id="tlLoai"><button data-l="0" aria-pressed="${!f.gh}">Học viên mới</button><button data-l="1" aria-pressed="${f.gh}"${f.cu ? "" : " disabled"}>Gia hạn</button></div>`)}
        ${f.gh ? dong("Gmail", `<b>${esc(f.gmail || "—")}</b><div class="sub">giữ như khoá cũ</div>`)
               : dong("Gmail", `<input id="tlGm" value="${esc(f.gmail)}" placeholder="gmail học viên">${d.gmail.length > 1 ? `<div class="chips">${d.gmail.map((g) => `<button data-gm="${esc(g)}">${esc(g)}</button>`).join("")}</div>` : `<div class="sub">${d.gmail.length ? "lấy từ tin học viên · nhìn lại cho chắc" : "chưa thấy trong hội thoại, gõ tay"}</div>`}`)}
        ${dong("Gói", goiSeg)}
        ${f.gh ? dong("Bắt đầu", `<b>Chưa kích hoạt</b><div class="sub">${f.cu.den ? `tự bắt đầu khi khoá ${esc(f.cu.ma)} hết hạn (${esc(f.cu.den)})` : "tự bắt đầu khi khoá cũ hết hạn"}</div>`)
               : f.chuaKH ? dong("Bắt đầu", `<b>Chưa kích hoạt</b><div class="sub">khách chưa hẹn ngày học · hạn kích hoạt ${dmy(hanKH(homNayIso()))} (6 tháng) · <button class="lk" id="tlKH0">khách đã hẹn ngày</button></div>`)
               : dong("Bắt đầu", `<input id="tlSd" value="${dmy(f.sd)}" placeholder="dd/mm/yyyy" inputmode="numeric"><div class="sub">${f.sdCau ? `đọc từ tin: “${esc(f.sdCau)}” · <button class="lk" id="tlSd1">dùng ngày đăng ký +1</button>` : "ngày đăng ký +1"} · <button class="lk" id="tlKH1">khách chưa hẹn ngày</button></div>`)
                 + dong("Hết hạn", `<b>${dmy(kt)}</b> <span class="sub">· ${NGAY_GOI[f.goi] / 7} tuần</span>`)
                 + dong("Từ bài", `<div class="seg"><button id="tlBai-">−</button><button disabled style="opacity:1">BÀI HỌC ${f.bai}</button><button id="tlBai+">+</button></div>`)}
        ${f.msg ? `<div class="err">${esc(f.msg)}</div>` : ""}
        <button class="pri" id="tlOk">Chốt</button><button id="tlHuy">Để sau</button></div>`;
    } else {
      const tin = tinTL(f), conTin = f.tin < tin.length, tn = tin[f.tin];
      const daHet = f.gh && f.cu?.den && dmyIso(f.cu.den) < homNayIso();
      // 4 bước theo thứ tự. Bước 3 chờ bước 2 (lưu hồ sơ xong mới có mã khoá mới, Hồ sơ tự gửi dòng ghi chú về đây).
      const kh = !f.gh && f.chuaKH; // 29/11 thầy: khách mới chưa hẹn ngày ⇒ chỉ tạo hồ sơ chưa kích hoạt + ghi chú, chưa cấp video, chưa gửi tài liệu
      const viec = [
        kh ? { k: "dv", t: "Video: chưa cấp", m: "Khách chưa kích hoạt. Khi khách báo ngày học: điền ngày bắt đầu vào hồ sơ, máy tự cấp quyền đúng ngày đó.", xong: true } :
        // 30/11 thầy: khách hẹn học từ 7 ngày sau hôm nay ⇒ máy tự cấp quyền xem video đúng ngày bắt đầu. Hẹn gần hơn: Sales cấp luôn như cũ.
        !f.gh && f.sd >= isoCong(homNayIso(), 7) ? { k: "dv", t: "Video: máy tự cấp ngày " + dmy(f.sd), m: "Khách hẹn học từ 7 ngày nữa nên Sales không cần cấp bây giờ. Lịch sử cấp/gỡ xem ở hồ sơ học viên trên web.", xong: true } :
        f.gh && !daHet
          ? { k: "dv", t: "Video: không cần làm gì", m: `Khoá cũ còn hạn tới ${f.cu?.den || "…"}, quyền xem giữ nguyên.`, xong: true }
          : { k: "dv", t: "Thêm gmail vào thư mục video", m: "Bấm Chép gmail, mở thư mục video trên Drive, thêm quyền xem cho gmail này.", nut: "Chép gmail" },
        { k: "hs", t: f.gh ? "Lưu hồ sơ gia hạn" : "Lưu hồ sơ mới", m: f.xong.hs ? `Đã lưu${f.maMoi ? " · mã " + f.maMoi : ""}.` : f.hsTT === "loi" ? `Cần kiểm lại: ${f.hsLy} Trang Hồ sơ đã mở, sửa rồi bấm Lưu bên đó.` : f.hsTT === "mo" ? "Đã mở Hồ sơ. Kiểm lại rồi bấm Lưu bên đó." : f.hsTT === "dang" ? "Đang lưu hồ sơ…" : "Bấm Lưu: máy tự lưu hồ sơ.", nut: f.hsTT === "dang" ? "" : f.hsTT === "loi" || f.hsTT === "mo" ? "Mở Hồ sơ" : "Lưu" },
        f.gcDong
          ? (f.gcTT === "luu" ? { k: "gc", t: "Ghi chú Pancake", m: "Đã lưu ghi chú.", dong: f.gcDong, xong: true }
            : { k: "gc", t: "Ghi chú Pancake", m: f.xong.gc ? "Đã điền sẵn vào ô ghi chú. Nhấn Enter ở ô đó để lưu." : "Bấm Điền sẵn: dòng này vào ô ghi chú bên phải, rồi nhấn Enter ở ô đó để lưu.", dong: f.gcDong, nut: f.xong.gc ? "Điền lại" : "Điền sẵn", phu: "Chép" })
          : { k: "gc", t: "Ghi chú Pancake", m: "Lưu hồ sơ xong thì dòng ghi chú (có mã khoá mới) tự điền vào ô ghi chú.", cho: true },
        kh ? { k: "tin", t: "Tin cho học viên: chưa gửi tài liệu", m: "Gửi tài liệu khi khách kích hoạt. CSKH sẽ được nhắc vào đầu tháng chứa hạn kích hoạt.", xong: true } :
        { k: "tin", t: "Gửi tin cho học viên", m: !conTin ? "Đã gửi hết các tin." : f.dien ? `Tin ${f.tin + 1}/${tin.length} đã điền sẵn${tn.anh ? ` (phím tắt /${tn.ma}: chọn phím tắt kèm ảnh trong Pancake)` : ""}. Đọc lại rồi bấm gửi. Gửi xong máy tự điền tin sau.` : `Tin ${f.tin + 1}/${tin.length}: /${tn.ma}. Bấm Điền.`, nut: conTin ? (f.dien ? "Điền lại" : "Điền") : "", phu: conTin && f.dien ? "Đã gửi" : "", xong: !conTin },
      ];
      body = `<div class="form">${viec.map((v, i) => { const ok = v.xong || (v.k !== "hs" && v.k !== "gc" && f.xong[v.k]) || (v.k === "hs" && f.xong.hs) || (v.k === "gc" && f.xong.gc);
        const nut = (v.nut && !(ok && (v.k === "dv" || v.k === "hs")) ? `<button data-tlv="${v.k}">${v.nut}</button>` : "") + (v.phu ? `<button data-tlv="${v.k}-phu" class="phu">${v.phu}</button>` : "");
        return `<div class="tl-v${ok ? " ok" : ""}${v.cho ? " cho" : ""}"><span class="tl-ic">${ok ? "✓" : i + 1}</span><div><b>${v.t}</b><div class="sub">${esc(v.m)}</div>${v.dong ? `<div class="tl-dong">${esc(v.dong)}</div>` : ""}</div>${nut}</div>`; }).join("")}
        ${f.msg ? `<div class="${/^Đã/.test(f.msg) ? "sub" : "err"}">${esc(f.msg)}</div>` : ""}
        ${viec.every((v) => v.xong || f.xong[v.k]) ? `<div class="tl-xong">✓ Xong${f.gcTT === "dien" ? " · nhớ nhấn Enter ở ô ghi chú" : ""}</div><button class="lk" id="tlLai">Làm lại từ đầu</button>` : `<button id="tlLai">Làm lại từ đầu</button>`}</div>`;
    }
    p.innerHTML = head + blk + body; xong();
    const on = (id, fn) => { const el = root.getElementById ? root.getElementById(id) : root.querySelector("#" + CSS.escape(id)); if (el) el.onclick = fn; };
    const doc = () => { const gm = $("#tlGm"); if (gm) f.gmail = gm.value.trim(); const sd = $("#tlSd"); if (sd) { const v = tuDmy(sd.value); if (v) { if (v !== f.sd) f.sdCau = ""; f.sd = v; } } };
    on("tlMo", () => { f.buoc = "xem"; render(); });
    on("tlHuy", () => { f.buoc = "phat"; f.msg = ""; render(); });
    on("tlLai", () => { s.f = null; render(); });
    on("tlKH1", () => { doc(); f.chuaKH = true; render(); });
    on("tlKH0", () => { f.chuaKH = false; render(); });
    on("tlSd1", () => { doc(); f.sd = isoCong(homNayIso(), 1); f.sdCau = ""; render(); });
    on("tlBai-", () => { doc(); f.bai = Math.max(1, f.bai - 1); render(); });
    on("tlBai+", () => { doc(); f.bai++; render(); });
    root.querySelectorAll("#tlGoi [data-g]").forEach((b) => b.onclick = () => { doc(); f.goi = b.dataset.g; render(); });
    root.querySelectorAll("#tlLoai [data-l]").forEach((b) => b.onclick = () => { doc(); f.gh = b.dataset.l === "1"; render(); });
    root.querySelectorAll("[data-gm]").forEach((b) => b.onclick = () => { f.gmail = b.dataset.gm; render(); });
    const sdIn = $("#tlSd"); if (sdIn) sdIn.onchange = () => { if (!tuDmy(sdIn.value)) { f.msg = "Ngày bắt đầu gõ kiểu 30/11/2026."; } else f.msg = ""; doc(); render(); };
    on("tlOk", () => {
      doc();
      if (!f.gh && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.gmail)) { f.msg = "Gmail chưa đúng."; return render(); }
      f.msg = ""; f.buoc = "lam"; f.tin = 0; f.dien = false;
      moHoSo(f, d, true);
      if (!(!f.gh && f.chuaKH)) dienTin(f);
      render();
    });
    root.querySelectorAll("[data-tlv]").forEach((b) => b.onclick = async () => {
      const k = b.dataset.tlv; f.msg = "";
      if (k === "dv") { const ok = await chepChu(f.gmail); f.msg = ok ? "Đã chép gmail." : "Không chép được, chép tay giúp."; if (ok) f.xong.dv = true; }
      if (k === "gc") dienGCNgay(f);
      if (k === "gc-phu") { const ok = await chepChu(f.gcDong || ""); f.msg = ok ? "Đã chép. Dán vào ô ghi chú rồi Enter." : "Không chép được, chép tay giúp."; }
      if (k === "hs") { moHoSo(f, d, !(f.hsTT === "loi" || f.hsTT === "mo")); return render(); }
      if (k === "tin") dienTin(f);
      if (k === "tin-phu") { f.dien = false; f.tin++; if (f.tin < tinTL(f).length) dienTin(f); }
      render();
    });
  }

  // ===== 29/11 thầy: khung CSKH = DANH SÁCH CẦN NHẮC TRẢ BÀI HÔM NAY (hiện sẵn, không cần bấm hội thoại) + thẻ học viên.
  // Máy lọc + chọn câu + điền sẵn; CSKH đọc cảnh báo, chọn phím tắt (kèm ảnh) và tự bấm gửi. Không tự gửi, không ghi ghi chú Pancake.
  const NB = { ds: null, dang: false, loi: "", tab: "viec", moKhong: false, moDa: false, mau: null, w: {} }; // w[conv]: { s, i, rieng, txt, dien, n0, msg, gian }
  // 30/11 thầy: CHẠY LƯỢT. CSKH chốt câu cho từng người trên web Hồ sơ ⇒ ở đây mở lần lượt từng hội thoại, điền sẵn câu đã chốt.
  // Người đọc lại rồi bấm Enter gửi; máy thấy đã gửi thì tự ghi đã nhắc và mở người tiếp theo. Máy không tự gửi.
  const LUOT = { chay: false, i: 0, ngay: 0 };
  chrome.storage.local.get("luot", (o) => { if (o?.luot) Object.assign(LUOT, o.luot); });
  const luuLuot = () => { LUOT.ngay = NB.ds?.ngay || LUOT.ngay; chrome.storage.local.set({ luot: { ...LUOT } }); };
  const luotMuc = () => (LUOT.chay ? NB.ds?.luot?.ds?.[LUOT.i] : null) || null;
  const luotCon = (it) => { const y = nbX(it.conv); return y && (y.nhom === "ton" || y.nhom === "nay"); };
  // 30/11 thầy (kẽ hở 2): bản chốt chỉ cố định CÂU và THỨ TỰ. Trước mỗi người: tải lại trạng thái mới nhất từ máy chủ;
  // không còn đủ điều kiện (đã gửi bài, đã khoá/tạm ngưng, đã nhắc) ⇒ máy tự bỏ khỏi lượt, ghi lý do, không điền câu cũ.
  // Tới hội thoại rồi còn đọc trực tiếp Pancake: có tin mới sau lúc chốt ⇒ "cần xét lại", chưa điền gì.
  const LY_HET = { da: "đã được nhắc", chua: "học viên đã gửi bài / chưa tới hạn", khoa: "đã khoá hoặc tạm ngưng nhắc" };
  async function luotDi() {
    NB.boLy = null; NB.kiem = null; NB.lech = 0; NB.choLuc = Date.now();
    for (let k = 0; k < 40 && NB.dang; k++) await ngu(250);
    NB.luc = 0; await taiNB();
    const ds = NB.ds?.luot?.ds || [];
    if (!LUOT.chay) return render();
    while (LUOT.i < ds.length && !luotCon(ds[LUOT.i])) {
      const y = nbX(ds[LUOT.i].conv), ly = y ? LY_HET[y.nhom] || LY_HET.khoa : "không còn trong danh sách nhắc";
      if (!NB.ds.luot.bo?.[ds[LUOT.i].conv]) api("/api/nhac-tra-bai/danh-dau", "POST", { conv: ds[LUOT.i].conv, kq: "bo", tu: true, lydo: "Máy bỏ khỏi lượt: " + ly, ai: toi?.ten });
      NB.tuBo = (NB.tuBo || 0) + 1; LUOT.i++;
    }
    if (LUOT.i >= ds.length) { LUOT.chay = false; luuLuot(); NB.luotXong = true; return render(); }
    luuLuot(); const it = ds[LUOT.i];
    if (it.conv === convId) NB.cho = convId; else moHoiThoai(it.conv);
    render();
  }
  // Đang đợi Pancake mở đúng người: vẽ lại khung mỗi ~2 giây để thấy "Mở lại" khi quá 8 giây (không vẽ khi đang gõ lý do bỏ qua).
  setInterval(() => { const it = luotMuc(); if (!it || NB.boLy != null || cheDo() !== "cskh") return; if (!dungKhung(it.conv) && Date.now() - (NB.veLuc || 0) > 2000) { NB.veLuc = Date.now(); render(); } }, 1000);
  // Đọc trực tiếp Pancake (chỉ đọc): tin mới sau lúc chốt lượt.
  async function luotKiem(conv) {
    NB.kiem = { conv, tt: "dang" }; render();
    const r = await api("/api/nhac-tra-bai/xem", "POST", { conv, kiem: 1, tu: NB.ds?.luot?.luc || 0 });
    if (NB.kiem?.conv !== conv) return;
    NB.kiem = r.loi || !r.kiem ? { conv, tt: "loi", ly: r.loi || "Máy chủ chưa trả lời" } : { conv, tt: r.kiem.hv || r.kiem.nv ? "xet" : "ok", ...r.kiem };
    render();
  }
  function luotHtml() {
    const L = NB.ds?.luot; if (!L) return "";
    const n = L.ds.length, xong = L.ds.filter((it) => nbX(it.conv)?.nhom === "da").length;
    if (!LUOT.chay) return `<div class="nb-luot"><b>LƯỢT NHẮC HÔM NAY · ${n} người</b><div class="sub">${esc(L.ai)} chốt trên web · đã gửi ${xong}/${n}${NB.luotXong ? " · đã đi hết lượt" : ""}</div>${xong < n ? `<div class="nb-nut"><button class="pri" data-nbl="batdau">${xong ? "Chạy tiếp lượt" : "Bắt đầu lượt nhắc"}</button></div>` : ""}</div>`;
    const it = L.ds[LUOT.i], y = it && nbX(it.conv), cau = it?.kieu === "rieng" ? "câu riêng" : "/" + esc((it?.s || "") + (it?.i || ""));
    const daGui = y?.nhom === "da", K = NB.kiem?.conv === it?.conv ? NB.kiem : null, w = y && NB.w[y.conv];
    const tuBo = NB.tuBo ? `<div class="sub">Máy đã tự bỏ ${NB.tuBo} người không còn đủ điều kiện (đã gửi bài, đã khoá, đã nhắc).</div>` : "";
    let tt;
    if (daGui) tt = `<div class="sub" style="color:#2F6B5A">✓ Máy đã ghi nhận tin nhắc được gửi.</div>`;
    else if (it?.conv !== convId || !dungKhung(it?.conv)) tt = `<div class="sub">Đang đợi Pancake mở đúng hội thoại…</div>${Date.now() - (NB.choLuc || 0) > 8000 ? `<div class="sub">Lâu hơn thường lệ.</div><div class="nb-nut"><button data-nbl="molai">Mở lại</button></div>` : ""}`;
    else if (!K || K.tt === "dang") tt = `<div class="sub">Đang kiểm tin mới của người này…</div>`;
    else if (K.tt === "loi") tt = `<div class="nb-canh cam">Chưa kiểm được tin mới (${esc(K.ly)}). Máy chưa điền.</div><div class="nb-nut"><button data-nbl="kiemlai">Kiểm lại</button></div>`;
    else if (K.tt === "xet") tt = `<div class="nb-canh cam"><b>Cần xét lại:</b> sau lúc chốt lượt có ${[K.bai ? `${K.bai} bài/ảnh của học viên` : "", K.hv - K.bai > 0 ? `${K.hv - K.bai} tin học viên nhắn` : "", K.nv ? `${K.nv} tin GV/CSKH` : ""].filter(Boolean).join(", ")}. Máy chưa điền câu đã chốt.</div><div class="nb-nut"><button data-nbl="vandien">Đã đọc, vẫn điền ${cau}</button></div>`;
    else tt = `<div class="sub">${cau} ${w?.dien ? "đã điền sẵn" : "sắp điền"}. Đọc lại rồi bấm Enter để gửi, máy tự sang người sau.</div>`;
    if (NB.lech && Date.now() - NB.lech < 15000) tt += `<div class="nb-canh cam">Khung tin vừa đổi sang người khác nên máy đã xoá câu vừa điền.</div>`;
    // kẽ hở 1: chưa ghi nhận đã gửi mà muốn sang người sau ⇒ cảnh báo, quay lại hoặc bỏ qua CÓ LÝ DO (người đó vẫn ở Còn tồn)
    const bo = NB.boLy != null && !daGui ? `<div class="nb-canh do"><b>Chưa ghi nhận tin nhắc được gửi.</b> Bỏ qua thì người này vẫn nằm trong Còn tồn.</div>
      <div class="nb-f" style="width:100%"><input id="nbBoLy" placeholder="Lý do bỏ qua (bắt buộc)" value="${esc(NB.boLy)}" style="flex:1;min-width:120px"><button class="pri" data-nbl="bo2">Bỏ qua</button><button class="lk" data-nbl="quaylai">Quay lại</button></div>` : "";
    return `<div class="nb-luot"><b>ĐANG CHẠY LƯỢT · người ${Math.min(LUOT.i + 1, n)}/${n}</b><div class="sub">${y ? esc(y.ten || y.ma.join(", ")) : ""}</div>${tt}${tuBo}${bo || `<div class="nb-nut"><button data-nbl="tiep">${daGui ? "Người tiếp theo" : "Bỏ qua người này"}</button><button class="lk" data-nbl="dung">Dừng lượt</button></div>`}</div>`;
  }
  async function taiNB() {
    if (NB.dang) return; NB.dang = true;
    const r = await api("/api/nhac-tra-bai"); NB.dang = false;
    if (r.loi) NB.loi = r.loi; else {
      NB.ds = r; NB.loi = ""; NB.luc = Date.now();
      if (LUOT.ngay && LUOT.ngay !== r.ngay) { LUOT.chay = false; LUOT.i = 0; luuLuot(); }
      if (!r.luot && LUOT.chay) { LUOT.chay = false; luuLuot(); }
      const it = luotMuc(); if (it && it.conv === convId && !NB.cho && !NB.w[convId]?.dien) NB.cho = convId; // tải lại trang giữa lượt
    }
    if (cheDo() === "cskh") render();
  }
  // Chữ của phím tắt (đọc từ cài đặt Pancake ngay trên trang, cùng đăng nhập của người dùng; chỉ đọc) để CSKH xem trước câu sẽ gửi.
  async function taiMau() {
    if (NB.mau || NB.dangMau) return; NB.dangMau = true;
    try {
      const pid = (NB.ds?.ds?.[0]?.conv || convId || "").split("_")[0]; if (!pid) { NB.dangMau = false; return; }
      const j = await fetch(`/api/v1/pages/${pid}/settings?load_quick_replies_only=true&client_version=824`, { credentials: "include" }).then((r) => r.json());
      const m = {}; for (const q of j?.quick_replies?.data?.quick_replies || []) if (/^(nt|nat|ng|nag|te)\d+$/.test(q.shortcut)) m[q.shortcut] = (q.messages || []).map((x) => x.message || "").join("\n");
      NB.mau = m;
    } catch { NB.mau = {}; }
    NB.dangMau = false; if (cheDo() === "cskh") render();
  }
  setInterval(() => { if (toi && cheDo() === "cskh" && Date.now() - (NB.luc || 0) > 120e3) taiNB(); }, 30e3);
  // 01/12: hỏi số phiên mỗi 15 giây (rất nhẹ) — web vừa gửi thư / khoá / mở khoá thì khung tải lại liền, không đợi 2 phút.
  let phienNB = null;
  setInterval(async () => {
    if (!toi || !NB.ds || document.hidden) return;
    const r = await api("/api/nhac-tra-bai/phien"); if (r?.loi || !r?.v) return;
    if (phienNB && r.v !== phienNB) { NB.luc = 0; await taiNB(); render(); }
    phienNB = r.v;
  }, 15e3);
  // 29/11 thầy: bấm tên ⇒ dán mã khoá vào ô Tìm kiếm của Pancake (không tải lại trang), mở đúng hội thoại, rồi tự điền câu nhắc.
  const SEL_TIM = "input.conversation-menu-search-input";
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  // Gõ "/nt12" vào ô soạn ⇒ Pancake hiện danh sách phím tắt ⇒ bấm đúng mẫu "/nt12" (không nhầm /nt120…) để chữ + ảnh vào ô soạn.
  // Không gửi: người dùng đọc lại rồi tự bấm gửi.
  async function dienMau(ma, conv) {
    const r = dienSoan("/" + ma, conv); if (r.loi) return r;
    const re = new RegExp("^/" + ma + "(?!\\d)");
    for (let k = 0; k < 15; k++) {
      await ngu(150);
      if (!dungKhung(conv)) return { loi: LECH }; // khung đổi giữa chừng ⇒ không bấm chọn mẫu
      const el = [...document.querySelectorAll(".suggestions-list .suggestion-element")].find((e) => re.test(e.textContent.trim()));
      if (el) { (el.querySelector(".suggestion-row") || el).click(); return { mau: true }; }
    }
    return { mau: false };
  }
  async function moHoiThoai(conv, ma0 = null, choNB = true) {
    if (choNB) NB.cho = conv; // tới nơi thì tự điền câu nhắc trả bài (chỉ khi đi từ danh sách nhắc trả bài)
    const dong = () => document.getElementById(conv)?.querySelector(".conversation-list-item");
    if (dong()) { dong().click(); return; }
    const x = nbX(conv), ma = ma0 || x?.ma?.[0], o = document.querySelector(SEL_TIM);
    if (ma && o?.form) {
      NB.tim = ma; render();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(o, ma);
      o.dispatchEvent(new Event("input", { bubbles: true }));
      await ngu(150); o.form.requestSubmit();
      for (let k = 0; k < 40 && !dong(); k++) await ngu(200);
      NB.tim = null;
      if (dong()) { dong().click(); return; }
    }
    NB.tim = null;
    const trang = location.pathname.split("/")[1] || "hocvienlegato";
    location.href = `/${trang}?c_id=${encodeURIComponent(conv)}`;
  }
  // Tới hội thoại vừa chọn từ danh sách ⇒ đợi ô soạn hiện rồi điền sẵn câu nhắc (ô phải trống). Người dùng tự chọn phím tắt và bấm gửi.
  setInterval(() => {
    if (!NB.cho || NB.cho !== convId || cheDo() !== "cskh") return;
    const x = nbX(convId); if (!x || !(x.nhom === "ton" || x.nhom === "nay")) { NB.cho = null; return; }
    const ta = document.querySelector(SEL.oSoanTin); if (!ta) return;
    // kẽ hở 3: khung tin phải đúng hội thoại này, ổn định 3 lần kiểm liền (~1 giây) mới điền
    if (!dungKhung(convId)) { NB.on = 0; return; }
    if ((NB.on = (NB.on || 0) + 1) < 3) return;
    const it0 = luotMuc()?.conv === convId ? luotMuc() : null;
    // kẽ hở 2: câu đã chốt trong lượt ⇒ phải kiểm tin mới trên Pancake trước; có tin mới thì chờ người xét lại
    if (it0) { const K = NB.kiem?.conv === convId ? NB.kiem : null; if (!K) { luotKiem(convId); return; } if (!(K.tt === "ok" || K.tt === "dien")) return; }
    NB.cho = null; NB.on = 0; const w = nbW(x), it = it0;
    if (it) { if (it.kieu === "rieng") { w.rieng = true; w.txt = it.txt; } else { w.rieng = false; w.s = it.s; w.i = it.i; } }
    if (w.dien || ta.value.trim() || (w.rieng && !it)) return;
    const n0 = demTinPage();
    if (w.rieng) { const r = dienSoan(w.txt, x.conv); if (r.loi) w.msg = r.loi; else { w.dien = true; w.n0 = n0; } return render(); }
    dienMau(w.s + w.i, x.conv).then((r) => { if (!r.loi) { w.dien = true; w.mau = r.mau; w.n0 = n0; } else w.msg = r.loi; render(); });
  }, 300);
  const nbX = (conv) => NB.ds?.ds?.find((x) => x.conv === conv);
  const nbW = (x) => (NB.w[x.conv] ??= { s: x.cau.s, i: x.cau.i, rieng: false, txt: "" });
  async function nbDanhDau(x, kq, them = {}) {
    const r = await api("/api/nhac-tra-bai/danh-dau", "POST", { conv: x.conv, kq, ai: toi?.ten, ...them });
    const w = nbW(x); w.msg = r.loi || (kq === "da" ? "Đã đánh dấu đã nhắc." : "Đã bỏ đánh dấu."); NB.luc = 0; await taiNB();
  }
  async function nbLuat(x, loai, them = {}) {
    const r = await api("/api/nhac-tra-bai/luat", "POST", { conv: x.conv, loai, ai: toi?.ten, ...them });
    const w = nbW(x); w.msg = r.loi || ""; delete w.gian; delete w.dat; delete w.moKhoa; NB.luc = 0; await taiNB(); render();
  }
  // Gửi xong (ô soạn trống + có thêm tin của trang) ⇒ tự đánh dấu đã nhắc đúng câu vừa điền.
  setInterval(() => {
    if (!convId || cheDo() !== "cskh") return; const x = nbX(convId), w = x && NB.w[x.conv]; if (!w?.dien) return;
    const ta = document.querySelector(SEL.oSoanTin);
    if (ta && !ta.value.trim() && demTinPage() > w.n0 && dungKhung(x.conv)) { // 30/11: chỉ tính đã gửi khi khung tin đúng là người này
      w.dien = false; const laLuot = luotMuc()?.conv === x.conv;
      nbDanhDau(x, "da", w.rieng ? { rieng: true } : { s: w.s, i: w.i }).then(() => { if (laLuot && LUOT.chay) { LUOT.i++; setTimeout(luotDi, 700); } });
    }
  }, 900);
  const tenDay = (s) => NB.ds?.day?.[s] || s;
  const nhanNB = (x) => x.nhom === "ton" ? [`Tồn ${x.tre} ngày`, "tt-bad"] : x.nhom === "nay" ? ["Hôm nay", "tt-warn"] : x.nhom === "da" ? ["Đã nhắc", "tt-ok"] : x.nhom === "chua" ? ["Chưa tới hạn", "tt-mute"] : x.khoa?.loai === "tam" ? ["Tạm ngưng", "tt-warn"] : ["Ngưng nhắc", "tt-bad"];
  // 30/11 thầy: KHOÁ nhắc trả bài. Ngưng ⇒ đỏ, phải bấm Mở khoá. Tạm ngưng tới ngày ⇒ cam, tới ngày tự mở. Ai cũng đặt được (GV, CSKH).
  const ngayLuc = (ms) => { const d = new Date(ms + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  function khoaHtml(x) {
    const k = x.khoa; if (!k) return ""; const w = nbW(x);
    const ten = k.nguon === "gmail" ? "✉ LIÊN HỆ QUA GMAIL, KHÔNG NHẮC Ở ĐÂY" : k.loai === "ngung" ? "🔒 NGƯNG NHẮC TRẢ BÀI" : `🔒 TẠM NGƯNG NHẮC TỚI ${esc(k.den)}`;
    const ai = k.nguon === "gc" ? "Theo ghi chú Pancake" : k.nguon === "may" ? "Máy tự ngưng, học viên nhắn lại thì tự mở" : `${esc(k.ai || "")} · ${ngayLuc(k.luc)}`;
    // 01/12: thư Gmail (gửi từ thayminhpiano sau 2 lần duyệt trên web Hồ sơ) — hiện ngay tại hội thoại để ai mở Pancake cũng biết, khỏi nhắc trùng.
    const g = k.nguon === "gmail" ? x.gmail : null, tc = g?.thu?.at(-1);
    const thu = !g ? "" : g.hoi ? `<div class="sub" style="color:#0F6E56"><b>✉ Học viên đã trả lời thư ${esc(g.hoi.ngay)}</b> · xem hộp thư thayminhpiano@gmail.com</div>`
      : tc ? `<div class="sub"><b>Đã gửi thư ${esc(tc.ngay)}</b> từ thayminhpiano · ${tc.n ? tc.n + " ngày chưa hồi âm" : "hôm nay"}${g.thu.length > 1 ? ` · ${g.thu.length} thư` : ""} · ${esc(tc.may ? [tc.d1, tc.ai].filter((v, i, a) => v && a.indexOf(v) === i).join(" + ") + " duyệt" : (tc.ai || "") + " gửi tay")}</div>`
      : `<div class="sub" style="color:#A32D2D"><b>Chưa gửi thư.</b> Soạn và duyệt trên web Hồ sơ, mục Nhắc trả bài.</div>`;
    return `<div class="nb-khoa${k.loai === "tam" ? " tam" : ""}"><b>${ten}</b><div class="sub">${ai}${k.lydo && k.nguon !== "gmail" ? ` · ${esc(k.lydo)}` : ""}</div>${thu}${g ? `<div class="sub">Học viên nhắn lại ở đây thì máy tự đưa về danh sách nhắc.</div>` : ""}
      <div class="nb-nut">${w.moKhoa ? `<span class="sub">Mở khoá để nhắc lại người này?</span><button class="pri" data-nb="mokhoa2">Mở khoá</button><button class="lk" data-nb="mokhoahuy">Thôi</button>` : `<button data-nb="mokhoa">Mở khoá</button>${k.loai === "tam" ? `<span class="sub">tới ngày tự mở</span>` : ""}`}</div></div>`;
  }
  function datKhoaHtml(x) {
    const w = nbW(x);
    if (w.dat === "ngung") return `<div class="nb-f" style="width:100%"><input id="nbLyDo" placeholder="Lý do (không bắt buộc)" style="flex:1;min-width:120px"><button class="pri" data-nb="ngungk">Ngưng nhắc</button><button class="lk" data-nb="dathuy">Huỷ</button></div>`;
    if (w.dat === "tam") return `<div class="nb-f" style="width:100%"><span class="sub">Mở lại ngày</span><input id="nbDen" type="date" min="${isoCong(homNayIso(), 1)}"><input id="nbLyDo" placeholder="Lý do (không bắt buộc)" style="flex:1;min-width:100px"><button class="pri" data-nb="tamk">Lưu</button><button class="lk" data-nb="dathuy">Huỷ</button></div>`;
    return `<button class="lk" data-nb="ngung" style="color:#A32D2D">Ngưng nhắc</button><button class="lk" data-nb="tam">Tạm ngưng tới ngày…</button>`;
  }
  const lsHtml = (x) => x.ls?.length ? `<div class="sub" style="margin-top:5px" title="${esc(x.ls.map((l) => `${ngayLuc(l.luc)} ${l.ai}: ${l.viec}${l.lydo ? " (" + l.lydo + ")" : ""}`).join("\n"))}">Lần đổi gần nhất: ${esc(x.ls.at(-1).viec)} · ${esc(x.ls.at(-1).ai)} · ${ngayLuc(x.ls.at(-1).luc)}</div>` : "";
  // Khung GV: chỉ phần khoá (GV hay biết học viên xin ngưng / đi vắng).
  function khoaGV() {
    if (!convId) return ""; if (!NB.ds) { if (!NB.dang && !NB.loi) taiNB(); return ""; }
    const x = nbX(convId); if (!x) return "";
    return `<div class="nb" style="margin-top:10px;border-top:1px solid #f0f1f3;padding-top:4px"><div class="nb-h">NHẮC TRẢ BÀI</div>${x.khoa ? khoaHtml(x) : `<div class="nb-nut">${datKhoaHtml(x)}</div>`}${lsHtml(x)}${nbW(x).msg ? `<div class="sub">${esc(nbW(x).msg)}</div>` : ""}</div>`;
  }
  function hangNB(x) {
    const [n, c] = nhanNB(x), canh = x.gianGC.length || x.khongGC.length;
    const phu = x.nhom === "khong" ? (x.hen ? `hẹn nhắc sau ${x.hen}` : x.luat?.loai === "khong" ? `đặt không nhắc · ${x.luat.ai}` : x.khoa?.nguon === "may" ? esc(x.khoa.lydo).toLowerCase() : x.khoa?.nguon === "gmail" ? "liên hệ qua Gmail" : "ghi chú Pancake dặn không nhắc")
      : x.nhom === "da" ? `${x.kq?.rieng ? "câu soạn riêng" : "/" + x.cau.ma} · ${x.kq?.ai || ""}` : `im ${x.im} ngày · /${x.cau.ma}${canh ? " · ⚠ có ghi chú" : ""}`;
    return `<button class="nb-r${x.conv === convId ? " on" : ""}${x.nhom === "da" || x.nhom === "khong" ? " xong" : ""}" data-nbc="${esc(x.conv)}" title="Mở hội thoại của ${esc(x.ten || x.ma.join(", "))}"><b>${esc(x.ten || x.ma.join(", "))}</b><span class="np ${c}">${n}</span><span class="sub">${esc(x.ma.join(" · "))} · ${esc(phu)}</span></button>`;
  }
  function khungNB(x) {
    const w = nbW(x), [n, c] = nhanNB(x), mauTxt = NB.mau?.[w.s + w.i];
    const meta = [`im lặng ${x.im} ngày`, x.hvCuoi ? `học viên nhắn lần cuối ${x.hvCuoi}` : "chưa thấy học viên nhắn", x.truoc ? `lần nhắc trước: câu ${x.truoc.i} (${x.truoc.ngay})` : "chưa thấy lần nhắc nào"].join(" · ");
    let h = `<div class="nb-w"><div class="t"><b>${esc(x.ten || x.ma.join(", "))}</b><span class="sub">${esc(x.ma.join(" · "))}</span><span class="np ${c}">${n}</span></div><div class="sub" style="margin-top:3px">${esc(meta)}</div>`;
    if (x.nhom === "khong") return h + khoaHtml(x) + lsHtml(x) + (w.msg ? `<div class="sub">${esc(w.msg)}</div>` : "") + `</div>`;
    for (const t of x.canh || []) h += `<div class="nb-canh do">⚠ ${esc(t)}</div>`;
    for (const t of x.gianGC) h += `<div class="nb-canh cam">Ghi chú Pancake: ${esc(t)}</div>`;
    if (x.luat?.loai === "gian") h += `<div class="nb-canh cam">Nhắc giãn ${x.luat.ngay} ngày một lần (${esc(x.luat.ai)}). <button class="lk" data-nb="xoaluat">Bỏ</button></div>`;
    if (x.nhom === "chua") return h + `<div class="sub" style="margin-top:6px">Chưa tới hạn nhắc: còn ${x.han - x.im} ngày. Lần tới gửi /${esc(x.cau.ma)}.</div><div class="nb-nut">${datKhoaHtml(x)}</div>${lsHtml(x)}` + (w.msg ? `<div class="sub">${esc(w.msg)}</div>` : "") + `</div>`;
    if (x.nhom === "da") {
      h += `<div class="nb-nut"><span class="sub">Đã nhắc hôm nay${x.kq?.ai ? " · " + esc(x.kq.ai) : ""}.</span>${x.kq?.tuMay ? "" : `<button class="lk" data-nb="chua">Chưa nhắc</button>`}${nextNB(x) ? `<button class="pri" data-nb="tiep" style="margin-left:auto">Người tiếp theo</button>` : ""}</div>`;
      return h + (w.msg ? `<div class="sub">${esc(w.msg)}</div>` : "") + `</div>`;
    }
    if (!w.rieng) {
      h += `<div class="nb-day">${Object.keys(NB.ds.day).map((s) => `<button data-nbs="${s}" aria-pressed="${w.s === s}">${esc(NB.ds.day[s].split(" · ")[0])}</button>`).join("")}</div>
        <div class="nb-cau" title="${esc(mauTxt || "")}"><b>/${esc(w.s + w.i)}</b> · câu ${w.i}/35 <button class="lk" data-nb="lui">‹</button> <button class="lk" data-nb="toi">›</button><br>${mauTxt ? esc(mauTxt.slice(0, 220)) : NB.mau ? "Không thấy phím tắt này trên Pancake." : "Đang đọc phím tắt…"}</div>
        <div class="nb-nut"><button class="pri" data-nb="dien">${w.dien ? "Điền lại" : "Điền /" + esc(w.s + w.i)}</button><button data-nb="da">Đã nhắc</button><button class="lk" data-nb="rieng">Soạn câu riêng</button></div>`;
    } else {
      h += `<textarea id="nbTxt" placeholder="Câu nhắc riêng cho học viên này">${esc(w.txt)}</textarea>
        <div class="nb-nut"><button class="pri" data-nb="dienrieng">${w.dien ? "Điền lại" : "Điền vào ô soạn"}</button><button data-nb="darieng">Đã nhắc</button><button class="lk" data-nb="mau">Dùng phím tắt</button></div>`;
    }
    h += w.dien ? `<div class="sub" style="margin-top:5px">${w.rieng ? "Đã điền. Đọc lại rồi bấm gửi." : `${w.mau ? `Đã điền câu /${esc(w.s + w.i)} kèm ảnh. Đọc lại rồi bấm gửi.` : `Đã gõ /${esc(w.s + w.i)}: chọn phím tắt trong Pancake (kèm ảnh) rồi gửi.`}`} Gửi xong máy tự đánh dấu đã nhắc.</div>` : "";
    h += `<div class="nb-nut" style="margin-top:8px;border-top:1px solid #f0f1f3;padding-top:6px">${w.gian ? `<span class="sub">Nhắc mỗi</span><input id="nbGian" inputmode="numeric" style="width:52px;height:24px" value="${esc(w.gian)}"><span class="sub">ngày</span><button data-nb="giank">Lưu</button><button class="lk" data-nb="gianhuy">Huỷ</button>`
      : `${datKhoaHtml(x)}${w.dat ? "" : `<button class="lk" data-nb="gian">Nhắc giãn</button>`}`}</div>${lsHtml(x)}`;
    return h + (w.msg ? `<div class="${/^Đã/.test(w.msg) ? "sub" : "err"}">${esc(w.msg)}</div>` : "") + `</div>`;
  }
  const nextNB = (x) => { const ds = NB.ds?.ds || []; const i = ds.indexOf(x); return ds.slice(i + 1).concat(ds.slice(0, Math.max(0, i))).find((y) => (y.nhom === "ton" || y.nhom === "nay") && y.conv !== x.conv); };
  // ===== 30/11 thầy: VIỆC HÔM NAY của CSKH, chia theo NGHIỆP VỤ (giống các tab web Hồ sơ). Danh sách do web Hồ sơ tính (một nơi tính) rồi gửi sang.
  // Bấm "Làm" ở một nghiệp vụ ⇒ máy mở lần lượt từng người, kiểm đúng hội thoại + tin mới hôm nay, điền sẵn câu; NGƯỜI đọc lại và bấm gửi.
  // Máy thấy đã gửi ⇒ ghi lên máy chủ (nhac-tay "gui"), máy chủ đọc lại hội thoại lấy bằng chứng ⇒ sang người kế.
  // Không làm được thì "Để lại", bắt buộc ghi lý do; người đó vẫn nằm trong Còn tồn. Máy không tự gửi, không đổi tag, không ghi ghi chú.
  const VH_NHOM = [["ton", "Còn tồn"], ["l2", "Hết hạn hôm nay"], ["l1", "Sắp hết hạn"], ["bl", "Hết bảo lưu"], ["hoc", "Nhắc học"], ["kh", "Nhắc kích hoạt"]];
  const VH_TEN = { l1: "Nhắc lần 1", l2: "Nhắc lần 2 · hết hạn", bl: "Hết bảo lưu", hoc: "Nhắc học", kh: "Nhắc kích hoạt" };
  const VH = { ds: null, ngay: 0, luc: 0, xong: {}, de: {}, mo: {}, w: {}, boLy: null, kiem: null, cho: false };
  const VHL = { chay: false, nhom: "", ids: [], i: 0, ngay: 0 }; // lượt đang chạy, nhớ qua tải lại trang
  const homVN = () => Math.floor((Date.now() + 7 * 3600e3) / 864e5);
  const ngayNgan = (n) => { const d = new Date(n * 864e5); return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  function vhNhan(v) { if (!v || !Array.isArray(v.ds)) return; VH.ds = v.ds; VH.ngay = v.ngay; VH.luc = v.luc; for (const x of v.ds) if (x.xong) delete VH.xong[x.id]; }
  chrome.storage.local.get(["viec-cskh", "vh-luot"]).then((o) => { vhNhan(o["viec-cskh"]); if (o["vh-luot"]) { Object.assign(VHL, o["vh-luot"]); if (VHL.chay) VH.cho = true; } if (cheDo() === "cskh") render(); });
  chrome.storage.onChanged.addListener((ch, vung) => { if (vung === "local" && ch["viec-cskh"]) { vhNhan(ch["viec-cskh"].newValue); if (cheDo() === "cskh" && VH.boLy == null) render(); } });
  const vhHop = () => !!VH.ds && VH.ngay === homVN();
  const vhLa = (x) => !!(VH.xong[x.id] || x.xong);
  const vhCua = (nhom) => (VH.ds || []).filter((x) => (nhom === "ton" ? x.ton : !x.ton && x.loai === nhom));
  const vhCon = () => (VH.ds || []).filter((x) => !vhLa(x)).length;
  const vhX = (id) => VH.ds?.find((x) => x.id === id) || null;
  const vhW = (x) => (VH.w[x.id] ??= { k: x.kmd || x.kieu?.[0]?.k || "", b: 0 });
  const vhKieu = (x) => { const w = vhW(x); return x.kieu?.find((k) => k.k === w.k) || x.kieu?.[0] || null; };
  const vhMuc = () => (VHL.chay && VHL.ngay === homVN() ? vhX(VHL.ids[VHL.i]) : null);
  const luuVHL = () => chrome.storage.local.set({ "vh-luot": { ...VHL } });
  const hoaTL = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // đổi xưng hô trong phím tắt (giống web Hồ sơ)
  const doiXungTL = (t, x) => t.replace(/(\n|[.!?] )?(anh\/chị\/em)/g, (m, a) => (a || "") + (a ? hoaTL(x) : x)).replace(/(^|[^\p{L}])(em|Em)(?=[^\p{L}]|$)/gu, (m, a, b) => a + (b === "Em" ? hoaTL(x) : x));
  const vhChu = (b) => b.t || (b.mau === "gtl1" ? GTL1(b.bd, b.kt) : b.mau === "gtl3" ? GTL3(b.bai || 1) : null);
  const vhTenBuoc = (b) => b.sc ? "/" + b.sc : b.mau ? "/" + b.mau : "câu nhắc";
  function vhSua(conv, b) { // sau khi Pancake chèn phím tắt: điền ngày còn trống, đổi xưng hô
    const ta = document.querySelector(SEL.oSoanTin); if (!ta || !dungKhung(conv) || !ta.value) return;
    let t = ta.value; if (b.sua && t.includes(b.sua[0])) t = t.replace(b.sua[0], b.sua[1]); if (b.xung) t = doiXungTL(t, b.xung);
    if (t !== ta.value) { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(ta, t); ta.dispatchEvent(new Event("input", { bubbles: true })); }
  }
  async function vhDien(x) {
    const w = vhW(x), K = vhKieu(x), b = K?.buoc?.[w.b]; if (!b) return;
    const ta = document.querySelector(SEL.oSoanTin); if (ta && ta.value.trim()) { w.msg = "Ô soạn đang có chữ. Xoá đi rồi bấm Điền lại."; return render(); }
    const n0 = demTinPage(), chu = vhChu(b); let r;
    if (chu) r = dienSoan(chu, x.conv);
    else { r = await dienMau(b.sc, x.conv); if (!r.loi && r.mau && (b.xung || b.sua)) { await ngu(450); vhSua(x.conv, b); } }
    if (r.loi) w.msg = r.loi; else { w.dien = true; w.n0 = n0; w.msg = r.mau === false ? `Pancake chưa hiện phím tắt /${b.sc}: gõ lại /${b.sc} rồi chọn mẫu.` : ""; }
    render();
  }
  async function vhXong(x) {
    VH.xong[x.id] = 1; const i = x.id.indexOf("|");
    const r = await api("/api/nhac-tay", "POST", { ma: x.id.slice(0, i), k: x.id.slice(i + 1), kq: "gui", ai: toi?.ten });
    vhW(x).msg = r.loi ? "Chưa ghi được lên máy chủ: " + r.loi : "";
    const m = vhMuc(); if (m && m.id === x.id) { VHL.i++; setTimeout(vhDi, 700); } else render();
  }
  async function vhKiem(x) { // đọc trực tiếp Pancake (chỉ đọc): hôm nay có tin mới không
    VH.kiem = { id: x.id, tt: "dang" }; render();
    const tu = (homVN() * 864e5) - 7 * 3600e3;
    const r = await api("/api/nhac-tra-bai/xem", "POST", { conv: x.conv, kiem: 1, tu });
    if (VH.kiem?.id !== x.id) return;
    VH.kiem = r.loi || !r.kiem ? { id: x.id, tt: "loi", ly: r.loi || "Máy chủ chưa trả lời" } : { id: x.id, tt: r.kiem.hv ? "xet" : "ok", ...r.kiem };
    render();
  }
  async function vhDi() {
    VH.boLy = null; VH.kiem = null; VH.cho = false; VH.choLuc = Date.now();
    if (!VHL.chay) return render();
    while (VHL.i < VHL.ids.length) { const x = vhX(VHL.ids[VHL.i]); if (x && x.conv && !vhLa(x)) break; if (x && vhLa(x)) VH.tuBo = (VH.tuBo || 0) + 1; VHL.i++; }
    if (VHL.i >= VHL.ids.length) { VHL.chay = false; luuVHL(); VH.xongLuot = VHL.nhom; return render(); }
    luuVHL(); const x = vhX(VHL.ids[VHL.i]); VH.cho = true;
    if (x.conv !== convId) moHoiThoai(x.conv, x.ma.split(" ")[0], false);
    render();
  }
  // Tới đúng người trong lượt ⇒ khung tin phải đúng hội thoại (ổn định ~1 giây), kiểm tin mới hôm nay, rồi mới điền.
  setInterval(() => {
    if (cheDo() !== "cskh" || !VH.cho) return; const x = vhMuc(); if (!x || x.conv !== convId) return;
    const ta = document.querySelector(SEL.oSoanTin); if (!ta) return;
    if (!dungKhung(x.conv)) { VH.on = 0; return; }
    if ((VH.on = (VH.on || 0) + 1) < 3) return;
    const K = VH.kiem?.id === x.id ? VH.kiem : null; if (!K) { vhKiem(x); return; } if (!(K.tt === "ok" || K.tt === "dien")) return;
    VH.cho = false; VH.on = 0; const w = vhW(x); if (w.dien || ta.value.trim()) return; vhDien(x);
  }, 300);
  // Người bấm gửi ⇒ ô soạn trống + có thêm tin của trang + khung đúng người ⇒ xong bước; hết bước ⇒ xong việc.
  setInterval(() => {
    if (cheDo() !== "cskh" || !convId || !VH.ds) return;
    for (const x of VH.ds) {
      if (x.conv !== convId) continue; const w = VH.w[x.id]; if (!w?.dien) continue;
      const ta = document.querySelector(SEL.oSoanTin);
      if (ta && !ta.value.trim() && demTinPage() > w.n0 && dungKhung(x.conv)) {
        w.dien = false; w.b++;
        if (w.b < (vhKieu(x)?.buoc?.length || 1)) { render(); setTimeout(() => vhDien(x), 900); } else vhXong(x);
      }
    }
  }, 900);
  setInterval(() => { const x = vhMuc(); if (!x || VH.boLy != null || cheDo() !== "cskh" || NB.tab !== "viec") return; if (!dungKhung(x.conv) && Date.now() - (VH.veLuc || 0) > 2000) { VH.veLuc = Date.now(); render(); } }, 1000);
  async function vhChepAnh(url) { // ảnh phiếu đánh giá ⇒ khay nhớ, người dán (Ctrl+V) vào ô soạn
    const lay = new Promise((ok, loi) => chrome.runtime.sendMessage({ type: "lay-anh", url }, (r) => {
      if (!r?.data) return loi(new Error(r?.loi || "Không tải được ảnh"));
      const [dau, b64] = r.data.split(","), bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      ok(new Blob([u], { type: /:(.*?);/.exec(dau)?.[1] || "image/png" }));
    }));
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": lay })]); return "Đã chép ảnh phiếu. Bấm vào ô soạn rồi Ctrl+V (Cmd+V)."; }
    catch (e) { return "Chưa chép được ảnh: " + String(e.message || e).slice(0, 60); }
  }
  function vhBuocHtml(x) {
    const w = vhW(x), K = vhKieu(x), ds = K?.buoc || [];
    return ds.map((b, i) => `<div class="vh-b ${i === w.b && !vhLa(x) ? "dang" : ""}">${vhLa(x) || i < w.b ? "✓" : i === w.b ? (w.dien ? "●" : "○") : "○"} ${esc(vhTenBuoc(b))}${i === w.b && w.dien ? " · đã điền ô soạn, đọc lại rồi bấm Gửi" : ""}</div>`).join("");
  }
  function vhKieuHtml(x) {
    if (!(x.kieu?.length > 1) || vhLa(x)) return "";
    const w = vhW(x); return `<div class="nb-nut">${x.kieu.map((k) => `<button class="${k.k === w.k ? "pri" : ""}" data-vhk="${esc(k.k)}" data-id="${esc(x.id)}" title="${esc(k.ten)}">${esc(k.k)} · ${esc(k.ten)}</button>`).join("")}</div>`;
  }
  const vhPhieuHtml = (x) => x.loai === "l2" && x.phieu?.length && !vhLa(x) ? `<div class="nb-nut">${x.phieu.map((u, i) => `<button data-vha="${esc(u)}">Chép ảnh phiếu${x.phieu.length > 1 ? " " + (i + 1) : ""}</button>`).join("")}</div>` : x.loai === "l2" && !vhLa(x) ? `<div class="sub">Chưa có ảnh phiếu đánh giá.</div>` : "";
  const vhDong = (x) => `${esc(x.ten || x.ma)} · ${esc(x.ma)} · ${VH_TEN[x.loai] || x.loai}${x.ton ? ` · từ ${ngayNgan(x.D)}` : ""}`;
  function vhLuotHtml() {
    const x = vhMuc(); if (!x) return "";
    const n = VHL.ids.length, ten = VH_NHOM.find(([k]) => k === VHL.nhom)?.[1] || "", w = vhW(x), K = VH.kiem?.id === x.id ? VH.kiem : null;
    let tt = "";
    if (x.conv !== convId || !dungKhung(x.conv)) tt = `<div class="sub">Đang đợi Pancake mở đúng hội thoại…</div>${Date.now() - (VH.choLuc || 0) > 8000 ? `<div class="sub">Lâu hơn thường lệ. <button class="lk" data-vh="molai">Mở lại</button></div>` : ""}`;
    else if (!K || K.tt === "dang") tt = `<div class="sub">Đang kiểm tin mới hôm nay…</div>`;
    else if (K.tt === "loi") tt = `<div class="sub err">${esc(K.ly)} <button class="lk" data-vh="kiemlai">Kiểm lại</button></div>`;
    else if (K.tt === "xet" && !w.dien && !vhLa(x)) tt = `<div class="hv-th" style="display:block">Cần xét lại: hôm nay học viên đã nhắn ${K.hv} tin${K.bai ? ` (có ${K.bai} bài/ảnh)` : ""}. Đọc lại hội thoại trước khi nhắc.<div class="nb-nut"><button data-vh="vandien">Đã đọc, vẫn điền</button></div></div>`;
    if (K && K.nv && K.tt !== "dang") tt += `<div class="sub">Hôm nay nhân viên đã nhắn ${K.nv} tin trong hội thoại này.</div>`;
    const bo = VH.boLy != null ? `<div class="hv-th" style="display:block;background:#FCEBEB;color:#791F1F">Chưa ghi nhận tin nhắc được gửi. Để lại thì người này vẫn nằm trong Còn tồn.
        <input id="vhBoLy" placeholder="Lý do (bắt buộc), vd: học viên vừa xin bảo lưu" value="${esc(VH.boLy)}" style="width:100%;margin-top:6px">
        <div class="nb-nut"><button class="pri" data-vh="bo2">Để lại</button><button data-vh="quaylai">Quay lại</button></div></div>` : "";
    return `<div class="nb-luot"><b>ĐANG LÀM · ${esc(ten)} · người ${Math.min(VHL.i + 1, n)}/${n}</b>
      <div style="margin-top:4px"><b>${esc(x.ten || x.ma)}</b> <span class="sub">${esc(x.ma)}${x.xung ? ` · xưng "${esc(x.xung)}"` : ""}</span></div>
      <div class="sub">${esc(x.txt)}</div>${tt}${vhKieuHtml(x)}${vhBuocHtml(x)}${vhPhieuHtml(x)}${w.msg ? `<div class="sub err">${esc(w.msg)}</div>` : ""}
      ${VH.tuBo ? `<div class="sub">Máy bỏ qua ${VH.tuBo} người đã xong.</div>` : ""}
      ${bo || `<div class="nb-nut">${vhLa(x) ? `<button class="pri" data-vh="tiep">Người tiếp theo</button>` : `<button data-vh="bo">Để lại người này</button>`}<button class="lk" data-vh="dung">Dừng</button></div>`}</div>`;
  }
  function vhNguoiHtml() { // việc của người đang mở (ngoài lượt): làm luôn cả việc ở ngăn khác
    if (!convId) return ""; const m = vhMuc();
    const ds = (VH.ds || []).filter((x) => x.conv === convId && !vhLa(x) && x.id !== m?.id); if (!ds.length) return "";
    return `<div class="vh-ngu"><b style="font-size:12.5px">${m ? "NGƯỜI NÀY CÒN VIỆC KHÁC" : "VIỆC CỦA NGƯỜI NÀY HÔM NAY"}</b>${ds.map((x) => { const w = vhW(x);
      return `<div style="margin-top:6px"><div>${VH_TEN[x.loai] || x.loai}${x.ton ? ` · từ ${ngayNgan(x.D)}` : ""}</div>${x.txt && x.txt !== VH_TEN[x.loai] ? `<div class="sub">${esc(x.txt)}</div>` : ""}${vhKieuHtml(x)}${(vhKieu(x)?.buoc?.length || 0) > 1 || w.dien || w.b ? vhBuocHtml(x) : ""}${vhPhieuHtml(x)}${w.msg ? `<div class="sub err">${esc(w.msg)}</div>` : ""}
        <div class="nb-nut">${w.dien ? `<span class="sub">Đã điền, đọc lại rồi bấm Gửi.</span>` : `<button class="pri" data-vhd="${esc(x.id)}">${m ? "Làm luôn" : "Điền sẵn"}</button>`}</div></div>`; }).join("")}</div>`;
  }
  function vhHtml() {
    const tre = !VH.ds ? "Chưa nhận danh sách việc." : !vhHop() ? `Danh sách đang là của ngày ${ngayNgan(VH.ngay)}.` : "";
    if (tre) return `<div class="nb"><div class="sub" style="margin:8px 0">${tre} Mở web Hồ sơ học viên trên máy này (vai CSKH), Trợ lý tự nhận danh sách hôm nay.</div><div class="nb-nut"><button class="pri" data-vh="moweb">Mở web Hồ sơ</button></div></div>`;
    const tong = VH.ds.length, xong = VH.ds.filter(vhLa).length;
    const nhom = VH_NHOM.map(([k, ten]) => {
      const ds = vhCua(k), con = ds.filter((x) => !vhLa(x)), lam = con.filter((x) => x.conv);
      const mo = VH.mo[k];
      return `<div class="vh-n"><button class="ten-n" data-vhm="${k}" ${!ds.length ? "disabled" : ""}><b>${ten}</b>${ds.length ? ` · còn ${con.length}/${ds.length} <small>${mo ? "▾" : "▸"}</small>` : ""}</button>${lam.length && !VHL.chay ? `<button data-vhl="${k}">Làm</button>` : !ds.length ? `<small>không có</small>` : ""}</div>
        ${mo ? ds.map((x) => `<div class="vh-r ${vhLa(x) ? "xong" : ""}"><button class="ten-n" data-vhc="${esc(x.id)}" ${x.conv ? "" : "disabled"}>${esc(x.ten || x.ma)}</button><span class="sub">${esc(x.ma)}${k === "ton" ? " · " + (VH_TEN[x.loai] || x.loai) + " " + ngayNgan(x.D) : ""}${vhLa(x) ? " · ✓" : !x.conv ? " · chưa nối hội thoại" : VH.de[x.id] || x.bo ? " · để lại: " + esc(VH.de[x.id] || x.bo) : ""}</span></div>`).join("") : ""}`;
    }).join("");
    const dm = NB.ds?.dem, ntb = dm ? dm.ton + dm.nay : null;
    return `<div class="nb">${vhLuotHtml()}${vhNguoiHtml()}
      ${VH.xongLuot && !VHL.chay ? `<div class="sub" style="margin:6px 0">Đã đi hết lượt ${esc(VH_NHOM.find(([k]) => k === VH.xongLuot)?.[1] || "")}.</div>` : ""}
      <div class="nb-h">VIỆC HÔM NAY · còn ${tong - xong}/${tong}</div>${nhom}
      <div class="vh-n"><span class="ten-n"><b>Nhắc trả bài</b>${dm ? ` · còn ${ntb}/${ntb + (dm.da || 0)}` : " …"}</span><button data-nbt="nhac">Mở</button></div>
      <div class="sub" style="margin-top:8px">Danh sách từ web Hồ sơ lúc ${new Date(VH.luc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} · máy chỉ điền sẵn, người bấm gửi.</div></div>`;
  }
  function bindVH(on) {
    on("[data-vhm]", (b) => { VH.mo[b.dataset.vhm] = !VH.mo[b.dataset.vhm]; render(); });
    on("[data-vhl]", (b) => { const k = b.dataset.vhl; Object.assign(VHL, { chay: true, nhom: k, ids: vhCua(k).filter((x) => x.conv && !vhLa(x)).map((x) => x.id), i: 0, ngay: homVN() }); VH.tuBo = 0; VH.xongLuot = null; vhDi(); });
    on("[data-vhc]", (b) => { const x = vhX(b.dataset.vhc); if (x?.conv && x.conv !== convId) moHoiThoai(x.conv, x.ma.split(" ")[0], false); });
    on("[data-vhk]", (b) => { const x = vhX(b.dataset.id); if (!x) return; const w = vhW(x); if (w.dien) { w.msg = "Đã điền rồi. Xoá chữ trong ô soạn trước khi đổi kiểu."; return render(); } w.k = b.dataset.vhk; w.b = 0; render(); });
    on("[data-vhd]", (b) => { const x = vhX(b.dataset.vhd); if (x) vhDien(x); });
    on("[data-vha]", async (b) => { const x = vhMuc() || (VH.ds || []).find((y) => y.conv === convId && y.loai === "l2"); const m = await vhChepAnh(b.dataset.vha); if (x) vhW(x).msg = m; render(); });
    on("[data-vh]", async (b) => {
      const k = b.dataset.vh, x = vhMuc();
      if (k === "moweb") window.open("http://127.0.0.1:8765/Ho-so-hoc-vien-DU-LIEU-THAT.html", "_blank");
      if (k === "dung") { VHL.chay = false; VH.boLy = null; luuVHL(); render(); }
      if (k === "tiep") { VHL.i++; vhDi(); }
      if (k === "bo") { VH.boLy = ""; render(); setTimeout(() => $("#vhBoLy")?.focus(), 0); }
      if (k === "quaylai") { VH.boLy = null; render(); }
      if (k === "bo2" && x) {
        const ly = ($("#vhBoLy")?.value || "").trim(); VH.boLy = ly;
        if (!ly) { render(); return $("#vhBoLy")?.focus(); }
        const i = x.id.indexOf("|"), r = await api("/api/nhac-tay", "POST", { ma: x.id.slice(0, i), k: x.id.slice(i + 1), kq: "bo", lydo: ly, ai: toi?.ten });
        if (r.loi) { vhW(x).msg = r.loi; VH.boLy = null; return render(); }
        VH.de[x.id] = ly; vhW(x).dien = false; VHL.i++; vhDi();
      }
      if (k === "kiemlai" && x) vhKiem(x);
      if (k === "vandien" && x && VH.kiem?.id === x.id) { VH.kiem.tt = "dien"; VH.cho = true; VH.on = 0; render(); }
      if (k === "molai" && x) { VH.choLuc = Date.now(); moHoiThoai(x.conv, x.ma.split(" ")[0], false); render(); }
    });
    { const o = $("#vhBoLy"); if (o) o.oninput = () => { VH.boLy = o.value; }; }
  }
  function renderCSKH(p) {
    if (!NB.ds && !NB.dang && !NB.loi) taiNB();
    if (NB.ds && !NB.mau) taiMau();
    const dm = NB.ds?.dem, can = dm ? dm.ton + dm.nay : 0;
    const head = `<div class="hd"><b>Trợ lý</b><span class="pill p-blue">CSKH</span><span style="margin-left:auto"></span>
      <button class="ic" id="nbTai" title="Tải lại danh sách" aria-label="Tải lại">↻</button>
      ${toi.vai === "ql" ? `<button class="ic" id="xemNhu" title="Đang xem như CSKH. Bấm để về khung GV">Xem như GV</button>` : ""}
      <button class="ic" id="ra" title="${esc(toi.ten)} · ${esc(toi.id)} · ${esc(toi.tenVai)}. Bấm để thoát">${esc(toi.ten)}</button>
      ${docked ? "" : `<button class="ic" id="close" title="Thu gọn" aria-label="Thu gọn">✕</button>`}
      <div class="tabs" role="tablist"><button role="tab" data-nbt="viec" aria-selected="${NB.tab === "viec"}">Việc hôm nay${vhHop() ? ` · ${vhCon()}` : ""}</button><button role="tab" data-nbt="nhac" aria-selected="${NB.tab === "nhac"}">Nhắc trả bài${dm ? ` · ${can}` : ""}</button><button role="tab" data-nbt="hv" aria-selected="${NB.tab === "hv"}">Học viên</button></div></div>`;
    let body = "";
    if (NB.tab === "viec") body = vhHtml() + (convId ? luuYCho() : "");
    else if (NB.tab === "hv") body = convId ? theHVHtml() + luuYCho() : `<p class="note">Bấm vào hội thoại của học viên.</p>`;
    else if (NB.loi && !NB.ds) body = `<p class="note err">${esc(NB.loi)}</p>`;
    else if (!NB.ds) body = `<p class="note">Đang tải danh sách…</p>`;
    else {
      const d = NB.ds, x = convId && nbX(convId), nhom = (k) => d.ds.filter((y) => y.nhom === k);
      body = `<div class="nb">${luotHtml()}${x ? khungNB(x) : convId ? `<div class="sub" style="margin:8px 0">Hội thoại này không nằm trong danh sách nhắc trả bài (không có khoá đang học, hoặc chưa có tag HỌC VIÊN).</div>` : ""}${convId ? luuYCho() : ""}
        ${NB.tim ? `<div class="sub" style="margin:4px 0">Đang tìm ${esc(NB.tim)} trên Pancake…</div>` : ""}
        <div class="nb-h">CẦN NHẮC HÔM NAY ${d.ngayChu} · ${can}</div>
        ${can ? "" : `<div class="sub">Không còn ai cần nhắc.</div>`}
        ${dm.ton ? `<div class="nb-h" style="margin-top:4px;color:#A32D2D">TỒN · ${dm.ton}</div>${nhom("ton").slice(0, NB.soTon || 30).map(hangNB).join("")}${dm.ton > (NB.soTon || 30) ? `<button class="lk" data-nbthem="1" style="margin:4px 0">Xem thêm ${Math.min(30, dm.ton - (NB.soTon || 30))} người</button>` : ""}` : ""}
        ${dm.nay ? `<div class="nb-h" style="margin-top:4px">HÔM NAY · ${dm.nay}</div>${nhom("nay").map(hangNB).join("")}` : ""}
        ${dm.da ? `<div class="nb-h">ĐÃ NHẮC HÔM NAY · ${dm.da}<button class="lk" data-nbm="da">${NB.moDa ? "Ẩn" : "Xem"}</button></div>${NB.moDa ? nhom("da").map(hangNB).join("") : ""}` : ""}
        ${dm.khong ? `<div class="nb-h">KHÔNG NHẮC · ${dm.khong}<button class="lk" data-nbm="khong">${NB.moKhong ? "Ẩn" : "Xem"}</button></div>${NB.moKhong ? nhom("khong").map(hangNB).join("") : ""}` : ""}
        <div class="sub" style="margin-top:8px">${d.quetLuc ? `Quét Pancake lúc ${new Date(d.quetLuc).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}` : "Chưa quét Pancake"}${d.chuaQuet ? ` · còn ${d.chuaQuet}/${d.dangHoc} hội thoại chưa quét` : ""}</div></div>`;
    }
    p.innerHTML = head + body; bindHead();
    const on = (sel, fn) => root.querySelectorAll(sel).forEach((b) => b.onclick = () => fn(b));
    on("#nbTai", () => { NB.luc = 0; NB.mau = null; taiNB(); });
    on("[data-nbt]", (b) => { NB.tab = b.dataset.nbt; render(); });
    on("[data-nbthem]", () => { NB.soTon = (NB.soTon || 30) + 30; render(); });
    on("[data-nbm]", (b) => { if (b.dataset.nbm === "da") NB.moDa = !NB.moDa; else NB.moKhong = !NB.moKhong; render(); });
    on("[data-nbc]", (b) => { if (b.dataset.nbc !== convId) moHoiThoai(b.dataset.nbc); });
    on("[data-nbs]", (b) => { const x = nbX(convId); if (!x) return; nbW(x).s = b.dataset.nbs; nbLuat(x, "day", { s: b.dataset.nbs }); });
    const ta = $("#nbTxt"); if (ta) ta.oninput = () => { const x = nbX(convId); if (x) nbW(x).txt = ta.value; };
    on("[data-nbl]", async (b) => {
      const k = b.dataset.nbl, it = luotMuc();
      if (k === "batdau") { LUOT.chay = true; LUOT.i = 0; NB.tuBo = 0; luotDi(); }
      if (k === "dung") { LUOT.chay = false; NB.boLy = null; luuLuot(); render(); }
      if (k === "tiep") { if (it && nbX(it.conv)?.nhom === "da") { LUOT.i++; luotDi(); } else { NB.boLy = ""; render(); setTimeout(() => $("#nbBoLy")?.focus(), 0); } }
      if (k === "quaylai") { NB.boLy = null; render(); }
      if (k === "bo2") {
        const ly = ($("#nbBoLy")?.value || "").trim(); NB.boLy = ly;
        if (!ly) { render(); return $("#nbBoLy")?.focus(); }
        const r = await api("/api/nhac-tra-bai/danh-dau", "POST", { conv: it.conv, kq: "bo", lydo: ly, ai: toi?.ten });
        if (r.loi) { const x = nbX(it.conv); if (x) nbW(x).msg = r.loi; return render(); }
        const x = nbX(it.conv), w = x && NB.w[x.conv]; if (w) w.dien = false; // câu còn trong ô soạn thì người dùng tự xoá
        LUOT.i++; luotDi();
      }
      if (k === "kiemlai" && it) luotKiem(it.conv);
      if (k === "vandien" && it && NB.kiem?.conv === it.conv) { NB.kiem.tt = "dien"; NB.cho = it.conv; NB.on = 0; render(); }
      if (k === "molai" && it) { NB.choLuc = Date.now(); moHoiThoai(it.conv); render(); }
    });
    { const o = $("#nbBoLy"); if (o) o.oninput = () => { NB.boLy = o.value; }; }
    bindNB();
    bindVH(on);
  }
  function bindNB() {
    root.querySelectorAll("[data-nb]").forEach((b) => b.onclick = async () => {
      const x = nbX(convId); if (!x) return; const w = nbW(x), k = b.dataset.nb; w.msg = "";
      if (k === "mokhoa") w.moKhoa = true;
      if (k === "mokhoahuy") delete w.moKhoa;
      if (k === "mokhoa2") return nbLuat(x, x.khoa?.nguon === "gc" || x.khoa?.nguon === "may" ? "van" : "xoa");
      if (k === "ngung" || k === "tam") w.dat = k;
      if (k === "dathuy") delete w.dat;
      if (k === "ngungk") return nbLuat(x, "khong", { lydo: $("#nbLyDo")?.value || "" });
      if (k === "tamk") { const den = $("#nbDen")?.value; if (!den) { w.msg = "Chọn ngày mở lại."; return render(); } return nbLuat(x, "tam", { den, lydo: $("#nbLyDo")?.value || "" }); }
      if (k === "lui") w.i = w.i <= 1 ? 35 : w.i - 1;
      if (k === "toi") w.i = w.i >= 35 ? 1 : w.i + 1;
      if (k === "dien") { const n0 = demTinPage(), r = await dienMau(w.s + w.i, x.conv); if (r.loi) w.msg = r.loi; else { w.dien = true; w.mau = r.mau; w.n0 = n0; } }
      if (k === "rieng") { w.rieng = true; w.dien = false; }
      if (k === "mau") { w.rieng = false; w.dien = false; }
      if (k === "dienrieng") { const t = (w.txt || "").trim(); if (!t) w.msg = "Gõ câu nhắc trước đã."; else { const r = dienSoan(t, x.conv); if (r.loi) w.msg = r.loi; else { w.dien = true; w.n0 = demTinPage(); } } }
      if (k === "da") return nbDanhDau(x, "da", { s: w.s, i: w.i });
      if (k === "darieng") return nbDanhDau(x, "da", { rieng: true });
      if (k === "chua") return nbDanhDau(x, "chua");
      if (k === "tiep") { const y = nextNB(x); if (y) return moHoiThoai(y.conv); }
      if (k === "khong") return nbLuat(x, "khong");
      if (k === "van") return nbLuat(x, "van");
      if (k === "xoaluat") return nbLuat(x, "xoa");
      if (k === "gian") w.gian = String(x.luat?.ngay || 10);
      if (k === "gianhuy") delete w.gian;
      if (k === "giank") { const n = Number($("#nbGian")?.value); return nbLuat(x, "gian", { ngay: n }); }
      render();
    });
  }

  function bindHead() {
    bindHV();
    const sL = convId && cheDo() !== "gv" ? store.get(convId) : null;
    if (sL) {
      root.querySelectorAll("[data-sc]").forEach((el) => el.onclick = (e) => { if (e.target.closest(".q")) return; const k = "sc" + el.dataset.sc; sL.open[k] = !sL.open[k]; render(); });
      const scAll = $("#scAll"); if (scAll) scAll.onclick = () => { sL.scAll = !sL.scAll; render(); };
      const lai = $("#luuYLai"); if (lai) lai.onclick = () => { sL.loi = null; load(convId); };
    }
    const o = $("#orders"); if (o) o.onclick = () => { hideOrders = !hideOrders; place(); render(); };
    const cl = $("#close"); if (cl) cl.onclick = () => { floatOpen = false; place(); };
    const rr = $("#reread"); if (rr) rr.onclick = () => load(convId, true);
    const xn = $("#xemNhu"); if (xn) xn.onclick = () => { xemNhu = xemNhu === "sales" ? "cskh" : xemNhu === "cskh" ? null : "sales"; chrome.storage.local.set({ xemNhu }); if (cheDo() === "gv" && convId && !store.get(convId)?.data) load(convId); render(); };
    const ra = $("#ra"); if (ra) ra.onclick = () => { toi = null; dnLoi = ""; chrome.storage.local.remove("phien"); render(); };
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
