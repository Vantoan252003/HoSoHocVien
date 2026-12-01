// Gửi danh sách việc CSKH hôm nay sang tiện ích Trợ lý (guiViecCSKH bản gốc), 20 giây một lần khi có đổi.
// Danh sách chỉ TÍNH Ở MỘT NƠI (web này); tiện ích mở đúng hội thoại, điền sẵn câu, người đọc lại và bấm gửi. Máy không tự gửi.
// Giữ đúng dạng tin của bản gốc để tiện ích không phải sửa: id "<mã khoá>|<khoá việc cũ>", ngày là số ngày.
import { useEffect, useRef } from 'react'
import { useTasks, useMeta } from '../api'
import type { Task, Template } from '../types'
import { cap, fmt } from '../../core/lib/format'
import { defaultKieu, KIEU, KIEU_CHON } from '../messages'
import { tuIso } from '../../core/lib/ngay'
import { useSession } from '../../core/session'
import { gui } from '../../core/tro-ly/kenh'

const TUAN_GOI: Record<string, number> = { '20W': 24, '12W': 14, '8W': 8 }

type Buoc = Record<string, unknown>
function kieuTL(v: Task, PHIM: Record<string, Template>, T: string) {
  const x = v.msg.salutation || 'bạn', X = cap(x), L = v.kind
  if (L === 'kh') {
    const hk = v.key.slice(3)
    return [{ k: '', ten: '', buoc: [{ t: `Hi ${X}, như thầy đã gửi thông báo từ trước về việc mình có thời gian 6 tháng để kích hoạt khóa ${v.msg.regType === 'renewal' ? 'gia hạn' : 'học'} ${TUAN_GOI[v.enrollment.goi] || ''} tuần. Hôm nay là đầu tháng ${+T.slice(5, 7)} rồi nè, ${x} nhớ tranh thủ sắp xếp thời gian nhắn thầy để kích hoạt trước ngày ${fmt(hk)} kẻo hệ thống hủy khóa học của mình nha` }] }]
  }
  if (L === 'hoc') return [{ k: '', ten: '', buoc: [{ mau: 'gtl1', bd: fmt(v.msg.sd), kt: fmt(v.msg.end) }, { sc: 'gtl2' }, { mau: 'gtl3', bai: 1 }, { sc: 'gtl4' }] }]
  const ds = KIEU[L]
  if (!ds) return []
  return ds.map((k) => {
    const sc = k.sc[x] || k.sc['*'] || k.sc.em, b: Buoc = { sc }
    if (!k.sc[x] && x !== 'em' && PHIM[sc] && /(^|[^\p{L}])(em|Em)([^\p{L}]|$)|anh\/chị\/em/u.test(PHIM[sc].t)) b.xung = x
    if (sc === 'hhbl') b.sua = ['từ ngày \n', 'từ ngày ' + fmt(v.msg.resStart || v.day) + '.\n']
    return { k: k.k, ten: k.ten, buoc: [b] }
  })
}

/** Gắn một lần trong khung trang khi có tiện ích Trợ lý */
export function GuiViecCSKH() {
  const { user, day } = useSession()
  const meta = useMeta()
  const q = useTasks()
  const cu = useRef('')
  const moi = useRef<() => void>(() => {})
  moi.current = () => {
    const d = q.data
    if (!d || !meta || !user || day || d.today !== meta.realToday) return
    const ai = `${user.name} · ${user.id}`
    const hom = [...d.groups.kh, ...d.groups.hoc, ...d.groups.l1, ...d.groups.l2, ...d.groups.bl]
    const ds = [...d.overdue.map((v) => [v, 1] as const), ...hom.map((v) => [v, 0] as const)].map(([v, ton]) => {
      const pk = v.enrollment.pancake
      return {
        id: v.oldId, ma: v.enrollment.code, ten: pk?.name || v.enrollment.fb, conv: pk && pk.page === 'LON' ? pk.conv : null,
        loai: v.kind, D: tuIso(v.day), ton, xong: v.done ? 1 : 0, txt: v.text, xung: v.msg.salutation || '', goi: v.enrollment.goi,
        kieu: kieuTL(v, meta.templates, d.today), kmd: KIEU_CHON[v.id] ?? (KIEU[v.kind] ? defaultKieu(v) : ''),
        bo: v.leftToday ? v.leftToday.reason : '', phieu: null,
      }
    })
    const j = JSON.stringify(ds)
    if (j === cu.current) return
    cu.current = j
    gui('viec-cskh', { d: { ngay: tuIso(d.today) as number, luc: Date.now(), ai, ds } })
  }
  useEffect(() => {
    const t0 = window.setTimeout(() => moi.current(), 2500)
    const t = window.setInterval(() => moi.current(), 20_000)
    return () => { window.clearTimeout(t0); window.clearInterval(t) }
  }, [])
  return null
}
