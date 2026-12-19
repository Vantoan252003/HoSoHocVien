// Gửi danh sách việc CSKH hôm nay sang tiện ích Trợ lý (guiViecCSKH bản gốc), 20 giây một lần khi có đổi.
// Danh sách chỉ TÍNH Ở MỘT NƠI (web này); tiện ích mở đúng hội thoại, điền sẵn câu, người đọc lại và bấm gửi. Máy không tự gửi.
// Giữ đúng dạng tin của bản gốc để tiện ích không phải sửa: id "<mã khoá>|<khoá việc cũ>", ngày là số ngày.
import { useEffect, useRef } from 'react'
import { useTasks, useMeta } from '../api'
import type { Meta, Task, Template } from '../types'
import { cap, fmtDu as fmt } from '../../core/lib/format' // câu gửi khách: giữ cách ghi ngày cũ
import { defaultKieu, dsKieu, KIEU_CHON } from '../messages'
import { coKhoaMoi, nhac2KhoaMoi } from '../khoaMoi'
import { tuIso } from '../../core/lib/ngay'
import { useSession } from '../../core/session'
import { gui } from '../../core/tro-ly/kenh'

// 12/12: số tuần mỗi gói tính từ luật gói chung (máy chủ đọc copilot/data/luat-goi.json): 20W→24, 12W→14, 8W→8
const tuanGoi = (meta: Meta, goi: string) => meta.packages.find((p) => p.code === goi)?.weeks

type Buoc = Record<string, unknown>
function kieuTL(v: Task, meta: Meta, T: string) {
  const PHIM: Record<string, Template> = meta.templates
  const x = v.msg.salutation || 'bạn', X = cap(x), L = v.kind
  if (L === 'kh') {
    const hk = v.key.slice(3)
    return [{ k: '', ten: '', buoc: [{ t: `Hi ${X}, như thầy đã gửi thông báo từ trước về việc mình có thời gian 6 tháng để kích hoạt khóa ${v.msg.regType === 'renewal' ? 'gia hạn' : 'học'} ${tuanGoi(meta, v.enrollment.goi) || ''} tuần. Hôm nay là đầu tháng ${+T.slice(5, 7)} rồi nè, ${x} nhớ tranh thủ sắp xếp thời gian nhắn thầy để kích hoạt trước ngày ${fmt(hk)} kẻo hệ thống hủy khóa học của mình nha` }] }]
  }
  if (L === 'hoc') {
    // 19/12 thầy (câu 17): bỏ các tin Sales đã gửi lúc tạo hồ sơ (đủ cả 4 thì máy chủ để trống, kèm lý do)
    const da = new Set(v.msg.salesSent || [])
    const buoc = [{ mau: 'gtl1', bd: fmt(v.msg.sd), kt: fmt(v.msg.end) }, { sc: 'gtl2' }, { mau: 'gtl3', bai: 1 }, { sc: 'gtl4' }].filter((b) => !da.has(b.mau || b.sc || ''))
    return buoc.length ? [{ k: '', ten: '', buoc }] : []
  }
  // 19/12 thầy duyệt (câu 13): Nhắc 2 khi còn khoá mới chưa kích hoạt ⇒ ba tin CSKH thật
  if (L === 'l2' && v.msg.newCourse2 && !v.msg.noTemplate) {
    const m = v.msg.newCourse2
    return [{ k: '', ten: 'Còn khoá chưa kích hoạt', buoc: nhac2KhoaMoi(m, x, m.goi ? tuanGoi(meta, m.goi) : undefined).map((t) => ({ t })) }]
  }
  const ds = dsKieu(v) // 14/12: đã gia hạn mà chưa có câu được duyệt ⇒ không có kiểu nào, kèm trong = vì sao
  if (!ds) return []
  const km = coKhoaMoi(v)
  return ds.map((k) => {
    const sc = k.sc[x] || k.sc['*'] || k.sc.em, b: Buoc = { sc }
    if (!k.sc[x] && PHIM[sc] && /(^|[^\p{L}])(em|Em)([^\p{L}]|$)|anh\/chị\/em/u.test(PHIM[sc].t)) b.xung = x
    if (sc === 'hhbl') b.sua = ['từ ngày \n', 'từ ngày ' + fmt(v.msg.resStart || v.day) + '.\n']
    if (k.doan && km) { b.doan = k.doan(km, x); delete b.xung; if (!k.sc[x] && x !== 'em') b.xung = x }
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
        kieu: kieuTL(v, meta, d.today), kmd: v.msg.noTemplate || (v.kind === 'l2' && v.msg.newCourse2) ? '' : KIEU_CHON[v.id] ?? (dsKieu(v) ? defaultKieu(v) : ''),
        ...(v.msg.noTemplate ? { trong: v.msg.noTemplate } : {}), bo: v.leftToday ? v.leftToday.reason : '', phieu: null,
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
