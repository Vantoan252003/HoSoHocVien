// Tab Đăng ký của GV: chép theo renderGV + panelDoi bản gốc (lưới tuần 7 ngày × 19 khung giờ, nhóm 5 ca; bảng tóm tắt bên phải).
// Thao tác kiểu bảng tính: giữ chuột kéo chọn vùng chữ nhật, mũi tên di chuyển, Space chọn, Ctrl+Z hoàn tác.
// Lịch đang chọn tự lưu lên máy chủ (nháp); "Gửi đăng ký" mới là gửi quản lý.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type MouseEvent } from 'react'
import { useSession } from '../../core/session'
import { useGhi, useTuan, type LichGv, type Tuan } from '../api'
import { CA, gioCa, heSo, khac, key, lbl, ngayCua, slotCua, SLOTS, THU, type TT } from '../luat'
import { toast } from '../toast'
import { useTuanDangXem } from '../tuan'
import { DemNguoc, IcKhoa, Pill, useHep } from './bits'
import { DsDoi } from './DsDoi'

/** Giữ lại khi đổi tab (biến toàn cục của bản gốc) */
const nho = {
  tuan: '' as string, sel: new Set<number>(), tt: 'chua' as Exclude<TT, 'chot'>, selGui: null as Set<number> | null, guiLuc: '',
  suaLai: false, doiGio: null as Set<number> | null, ycLy: '', undo: [] as Set<number>[], day: 0,
}

function DaysBar({ sel, day, datDay, ngay }: { sel: Set<number>; day: number; datDay: (d: number) => void; ngay: string[] }) {
  return (
    <div className="days" role="group" aria-label="Chọn ngày">{THU.map((t, d) => {
      const h = SLOTS.reduce((n, _, si) => n + (sel.has(key(d, si)) ? 1 : 0), 0)
      return <button key={d} data-day={d} aria-pressed={d === day} className="" onClick={() => datDay(d)}><b>{t}</b><span>{ngay[d]} · {h} giờ</span></button>
    })}</div>
  )
}

export function DangKy() {
  const { tuan } = useTuanDangXem()
  const q = useTuan(tuan)
  if (!q.data?.toi) return <p className="muted">Đang tải…</p>
  return <Bang key={q.data.tuan} t={q.data} toi={q.data.toi} />
}

