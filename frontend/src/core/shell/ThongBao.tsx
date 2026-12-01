// Dải THÔNG BÁO đầu trang (kênh thông báo chung với Đăng ký ca), làm theo demo/thong-bao-chung.js của bản gốc.
// Đỏ = gấp, vàng = thường. Hiện tin gấp của quản lý trong 3 ngày gần nhất, không có thì tin mới nhất của quản lý,
// không có nữa thì tin hệ thống của web. Bấm để mở danh sách. Tin mới chưa xem: loa nhấp nháy, nhãn "Mới".
import { useQuery } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api } from '../api/client'

export type Muc = 'gap' | 'thuong'
export interface TinThongBao { id?: string; ai?: string; luc?: string; txt: string; muc?: Muc }

const DA_XEM = 'tb-da-xem'
const doc = (k: string) => { try { return localStorage.getItem(k) || '' } catch { return '' } }
const ghi = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* trình duyệt chặn lưu */ } }

const p2 = (v: number) => String(v).padStart(2, '0')
function lucTxt(iso?: string) {
  const d = new Date(iso || '')
  if (isNaN(+d)) return ''
  const h = `${p2(d.getHours())}:${p2(d.getMinutes())}`
  return d.toDateString() === new Date().toDateString() ? h : `${h} ${p2(d.getDate())}/${p2(d.getMonth() + 1)}`
}

const dauTien = (ql: TinThongBao[]) => {
  const moc = Date.now() - 3 * 864e5
  return ql.find((x) => x.muc === 'gap' && Date.parse(x.luc || '') > moc) || ql[0] || null
}

function Loa() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1z" fill="currentColor" />
      <path d="M17 9a4 4 0 0 1 0 6" />
      <path d="M19.5 6.5a8 8 0 0 1 0 11" />
    </svg>
  )
}

/** heThong: thông báo của chính web (vd bản đang làm thử). Tin của quản lý chỉ tải khi đã đăng nhập. */
/** lop: lớp của khung chứa (Hồ sơ: dòng .note, Đăng ký ca: dòng .mock) */
export function ThongBao({ heThong, daDangNhap, lop = 'note' }: { heThong: TinThongBao[]; daDangNhap: boolean; lop?: string }) {
  const q = useQuery({
    queryKey: ['thong-bao'],
    queryFn: () => api<{ ds: TinThongBao[] }>('/thong-bao', { noDay: true }),
    enabled: daDangNhap,
    refetchInterval: 120_000,
  })
  const [mo, setMo] = useState(false)
  const [daXem, setDaXem] = useState(() => doc(DA_XEM))
  const [catChu, setCatChu] = useState(false)
  const txtRef = useRef<HTMLSpanElement>(null)

  const ql = [...((daDangNhap && q.data?.ds) || [])].sort((a, b) => Date.parse(b.luc || '') - Date.parse(a.luc || ''))
  const d = dauTien(ql)
  const he = heThong[0]
  const hien = d
    ? { ai: d.ai || 'Quản lý', luc: lucTxt(d.luc), txt: d.txt, muc: d.muc === 'gap' ? 'gap' : 'thuong' }
    : { ai: 'Hệ thống', luc: '', txt: he?.txt || '', muc: he?.muc === 'gap' ? 'gap' : 'thuong' }
  const moi = !!(d?.id && String(d.id) !== daXem)
  const tong = ql.length + heThong.length

  // Chỉ có 1 thông báo mà chữ dài bị cắt thì vẫn cho bấm "Xem đủ"
  useLayoutEffect(() => {
    const t = txtRef.current
    setCatChu(!!t && t.scrollWidth > t.clientWidth + 1)
  }, [hien.txt, mo])
  useEffect(() => {
    const f = () => { const t = txtRef.current; setCatChu(!!t && t.scrollWidth > t.clientWidth + 1) }
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])

  if (!hien.txt) return null
  const bam = () => {
    setMo(!mo)
    if (d?.id) { ghi(DA_XEM, String(d.id)); setDaXem(String(d.id)) }
  }
  const them = mo ? 'Thu gọn' : tong > 1 ? `Xem ${tong} thông báo` : 'Xem đủ'

  return (
    <div className={lop + ' tb-host'}>
      <div className={`tb tb-${hien.muc}${mo ? ' mo' : ''}${moi ? ' moi' : ''}`} role="region" aria-label="Thông báo">
        <button type="button" className="tb-dau" aria-expanded={mo} onClick={bam}>
          <span className="tb-loa"><Loa /></span>
          <span className="tb-nd">
            <span className="tb-meta"><b>THÔNG BÁO</b> · {hien.ai}{hien.luc ? ' · ' + hien.luc : ''}{moi && <i className="tb-moi">Mới</i>}</span>
            <span className="tb-txt" ref={txtRef}>{hien.txt}</span>
          </span>
          <span className="tb-them" hidden={!(tong > 1 || mo || catChu)}>{them}</span>
        </button>
        {mo && tong > 1 && (
          <ul className="tb-ds">
            {ql.map((x, i) => (
              <li key={x.id || i} className={x.muc === 'gap' ? 'gap' : ''}><span className="m">{x.ai || 'Quản lý'} · {lucTxt(x.luc)}</span>{x.txt}</li>
            ))}
            {heThong.map((x, i) => (
              <li key={'he' + i} className={x.muc === 'gap' ? 'gap' : ''}><span className="m">Hệ thống</span>{x.txt}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

