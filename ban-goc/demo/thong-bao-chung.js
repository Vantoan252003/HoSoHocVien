/* THONG_BAO:bat-dau — 29/11 thầy: dải báo đầu trang của 2 web (Hồ sơ học viên, Đăng ký ca) là KÊNH THÔNG BÁO kiểu loa trong game.
   Dải giữ nguyên chỗ và màu: đỏ = thông báo gấp, vàng = thông báo thường. Luôn hiện thông báo quan trọng gần nhất của quản lý,
   bấm vào thì mở danh sách thông báo gần đây. Có thông báo mới chưa xem thì loa nhấp nháy và có nhãn "Mới".
   NGUỒN (chưa nối, sẽ làm sau): tài khoản của tool vào nhóm Zalo thông báo của quản lý; máy chủ Trợ lý đọc nhóm rồi ghi file
   thong-bao.json nằm cạnh 2 web (copilot/data-private/ho-so-hoc-vien/). Dạng file:
     {"nguon":"zalo","cap_nhat":"2026-11-29T08:00:00+07:00",
      "ds":[{"id":"…","ai":"Thầy Minh","luc":"2026-11-29T07:55:00+07:00","txt":"…","muc":"gap"|"thuong"}]}
   Web mở qua máy chủ (http) tự đọc lại file mỗi 2 phút. Chưa có file (hoặc mở file trực tiếp) thì dải chỉ hiện thông báo
   của hệ thống mà từng web đưa vào (dữ liệu thật, bản thử…), giống trước.
   Sửa file này (demo/thong-bao-chung.js) rồi chạy: python3 demo/dong-bo-nhan-su.py */