function Bang({ t, toi }: { t: Tuan; toi: LichGv }) {
  if (nho.tuan !== t.tuan) {
    Object.assign(nho, { tuan: t.tuan, sel: new Set(toi.sel), tt: toi.tt, selGui: toi.selGui ? new Set(toi.selGui) : null, guiLuc: toi.guiLuc, suaLai: false, doiGio: null, ycLy: '', undo: [] })
  }
  const [, ve] = useState(0)
  const veLai = () => ve((x) => x + 1)
  const hep = useHep()
  const ten = useSession().user?.name || ''
  const [vuaKhoa, datVuaKhoa] = useState(false)
  const focusK = useRef<number | null>(null)
  const drag = useRef<{ mode: boolean; anchor: number; base: Set<number>; last: number | null } | null>(null)
  const lastPointer = useRef('mouse')
  const gridRef = useRef<HTMLDivElement>(null)

  const luu = useGhi<{ tuan: string; sel: number[]; gui?: boolean; nhap?: boolean }, { ok: boolean; tt: 'nhap' | 'gui'; guiLuc: string }>('/ca/luu', { im: true })
  const huy = useGhi<{ tuan: string }>('/ca/huy-sua')
  const xin = useGhi<{ tuan: string; them: number[]; bo: number[]; ly: string }>('/ca/xin-doi')
  const rut = useGhi<{ tuan: string }>('/ca/rut-doi')

  const khoa = t.khoa
  // Đã chốt: lịch theo máy chủ (quản lý có thể đã thêm tăng ca / duyệt đổi giờ)
  if (khoa) { nho.sel = new Set(toi.sel); nho.tt = toi.tt }
  if (!khoa) nho.doiGio = null
  if (nho.tt === 'gui' && !nho.selGui) nho.selGui = new Set(nho.sel)
  const daGui = !khoa && nho.tt === 'gui' && !nho.suaLai
  const dangSua = !khoa && !!nho.selGui && !daGui
  const sel = nho.doiGio || nho.sel
  const hs = heSo(sel, toi.rieng)
  const cols = hep ? [nho.day] : [0, 1, 2, 3, 4, 5, 6]
  const dis = (khoa && !nho.doiGio) || daGui
  const dem = (k: number) => t.dem?.[String(k)] || 0

  // ---- tự lưu nháp (đang chọn trên lưới) ----
  const henLuu = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const tuLuu = () => {
    if (khoa || nho.doiGio) return
    clearTimeout(henLuu.current)
    henLuu.current = setTimeout(() => luu.mutate({ tuan: t.tuan, sel: [...nho.sel] }), 500)
  }
  useEffect(() => () => clearTimeout(henLuu.current), [])
  useEffect(() => {
    if (focusK.current !== null) gridRef.current?.querySelector<HTMLButtonElement>(`.cell[data-k="${focusK.current}"]`)?.focus({ preventScroll: true })
  })
  useEffect(() => { const up = () => { drag.current = null }; window.addEventListener('pointerup', up); return () => window.removeEventListener('pointerup', up) }, [])

  const ws = () => nho.doiGio || nho.sel
  const setWs = (s: Set<number>) => { if (nho.doiGio) nho.doiGio = s; else nho.sel = s }
  const snap = () => { nho.undo.push(new Set(ws())); if (nho.undo.length > 50) nho.undo.shift() }
  const changed = () => { if (!nho.doiGio && nho.tt === 'gui') nho.tt = 'nhap'; tuLuu() }

  // Ctrl+Z hoàn tác
  useEffect(() => {
    const f = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && nho.undo.length && (nho.doiGio || (!khoa && !(nho.tt === 'gui' && !nho.suaLai)))) {
        e.preventDefault(); setWs(nho.undo.pop()!); changed(); veLai(); toast('Đã hoàn tác.')
      }
    }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  })

  // ---- thao tác kiểu bảng tính ----
  const vung = (k: number) => {
    const g = drag.current!
    if (g.last === k) return
    g.last = k
    const a = g.anchor
    const c1 = cols.indexOf(ngayCua(a)), c2 = cols.indexOf(ngayCua(k))
    const s1 = Math.min(slotCua(a), slotCua(k)), s2 = Math.max(slotCua(a), slotCua(k))
    const s = new Set(g.base)
    for (let ci = Math.min(c1, c2); ci <= Math.max(c1, c2); ci++) for (let si = s1; si <= s2; si++) { const kk = key(cols[ci], si); if (g.mode) s.add(kk); else s.delete(kk) }
    setWs(s); changed(); focusK.current = k; veLai()
  }
  const oCua = (e: { target: EventTarget }) => (e.target as HTMLElement).closest<HTMLButtonElement>('.cell')
  const onPointerDown = (e: PointerEvent) => {
    lastPointer.current = e.pointerType
    const c = oCua(e)
    if (!c || c.disabled || e.pointerType !== 'mouse' || e.button !== 0) return
    e.preventDefault()
    const k = +c.dataset.k!, s = ws(); snap()
    drag.current = { mode: !s.has(k), anchor: k, base: new Set(s), last: null }
    vung(k)
  }
  const onPointerOver = (e: PointerEvent) => { if (!drag.current) return; const c = oCua(e); if (!c || c.disabled) return; vung(+c.dataset.k!) }
  const onKeyDown = (e: KeyboardEvent) => {
    const c = oCua(e); if (!c) return
    const k = +c.dataset.k!, d = ngayCua(k), si = slotCua(k)
    const mv = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, number[]>)[e.key]
    if (!mv) return
    e.preventDefault()
    const ci = cols.indexOf(d) + mv[0], nsi = si + mv[1]
    if (ci < 0 || ci >= cols.length || nsi < 0 || nsi >= SLOTS.length) return
    focusK.current = key(cols[ci], nsi)
    gridRef.current?.querySelector<HTMLButtonElement>(`.cell[data-k="${focusK.current}"]`)?.focus()
  }
  const onClick = (e: MouseEvent) => {
    const c = oCua(e)
    if (c && !c.disabled) {
      if (e.detail !== 0 && lastPointer.current === 'mouse') return // chuột đã xử lý ở pointerdown
      const k = +c.dataset.k!, s = ws(); snap(); if (s.has(k)) s.delete(k); else s.add(k)
      changed(); focusK.current = k; veLai(); return
    }
    const cs = (e.target as HTMLElement).closest<HTMLButtonElement>('.ca-sum')
    if (cs && !cs.disabled) {
      const [d, ci] = cs.dataset.ca!.split('-').map(Number), s = ws(); snap()
      const ks = SLOTS.map((x, si) => (x.ci === ci ? key(d, si) : null)).filter((x): x is number => x !== null)
      const full = ks.every((k) => s.has(k))
      ks.forEach((k) => (full ? s.delete(k) : s.add(k)))
      changed(); focusK.current = null; veLai()
    }
  }

  // ---- các nút ----
  const chepTruoc = () => {
    const tt = new Set(t.truoc || [])
    if (!tt.size) { toast(`Tuần ${t.tenTruoc} bạn chưa có giờ nào trên sheet để chép.`); return }
    snap(); nho.sel = tt; changed(); focusK.current = null; veLai(); toast(`Đã chép lịch tuần ${t.tenTruoc}. Sửa lại cho tuần này rồi gửi.`)
  }
  const hoanTac = () => { if (!nho.undo.length) return; setWs(nho.undo.pop()!); changed(); focusK.current = null; veLai() }
  const xoaHet = () => { snap(); setWs(new Set()); changed(); focusK.current = null; veLai(); toast('Đã xoá hết. Bấm Hoàn tác nếu xoá nhầm.') }
  const luuNhap = () => { clearTimeout(henLuu.current); luu.mutate({ tuan: t.tuan, sel: [...nho.sel], nhap: true }, { onSuccess: () => toast('Đã lưu nháp. Quản lý chưa thấy lịch nháp là chính thức.') }) }
  const gui = () => {
    clearTimeout(henLuu.current)
    luu.mutate({ tuan: t.tuan, sel: [...nho.sel], gui: true }, {
      onSuccess: (r) => {
        nho.tt = 'gui'; nho.selGui = new Set(nho.sel); nho.guiLuc = r.guiLuc; nho.suaLai = false; nho.undo = []
        datVuaKhoa(true); setTimeout(() => datVuaKhoa(false), 0)
        toast('Đã gửi. Bảng đã khoá, cần sửa thì bấm Điều chỉnh lịch đăng ký.')
      },
    })
  }
  const moSua = () => { if (khoa) return; nho.suaLai = true; nho.undo = []; veLai(); toast('Đã mở khoá. Sửa xong bấm Gửi lại.') }
  const huySua = () => {
    if (nho.selGui) { nho.sel = new Set(nho.selGui); nho.tt = 'gui' }
    nho.suaLai = false; nho.undo = []; clearTimeout(henLuu.current); huy.mutate({ tuan: t.tuan }); veLai(); toast('Đã huỷ điều chỉnh. Lịch giữ như lần gửi trước.')
  }

  // ---- lưới ----
  const tpl = { gridTemplateColumns: `62px repeat(${cols.length},minmax(0,1fr))` }
  const luoi = (
    <div className="grid" style={tpl} ref={gridRef} onPointerDown={onPointerDown} onPointerOver={onPointerOver} onKeyDown={onKeyDown} onClick={onClick}>
      <div />
      {cols.map((d) => <div key={'h' + d} className="gh">{THU[d]}<small className="num">{t.ngay[d]}</small></div>)}
      {CA.map((c, ci) => [
        <div key={'ca' + ci} className="ca" style={tpl}>
          <div className="ca-lbl">{c.ten}{c.chieu && <> <span className="tag c">x1.5</span></>}</div>
          {cols.map((d) => {
            const n = gioCa(sel, d, ci), full = n === c.slots.length, nhan = `${full ? 'Bỏ cả ca' : 'Chọn cả ca'} ${c.ten} ${THU[d]}`
            return <button key={d} className="ca-sum num" data-ca={`${d}-${ci}`} disabled={dis} title={nhan} aria-label={nhan}><span className="v">{n ? n + 'h' : ''}</span><span className="add">{full ? 'bỏ cả ca' : '+ cả ca'}</span></button>
          })}
        </div>,
        ...SLOTS.flatMap((s, si) => s.ci !== ci ? [] : [
          <div key={'sl' + si} className="sl num">{lbl(s.h)}</div>,
          ...cols.map((d) => {
            const k = key(d, si), on = sel.has(k), info = hs.get(k), kh = dem(k)
            const thieu = CA[ci].can - kh - (on ? 1 : 0)
            const cu = nho.sel.has(k), them = !!nho.doiGio && on && !cu, bo = !!nho.doiGio && !on && cu
            const cls = ['cell', on ? 'on' : '', on && c.chieu ? 'chieu' : '', info?.vuot ? 'vuot' : '', info?.rieng ? 'rieng' : '', them ? 'them' : '', bo ? 'bo' : ''].join(' ')
            const aria = `${THU[d]} ${lbl(s.h)}, ${on ? 'đã chọn' : 'chưa chọn'}${info ? `, hệ số dự kiến x${info.f.toFixed(1)}${info.rieng ? ' (quản lý đặt)' : ''}` : ''}${them ? ', giờ xin thêm' : ''}${bo ? ', giờ xin bỏ' : ''}${thieu > 0 ? `, khung này còn thiếu ${thieu} người` : ''}`
            return <button key={k} className={cls} data-k={k} aria-pressed={on} aria-label={aria} disabled={dis}>{on ? '✓' : bo ? '✕' : ''}{kh === 0 && !on && <span className="need" aria-hidden="true" />}</button>
          }),
        ]),
      ])}
    </div>
  )

  // ---- tóm tắt ----
  let n10 = 0, n15c = 0, n15v = 0, n20 = 0, nRieng = 0, nRiengQD = 0
  const vuotList: string[] = []
  for (const [k, v] of hs) {
    const ch = CA[SLOTS[slotCua(k)].ci].chieu
    if (v.rieng) { nRieng++; nRiengQD += v.f; continue }
    if (v.f === 1) n10++; else if (v.f === 1.5 && ch) n15c++; else if (v.f === 1.5) n15v++; else n20++
    if (v.vuot) vuotList.push(`${THU[ngayCua(k)]} ${lbl(SLOTS[slotCua(k)].h)} · x${v.f.toFixed(1)}`)
  }
  const tong = sel.size, quyDoi = n10 + 1.5 * (n15c + n15v) + 2 * n20 + nRiengQD
  const pct = Math.min(100, (tong / 40) * 100)
  const han = Date.parse(t.han)

  return (
    <>
      <section className="card board" aria-label="Lịch của tôi">
        <div className="board-head"><h2>Lịch của {ten}</h2><Pill t={khoa ? 'chot' : nho.tt} /><span className="muted">{khoa ? 'Lịch tuần này đã chốt' : <>Hạn gửi: {t.hanTxt} · <DemNguoc han={han} /></>}</span></div>
        <div className="legend">
          <span><i style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }} />Giờ đã chọn</span>
          <span><i style={{ background: 'var(--chieu)', borderColor: 'var(--chieu)' }} />Ca Chiều</span>
          <span><i style={{ background: 'var(--accent)', backgroundImage: 'repeating-linear-gradient(135deg,transparent 0 4px,rgba(255,255,255,.4) 4px 6px)' }} />Sau mốc 30 giờ</span>
          <span><i style={{ background: 'var(--sunk)', backgroundImage: 'radial-gradient(circle at 70% 30%,var(--danger-fg) 0 2px,transparent 2.5px)' }} />Khung chưa có ai trực</span>
        </div>
        <div className="tools">
          <button className="btn" id="copy-prev" disabled={khoa || daGui} onClick={chepTruoc}>Chép lịch tuần trước</button>
          <button className="btn" id="undo" disabled={dis || !nho.undo.length} onClick={hoanTac}>Hoàn tác</button>
          <button className="btn" id="clear" disabled={dis || !sel.size} onClick={xoaHet}>Xoá hết</button>
        </div>
        {daGui ? (
          <div className={'khoa-bar' + (vuaKhoa ? ' vua' : '')} role="status"><span className="k-ic" aria-hidden="true"><IcKhoa dong /></span><span className="k-t"><b>Đã gửi lịch{nho.guiLuc ? ' lúc ' + nho.guiLuc : ''} · bảng đang khoá</b><span>Quản lý chưa chốt nên vẫn điều chỉnh được.</span></span><button className="btn" id="mo-sua" onClick={moSua}>Điều chỉnh lịch đăng ký</button></div>
        ) : dangSua ? (
          <div className="khoa-bar sua" role="status"><span className="k-ic" aria-hidden="true"><IcKhoa dong={false} /></span><span className="k-t"><b>Đang điều chỉnh lịch đã gửi</b><span>Sửa xong bấm Gửi lại. Chưa gửi lại thì quản lý vẫn thấy lịch cũ.</span></span><button className="btn" id="huy-sua" onClick={huySua}>Huỷ điều chỉnh</button></div>
        ) : null}
        <p className="hint" hidden={daGui}>Giữ chuột và kéo để chọn hoặc bỏ nhiều giờ một lượt · Rê vào số giờ ở đầu mỗi ca để chọn cả ca · <kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd> di chuyển, <kbd>Space</kbd> chọn · <kbd>Ctrl</kbd>+<kbd>Z</kbd> hoàn tác</p>
        <div className={daGui ? 'bang-khoa' + (vuaKhoa ? ' vua' : '') : ''}>
          <DaysBar sel={sel} day={nho.day} datDay={(d) => { nho.day = d; veLai() }} ngay={t.ngay} />
          {luoi}
        </div>
      </section>
      <aside>
        <section className="card panel" aria-label="Tóm tắt tuần">
          <h3>{nho.doiGio ? 'Tuần này nếu được duyệt' : 'Tuần này'}</h3>
          <div className="big"><b className="num">{tong}</b><span>giờ đã chọn</span></div>
          <div className="bar"><span className={tong > 30 ? 'over' : ''} style={{ width: pct + '%' }} /><em style={{ left: '75%' }} /></div>
          <div className="bar-lbl num"><span>0</span><span style={{ marginLeft: 'auto', marginRight: '14%' }}>mốc 30h</span><span>40</span></div>
          <div className="rows">
            <div className="row"><span className="f x10">x1.0</span><span className="t">Giờ thường</span><span className="h num">{n10}h</span></div>
            <div className="row"><span className="f x15c">x1.5</span><span className="t">Ca Chiều</span><span className="h num">{n15c}h</span></div>
            <div className="row"><span className="f x15v">x1.5</span><span className="t">Sau mốc 30h, ca thường</span><span className="h num">{n15v}h</span></div>
            <div className="row"><span className="f x20">x2.0</span><span className="t">Sau mốc 30h, Ca Chiều</span><span className="h num">{n20}h</span></div>
            {nRieng > 0 && <div className="row"><span className="f xr">riêng</span><span className="t">Quản lý duyệt hệ số riêng</span><span className="h num">{nRieng}h</span></div>}
          </div>
          <p className="note num">Tương đương {quyDoi.toLocaleString('vi-VN')} giờ công. Hệ số do hệ thống tự tính, không cần gõ x1.0 hay x1.5. Đây là dự kiến; lương tính theo giờ làm thực tế đã xác nhận.</p>
          {vuotList.length > 0 && <ul className="vlist num">{vuotList.slice(0, 6).map((x) => <li key={x}>Vượt mốc: {x}</li>)}{vuotList.length > 6 && <li>… và {vuotList.length - 6} giờ nữa</li>}</ul>}
        </section>
        {khoa ? <PanelDoi t={t} toi={toi} veLai={veLai} xin={xin} rut={rut} /> : daGui ? (
          <section className="card panel" aria-label="Đã gửi"><h3>Đã gửi</h3>
            <div className="warn"><div className="ok">Quản lý đã nhận lịch {nho.sel.size} giờ của bạn.</div></div>
            <div className="actions" style={{ marginTop: 12 }}><button className="btn pri" id="mo-sua" onClick={moSua}>Điều chỉnh lịch đăng ký</button></div>
            <p className="note">Bảng khoá để tránh bấm nhầm. Điều chỉnh được cho tới khi quản lý chốt lịch{t.quaHan ? '' : `, hạn gửi ${t.hanTxt}`}.</p>
          </section>
        ) : (
          <section className="card panel" aria-label="Kiểm tra trước khi gửi">
            <h3>Trước khi gửi</h3>
            <div className="warn">{tong ? <div className="ok">Lịch hợp lệ, gửi được.</div> : <div>Chưa chọn giờ nào.</div>}</div>
            <div className="actions" style={{ marginTop: 12 }}>
              <button className="btn" id="save" disabled={khoa} onClick={luuNhap}>Lưu nháp</button>
              <button className="btn pri" id="send" disabled={khoa || !tong || luu.isPending} onClick={gui}>{nho.tt === 'gui' || dangSua ? 'Gửi lại' : 'Gửi đăng ký'}</button>
            </div>
            <p className="note">{t.quaHan ? 'Đã quá hạn gửi. Gửi bây giờ vẫn được, nhật ký ghi là gửi trễ.' : `Gửi xong bảng sẽ khoá lại. Cần sửa thì bấm Điều chỉnh lịch đăng ký, được tới khi quản lý chốt lịch. Hạn gửi ${t.hanTxt}.`}</p>
          </section>
        )}
      </aside>
    </>
  )
}


