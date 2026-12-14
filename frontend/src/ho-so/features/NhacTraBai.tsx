// Nhắc trả bài, y chang nhomNTB bản gốc (cập nhật theo bản 12/12/2026). Danh sách do máy chủ Trợ lý dựng (nhac-tra-bai.json, đọc qua /nhac-tra-bai).
// Mọi việc ghi (chốt lượt, tạm ngưng, ngưng, mở khoá, đọc 6 tin cuối, máy soạn câu riêng, đợt nghỉ nhắc) đi qua tiện ích Trợ lý bằng tin "nhac-tb",
// đúng như bản gốc. Web không gửi tin: khung Trợ lý trên Pancake mở từng người, điền sẵn câu, CSKH bấm Enter gửi.
// 01/12 tối thầy chốt: web KHÔNG soạn / gửi thư Gmail (bỏ khung soạn thư). Liên hệ qua Gmail chỉ bắt đầu ở Trợ lý trên Pancake; ở đây chỉ xem trạng thái.
// 02/12: Tạm ngưng / Ngưng có ở mọi dòng, dòng vừa tạm ngưng đứng yên 10 giây kèm Hoàn tác; tách Hôm nay / Tồn; "Máy soạn" thay "Câu gợi ý".
// 01/12 đêm: Dồn từ đợt nghỉ, người "Câu riêng" (đã nhắc 5 lần chưa đáp). 12/12: checklist Giãn · cuối tuần. Bảng Quản lý ở NtbQuanLy.tsx.
import { useMeta } from '../api'
import { useQueryClient } from '@tanstack/react-query'
import { Fragment, useEffect, useReducer, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Ntb, NtbNguoi } from '../types'
import { bao, GoiY, PK_ICON } from '../../core/components/GocUi'
import { fmtS, pancakeUrl } from '../../core/lib/format'
import { iso, tuIso } from '../../core/lib/ngay'
import { useSession } from '../../core/session'
import { Ava } from '../../core/shell/Ava'
import { hoi } from '../../core/tro-ly/kenh'
import { NtbQuanLy } from './NtbQuanLy'

type Kieu = 'mau' | 'rieng' | 'bo' | 'cho' | 'may'
type Chon = { kieu: Kieu; txt: string }
type TinGoc = { ai: string; n: number; t?: string; hl?: [number, number][]; clip?: boolean; anh?: boolean; tim?: boolean }
type Xem = { dang?: boolean; loi?: string; ds?: TinGoc[]; cu?: TinGoc[] }
type Vua = { x: NtbNguoi; sec: string; i: number; viec: string; het: number }
type Soan = { dang?: boolean; xong?: boolean; loi?: string; canh?: string }

// Trạng thái giữ qua các lần vẽ, như biến toàn cục của bản gốc
const MO = { da: false, khong: false, gmail: false, cr: false, don: false, donNgay: null as number | null, ql: false, vua: true, gian: false, so: 30 }
const CHO: Record<string, boolean> = {}
const CHON: Record<string, Chon> = {}
const XEM: Record<string, Xem> = {}
const XEM_MO: Record<string, boolean> = {}
const VUA: Record<string, Vua> = {} // dòng vừa tạm ngưng / ngưng: đứng yên tại chỗ, đếm ngược
const SOAN: Record<string, Soan> = {} // máy soạn câu riêng
const GIU = 10 // giây
let TN: string | null = null // dòng đang mở hàng chọn tạm ngưng
let CHOT = false
let xemDang = 0
let demNguoc = 0
const nguoiNghe = new Set<() => void>()
const ve = () => nguoiNghe.forEach((f) => f())

const GN: Record<string, [string, string]> = { nay: ['Giãn · cần nhắc', 'p-warn'], da: ['Giãn · đã nhắc', 'p-ok'], bo: ['Giãn · không cần', 'p-mute'], cho: ['Giãn · chờ cuối tuần', 'p-mute'] }
const nhan = (x: NtbNguoi): [string, string] =>
  x.gian && x.nhom !== 'khong' ? (x.gian.gn === 'ton' ? [`Giãn · tồn ${x.gian.tre} ngày`, 'p-bad'] : GN[x.gian.gn] || ['Giãn', 'p-mute'])
    : x.nhom === 'ton' && x.don ? [`Dồn · hạn ${x.don.han}`, 'p-mute']
    : x.nhom === 'ton' ? [`Tồn ${x.tre} ngày`, 'p-bad'] : x.nhom === 'nay' ? ['Hôm nay', 'p-warn'] : x.nhom === 'da' ? ['Đã nhắc', 'p-ok']
    : x.khoa && x.khoa.loai === 'tam' ? ['Tạm ngưng tới ' + x.khoa.den, 'p-warn'] : ['Ngưng nhắc', 'p-bad']