(function () {
  const CSS = `
.tb-host{background:none!important;color:inherit!important;font-weight:400!important}.note.tb-host{padding:0!important}
.tb{--tb-bg:var(--warn-bg);--tb-fg:var(--warn-fg);border-radius:10px;overflow:hidden;background:var(--tb-bg);color:var(--tb-fg);border:1px solid color-mix(in srgb,var(--tb-fg) 28%,transparent)}
.tb.tb-gap{--tb-bg:var(--danger-bg);--tb-fg:var(--danger-fg)}
.tb-dau{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:6px 12px 6px 7px;cursor:pointer;font:inherit;color:inherit}
.tb-dau:focus-visible{outline:2px solid var(--tb-fg);outline-offset:-3px;border-radius:10px}
.tb-loa{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--tb-fg);color:var(--tb-bg)}
.tb-nd{min-width:0;flex:1;display:flex;flex-direction:column;gap:1px;line-height:1.35}
.tb-meta{font-size:11px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tb-meta b{letter-spacing:.07em;font-weight:700}
.tb-txt{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tb.mo .tb-txt{white-space:normal}
.tb-them{flex:none;font-size:11.5px;font-weight:600;text-decoration:underline;text-underline-offset:2px}
.tb-moi{font-style:normal;margin-left:6px;padding:0 6px;border-radius:999px;background:var(--tb-fg);color:var(--tb-bg);font-size:10px;font-weight:700;letter-spacing:.03em}
.tb-ds{list-style:none;margin:0;padding:8px 12px 10px 47px;display:flex;flex-direction:column;gap:8px;max-height:280px;overflow:auto;border-top:1px dashed color-mix(in srgb,var(--tb-fg) 30%,transparent)}
.tb-ds li{font-size:12.5px;line-height:1.4}.tb-ds .m{display:block;font-size:11px;opacity:.8}.tb-ds .gap .m::before{content:"Gấp · ";font-weight:700}
.tb.moi .tb-loa{animation:tbLoa 1.6s ease-in-out infinite}
@keyframes tbLoa{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
@media (prefers-reduced-motion:reduce){.tb.moi .tb-loa{animation:none}}
@media (max-width:600px){.tb-them{display:none}}`;
  const LOA = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z" fill="currentColor"/><path d="M17 9a4 4 0 0 1 0 6"/><path d="M19.5 6.5a8 8 0 0 1 0 11"/></svg>';
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const p2 = (v) => String(v).padStart(2, '0');
  const lucTxt = (iso) => { const d = new Date(iso); if (isNaN(d)) return ''; const h = `${p2(d.getHours())}:${p2(d.getMinutes())}`; return d.toDateString() === new Date().toDateString() ? h : `${h} ${p2(d.getDate())}/${p2(d.getMonth() + 1)}`; };
  const doc = (k) => { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } };
  const ghi = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
  let st = null;

  function cuaQL() { return (st.ngoai || []).filter((x) => x && x.txt).slice().sort((a, b) => Date.parse(b.luc) - Date.parse(a.luc)); }
  // Thông báo hiện trên dải: tin "gấp" của quản lý trong 3 ngày gần nhất, không có thì tin mới nhất của quản lý, không có nữa thì tin hệ thống.
  function dauTien(ql) { const moc = Date.now() - 3 * 864e5; return ql.find((x) => x.muc === 'gap' && Date.parse(x.luc) > moc) || ql[0] || null; }

  function ve() {
    const ql = cuaQL(), he = st.heThong || [], d = dauTien(ql);
    const hien = d ? { ai: d.ai || 'Quản lý', luc: lucTxt(d.luc), txt: d.txt, muc: d.muc === 'gap' ? 'gap' : 'thuong' } : { ai: 'Hệ thống', luc: '', txt: (he[0] || {}).txt || '', muc: (he[0] || {}).muc === 'gap' ? 'gap' : 'thuong' };
    const moi = !!(d && d.id && String(d.id) !== doc('tb-da-xem'));
    const tong = ql.length + he.length;
    const ds = ql.map((x) => `<li class="${x.muc === 'gap' ? 'gap' : ''}"><span class="m">${esc(x.ai || 'Quản lý')} · ${lucTxt(x.luc)}</span>${esc(x.txt)}</li>`)
      .concat(he.map((x) => `<li class="${x.muc === 'gap' ? 'gap' : ''}"><span class="m">Hệ thống</span>${esc(x.txt)}</li>`)).join('');
    st.el.classList.add('tb-host');
    st.el.innerHTML = `<div class="tb tb-${hien.muc}${st.mo ? ' mo' : ''}${moi ? ' moi' : ''}" role="region" aria-label="Thông báo">
      <button type="button" class="tb-dau" aria-expanded="${st.mo}"><span class="tb-loa">${LOA}</span>
        <span class="tb-nd"><span class="tb-meta"><b>THÔNG BÁO</b> · ${esc(hien.ai)}${hien.luc ? ' · ' + hien.luc : ''}${moi ? '<i class="tb-moi">Mới</i>' : ''}</span><span class="tb-txt">${esc(hien.txt)}</span></span>
        <span class="tb-them"${tong > 1 || st.mo ? '' : ' hidden'}>${st.mo ? 'Thu gọn' : tong > 1 ? 'Xem ' + tong + ' thông báo' : 'Xem đủ'}</span></button>
      ${st.mo && tong > 1 ? `<ul class="tb-ds">${ds}</ul>` : ''}</div>`;
    // chỉ có 1 thông báo mà chữ dài bị cắt thì vẫn cho bấm "Xem đủ"
    if (tong <= 1 && !st.mo) { const t = st.el.querySelector('.tb-txt'), n = st.el.querySelector('.tb-them'); if (t && n && t.scrollWidth > t.clientWidth + 1) n.hidden = false; }
    st.el.querySelector('.tb-dau').onclick = () => { st.mo = !st.mo; if (d && d.id) ghi('tb-da-xem', String(d.id)); ve(); };
  }

  async function tai() {
    try {
      const r = await fetch('thong-bao.json', { cache: 'no-store' }); if (!r.ok) return;
      const j = await r.json(); if (j && Array.isArray(j.ds)) { st.ngoai = j.ds; ve(); }
    } catch (_) {}
  }

  window.ThongBao = {
    // el: khung dải báo của web; heThong: [{txt, muc:'gap'|'thuong'}] thông báo của chính web (dữ liệu thật, bản thử…)
    gan(el, heThong) {
      if (!el) return;
      if (!document.getElementById('tb-css')) { const s = document.createElement('style'); s.id = 'tb-css'; s.textContent = CSS; document.head.appendChild(s); }
      const lan1 = !st; st = Object.assign(st || { mo: false, ngoai: null }, { el, heThong: heThong || [] }); ve();
      if (lan1 && /^https?:$/.test(location.protocol)) { tai(); setInterval(tai, 120e3); }
    },
    // nạp thẳng danh sách thông báo (máy chủ đẩy về, hoặc để thử giao diện)
    nap(ds) { if (st && Array.isArray(ds)) { st.ngoai = ds; ve(); } }
  };
})();
/* THONG_BAO:het */
