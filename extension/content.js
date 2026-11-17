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
  const TASKS = ["Sửa bài", "Sửa bài + Tâm sự", "Sửa bài + Giải đáp", "Tâm sự", "Giải đáp", "Bảo lưu", "Gửi tài liệu", "Râu ria", "Check trình độ"];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const api = (path, method = "GET", body) => new Promise((ok) => {
    try { chrome.runtime.sendMessage({ type: "api", path, method, body }, (r) => ok(r || { loi: "Tiện ích mất kết nối, tải lại trang Pancake" })); }
    catch { ok({ loi: "Tiện ích vừa được cập nhật, tải lại trang Pancake (F5)" }); }
  });
  const ngay = (n) => { const d = new Date(Date.now() + n * 864e5); const w = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][d.getDay()]; return { n, label: n === 1 ? "Mai" : n + " ngày", wd: w, dm: `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}` }; };

  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box}
  .p{font:13px/1.5 "Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif;color:#1d211c;background:#fff;border:1px solid #dfe2dc;border-radius:12px;margin:8px;max-height:calc(100% - 16px);overflow:auto}
  .float{position:fixed;right:16px;bottom:16px;width:400px;max-width:calc(100vw - 32px);max-height:80vh;overflow:auto;z-index:99999;box-shadow:0 8px 28px rgba(0,0,0,.18);margin:0}
  .fab{position:fixed;right:16px;bottom:16px;z-index:99999;background:#2f6b5a;color:#fff;border:0;border-radius:999px;padding:10px 16px;font:600 13px system-ui;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.2)}
  button,input,select,textarea{font:inherit;color:inherit}
  button{cursor:pointer;border:1px solid #c9cdc5;background:#fff;border-radius:8px;padding:0 9px;min-height:28px}
  button:hover{background:#f0f1ee}
  input,select{border:1px solid #c9cdc5;border-radius:8px;padding:4px 8px;width:100%;min-width:0;background:#fff;height:30px}
  :focus-visible{outline:2px solid #2f6b5a;outline-offset:1px}
  .hd{display:flex;align-items:center;gap:6px;padding:7px 10px;border-bottom:1px solid #dfe2dc;flex-wrap:wrap}
  .hd b{font-weight:600}
  .hd select{width:auto;height:26px;padding:0 4px}
  .sp{flex:1}
  .ghost{border-color:transparent;background:transparent;color:#555c53;font-size:12px}
  .st{font-size:12px;color:#8a9087;padding:6px 10px 0}
  .ctx{padding:4px 8px 6px}
  .row{display:grid;grid-template-columns:70px minmax(0,1fr);gap:8px;padding:4px 6px;border-radius:8px;cursor:pointer}
  .row:hover{background:#f0f1ee}
  .k{color:#555c53}
  .sub{color:#8a9087;font-size:12px}
  .tag{display:inline-block;font-size:11px;border-radius:6px;padding:0 6px;margin-left:4px;background:#f0f1ee;color:#555c53}
  .tag.w{background:#fbf1dc;color:#7a5410} .tag.ok{background:#e3efe9;color:#2f6b5a}
  .q{grid-column:1/-1;font-size:12px;color:#555c53;background:#f6f7f4;border-radius:8px;padding:6px 8px;display:grid;gap:4px}
  .box{margin:2px 10px 8px;padding:8px 10px;border-radius:10px;cursor:pointer}
  .box.w{background:#fbf1dc;color:#7a5410} .box.d{background:#f9e3e0;color:#8a2b20} .box.q2{background:#f3f4f2;color:#555c53;font-size:12px}
  .ask{margin:0 10px 10px;padding:8px;border-radius:10px;background:#f3f4f2;display:grid;gap:6px}
  .ask form{display:flex;gap:6px}
  .chips{display:flex;flex-wrap:wrap;gap:4px}
  .chips button{min-height:24px;font-size:12px;border-radius:999px;color:#555c53}
  .ans{background:#fff;border-radius:8px;padding:6px 8px}
  hr{border:0;border-top:1px solid #dfe2dc;margin:0}
  .form{padding:8px 10px 10px;display:grid;gap:6px}
  .f{display:grid;grid-template-columns:62px minmax(0,1fr);gap:8px;align-items:center}
  .seg{display:flex;gap:4px}
  .seg button{flex:1;font-size:12px;padding:0 3px}
  .seg button[aria-pressed=true]{background:#e3efe9;color:#2f6b5a;border-color:#2f6b5a;font-weight:600}
  .days button{display:flex;flex-direction:column;align-items:center;line-height:1.2;min-height:38px}
  .days small{font-size:10.5px;color:#8a9087}
  .old{display:grid;grid-template-columns:minmax(0,1fr) 96px;gap:6px;align-items:center}
  .old select{height:26px;padding:0 4px}
  .pri{background:#2f6b5a;color:#fff;border-color:#2f6b5a;font-weight:600;min-height:34px;width:100%}
  .pri:hover{background:#2f6b5a;filter:brightness(1.1)}
  .err{color:#8a2b20;font-size:12px}
  .out{display:grid;gap:6px;padding:0 10px 10px}
  .bub{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:start}
  .bub div[contenteditable]{background:#dcebe4;border-radius:12px;padding:6px 10px;white-space:pre-wrap;outline:none}
  .bub div[contenteditable]:focus{box-shadow:0 0 0 2px #2f6b5a}
  .bub button{font-size:11px;min-height:24px}
  .chk{font-size:12px;display:grid;gap:1px}
  .y{color:#2f6b3a} .n{color:#8a2b20}
  .acts{display:flex;gap:6px;justify-content:flex-end}
  .note{font-size:12px;color:#8a9087;padding:4px 10px 10px}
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

  async function load(id, force) {
    const s = store.get(id) ?? {}; store.set(id, s);
    s.loading = true; s.loi = null; render();
    const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/the${force ? "?doc_lai=1" : ""}`);
    s.loading = false;
    if (r.loi) s.loi = r.loi; else { s.data = r; s.form = null; s.out = null; }
    if (id === convId) render();
  }

  function tick() {
    place();
    const id = currentConv();
    if (id && id !== convId) { convId = id; const s = store.get(id); if (!s?.data && !s?.loading) load(id); else render(); }
  }

  function initForm(s) {
    const c = s.data.card;
    return { tacVu: TASKS.includes(c?.phien_moi?.tac_vu) ? c.phien_moi.tac_vu : "Sửa bài", flow: null, khen: "", loiMoi: "", canTap: "", extra: "", ghiChu: "", hen: null,
      loiCu: (c?.loi_cu || []).map((e) => ({ ten: e.ten, trangThai: /xác nhận hết/.test(e.trang_thai || "") ? "Đã hết" : "Vẫn còn" })) };
  }

  function quotes(s, codes) {
    const n = s.data?.nguon || {};
    const rows = (codes || []).map((c) => n[c] && `<div><span class="sub">${esc(n[c].t)} · ${n[c].vai === "gv" ? "Thầy" : "HV"}:</span> ${esc(n[c].text)}</div>`).filter(Boolean);
    return rows.length ? `<div class="q">${rows.join("")}</div>` : `<div class="q">Không có câu gốc kèm theo.</div>`;
  }

  function render() {
    const p = $("#p");
    const s = convId ? store.get(convId) : null;
    const head = `<div class="hd"><b>Trợ lý</b>${s?.data ? `<span class="sub">Phiên này:</span><select id="task">${TASKS.map((t) => `<option ${t === s.form?.tacVu ? "selected" : ""}>${t}</option>`).join("")}</select>` : ""}<span class="sp"></span>
      ${docked ? `<button class="ghost" id="orders">${hideOrders ? "Hiện đơn hàng" : "Ẩn đơn hàng"}</button>` : `<button class="ghost" id="close">Thu gọn</button>`}
      ${s?.data ? `<button class="ghost" id="reread">Đọc lại</button>` : ""}</div>`;
    if (!convId) { p.innerHTML = head + `<p class="note">Bấm vào một hội thoại học viên để Trợ lý đọc lịch sử.</p>`; return bindHead(); }
    if (s?.loading && !s.data) { p.innerHTML = head + `<p class="note">Đang đọc lịch sử chat và tóm tắt… (lần đầu mất khoảng 10–40 giây)</p>`; return bindHead(); }
    if (s?.loi && !s.data) { p.innerHTML = head + `<p class="note err">${esc(s.loi)}</p><p class="note"><button id="retry">Thử lại</button></p>`; bindHead(); $("#retry").onclick = () => load(convId, false); return; }
    if (!s?.data) { p.innerHTML = head; return bindHead(); }

    const d = s.data, c = d.card || {}; s.form ??= initForm(s);
    const f = s.form, dt = c.dang_tap || {}, lt = c.lan_truoc;
    const st = s.loading ? "Đang đọc lại…" : `${d.tuBoNho ? "Đã đọc trước đó" : "Vừa đọc"} ${d.soTin} tin gần nhất · bấm một dòng để xem câu gốc`;
    const rows = [
      ["xh", "Gọi là", `<b>${esc(c.xung_ho?.cap || "chưa rõ")}</b> <span class="sub">(${esc(c.xung_ho?.tep || "chưa rõ")})</span>`, c.xung_ho?.nguon],
      ["dt", "Đang tập", dt.bai ? `<b>${esc(dt.bai)}</b> <span class="sub">${esc(dt.trang || "")}</span>${dt.bat_dau ? `<br><span class="sub">Đã ở bài này ${esc(dt.so_ngay)} ngày, ${esc(dt.so_phien)} lần sửa (từ ${esc(dt.bat_dau)})</span>` : ""}` : `<span class="sub">Chat không ghi rõ bài</span>`, dt.nguon],
      ["lt", "Lần trước", lt ? `<span class="sub">${esc(lt.ngay)} · </span>Giao: ${esc(lt.giao)}${lt.khen ? `<br>Khen: ${esc(lt.khen)}` : ""}` : `<span class="sub">Chưa có lần sửa trước</span>`, lt?.nguon],
    ];
    if ((c.loi_cu || []).length) rows.push(["lc", "Lỗi cũ", c.loi_cu.map((e) => `${esc(e.ten)}<span class="tag ${/lặp/.test(e.trang_thai) ? "w" : /xác nhận hết/.test(e.trang_thai) ? "ok" : ""}">${esc(e.trang_thai)}</span>`).join("<br>"), c.loi_cu.flatMap((e) => e.nguon || [])]);
    s.open ??= {};
    const ctx = rows.map(([k, label, html, src]) => `<div class="row" data-k="${k}"><span class="k">${label}</span><span>${html}</span>${s.open[k] ? quotes(s, src) : ""}</div>`).join("");
    let boxes = "";
    if (c.can_luu_y) boxes += `<div class="box ${c.can_luu_y.da_qua ? "q2" : "w"}" data-k="cl"><b>${c.can_luu_y.da_qua ? "Chuyện đã qua:" : "Cần lưu ý:"}</b> ${esc(c.can_luu_y.noi_dung)}${c.can_luu_y.goi_y ? `<br><b>Nên:</b> ${esc(c.can_luu_y.goi_y)}` : ""}${s.open.cl ? quotes(s, c.can_luu_y.nguon) : ""}</div>`;
    if (c.canh_bao_lap) boxes += `<div class="box d">${esc(c.canh_bao_lap)}</div>`;

    const pron = String(c.xung_ho?.cap || "").split(/[ –-]/)[0] || "học viên";
    const ask = `<div class="ask"><form id="askf"><input id="askq" placeholder="Hỏi về ${esc(pron)} này…" value="${esc(s.ask?.q || "")}"><button>Hỏi</button></form>
      <div class="chips">${["Đã bảo lưu mấy lần?", "Lỗi lặp nhiều nhất là gì?", "Lần đầu gặp lỗi này khi nào?"].map((q) => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
      ${s.ask?.loading ? `<div class="ans sub">Đang tìm trong lịch sử…</div>` : s.ask?.r ? `<div class="ans">${esc(s.ask.r.traLoi || s.ask.r.loi)}${s.ask.r.nguon && Object.keys(s.ask.r.nguon).length ? `<div class="q" style="margin-top:6px">${Object.values(s.ask.r.nguon).map((m) => `<div><span class="sub">${esc(m.t)} · ${m.vai === "gv" ? "Thầy" : "HV"}:</span> ${esc(m.text)}</div>`).join("")}</div>` : ""}</div>` : ""}</div>`;

    let form = "";
    if (!/Sửa bài/.test(f.tacVu)) form = `<p class="note">Bản thử nghiệm mới hỗ trợ soạn cho phiên có Sửa bài. Đổi "Phiên này" nếu Trợ lý đoán sai.</p>`;
    else {
      const extraKind = /Tâm sự/.test(f.tacVu) ? "Tâm sự" : /Giải đáp/.test(f.tacVu) ? "Giải đáp" : "";
      form = `<div class="form">
        <div class="f"><span class="k">Bài này</span><div class="seg" id="flow">${["Chưa đạt, sửa lại", "Đạt, còn lưu ý", "Đạt, qua bài"].map((x, i) => `<button type="button" aria-pressed="${f.flow === i}" data-i="${i}">${x}</button>`).join("")}</div></div>
        <div class="f"><label class="k" for="khen">Khen</label><input id="khen" value="${esc(f.khen)}" placeholder="Điểm tốt hôm nay"></div>
        ${f.loiCu.length ? `<div class="f" style="align-items:start"><span class="k" style="padding-top:4px">Lỗi cũ</span><div style="display:grid;gap:4px">${f.loiCu.map((e, i) => `<div class="old"><span>${esc(e.ten)}</span><select data-old="${i}">${["Vẫn còn", "Đã hết", "Khác"].map((o) => `<option ${o === e.trangThai ? "selected" : ""}>${o}</option>`).join("")}</select></div>`).join("")}</div></div>` : ""}
        <div class="f"><label class="k" for="loiMoi">Lỗi mới</label><input id="loiMoi" value="${esc(f.loiMoi)}" placeholder="Nếu có"></div>
        <div class="f"><label class="k" for="canTap">Cần tập</label><input id="canTap" value="${esc(f.canTap)}" placeholder="Học viên cần tập gì tiếp"></div>
        ${extraKind ? `<div class="f"><label class="k" for="extra">${extraKind}</label><input id="extra" value="${esc(f.extra)}" placeholder="Ý chính thầy muốn nói"></div>` : ""}
        <div class="f"><span class="k">Hẹn</span><div class="seg days" id="days">${[1, 2, 3, 4, 5].map(ngay).map((x) => `<button type="button" aria-pressed="${f.hen === x.n}" data-n="${x.n}">${x.label}<small>${x.wd} ${x.dm}</small></button>`).join("")}</div></div>
        <div class="f"><label class="k" for="ghiChu">Ghi chú</label><input id="ghiChu" value="${esc(f.ghiChu)}" placeholder="Muốn dặn AI thêm gì không"></div>
        <div class="err" id="ferr">${esc(s.ferr || "")}</div>
        <button class="pri" id="gen" ${s.gen ? "disabled" : ""}>${s.gen ? "Đang viết…" : "Viết câu trả lời"}</button></div>`;
    }
    let out = "";
    if (s.out?.loi) out = `<p class="note err">${esc(s.out.loi)}</p>`;
    else if (s.out?.bubbles) out = `<div class="out"><hr style="margin-bottom:4px">${s.out.bubbles.map((b, i) => `<div class="bub"><div contenteditable="true" data-b="${i}">${esc(b)}</div><button data-ins="${i}" title="Chèn riêng bong bóng này">Chèn</button></div>`).join("")}
      <div class="chk">${(s.out.kiemTra || []).map(([ok, t]) => `<span class="${ok ? "y" : "n"}">${ok ? "✓" : "✗"} ${esc(t)}</span>`).join("")}</div>
      <div class="acts"><button id="again">Viết lại</button><button class="pri" style="width:auto" id="insAll">Chèn tất cả vào ô chat</button></div>
      <span class="sub" id="insMsg"></span></div>`;

    const choYeuCau = c.phien_moi?.tac_vu === "Chưa có yêu cầu mới" ? `<div class="box q2">${esc(c.phien_moi.ly_do)}</div>` : "";
    p.innerHTML = head + `<div class="st">${esc(st)}${d.ai ? ` · ${esc(d.ai.model)}` : ""}</div>${choYeuCau}<div class="ctx">${ctx}</div>${boxes}${ask}<hr>${form}${out}`;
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
    root.querySelectorAll("[data-old]").forEach((el) => { f.loiCu[+el.dataset.old].trangThai = el.value; });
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
    root.querySelectorAll(".row,.box[data-k]").forEach((el) => el.onclick = (e) => { if (e.target.closest(".q")) return; const k = el.dataset.k; s.open[k] = !s.open[k]; readForm(s); render(); });
    const task = $("#task"); if (task) task.onchange = () => { readForm(s); s.form.tacVu = task.value; render(); };
    root.querySelectorAll("#flow button").forEach((b) => b.onclick = () => { readForm(s); s.form.flow = +b.dataset.i; s.ferr = ""; render(); });
    root.querySelectorAll("#days button").forEach((b) => b.onclick = () => { readForm(s); s.form.hen = +b.dataset.n; s.ferr = ""; render(); });
    const askf = $("#askf");
    const doAsk = async (q) => {
      if (!q.trim()) return; readForm(s); s.ask = { q, loading: true }; render();
      const r = await api(`/api/hoi-thoai/${encodeURIComponent(convId)}/hoi`, "POST", { cauHoi: q });
      s.ask = { q, r }; render();
    };
    if (askf) askf.onsubmit = (e) => { e.preventDefault(); doAsk($("#askq").value); };
    root.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => doAsk(b.dataset.q));
    const gen = $("#gen");
    const doGen = async () => {
      readForm(s); const f = s.form;
      if (f.flow === null) { s.ferr = "Chọn “Bài này” trước nhé."; return render(); }
      if (f.flow !== 2 && !f.canTap.trim()) { s.ferr = "Điền ô “Cần tập” trước nhé."; return render(); }
      if (!f.hen) { s.ferr = "Chọn ngày hẹn nhé."; return render(); }
      s.ferr = ""; s.gen = true; render();
      const id = convId;
      const r = await api(`/api/hoi-thoai/${encodeURIComponent(id)}/viet`, "POST", { form: f });
      s.gen = false; s.out = r.loi ? { loi: r.loi } : r; if (id === convId) render();
    };
    if (gen) gen.onclick = doGen;
    const again = $("#again"); if (again) again.onclick = doGen;
    root.querySelectorAll("[data-b]").forEach((el) => el.oninput = () => { s.out.bubbles[+el.dataset.b] = el.textContent; });
    root.querySelectorAll("[data-ins]").forEach((b) => b.onclick = () => { $("#insMsg").textContent = chen(s.out.bubbles[+b.dataset.ins].trim()); });
    const all = $("#insAll"); if (all) all.onclick = () => { $("#insMsg").textContent = chen(s.out.bubbles.map((x) => x.trim()).join("\n")); };
  }

  // Kiểm tra định kỳ thay vì theo dõi mọi thay đổi trên trang (nhẹ hơn, không can thiệp trình phát video).
  render(); tick();
  setInterval(tick, 700);
  window.addEventListener("resize", place);
})();