type Ghi<V> = ReturnType<typeof useGhi<V>>
/** GV: sau khi chốt thì xin đổi giờ, quản lý duyệt (panelDoi bản gốc) */
function PanelDoi({ t, toi, veLai, xin, rut }: { t: Tuan; toi: LichGv; veLai: () => void; xin: Ghi<{ tuan: string; them: number[]; bo: number[]; ly: string }>; rut: Ghi<{ tuan: string }> }) {
  const y = toi.yc, kq = toi.ycKq
  const tang = toi.tang.length ? <p className="note">Quản lý đã thêm {toi.tang.length} giờ tăng ca cho bạn (ô có chấm tím).</p> : null
  const moXin = () => { nho.doiGio = new Set(nho.sel); nho.ycLy = ''; nho.undo = []; veLai(); toast('Chọn lại giờ trên lưới rồi bấm Gửi yêu cầu.') }
  if (nho.doiGio) {
    const { them, bo } = khac(nho.sel, nho.doiGio)
    return (
      <section className="card panel doi-p" aria-label="Xin đổi giờ"><h3>Xin đổi giờ</h3><DsDoi them={them} bo={bo} ngay={t.ngay} />
        <label className="lb" htmlFor="yc-ly">Lý do <span className="muted">(không bắt buộc)</span></label>
        <textarea id="yc-ly" rows={2} placeholder="VD: T5 em bận việc nhà, đổi sang chiều T6" defaultValue={nho.ycLy} onInput={(e) => { nho.ycLy = e.currentTarget.value }} />
        <div className="actions" style={{ marginTop: 10 }}>
          <button className="btn pri" id="yc-gui" disabled={!(them.length || bo.length) || xin.isPending} onClick={() => xin.mutate({ tuan: t.tuan, them, bo, ly: nho.ycLy }, {
            onSuccess: () => { nho.doiGio = null; nho.undo = []; veLai(); toast('Đã gửi yêu cầu. Quản lý đồng ý thì lịch tự cập nhật.') },
          })}>Gửi yêu cầu</button>
          <button className="btn" id="yc-huy" onClick={() => { nho.doiGio = null; nho.undo = []; veLai() }}>Huỷ</button>
        </div>
        <p className="note">Lịch chính thức chưa đổi cho tới khi quản lý đồng ý.</p>
      </section>
    )
  }
  if (y) {
    return (
      <section className="card panel" aria-label="Yêu cầu đổi giờ"><h3>Yêu cầu đổi giờ</h3>
        <p style={{ margin: '0 0 8px' }}><span className="pill nhap">Chờ quản lý duyệt</span> <span className="muted">{y.luc}</span></p>
        <DsDoi them={y.them} bo={y.bo} ngay={t.ngay} />{y.ly && <p className="yc-ly">“{y.ly}”</p>}
        <div className="actions" style={{ marginTop: 10 }}>
          <button className="btn" id="yc-sua" onClick={() => { const n = new Set(nho.sel); y.bo.forEach((k) => n.delete(k)); y.them.forEach((k) => n.add(k)); nho.doiGio = n; nho.ycLy = y.ly; nho.undo = []; veLai() }}>Sửa yêu cầu</button>
          <button className="btn" id="yc-rut" onClick={() => rut.mutate({ tuan: t.tuan }, { onSuccess: () => toast('Đã rút yêu cầu.') })}>Rút yêu cầu</button>
        </div>{tang}
      </section>
    )
  }
  return (
    <section className="card panel" aria-label="Đổi giờ"><h3>Đổi giờ</h3>
      {kq && <div className="warn" style={{ marginBottom: 10 }}><div className={kq.tt === 'ok' ? 'ok' : ''}>{kq.tt === 'ok' ? `${kq.ai} đã đồng ý yêu cầu đổi giờ${kq.f ? `, giờ thêm tính x${kq.f.toFixed(1)}` : ''}. Lịch bên trái đã cập nhật.` : `${kq.ai} chưa đồng ý yêu cầu đổi giờ. Lịch giữ như cũ.`}</div></div>}
      <p className="note" style={{ margin: '0 0 10px' }}>Lịch đã chốt. Cần đổi thì bấm Xin đổi giờ, chọn lại trên lưới rồi gửi quản lý duyệt.</p>
      <button className="btn pri" id="yc-mo" onClick={moXin}>Xin đổi giờ</button>{tang}
    </section>
  )
}
