// Nhắc trả bài, y chang nhomNTB bản gốc. Danh sách do máy chủ Trợ lý dựng (nhac-tra-bai.json, đọc qua /nhac-tra-bai).
// Mọi việc ghi (chốt lượt, tạm ngưng, ngưng, mở khoá, đọc 6 tin cuối) đi qua tiện ích Trợ lý bằng tin "nhac-tb",
// đúng như bản gốc. Web không gửi tin: khung Trợ lý trên Pancake mở từng người, điền sẵn câu, CSKH bấm Enter gửi.
import { useMeta } from '../api'
import { useQueryClient } from '@tanstack/react-query'
import { Fragment, useEffect, useReducer } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Ntb, NtbNguoi } from '../types'
import { bao, GoiY, PK_ICON } from '../../core/components/GocUi'
import { pancakeUrl } from '../../core/lib/format'
import { congNgay } from '../../core/lib/ngay'
import { useSession } from '../../core/session'
import { Ava } from '../../core/shell/Ava'
import { hoi } from '../../core/tro-ly/kenh'

type Chon = { kieu: 'mau' | 'rieng' | 'bo' | 'cho'; txt: string }
type TinGoc = { ai: string; n: number; t?: string; hl?: [number, number][]; clip?: boolean; anh?: boolean; tim?: boolean }
type Xem = { dang?: boolean; loi?: string; ds?: TinGoc[]; cu?: TinGoc[] }

// Trạng thái giữ qua các lần vẽ, như biến toàn cục của bản gốc
const MO = { da: false, khong: false, gmail: false, so: 30 }
const CHO: Record<string, boolean> = {}
const CHON: Record<string, Chon> = {}
const XEM: Record<string, Xem> = {}
const XEM_MO: Record<string, boolean> = {}
let CHOT = false
let xemDang = 0
const nguoiNghe = new Set<() => void>()
const ve = () => nguoiNghe.forEach((f) => f())

const nhan = (x: NtbNguoi): [string, string] => x.nhom === 'ton' ? [`Tồn ${x.tre} ngày`, 'p-bad'] : x.nhom === 'nay' ? ['Hôm nay', 'p-warn'] : x.nhom === 'da' ? ['Đã nhắc', 'p-ok']
  : x.khoa && x.khoa.loai === 'tam' ? ['Tạm ngưng tới ' + x.khoa.den, 'p-warn'] : ['Ngưng nhắc', 'p-bad']
const canXem = (x: NtbNguoi) => !!((x.dh ? x.dh.length : x.canh && x.canh.length) || x.gianGC.length)
const chonCua = (x: NtbNguoi) => CHON[x.conv] || (CHON[x.conv] = { kieu: canXem(x) ? 'cho' : 'mau', txt: '' })
const K: Record<string, string> = { mau: 'nhắc mẫu', clip: 'clip', anh: 'ảnh', tim: 'thả tim', hoi: 'hỏi', tin: 'nhắn' }
/* 01/12 thầy: nhắn Messenger không tới (khoá Facebook, mất tài khoản) ⇒ CSKH viết thư bằng thayminhpiano@gmail.com.
   Máy gợi ý người KHÔNG MỞ ĐỌC tin nhiều ngày; CSKH bấm Chuyển Gmail ⇒ ra khỏi danh sách nhắc.
   Thầy chốt (01/12 chiều): máy SOẠN SẴN thư, CSKH đọc/sửa rồi DUYỆT 2 LẦN mới gửi; thư đi từ thayminhpiano qua Apps Script (máy chủ Trợ lý).
   Web không tự gửi: Duyệt 1 nhờ máy chủ giữ bản thư, Duyệt 2 (sau 2,5 giây đọc lại) mới gửi, qua tiện ích Trợ lý như bản gốc.
   Chưa nối Apps Script (ntb.guiMay=false) ⇒ giữ cách cũ: nút Mở Gmail điền sẵn + CSKH bấm Đã gửi. */