// 01/12 đêm: "đã nhắc 5 lần chưa đáp" không còn là ca phải xem tay: người đó đi theo CÂU RIÊNG (máy soạn nháp lúc tới lượt, CSKH sửa rồi gửi)
const canXem = (x: NtbNguoi) => !!((x.dh ? x.dh.filter((d) => d.ma !== 'nhac_lien').length : x.canh && x.canh.length) || (x.gianGC.length && !x.gian))
const tuNhien = (x: NtbNguoi): Kieu => (canXem(x) ? 'cho' : x.cr ? 'may' : 'mau') // lựa chọn khi người này vào lượt
const chonCua = (x: NtbNguoi) => CHON[x.conv] || (CHON[x.conv] = { kieu: x.don ? 'bo' : tuNhien(x), txt: '' })
const K: Record<string, string> = { mau: 'nhắc mẫu', clip: 'clip', anh: 'ảnh', tim: 'thả tim', hoi: 'hỏi', tin: 'nhắn' }
const GM_GUI = 'thayminhpiano@gmail.com'
const gio = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

// Người tới hạn (Hôm nay + Tồn thường), Dồn từ đợt nghỉ, Giãn cần nhắc (12/12: Giãn không tính vào Hôm nay / Tồn thường, vẫn vào lượt)
const dsCan = (n: Ntb) => n.ds.filter((x) => !x.gian && (x.nhom === 'nay' || (x.nhom === 'ton' && !x.don)))
const dsDon = (n: Ntb) => n.ds.filter((x) => !x.gian && x.nhom === 'ton' && x.don)
const dsGian = (n: Ntb) => n.ds.filter((x) => x.gian && (x.gian.gn === 'nay' || x.gian.gn === 'ton'))
const vaoLuot = (n: Ntb) => dsCan(n).concat(dsGian(n), dsDon(n).filter((x) => chonCua(x).kieu !== 'bo')) // dồn từ đợt nghỉ: mặc định chưa vào lượt

/** Ba danh sách của người tới hạn; mỗi danh sách xếp Hôm nay trước, Tồn sau. Dòng vừa tạm ngưng giữ đúng chỗ cũ tới khi hết đếm ngược. */
function nhom3(n: Ntb) {
  const can = dsCan(n)
  const g: Record<string, NtbNguoi[]> = { xem: can.filter(canXem), cr: can.filter((x) => !canXem(x) && x.cr), an: can.filter((x) => !canXem(x) && !x.cr) }
  for (const k in g) g[k] = g[k].map((x, i) => [x, i] as const).sort((a, b) => (+(a[0].nhom === 'ton') - +(b[0].nhom === 'ton')) || a[1] - b[1]).map((r) => r[0])
  Object.entries(VUA).sort((a, b) => a[1].i - b[1].i).forEach(([conv, v]) => {
    const ds = g[v.sec]
    if (!ds) return
    const j = ds.findIndex((y) => y.conv === conv)
    if (j >= 0) ds[j] = v.x
    else ds.splice(Math.min(v.i, ds.length), 0, v.x)
  })
  return g
}

/** Tô đúng chữ máy nhận ra trong câu gốc */
function To({ t, hl }: { t: string; hl?: [number, number][] }) {
  if (!hl || !hl.length) return <>{t}</>
  const out: ReactNode[] = []
  let i = 0
  hl.slice().sort((a, b) => a[0] - b[0]).forEach(([a, b], j) => {
    if (a < i) return
    out.push(t.slice(i, a), <mark key={j}>{t.slice(a, b)}</mark>)
    i = b
  })
  out.push(t.slice(i))
  return <>{out}</>
}
const Tin = ({ z }: { z: TinGoc }) => (
  <div className={`ntb-tin${z.ai === 'HV' ? ' hv' : ''}`}>
    <span className="meta">{z.ai} · {z.n ? z.n + ' ngày trước' : 'hôm nay'}{z.clip ? ' · clip' : z.anh ? ' · ảnh' : z.tim ? ' · thả tim' : ''}</span>{' '}
    {z.t ? <To t={z.t} hl={z.hl} /> : <span className="meta">(không có chữ)</span>}
  </div>
)

