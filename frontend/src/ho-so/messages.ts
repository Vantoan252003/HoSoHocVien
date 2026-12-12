// Soạn tin nhắn mẫu cho CSKH, dựa trên phím tắt thật trên Pancake (giữ đúng luật của bản HTML cũ).
import type { Task, Template } from './types'
import { cap, fmt, fmtS } from '../core/lib/format'
import { coKhoaMoi, doanDau, KIEU_KM, type KieuKM } from './khoaMoi'

export const XUNG = ['anh', 'chị', 'em', 'con', 'bạn'] as const

export interface Kieu { k: string; ten: string; sc: Record<string, string>; doan?: KieuKM['doan'] }

export const KIEU: Record<string, Kieu[]> = {
  l1: [
    { k: 'A', ten: 'Có kết quả tập', sc: { em: 'nhac1AT', chị: 'nhac1AG', con: 'nhac1AK' } },
    { k: 'B', ten: 'Không có clip trả bài', sc: { em: 'nhac1BT', chị: 'nhac1BG', con: 'nhac1BK' } },
    { k: 'C', ten: 'Học từ kỳ thứ 2', sc: { '*': 'nhac1C' } },
  ],
  l2: [
    { k: 'A', ten: 'Kèm bảng đánh giá, giảm 20%', sc: { '*': 'nhac2A' } },
    { k: 'B', ten: 'Không nhận được phản hồi', sc: { '*': 'nhac2B' } },
  ],
  bl: [{ k: '', ten: '', sc: { '*': 'hhbl' } }],
}

/** Kiểu tin người dùng đã chọn cho từng việc (theo Task.id); dùng chung với tin gửi sang Trợ lý */
export const KIEU_CHON: Record<string, string> = {}

/** dsKieu: bộ kiểu của việc (11/12: nhắc lần 1 mà đã có khoá mới chưa kích hoạt ⇒ bộ KIEU_KM) */
export const dsKieu = (v: Task): Kieu[] | undefined => (coKhoaMoi(v) ? KIEU_KM : KIEU[v.kind])

export const defaultKieu = (v: Task) => {
  const km = coKhoaMoi(v)
  if (km) return km.kieu
  return v.kind === 'l1' && v.msg.regType === 'renewal' ? 'C' : KIEU[v.kind]?.[0].k ?? ''
}

// Đổi "em" / "anh/chị/em" trong phím tắt sang xưng hô đã chọn
export const doiXung = (t: string, x: string) =>
  t
    .replace(/(\n|[.!?] )?(anh\/chị\/em)/g, (_m, a) => (a || '') + (a ? cap(x) : x))
    .replace(/(^|[^\p{L}])(em|Em)(?=[^\p{L}]|$)/gu, (_m, a, b) => a + (b === 'Em' ? cap(x) : x))

export interface Composed { text: string; shortcut: string | null; hasImage: boolean; kieu: Kieu[] | null; chosen: string }

export function compose(v: Task, templates: Record<string, Template>, kieuChoice?: string): Composed {
  const x = v.msg.salutation || 'bạn'
  const ds = dsKieu(v)
  if (ds) {
    const kk = kieuChoice ?? defaultKieu(v)
    const kieu = ds.find((d) => d.k === kk) || ds[0]
    const sc = kieu.sc[x] || kieu.sc['*'] || kieu.sc.em
    const goc = templates[sc]
    if (goc) {
      let t = kieu.sc[x] ? goc.t : doiXung(goc.t, x)
      const km = coKhoaMoi(v)
      if (kieu.doan && km) t = doanDau(t, kieu.doan(km, x))
      if (sc === 'hhbl') {
        t = t.replace('#{FULL_NAME}', v.msg.pancakeName || v.enrollment.fb).replace('từ ngày \n', 'từ ngày ' + fmt(v.msg.resStart || v.day) + '.\n')
      }
      return { text: t, shortcut: sc, hasImage: !!goc.anh, kieu: ds.length > 1 ? ds : null, chosen: kieu.k }
    }
  }
  const X = cap(x)
  const ten = v.enrollment.fb.split(' ')[0]
  const goi = v.enrollment.goi
  const e = v.msg.end
  const texts: Record<string, string> = {
    hoc: `Chào ${x} ${ten}, hôm nay (${fmtS(v.msg.sd)}) là ngày ${x} bắt đầu khoá ${goi} rồi nè. ${X} vào học bài đầu tiên nhé, có gì vướng cứ nhắn bên mình nha!`,
    l1: `Chào ${x} ${ten}, khoá ${goi} của ${x} sẽ hết hạn ngày ${fmt(e)}. ${X} muốn học tiếp thì nhắn bên mình để gia hạn nhé!`,
    l2: `Chào ${x} ${ten}, khoá ${goi} của ${x} hết hạn ngày ${fmt(e)}. Nếu ${x} muốn học tiếp, bên mình hỗ trợ gia hạn ngay nhé!`,
    kh: `Chào ${x} ${ten}, khoá ${goi} ${x} đăng ký ngày ${fmt(v.msg.rd)} hiện vẫn chưa kích hoạt. Khoá cần bắt đầu học trước ngày ${fmt(v.key.slice(3))} (6 tháng kể từ ngày đăng ký). ${X} sắp xếp được ngày học thì nhắn thầy để kích hoạt khoá nhé!`,
    bl: `Chào ${x} ${ten}, đợt bảo lưu của ${x} (từ ${fmtS(v.msg.resStart || v.day)}) kết thúc ngày ${fmtS(v.day)}. Khoá học đã mở lại, hạn mới đến ${fmt(e)}. ${X} quay lại học nhé!`,
  }
  return { text: texts[v.kind] || '', shortcut: null, hasImage: false, kieu: null, chosen: '' }
}

/** Loại cộng ngày và câu ví dụ, theo ghi chú có thật trong sheet (LOAI_THEM bản gốc) */
export const LOAI_THEM: Record<string, string> = {
  'Nghỉ lễ': 'VD: Nghỉ Tết 2027',
  'Bảo trì': 'VD: Pancake lỗi 3 ngày, GV không sửa bài được',
  'Đền bù': 'VD: Xử lý khủng hoảng ngày 9/10',
  'Tặng thêm': 'VD: Hoàn thành challenge 2',
}