type Soan = { su: string; body: string; buoc: 1 | 2; dang?: boolean; loi?: string; id?: string | null; h?: string; d1?: string; san?: number }
const GM_SOAN: Record<string, Soan> = {}
const GM_GUI = 'thayminhpiano@gmail.com', GM_TIEUDE = 'THẦY MINH PIANO THÔNG BÁO ĐẾN HỌC VIÊN'
const gmThu = (ten: string, xh?: string) => {
  const b = ({ chi: 'chị', anh: 'anh', con: 'con' } as Record<string, string>)[xh || ''] || 'em', B = b[0].toUpperCase() + b.slice(1)
  return `Thầy Minh thân chào học viên ${ten},\n\nHiện tại, thầy không thể nhắn tin và liên lạc với tài khoản Messenger của ${b} như bình thường.\nĐiều này có thể khiến tin nhắn của ${b} không được phản hồi kịp thời. ${B} vui lòng kiểm tra lại hội thoại giữa thầy và ${b}, xem liệu mình có vô tình chặn tin nhắn từ thầy hay khóa Facebook không nha.\n\nThầy mong sớm nhận được phản hồi từ ${b} qua luồng email này để giải quyết vấn đề nhé.\n\nThân mến!\nThầy Minh Piano`
}
const gmLink = (x: NtbNguoi, ten: string) => `https://mail.google.com/mail/?authuser=${encodeURIComponent(GM_GUI)}&view=cm&fs=1&to=${encodeURIComponent(x.gm || '')}&su=${encodeURIComponent(GM_TIEUDE)}&body=${encodeURIComponent(gmThu(ten, x.xh))}`
const GM_CHO_LOI = `Chờ quá 2 phút. Chưa chắc thư đã đi: xem mục Đã gửi của ${GM_GUI} trước khi gửi lại.`
const gmNghi = (x: NtbNguoi) => (!x.gmail && (x.dh || []).find((d) => d.ma === 'khong_doc')) || null
const gio = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })

/** Tô đúng chữ máy nhận ra trong câu gốc */
function To({ t, hl }: { t: string; hl?: [number, number][] }) {
  if (!hl || !hl.length) return <>{t}</>
  const out: React.ReactNode[] = []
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
  const T = meta?.today || ''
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
    const x = ntb.ds.find((y) => (y.nhom === 'ton' || y.nhom === 'nay') && canXem(y) && y.dh && y.dh.length && !XEM[y.conv])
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
    const can = ntb.ds.filter((x) => x.nhom === 'ton' || x.nhom === 'nay')
    const ds = can.filter(canXem).concat(can.filter((x) => !canXem(x))).map((x) => {
      const c = chonCua(x)
      return c.kieu === 'mau' ? { conv: x.conv, kieu: 'mau', s: x.cau.s, i: x.cau.i } : c.kieu === 'rieng' && c.txt.trim() ? { conv: x.conv, kieu: 'rieng', txt: c.txt.trim() } : null
    }).filter(Boolean)
    CHOT = false
    bao('Đang chốt lượt…')
    lam()
    hoi('nhac-tb', { path: 'luot', body: { ai, ds } }).then((k) => { bao(k.loi || `Đã chốt lượt ${k.n} người. Vào Pancake bấm Bắt đầu lượt nhắc.`); taiLai() })
  }
  const doiChon = (x: NtbNguoi, f: (c: Chon) => void) => { f(chonCua(x)); CHOT = false; lam() }

  const bang = (x: NtbNguoi, xem: boolean) => {
    const v = XEM[x.conv], mo = XEM_MO[x.conv]
    const nut = troLy ? <button className="lk" onClick={() => {
      XEM_MO[x.conv] = !XEM_MO[x.conv]
      if (XEM_MO[x.conv] && (!XEM[x.conv] || XEM[x.conv].loi)) { delete XEM[x.conv]; xemTai(x.conv) }
      lam()
    }}>{mo ? 'Ẩn tin' : '6 tin cuối'}</button> : null
    let goc: React.ReactNode = null
    if (xem && v && v.ds) { const co = (v.cu || []).concat(v.ds.filter((z) => z.hl && z.hl.length)); goc = co.map((z, i) => <Tin key={i} z={z} />) }
    else if (xem && v && v.dang) goc = <div className="meta">Đang đọc câu gốc trên Pancake…</div>
    const ds = mo && v ? (v.dang ? <div className="meta">Đang đọc…</div> : v.loi ? <div className="meta">{v.loi}</div> : <div className="ntb-ds">{(v.ds || []).map((z, i) => <Tin key={i} z={z} />)}</div>) : null
    const dong = x.ev && x.ev.length ? (
      <div className="ntb-ev">{x.ev.slice().reverse().map((e, i) => <Fragment key={i}>{i > 0 && <i>→</i>}<span className={e.ai === 'HV' ? 'hv' : ''}>{e.ai} {K[e.k] || ''} · {e.n}</span></Fragment>)}</div>
    ) : null
    return xem ? <>{goc}{dong}<div className="meta">{nut}</div>{ds}</> : <><div className="meta">{x.an || ''} {nut}</div>{ds}</>
  }

  const hang = (x: NtbNguoi) => {
    const [n, c] = nhan(x), hv = x.hv, ten = x.ten || hv?.fb || x.ma.join(', ')
    const due = x.nhom === 'ton' || x.nhom === 'nay', ch = due ? chonCua(x) : null
    const xem = due && canXem(x)
    const canh = <>
      {x.dh ? x.dh.map((d, i) => <span key={'d' + i} className={`ntb-dh ${d.muc}`}>{d.nhan}{d.n ? ` · ${d.n} ngày trước` : ''}</span>)
        : (x.canh || []).map((t, i) => <div key={'c' + i} className="meta" style={{ color: 'var(--danger-fg)' }}>⚠ {t}</div>)}
      {x.gianGC.map((t, i) => <div key={'g' + i} className="meta" style={{ color: 'var(--warn-fg)' }}>Ghi chú Pancake: {t}</div>)}
    </>
    const goi = xem && x.dh ? (x.dh.find((d) => d.goi) || {}).goi : null
    const viec = xem && x.dh ? [...new Set(x.dh.map((d) => d.viec).filter(Boolean))] : []
    const mau = `/${x.cau.ma}`
    let giua: React.ReactNode
    if (x.nhom === 'da') giua = <><span className={`pill ${c}`}>{n}</span> <span className="meta">{x.kq && x.kq.rieng ? 'câu riêng' : mau}{x.kq && x.kq.ai ? ' · ' + x.kq.ai : ''}</span></>
    else if (x.nhom === 'khong') giua = <><span className={`pill ${c}`}>{n}</span> <span className="meta">{x.khoa?.nguon === 'gc' ? 'theo ghi chú Pancake' : x.khoa?.nguon === 'may' ? 'máy tự ngưng' : x.khoa?.ai || ''}{x.khoa?.lydo ? ' · ' + x.khoa.lydo : ''}</span></>
    else if (ch) giua = <>
      <span className={`pill ${c}`}>{n}</span>{' '}
      <span className="xh ntb-ch">
        {([['mau', mau], ['rieng', 'Câu riêng'], ['bo', 'Để mai']] as const).map(([k, t]) => (
          <button key={k} className={ch.kieu === k && !(k === 'rieng' && goi && ch.txt === goi) ? 'on' : ''} title={k === 'bo' ? 'Không vào lượt hôm nay, mai vẫn hiện trong Còn tồn' : undefined}
            onClick={() => doiChon(x, (cc) => { cc.kieu = k })}>{t}</button>
        ))}
        {goi && <button className={ch.kieu === 'rieng' && ch.txt === goi ? 'on' : ''} onClick={() => doiChon(x, (cc) => { cc.kieu = 'rieng'; cc.txt = goi })}>Câu gợi ý</button>}
        {viec.includes('tam14') && troLy && <button onClick={() => gui('luat', { conv: x.conv, loai: 'tam', den: congNgay(T, 14), lydo: 'CSKH duyệt lượt: ' + (x.dh || []).map((d) => d.nhan).join(', ') })}>Tạm ngưng 14 ngày</button>}
        {viec.includes('ngung') && troLy && <button onClick={() => gui('luat', { conv: x.conv, loai: 'khong', lydo: 'CSKH duyệt lượt: học viên khó chịu khi bị nhắc' })}>Ngưng nhắc</button>}
        {viec.includes('gmail') && troLy && <button title="Nhắn Messenger không tới (khoá Facebook, mất tài khoản): đưa sang mục Liên hệ qua Gmail, thôi nhắc trên Pancake" onClick={() => chuyenGmail(x)}>Chuyển Gmail</button>}
      </span>
      {ch.kieu === 'cho' && <span className="meta" style={{ color: 'var(--danger-fg)' }}> chưa chọn</span>}
      {viec.includes('bao_gv') && <span className="meta" style={{ color: 'var(--warn-fg)' }}> · nên báo GV sửa bài trước</span>}
      <div>{canh}</div>{bang(x, xem)}
      {ch.kieu === 'rieng' && <textarea className="ntb-txt" rows={2} placeholder="Câu nhắc riêng cho người này (máy điền sẵn trên Pancake, CSKH tự gửi)" value={ch.txt}
        onChange={(e) => { ch.txt = e.currentTarget.value; lam() }} />}
    </>
    const mo = x.nhom === 'khong' && troLy && !CHO[x.conv]
      ? <button className="btn phu" onClick={() => gui('luat', { conv: x.conv, loai: x.khoa?.nguon === 'gc' || x.khoa?.nguon === 'may' ? 'van' : 'xoa' })}>Mở khoá</button> : null
    const thu = due && troLy && !viec.includes('gmail')
      ? <button className="pk-mo" title="Không nhắn được Messenger (khoá Facebook, mất tài khoản): chuyển sang Liên hệ qua Gmail" onClick={() => chuyenGmail(x)}>✉</button> : null
    return (
      <div className="row" key={x.conv}>
        <div>{hv ? <button className="ten" onClick={() => nav(`/hoc-vien/${hv.studentId}`)}>{ten}</button> : <b>{ten}</b>}
          <a className="pk-mo" href={pancakeUrl(x.conv)} target="pancake-cskh" rel="noopener" title="Mở hội thoại trên Pancake">{PK_ICON}</a>{thu}
          <div className="meta">{x.ma.join(' · ')} · im {x.im} ngày</div></div>
        <div className="viec">{giua}</div><div className="nut2">{mo}</div>
      </div>
    )
  }

  const chuyenGmail = (x: NtbNguoi) => {
    const d = (x.dh || []).find((z) => z.ma === 'khong_doc')
    MO.gmail = true
    gui('luat', { conv: x.conv, loai: 'gmail', lydo: d ? d.nhan + ', đã nhắc ' + x.lien + ' lần' : 'CSKH: không nhắn được Messenger' })
  }

  // Web → tiện ích Trợ lý (nhan-ho-so.js) → máy chủ /api/gui-thu/* (gmGoi bản gốc)
  const gmGoi = (path: 'soan' | 'gui', body: Record<string, unknown>) => hoi('gui-thu', { path, body: { ...body, ai } }, { ms: 120_000, loi: GM_CHO_LOI })
  const gmSoan = (x: NtbNguoi) => { GM_SOAN[x.conv] = { su: GM_TIEUDE, body: gmThu(x.ten || x.hv?.fb || '', x.xh), buoc: 1 }; lam() }
  const gmDuyet1 = async (c: string) => {
    const v = GM_SOAN[c]
    if (!v || v.dang) return
    v.dang = true; v.loi = ''; lam()
    const k = await gmGoi('soan', { conv: c, su: v.su, body: v.body })
    v.dang = false
    if (k.loi) v.loi = k.loi
    else { v.buoc = 2; v.id = k.id as string; v.h = k.h as string; v.d1 = ai; v.san = Date.now() + 2500 }
    lam()
  }
  const gmDuyet2 = async (c: string) => {
    const v = GM_SOAN[c]
    if (!v || v.dang || v.buoc !== 2) return
    v.dang = true; v.loi = ''; lam()
    const k = await gmGoi('gui', { conv: c, id: v.id, h: v.h })
    v.dang = false
    if (k.loi) { v.loi = k.loi; if (/Duyệt lần 1 lại|Xác nhận lại|hết hạn/.test(k.loi)) { v.buoc = 1; v.id = null } lam(); return }
    delete GM_SOAN[c]
    bao((k.canh as string) || `Đã gửi thư từ ${GM_GUI}.${k.con != null ? ' Hôm nay còn gửi được ' + k.con + ' thư.' : ''}`)
    taiLai().then(ve)
  }
  const lienLai = (x: NtbNguoi, noi?: unknown) => <button className={noi ? 'btn' : 'lk'} title="Học viên đã liên lạc lại (Messenger dùng được): đưa về danh sách nhắc thường" onClick={() => gui('luat', { conv: x.conv, loai: 'xoa' })}>Đã liên lạc lại</button>

  // Khung soạn (gmKhung bản gốc): Duyệt 1 = máy chủ giữ bản thư (chưa gửi). Duyệt 2 = gửi thật. Sửa chữ sau Duyệt 1 ⇒ phải duyệt lại từ đầu.
  const gmKhung = (x: NtbNguoi, v: Soan) => {
    const b2 = v.buoc === 2, kho = b2 || !!v.dang, cho = b2 && Date.now() < (v.san || 0)
    if (cho) setTimeout(() => { if (GM_SOAN[x.conv] === v) lam() }, (v.san || 0) - Date.now() + 50)
    const doi = (k: 'su' | 'body') => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { if (v.buoc !== 2) { v[k] = ev.target.value; lam() } }
    return (
      <div className="soan gm-soan">
        <div className="gm-dau"><span>Từ <b>{GM_GUI}</b></span><span>Tới <b>{x.gm}</b></span><span>máy soạn sẵn, sửa được trước khi duyệt</span></div>
        <input className="ntb-txt" value={v.su} readOnly={kho} onChange={doi('su')} aria-label="Tiêu đề thư" />
        <textarea className="ntb-txt" rows={10} value={v.body} readOnly={kho} onChange={doi('body')} aria-label="Nội dung thư" />
        {b2 && <div className="gm-chot"><b>Duyệt lần 2:</b> bấm là thư gửi ngay từ {GM_GUI} tới {x.gm}. Gửi rồi không thu hồi được. Đọc lại lần cuối.{v.d1 && <> <span className="meta">Duyệt lần 1: {v.d1}</span></>}</div>}
        {v.loi && <div className="err" style={{ marginTop: 6 }}>{v.loi}</div>}
        <div className="soan-n">{v.dang ? <button className="btn" disabled>{b2 ? 'Đang gửi thư…' : 'Đang duyệt…'}</button>
          : b2 ? <><button className="btn" disabled={cho} onClick={() => gmDuyet2(x.conv)}>{cho ? 'Đọc lại…' : 'Duyệt lần 2 · Gửi thư'}</button><button className="btn phu" onClick={() => { v.buoc = 1; v.id = null; v.loi = ''; lam() }}>Sửa lại</button></>
          : <><button className="btn" disabled={!(v.su.trim() && v.body.trim())} onClick={() => gmDuyet1(x.conv)}>Duyệt lần 1</button><button className="btn phu" onClick={() => { delete GM_SOAN[x.conv]; lam() }}>Huỷ</button><span className="meta">Chưa gửi gì cho tới khi Duyệt lần 2.</span></>}</div>
      </div>
    )
  }

  // Một dòng ở mục Liên hệ qua Gmail (gmHang bản gốc)
  const gmHang = (x: NtbNguoi) => {
    const hv = x.hv, ten = x.ten || hv?.fb || x.ma.join(', '), tenTho = x.ten || hv?.fb || '', g = x.gmail
    const cuoi = g && g.thu.length ? g.thu[g.thu.length - 1] : null, cho = CHO[x.conv], may = !!ntb.guiMay, sv = GM_SOAN[x.conv]
    const ai2 = (t: NonNullable<typeof cuoi>) => t.may ? `${t.d1 && t.d1 !== t.ai ? t.d1 + ' + ' : ''}${t.ai || ''} duyệt` : `${t.ai || ''} gửi tay`
    const pill = !g ? <><span className="pill p-warn">{gmNghi(x)?.nhan}</span> <span className="meta">đã nhắc {x.lien} lần chưa đáp</span></>
      : !cuoi ? <><span className="pill p-bad">Chưa gửi thư</span> <span className="meta">chuyển {g.tu}{x.khoa?.lydo ? ' · ' + x.khoa.lydo : ''}</span></>
      : g.hoi ? <><span className="pill p-ok">✉ Học viên trả lời thư {g.hoi.ngay}</span> <span className="meta">{g.hoi.n > 1 ? g.hoi.n + ' thư · ' : ''}xem trong hộp thư {GM_GUI}</span></>
      : <><span className={`pill ${cuoi.n >= 7 ? 'p-bad' : 'p-mute'}`}>Đã gửi {cuoi.ngay}</span> <span className="meta">{cuoi.n ? cuoi.n + ' ngày chưa hồi âm' : 'hôm nay'}{g.thu.length > 1 ? ' · ' + g.thu.length + ' thư' : ''} · {ai2(cuoi)}</span></>
    const moGm = x.gm ? <a className="btn phu" href={gmLink(x, tenTho)} target="gmail-cskh" rel="noopener" title={`Mở Gmail ${GM_GUI}, thư đã điền sẵn. CSKH đọc lại rồi bấm Gửi trong Gmail, xong quay lại bấm Đã gửi.`}>Mở Gmail</a> : null
    const nut = !troLy || cho ? null : !g ? <button className="btn" onClick={() => chuyenGmail(x)}>Chuyển Gmail</button>
      : !x.gm ? <><span className="meta" style={{ color: 'var(--danger-fg)' }}>Hồ sơ chưa có Gmail</span>{lienLai(x)}</>
      : may ? <>{!sv && <button className={'btn' + (cuoi && !g.hoi ? ' phu' : '')} onClick={() => gmSoan(x)}>{cuoi ? 'Soạn thư nhắc lại' : 'Soạn thư'}</button>}{lienLai(x, g.hoi)}</>
      : <>{moGm}<button className="btn phu" onClick={() => gui('luat', { conv: x.conv, loai: 'gmail_gui' })}>Đã gửi</button>{lienLai(x)}</>
    return (
      <div className="row" key={x.conv}>
        <div>{hv ? <button className="ten" onClick={() => nav(`/hoc-vien/${hv.studentId}`)}>{ten}</button> : <b>{ten}</b>}
          <a className="pk-mo" href={pancakeUrl(x.conv)} target="pancake-cskh" rel="noopener" title="Mở hội thoại trên Pancake">{PK_ICON}</a>
          <div className="meta">{x.ma.join(' · ')}{x.gm && g ? ' · ' + x.gm : ''}</div></div>
        <div className="viec">{pill}</div><div className="nut2">{nut}</div>
        {sv && g && x.gm && may && gmKhung(x, sv)}
      </div>
    )
  }
  const nhomLienHeGmail = () => {
    const g = ntb.ds.filter((x) => x.gmail), tl = g.filter((x) => x.gmail!.hoi), chua = g.filter((x) => !x.gmail!.thu.length), cho = g.filter((x) => x.gmail!.thu.length && !x.gmail!.hoi), nghi = ntb.ds.filter(gmNghi)
    if (!g.length && !nghi.length) return null
    const dem = [tl.length ? `${tl.length} đã trả lời thư` : '', chua.length ? `${chua.length} cần gửi thư` : '', cho.length ? `${cho.length} chờ hồi âm` : '', nghi.length ? `máy gợi ý ${nghi.length}` : ''].filter(Boolean).join(' · ')
    const n = (x: NtbNguoi) => x.gmail!.thu[x.gmail!.thu.length - 1].n
    return <>
      <p className="sub">✉ Liên hệ qua Gmail · {dem} <button className="lk" onClick={() => { MO.gmail = !MO.gmail; lam() }}>{MO.gmail ? 'Ẩn' : 'Xem'}</button><GoiY t="Học viên nhắn Messenger không tới (khoá Facebook, mất tài khoản). Máy gợi ý người đã được nhắc từ 3 lần mà không mở đọc tin từ 14 ngày. Chuyển Gmail thì người đó ra khỏi danh sách nhắc. Máy soạn sẵn thư, CSKH duyệt 2 lần thì thư đi từ thayminhpiano@gmail.com. Học viên nhắn lại trên Pancake thì máy tự đưa về danh sách nhắc." /></p>
      {MO.gmail && <div className="list">{tl.concat(chua, cho.sort((a, b) => n(b) - n(a)), nghi).map(gmHang)}</div>}
    </>
  }

  const ds = (k: NtbNguoi['nhom']) => ntb.ds.filter((x) => x.nhom === k)
  const d = ntb.dem, can = ds('ton').concat(ds('nay')), khoa = ds('khong').filter((x) => !x.gmail)
  const xem = can.filter(canXem), an = can.filter((x) => !canXem(x)), so = MO.so
  const chon = can.map((x) => [x, chonCua(x)] as const)
  const guiDS = chon.filter(([, c]) => c.kieu === 'mau' || (c.kieu === 'rieng' && c.txt.trim()))
  const chua = chon.filter(([, c]) => c.kieu === 'cho' || (c.kieu === 'rieng' && !c.txt.trim())).length
  const L = ntb.luot
  const daL = L ? L.ds.filter((it) => ntb.ds.find((z) => z.conv === it.conv)?.nhom === 'da').length : 0
  const tenAi = L ? String(L.ai).split(' · ')[0] : ''

  return (
    <section className="nhom" id="n-ntb">
      <h2>Nhắc trả bài <span className="n">{can.length}</span><GoiY t="Học viên đang học, 5 ngày không tương tác. Chọn câu cho từng người rồi Chốt lượt: khung Trợ lý trên Pancake sẽ mở lần lượt từng người, điền sẵn câu, CSKH bấm Enter gửi. Gửi xong máy tự ghi đã nhắc: phím tắt thì nhảy câu, câu riêng thì giữ câu cũ." /></h2>
      {L && (
        <div className="ntb-luot"><b>Đã chốt lượt hôm nay · {L.ds.length} người</b>{' '}
          <span className="meta"><span className="ten-ava"><Ava ten={tenAi} px={15} />{L.ai}</span> chốt lúc {gio(L.luc)} · đã gửi {daL}/{L.ds.length}. Vào Pancake, khung Trợ lý bấm <b>Bắt đầu lượt nhắc</b>.</span></div>
      )}
      {xem.length > 0 && <><p className="sub" style={{ color: 'var(--danger-fg)' }}>📌 Cần xem tay · {xem.length}</p><div className="list">{xem.map(hang)}</div></>}
      {an.length > 0 && <>
        <p className="sub">An toàn, gửi phím tắt · {an.length}</p><div className="list">{an.slice(0, so).map(hang)}</div>
        {an.length > so && <button className="lk" onClick={() => { MO.so += 30; lam() }}>Xem thêm {Math.min(30, an.length - so)} người</button>}
      </>}
      {!can.length && <div className="trong-list">Không còn ai cần nhắc.</div>}
      {can.length > 0 && troLy && (
        <div className="ntb-chot">{CHOT ? <>
          <span>Chốt lượt <b>{guiDS.length}</b> người: {guiDS.filter(([, c]) => c.kieu === 'mau').length} phím tắt, {guiDS.filter(([, c]) => c.kieu === 'rieng').length} câu riêng{chua ? ` · ${chua} người chưa chọn sẽ không vào lượt` : ''}.</span>
          <button className="btn" onClick={chotGui}>Xác nhận chốt</button><button className="lk" onClick={() => { CHOT = false; lam() }}>Thôi</button>
        </> : <>
          <button className="btn" disabled={!guiDS.length} onClick={() => { CHOT = true; lam() }}>{L ? 'Chốt lại lượt' : 'Chốt lượt nhắc'} · {guiDS.length} người</button>
          {chua > 0 && <span className="meta">{chua} người cần xem chưa chọn</span>}
        </>}</div>
      )}
      {d.da > 0 && <><p className="sub">Đã nhắc hôm nay · {d.da} <button className="lk" onClick={() => { MO.da = !MO.da; lam() }}>{MO.da ? 'Ẩn' : 'Xem'}</button></p>{MO.da && <div className="list">{ds('da').map(hang)}</div>}</>}
      {nhomLienHeGmail()}
      {khoa.length > 0 && <><p className="sub">Đang khoá · {khoa.length} <button className="lk" onClick={() => { MO.khong = !MO.khong; lam() }}>{MO.khong ? 'Ẩn' : 'Xem'}</button></p>{MO.khong && <div className="list">{khoa.map(hang)}</div>}</>}
      <p className="meta" style={{ marginTop: 6 }}>{ntb.quetLuc ? `Máy quét Pancake lúc ${gio(ntb.quetLuc)}` : 'Chưa quét Pancake'}{ntb.chuaQuet ? ` · còn ${ntb.chuaQuet}/${ntb.dangHoc} hội thoại chưa quét` : ''}</p>
    </section>
  )
}