export function NhomNTB({ ntb, troLy }: { ntb: Ntb; troLy: boolean }) {
  const [, lam] = useReducer((n: number) => n + 1, 0)
  const qc = useQueryClient()
  const nav = useNavigate()
  const { user } = useSession()
  const meta = useMeta()
  const ai = user ? `${user.name} · ${user.id}` : ''
  const T0 = tuIso(meta?.realToday) ?? 0
  useEffect(() => { nguoiNghe.add(lam); return () => { nguoiNghe.delete(lam) } }, [])
  const taiLai = () => qc.invalidateQueries({ queryKey: ['ntb'] })

  // Đọc câu gốc trên Pancake (chỉ đọc, không lưu), mỗi lần một hội thoại
  const xemTai = (conv: string) => {
    if (!troLy || XEM[conv]) return
    XEM[conv] = { dang: true }
    xemDang++
    hoi('nhac-tb', { path: 'xem', body: { conv } }).then((k) => {
      xemDang--
      XEM[conv] = k.loi ? { loi: k.loi } : { ds: (k.ds as TinGoc[]) || [], cu: (k.cu as TinGoc[]) || [] }
      ve()
      xemTiep()
    })
  }
  const xemTiep = () => {
    if (xemDang || !troLy) return
    const x = ntb.ds.find((y) => (y.nhom === 'ton' || y.nhom === 'nay') && !y.don && canXem(y) && y.dh && y.dh.length && !XEM[y.conv])
    if (x) xemTai(x.conv)
  }
  useEffect(() => { xemTiep() })

  const gui = (path: 'luat', body: Record<string, unknown>) => {
    const conv = String(body.conv)
    CHO[conv] = true
    ve()
    hoi('nhac-tb', { path, body: { ...body, ai } }).then((k) => { delete CHO[conv]; bao(k.loi || 'Đã cập nhật.'); taiLai().then(ve) })
  }
  const chotGui = () => {
    const can = vaoLuot(ntb)
    const ds = can.filter(canXem).concat(can.filter((x) => !canXem(x))).map((x) => {
      const c = chonCua(x)
      return c.kieu === 'mau' ? { conv: x.conv, kieu: 'mau', s: x.cau.s, i: x.cau.i, k: x.cau.k }
        : c.kieu === 'rieng' && c.txt.trim() ? { conv: x.conv, kieu: 'rieng', txt: c.txt.trim() }
        : c.kieu === 'may' ? { conv: x.conv, kieu: 'rieng', txt: '', s: 'may' } : null
    }).filter(Boolean)
    CHOT = false
    lam()
    hoi('nhac-tb', { path: 'luot', body: { ai, ds } }).then((k) => { bao(k.loi || `Đã chốt lượt ${k.n} người. Vào Pancake bấm Bắt đầu lượt nhắc.`); taiLai().then(ve) })
  }
  const doiChon = (x: NtbNguoi, f: (c: Chon) => void) => { f(chonCua(x)); CHOT = false; lam() }

  // Tạm ngưng / ngưng: dòng đứng yên tại chỗ GIU giây kèm Hoàn tác đếm ngược, hết giờ mới rời danh sách (ntbGhim)
  const ghim = (conv: string, viec: string) => {
    for (const [sec, ds] of Object.entries(nhom3(ntb))) {
      const i = ds.findIndex((y) => y.conv === conv)
      if (i >= 0) { VUA[conv] = { x: ds[i], sec, i, viec, het: Date.now() + GIU * 1000 }; break }
    }
    if (demNguoc) return
    demNguoc = window.setInterval(() => {
      const now = Date.now()
      for (const [c, v] of Object.entries(VUA)) if (v.het <= now) delete VUA[c]
      if (!Object.keys(VUA).length) { window.clearInterval(demNguoc); demNguoc = 0 }
      ve()
    }, 500)
  }
  const lyDoDH = (x?: NtbNguoi) => (x && x.dh ? x.dh.filter((d) => d.ma !== 'nhac_lien').map((d) => d.nhan).join(', ') : '')
  const tamNgung = (c: string, n: number) => {
    const x = ntb.ds.find((z) => z.conv === c), den = T0 + n, dh = lyDoDH(x)
    ghim(c, 'Tạm ngưng tới ' + fmtS(iso(den)))
    TN = null
    gui('luat', { conv: c, loai: 'tam', den: iso(den), lydo: 'CSKH duyệt lượt' + (dh ? ': ' + dh : '') })
  }
  const ngung = (c: string) => {
    const dh = lyDoDH(ntb.ds.find((z) => z.conv === c))
    ghim(c, 'Ngưng nhắc')
    TN = null
    gui('luat', { conv: c, loai: 'khong', lydo: 'CSKH duyệt lượt' + (dh ? ': ' + dh : '') })
  }

  // 02/12: "Máy soạn": máy chủ Trợ lý đọc các tin gần nhất rồi soạn câu riêng (cau-rieng.mjs), điền vào ô Tự viết
  const maySoan = (conv: string) => {
    if (!troLy || SOAN[conv]?.dang) return
    const cu = SOAN[conv]
    SOAN[conv] = { dang: true }
    lam()
    hoi('nhac-tb', { path: 'xem', body: { conv, soan: 1, xem: 1, lai: cu && cu.xong ? 1 : 0 } }, { ms: 90_000, loi: 'Máy soạn quá lâu. Bấm Máy soạn lần nữa.' }).then((k) => {
      const x = ntb.ds.find((z) => z.conv === conv)
      if (k.loi || !k.cau) SOAN[conv] = { loi: k.loi || 'Máy chưa soạn được. Bấm Máy soạn lần nữa.' }
      else { SOAN[conv] = { xong: true, canh: (k.canh as string) || '' }; if (x) { const c = chonCua(x); c.kieu = 'rieng'; c.txt = k.cau as string; CHOT = false } }
      ve()
    })
  }

  const bang = (x: NtbNguoi, xem: boolean) => {
    const v = XEM[x.conv], mo = XEM_MO[x.conv]
    const nut = troLy ? <button className="lk" onClick={() => {
      XEM_MO[x.conv] = !XEM_MO[x.conv]
      if (XEM_MO[x.conv] && (!XEM[x.conv] || XEM[x.conv].loi)) { delete XEM[x.conv]; xemTai(x.conv) }
      lam()
    }}>{mo ? 'Ẩn tin' : '6 tin cuối'}</button> : null
    let goc: ReactNode = null
    if (xem && v && v.ds) { const co = (v.cu || []).concat(v.ds.filter((z) => z.hl && z.hl.length)); goc = co.map((z, i) => <Tin key={i} z={z} />) }
    else if (xem && v && v.dang) goc = <div className="meta">Đang đọc câu gốc trên Pancake…</div>
    const ds = mo && v ? (v.dang ? <div className="meta">Đang đọc…</div> : v.loi ? <div className="meta">{v.loi}</div> : <div className="ntb-ds">{(v.ds || []).map((z, i) => <Tin key={i} z={z} />)}</div>) : null
    const dong = x.ev && x.ev.length ? (
      <div className="ntb-ev">{x.ev.slice().reverse().map((e, i) => <Fragment key={i}>{i > 0 && <i>→</i>}<span className={e.ai === 'HV' ? 'hv' : ''}>{e.ai} {K[e.k] || ''} · {e.n}</span></Fragment>)}</div>
    ) : null
    return xem ? <>{goc}{dong}<div className="meta">{nut}</div>{ds}</> : <><div className="meta">{x.an || ''} {nut}</div>{ds}</>
  }

  /** Hàng chọn tạm ngưng (ntbTamHtml) */
  const hangTam = (x: NtbNguoi, viec: string[]) => (
    <div className="xh ntb-tn">Nghỉ nhắc người này: {[7, 14, 30].map((n) => (
      <button key={n} className={n === 14 && viec.includes('tam14') ? 'on' : ''} onClick={() => tamNgung(x.conv, n)}>{n} ngày</button>
    ))}<button className={viec.includes('ngung') ? 'on' : ''} onClick={() => ngung(x.conv)}>Ngưng hẳn</button><span className="meta">Bấm xong vẫn hoàn tác được.</span></div>
  )

  const hang = (x: NtbNguoi) => {
    const [n, c] = nhan(x), hv = x.hv, ten = x.ten || hv?.fb || x.ma.join(', ')
    const due = x.nhom === 'ton' || x.nhom === 'nay', ch = due ? chonCua(x) : null
    const dauDong = (
      <div>{hv ? <button className="ten" onClick={() => nav(`/hoc-vien/${hv.studentId}`)}>{ten}</button> : <b>{ten}</b>}
        <a className="pk-mo" href={pancakeUrl(x.conv)} target="pancake-cskh" rel="noopener" title="Mở hội thoại trên Pancake">{PK_ICON}</a>
        <div className="meta">{x.ma.join(' · ')} · im {x.im} ngày</div></div>
    )
    // vừa tạm ngưng / ngưng: dòng đứng yên tại chỗ, đếm ngược, có Hoàn tác
    const vua = VUA[x.conv]
    if (vua) {
      const con = Math.max(0, Math.ceil((vua.het - Date.now()) / 1000))
      return (
        <div className="row" key={x.conv} data-neo={'ntb@' + x.conv}>{dauDong}
          <div className="viec"><span className="pill p-warn">{vua.viec}</span> <span className="meta">Dòng này rời danh sách sau <b>{con}</b> giây.</span></div>
          <div className="nut2"><button className="btn phu" onClick={() => { delete VUA[x.conv]; gui('luat', { conv: x.conv, loai: 'xoa' }) }}>Hoàn tác</button></div>
        </div>
      )
    }
    const xem = due && canXem(x)
    const canh = <>
      {x.dh ? x.dh.map((d, i) => <span key={'d' + i} className={`ntb-dh ${d.muc}`}>{d.nhan}{d.n ? ` · ${d.n} ngày trước` : ''}</span>)
        : (x.canh || []).map((t, i) => <div key={'c' + i} className="meta" style={{ color: 'var(--danger-fg)' }}>⚠ {t}</div>)}
      {x.gianGC.map((t, i) => <div key={'g' + i} className="meta" style={{ color: 'var(--warn-fg)' }}>Ghi chú Pancake: {t}</div>)}
    </>
    const viec = x.dh ? [...new Set(x.dh.map((d) => d.viec).filter((v): v is string => !!v))] : [], sn = SOAN[x.conv]
    const them = xem && troLy ? (
      <button disabled={!!sn?.dang} title="Máy đọc các tin gần nhất của học viên rồi soạn một câu đúng người, đúng chuyện. Đọc lại và sửa trước khi chốt." onClick={() => maySoan(x.conv)}>
        {sn?.dang ? 'Đang soạn…' : sn?.xong ? 'Máy soạn lại' : 'Máy soạn'}</button>
    ) : null
    const mau = `/${x.cau.ma}`
    const CACH: [Kieu, string][] = x.cr ? [['may', 'Câu riêng · máy soạn'], ['rieng', 'Tự viết'], ['mau', mau], ['bo', 'Để mai']] : [['mau', mau], ['rieng', 'Tự viết'], ['bo', 'Để mai']]
    let giua: ReactNode
    if (x.nhom === 'da') giua = <><span className={`pill ${c}`}>{n}</span> <span className="meta">{x.kq && x.kq.rieng ? 'câu riêng' : mau}{x.kq && x.kq.ai ? ' · ' + x.kq.ai : ''}</span></>
    else if (x.nhom === 'khong') giua = <><span className={`pill ${c}`}>{n}</span> <span className="meta">{x.khoa?.nguon === 'gc' ? 'theo ghi chú Pancake' : x.khoa?.nguon === 'may' ? 'máy tự ngưng' : x.khoa?.ai || ''}{x.khoa?.lydo ? ' · ' + x.khoa.lydo : ''}</span></>
    else if (ch) giua = <>
      <span className={`pill ${c}`}>{n}</span>{' '}
      <span className="xh ntb-ch">
        {CACH.map(([k, t]) => (
          <button key={k} className={ch.kieu === k ? 'on' : ''}
            title={k === 'bo' ? 'Không vào lượt hôm nay, mai vẫn hiện trong Còn tồn' : k === 'may' ? 'Tới người này, Trợ lý nhờ máy soạn một câu riêng theo giọng thầy (đọc tin mới nhất), điền vào ô soạn. CSKH đọc, sửa rồi bấm gửi.' : undefined}
            onClick={() => doiChon(x, (cc) => { cc.kieu = k })}>{t}</button>
        ))}
        {them}
      </span>
      {ch.kieu === 'mau' && x.cau.vi ? <span className="meta"> {x.cau.vi}</span> : null}
      {ch.kieu === 'cho' && <span className="meta" style={{ color: 'var(--danger-fg)' }}> chưa chọn</span>}
      {xem && viec.includes('bao_gv') && <span className="meta" style={{ color: 'var(--warn-fg)' }}> · nên báo GV sửa bài trước</span>}
      <div>{canh}</div>{bang(x, xem)}
      {ch.kieu === 'rieng' && <textarea className="ntb-txt" rows={2} placeholder="Câu nhắc riêng cho người này (máy điền sẵn trên Pancake, CSKH tự gửi)" value={ch.txt}
        onChange={(e) => { ch.txt = e.currentTarget.value; lam() }} />}
      {sn?.loi ? <div className="meta" style={{ color: 'var(--danger-fg)' }}>{sn.loi}</div>
        : sn?.xong && ch.kieu === 'rieng' ? <div className="meta">Máy soạn theo các tin gần nhất của học viên. Đọc lại và sửa trước khi chốt.{sn.canh ? ' ' + sn.canh : ''}</div> : null}
      {TN === x.conv && hangTam(x, viec)}
    </>
    const mo = x.nhom === 'khong' && troLy && !CHO[x.conv]
      ? <button className="btn phu" onClick={() => gui('luat', { conv: x.conv, loai: x.khoa?.nguon === 'gc' || x.khoa?.nguon === 'may' ? 'van' : 'xoa' })}>{x.khoa?.nguon === 'tool' ? 'Hoàn tác' : 'Mở khoá'}</button>
      : due && troLy && !CHO[x.conv] ? <button className="lk nho" onClick={() => { TN = TN === x.conv ? null : x.conv; lam() }}>{TN === x.conv ? 'Đóng' : 'Tạm ngưng'}</button> : null
    return (
      <div className="row" key={x.conv} data-neo={'ntb@' + x.conv}>{dauDong}
        <div className="viec">{giua}</div><div className="nut2">{mo}</div>
      </div>
    )
  }

  // 01/12 tối: chỉ còn BẢNG TRẠNG THÁI: ai gửi không tới, đã gửi thư chưa, học viên trả lời chưa (gmHang bản gốc)
  const gmHang = (x: NtbNguoi) => {
    const hv = x.hv, ten = x.ten || hv?.fb || x.ma.join(', '), g = x.gmail!, cuoi = g.thu.length ? g.thu[g.thu.length - 1] : null
    const ai2 = (t: NonNullable<typeof cuoi>) => t.may ? `${t.d1 && t.d1 !== t.ai ? t.d1 + ' + ' : ''}${t.ai || ''}` : `${t.ai || ''} gửi tay`
    const pill = g.hoi ? <><span className="pill p-ok">✉ Học viên trả lời thư {g.hoi.ngay}</span> <span className="meta">{g.hoi.n > 1 ? g.hoi.n + ' thư · ' : ''}xem trong hộp thư {GM_GUI}</span></>
      : cuoi ? <><span className={`pill ${cuoi.n >= 7 ? 'p-bad' : 'p-mute'}`}>Đã gửi thư {cuoi.ngay}</span> <span className="meta">{cuoi.n ? cuoi.n + ' ngày chưa hồi âm' : 'hôm nay'}{g.thu.length > 1 ? ' · ' + g.thu.length + ' thư' : ''} · {ai2(cuoi)}</span></>
      : <><span className="pill p-bad">Chưa gửi thư</span> <span className="meta">từ {g.tu}{x.khoa?.lydo ? ' · ' + x.khoa.lydo : ''}{x.gm ? '' : ' · hồ sơ chưa có Gmail'}</span></>
    const nut = troLy && !CHO[x.conv]
      ? <button className="lk" title="Học viên đã liên lạc lại (Messenger dùng được): đưa về danh sách nhắc thường" onClick={() => gui('luat', { conv: x.conv, loai: 'xoa' })}>Đã liên lạc lại</button> : null
    return (
      <div className="row" key={x.conv} data-neo={'gm@' + x.conv}>
        <div>{hv ? <button className="ten" onClick={() => nav(`/hoc-vien/${hv.studentId}`)}>{ten}</button> : <b>{ten}</b>}
          <a className="pk-mo" href={pancakeUrl(x.conv)} target="pancake-cskh" rel="noopener" title="Mở hội thoại trên Pancake">{PK_ICON}</a>
          <div className="meta">{x.ma.join(' · ')}</div></div>
        <div className="viec">{pill}</div><div className="nut2">{nut}</div>
      </div>
    )
  }
  const nhomLienHeGmail = () => {
    const g = ntb.ds.filter((x) => x.gmail)
    if (!g.length) return null
    const tl = g.filter((x) => x.gmail!.hoi), chua = g.filter((x) => !x.gmail!.thu.length), cho = g.filter((x) => x.gmail!.thu.length && !x.gmail!.hoi)
    const dem = [tl.length ? `${tl.length} đã trả lời thư` : '', chua.length ? `${chua.length} chưa gửi thư` : '', cho.length ? `${cho.length} chờ hồi âm` : ''].filter(Boolean).join(' · ')
    const n = (x: NtbNguoi) => x.gmail!.thu[x.gmail!.thu.length - 1].n
    return <>
      <p className="sub">✉ Liên hệ qua Gmail · {dem} <button className="lk" onClick={() => { MO.gmail = !MO.gmail; lam() }}>{MO.gmail ? 'Ẩn' : 'Xem'}</button><GoiY t="Học viên mà Facebook báo tin không gửi tới (xoá tài khoản, chặn trang, quá hạn nhắn). Thư gửi từ thayminhpiano@gmail.com ngay trên khung Trợ lý ở Pancake. Ở đây chỉ xem trạng thái. Những người này không nằm trong danh sách nhắc; học viên nhắn lại trên Pancake thì máy tự đưa về." /></p>
      {MO.gmail && <div className="list">{tl.concat(chua, cho.sort((a, b) => n(b) - n(a))).map(gmHang)}</div>}
    </>
  }

  // mỗi danh sách tách hai phần: Hôm nay (đúng 5 ngày) và Tồn (hôm trước chưa xử lý). Tồn luôn hiện đủ; chỉ phần Hôm nay mới có "Xem thêm".
  const tach = (ds: NtbNguoi[], gioiHan?: number) => {
    const nay = ds.filter((x) => x.nhom !== 'ton'), ton = ds.filter((x) => x.nhom === 'ton'), hien = gioiHan ? nay.slice(0, gioiHan) : nay
    return <>
      {nay.length > 0 && <>
        {ton.length > 0 && <div className="ntb-tach">Hôm nay · {nay.length}</div>}
        <div className="list">{hien.map(hang)}</div>
        {nay.length > hien.length && <button className="lk" onClick={() => { MO.so += 30; lam() }}>Xem thêm {Math.min(30, nay.length - hien.length)} người</button>}
      </>}
      {ton.length > 0 && <><div className="ntb-tach ton">Tồn từ hôm trước · {ton.length}</div><div className="list">{ton.map(hang)}</div></>}
    </>
  }

  /* 01/12 đêm thầy duyệt: DỒN TỪ ĐỢT NGHỈ = người tới hạn trong đợt nghỉ nhắc (vd Black Friday). Không tính là Tồn. Xếp theo ngày tới hạn, cũ nhất trước,
     đúng cách CSKH vẫn bù "cuốn chiếu": mỗi ngày đưa thêm một ngày cũ vào lượt. Không có trần. */
  const nhomDon = (don: NtbNguoi[]) => {
    if (!don.length) return null
    const theo: Record<number, NtbNguoi[]> = {}
    don.forEach((x) => (theo[x.don!.hanN] = theo[x.don!.hanN] || []).push(x))
    const ngay = Object.keys(theo).map(Number).sort((a, b) => a - b), ten = [...new Set(don.map((x) => x.don!.ten))].join(', ')
    return <>
      <p className="sub">Dồn từ đợt nghỉ {ten} · {don.length} <button className="lk" onClick={() => { MO.don = !MO.don; lam() }}>{MO.don ? 'Ẩn' : 'Xem'}</button><GoiY t="Những người tới hạn trong lúc CSKH nghỉ nhắc. Không tính là tồn. Bù dần: đưa từng ngày vào lượt, ngày cũ nhất trước." /></p>
      {MO.don && ngay.map((k) => {
        const ds = theo[k], vao = ds.filter((x) => chonCua(x).kieu !== 'bo').length, m = MO.donNgay === k
        return (
          <Fragment key={k}>
            <div className="ntb-chot" style={{ margin: '4px 0' }}><b>Tới hạn {ds[0].don!.han}</b><span className="meta">{ds.length} người{vao ? ` · ${vao} đã vào lượt` : ''}</span>
              <button className="btn phu" onClick={() => { const vaoHet = vao !== ds.length; ds.forEach((x) => { chonCua(x).kieu = vaoHet ? tuNhien(x) : 'bo' }); CHOT = false; lam() }}>{vao === ds.length ? 'Bỏ khỏi lượt' : 'Đưa cả ngày vào lượt'}</button>
              <button className="lk" onClick={() => { MO.donNgay = m ? null : k; lam() }}>{m ? 'Ẩn tên' : 'Xem tên'}</button></div>
            {m && <div className="list">{ds.map(hang)}</div>}
          </Fragment>
        )
      })}
    </>
  }

  /* 12/12 thầy: checklist GIÃN · CUỐI TUẦN. Học viên áp lực khi bị nhắc ⇒ GV/CSKH bấm "Giãn" trên Trợ lý (tag NTB cũ máy tự coi là Giãn).
     Chỉ nhắc thứ 7, chủ nhật, người chưa gửi bài từ 5 ngày; vừa gửi bài ⇒ không cần; sang thứ 2 chưa nhắc ⇒ tồn. Máy chủ tính (nhac-tra-bai.mjs). */
  const nhomGian = () => {
    const tat = ntb.ds.filter((x) => x.gian && x.nhom !== 'khong')
    if (!tat.length) return null
    const can = dsGian(ntb), k = (g: string) => tat.filter((x) => x.gian!.gn === g), da = k('da'), bo = k('bo'), cho = k('cho')
    return <>
      <p className="sub" style={{ marginTop: 10 }}>Giãn · cuối tuần · {can.length ? <>cần nhắc <b>{can.length}</b></> : `${tat.length} người`} <button className="lk" onClick={() => { MO.gian = !MO.gian; lam() }}>{MO.gian ? 'Ẩn' : 'Xem tất cả'}</button><GoiY t="Học viên áp lực khi bị nhắc 5 ngày một lần. Chỉ nhắc thứ 7, chủ nhật, và chỉ người chưa gửi bài từ 5 ngày (tính từ bài cuối hoặc lần nhắc cuối). Sang thứ 2 chưa nhắc thì thành tồn. Đặt hoặc bỏ bằng nút Giãn trên khung Trợ lý ở Pancake." /></p>
      <p className="meta" style={{ margin: '-2px 0 6px' }}>{[da.length ? `đã nhắc ${da.length}` : '', bo.length ? `không cần ${bo.length} (vừa gửi bài)` : '', cho.length ? `chờ cuối tuần ${cho.length}` : ''].filter(Boolean).join(' · ')}</p>
      {can.length > 0 && tach(can)}
      {MO.gian && <div className="list">{[...da, ...bo, ...cho].map(hang)}</div>}
    </>
  }

  const ds = (k: NtbNguoi['nhom']) => ntb.ds.filter((x) => x.nhom === k)
  const d = ntb.dem, can = dsCan(ntb), don = dsDon(ntb), vao = vaoLuot(ntb)
  const g3 = nhom3(ntb), xem = g3.xem, cr = g3.cr, an = g3.an, so = MO.so
  // người CSKH tạm ngưng / ngưng trong hôm nay: gom ngay đầu trang để tìm lại và hoàn tác
  const vuaNgung = ntb.ds.filter((x) => x.nhom === 'khong' && !x.gmail && x.khoa && x.khoa.nguon === 'tool' && x.khoa.luc && Math.floor((x.khoa.luc + 7 * 3600e3) / 864e5) === T0 && !VUA[x.conv])
  const guiDuoc = (c: Chon) => c.kieu === 'mau' || c.kieu === 'may' || (c.kieu === 'rieng' && !!c.txt.trim())
  const chon = vao.map((x) => [x, chonCua(x)] as const)
  const guiDS = chon.filter(([, c]) => guiDuoc(c))
  const chua = chon.filter(([, c]) => c.kieu === 'cho' || (c.kieu === 'rieng' && !c.txt.trim())).length
  const nRieng = guiDS.filter(([, c]) => c.kieu !== 'mau').length
  const L = ntb.luot
  const daL = L ? L.ds.filter((it) => ntb.ds.find((z) => z.conv === it.conv)?.nhom === 'da').length : 0
  const tenAi = L ? String(L.ai).split(' · ')[0] : ''
  const nay = can.filter((x) => x.nhom === 'nay').length, ton = can.length - nay, ng = (ntb.nghi || []).find((x) => x.dang)
  const khoa = ds('khong').filter((x) => !x.gmail)

  return (
    <section className="nhom" id="n-ntb">
      <h2>Nhắc trả bài <span className="n">{can.length}</span><GoiY t="Học viên đang học, đúng 5 ngày không tương tác là vào Hôm nay. Chưa được xử lý (nhắc, để lại có lý do, ngưng) thì hôm sau rơi xuống Tồn. Người tới hạn trong đợt nghỉ nhắc nằm ở Dồn, không tính là Tồn. Người đã nhắc 5 lần chưa đáp vẫn nhắc 5 ngày một lần nhưng bằng câu riêng do máy soạn nháp. Chọn câu rồi Chốt lượt: Trợ lý trên Pancake mở lần lượt từng người, điền sẵn, CSKH bấm gửi." /></h2>
      <p className="meta" style={{ margin: '-2px 0 8px' }}>Hôm nay <b>{nay}</b> · Tồn <b style={ton ? { color: 'var(--danger-fg)' } : undefined}>{ton}</b>{don.length > 0 && <> · Dồn từ đợt nghỉ <b>{don.length}</b></>}{d.cr ? ` · trong đó ${d.cr} người dùng câu riêng` : ''}{ng && <> · <span style={{ color: 'var(--warn-fg)' }}>đang trong đợt nghỉ nhắc {ng.ten} (tới {ng.den})</span></>}</p>
      {L && (
        <div className="ntb-luot"><b>Đã chốt lượt hôm nay · {L.ds.length} người</b>{' '}
          <span className="meta"><span className="ten-ava"><Ava ten={tenAi} px={15} />{L.ai}</span> chốt lúc {gio(L.luc)} · đã gửi {daL}/{L.ds.length}. Vào Pancake, khung Trợ lý bấm <b>Bắt đầu lượt nhắc</b>.</span></div>
      )}
      {vuaNgung.length > 0 && <>
        <p className="sub">Hôm nay đã tạm ngưng, ngưng nhắc · {vuaNgung.length} <button className="lk" onClick={() => { MO.vua = !MO.vua; lam() }}>{MO.vua ? 'Ẩn' : 'Xem'}</button></p>
        {MO.vua && <div className="list">{vuaNgung.map(hang)}</div>}
      </>}
      {xem.length > 0 && <><p className="sub" style={{ color: 'var(--danger-fg)' }}>📌 Cần xem tay · {xem.length}</p>{tach(xem)}</>}
      {cr.length > 0 && <><p className="sub">Câu riêng, đã nhắc 5 lần chưa đáp · {cr.length} <button className="lk" onClick={() => { MO.cr = !MO.cr; lam() }}>{MO.cr ? 'Ẩn' : 'Xem'}</button></p>{MO.cr && tach(cr)}</>}
      {an.length > 0 && <><p className="sub">An toàn, gửi phím tắt · {an.length}</p>{tach(an, so)}</>}
      {!can.length && <div className="trong-list">Không còn ai cần nhắc hôm nay.</div>}
      {nhomDon(don)}
      {nhomGian()}
      {vao.length > 0 && troLy && (
        <div className="ntb-chot">{CHOT ? <>
          <span>Chốt lượt <b>{guiDS.length}</b> người: {guiDS.length - nRieng} phím tắt, {nRieng} câu riêng{chua ? ` · ${chua} người chưa chọn sẽ không vào lượt` : ''}.</span>
          <button className="btn" onClick={chotGui}>Xác nhận chốt</button><button className="lk" onClick={() => { CHOT = false; lam() }}>Thôi</button>
        </> : <>
          <button className="btn" disabled={!guiDS.length} onClick={() => { CHOT = true; lam() }}>{L ? 'Chốt lại lượt' : 'Chốt lượt nhắc'} · {guiDS.length} người</button>
          {chua > 0 && <span className="meta">{chua} người cần xem chưa chọn</span>}
        </>}</div>
      )}
      {d.da > 0 && <><p className="sub">Đã nhắc hôm nay · {d.da} <button className="lk" onClick={() => { MO.da = !MO.da; lam() }}>{MO.da ? 'Ẩn' : 'Xem'}</button></p>{MO.da && <div className="list">{ds('da').map(hang)}</div>}</>}
      {nhomLienHeGmail()}
      {khoa.length > 0 && <><p className="sub">Đang nghỉ nhắc (ngưng, tạm ngưng) · {khoa.length} <button className="lk" onClick={() => { MO.khong = !MO.khong; lam() }}>{MO.khong ? 'Ẩn' : 'Xem'}</button></p>{MO.khong && <div className="list">{khoa.map(hang)}</div>}</>}
      <NtbQuanLy ntb={ntb} sua={user?.role === 'ql' && troLy} mo={MO.ql} doiMo={() => { MO.ql = !MO.ql; lam() }} gui={(body) => gui('luat', body)} />
      <p className="meta" style={{ marginTop: 6 }}>{ntb.quetLuc ? `Máy quét Pancake lúc ${gio(ntb.quetLuc)}` : 'Chưa quét Pancake'}{ntb.chuaQuet ? ` · còn ${ntb.chuaQuet}/${ntb.dangHoc} hội thoại chưa quét` : ''}</p>
    </section>
  )
}
