// Soạn tin nhắn mẫu cho CSKH, dựa trên phím tắt thật trên Pancake (giữ đúng luật của bản HTML cũ).
import type { Task, Template } from './types'
import { cap, fmtDu as fmt, fmtNgan as fmtS } from '../core/lib/format' // câu gửi khách: giữ cách ghi ngày cũ
import { coKhoaMoi, doanDau, KIEU_KM, nhac2KhoaMoi, type KieuKM } from './khoaMoi'

// 13/12 thầy chốt trình đơn xưng hô: đúng các mục này, đúng thứ tự, rồi tới "khác" = gõ tay ("Bom"). Giống khung Tạo hồ sơ của Sales.
// Xưng hô KHÔNG suy ra tệp học viên ("con" không phải trẻ em).
export const XUNG = ['cô', 'chú', 'anh', 'chị', 'em', 'bạn', 'bác', 'con', 'sr', 'cha'] as const
// Danh xưng (cùng danh sách write.DANH_XUNG ở máy chủ, thêm "sr"). Chữ ngoài danh sách là TÊN GỌI riêng.
const DANH_XUNG = new Set([...XUNG, 'mẹ', 'ba', 'bố', 'má', 'sơ', 'sư cô', 'sư thầy', 'thầy', 'ông', 'bà', 'dì', 'cậu', 'mợ', 'thím', 'dượng'])
/** "chị Liên" khi có danh xưng + tên; đã có tên gọi riêng ("Bom") thì không ghép thêm tên Facebook */
export const goiTen = (x: string, ten: string) => (DANH_XUNG.has(x.toLowerCase()) ? `${x} ${ten}` : x)

export interface Kieu { k: string; ten: string; sc: Record<string, string>; doan?: KieuKM['doan'] }

export const KIEU: Record<string, Kieu[]> = {
  l1: [
    // không dùng nhac1AK cho "con": mẫu đó viết cho trẻ em (có "mẹ"), mà người lớn cũng có thể xưng con (13/12)
    { k: 'A', ten: 'Có kết quả tập', sc: { em: 'nhac1AT', chị: 'nhac1AG' } },
    // 19/12 thầy (câu 20): xưng hô lấy từ hồ sơ ⇒ không dùng mẫu trẻ em /nhac1BK (có "mẹ"); "con" dùng /nhac1BT rồi đổi chữ
    { k: 'B', ten: 'Không có clip trả bài', sc: { em: 'nhac1BT', chị: 'nhac1BG' } },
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
export const dsKieu = (v: Task): Kieu[] | undefined => (v.msg.noTemplate ? undefined : coKhoaMoi(v) ? KIEU_KM : KIEU[v.kind])

export const defaultKieu = (v: Task) => {
  const km = coKhoaMoi(v)
  if (km) return km.kieu
  // 14–15/12 thầy: trả bài kém ⇒ Nhắc 1 dùng câu /nhac1B (không nhận được clip), Nhắc 2 không có phiếu nên dùng câu /nhac2B
  if ((v.kind === 'l1' && v.msg.fewClips) || (v.kind === 'l2' && v.msg.noReport)) return 'B'
  return v.kind === 'l1' && v.msg.regType === 'renewal' ? 'C' : KIEU[v.kind]?.[0].k ?? ''
}

// Đổi "em" / "anh/chị/em" trong phím tắt sang xưng hô đã chọn
// (một lượt; "các em", "trẻ em", "em bé"… không phải gọi học viên này nên để nguyên; giống adjustHonorific của Trợ lý)
const MAU_EM = /anh\/chị\/em|(?<!\p{L})(?<!(?<!\p{L})(?:[Cc]ác|[Nn]hững|[Tt]rẻ|[Cc]hị|[Aa]nh) )[Ee]m(?!\p{L}| bé(?!\p{L}))/gu
export const doiXung = (t: string, x: string) =>
  t.replace(MAU_EM, (m: string, vt: number) => (m === 'Em' || (m !== 'em' && /(^|\n|[.!?] )$/.test(t.slice(0, vt))) ? cap(x) : x))

/** parts: nhiều tin gửi lần lượt (Nhắc 2 khi còn khoá mới chưa kích hoạt). phim: Nhắc học, các phím tắt bộ tài liệu còn phải gửi trên Pancake */
export interface Composed {
  text: string; shortcut: string | null; hasImage: boolean; kieu: Kieu[] | null; chosen: string
  parts?: string[]; phim?: { sc: string; ghi: string }[]
}

// Nhắc học (bắt đầu học) = bộ 4 tin tài liệu /gtl1–/gtl4, Trợ lý điền trên Pancake (copilot/server/viec-cskh.mjs kieuTL)
const BO_TAI_LIEU = ['gtl1', 'gtl2', 'gtl3', 'gtl4'] as const

export function compose(v: Task, templates: Record<string, Template>, kieuChoice?: string, tuanGoi?: (goi: string) => number | undefined): Composed {
  if (v.msg.noTemplate) return { text: '', shortcut: null, hasImage: false, kieu: null, chosen: '' }
  const x = v.msg.salutation || 'bạn'
  // 19/12 thầy duyệt (câu 13): Nhắc 2 khi còn khoá mới chưa kích hoạt ⇒ ba tin CSKH thật, không dùng /nhac2A, /nhac2B
  if (v.kind === 'l2' && v.msg.newCourse2) {
    const m = v.msg.newCourse2, parts = nhac2KhoaMoi(m, x, m.goi ? tuanGoi?.(m.goi) : undefined)
    return { text: parts.join('\n\n'), shortcut: null, hasImage: false, kieu: null, chosen: '', parts }
  }
  // 19/12 thầy (câu 17): bỏ các tin Sales đã gửi lúc tạo hồ sơ (đủ cả 4 thì máy chủ đã để trống, kèm lý do)
  if (v.kind === 'hoc') {
    const da = new Set(v.msg.salesSent || [])
    const ghi: Record<string, string> = { gtl1: `ngày ${fmt(v.msg.sd)} – ${fmt(v.msg.end)}`, gtl3: 'bài bắt đầu: bài 1' }
    return { text: '', shortcut: null, hasImage: false, kieu: null, chosen: '', phim: BO_TAI_LIEU.filter((m) => !da.has(m)).map((sc) => ({ sc, ghi: ghi[sc] || '' })) }
  }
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
    l1: `Chào ${goiTen(x, ten)}, khoá ${goi} của ${x} sẽ hết hạn ngày ${fmt(e)}. ${X} muốn học tiếp thì nhắn bên mình để gia hạn nhé!`,
    l2: `Chào ${goiTen(x, ten)}, khoá ${goi} của ${x} hết hạn ngày ${fmt(e)}. Nếu ${x} muốn học tiếp, bên mình hỗ trợ gia hạn ngay nhé!`,
    kh: `Chào ${goiTen(x, ten)}, khoá ${goi} ${x} đăng ký ngày ${fmt(v.msg.rd)} hiện vẫn chưa kích hoạt. Khoá cần bắt đầu học trước ngày ${fmt(v.key.slice(3))} (6 tháng kể từ ngày đăng ký). ${X} sắp xếp được ngày học thì nhắn thầy để kích hoạt khoá nhé!`,
    bl: `Chào ${goiTen(x, ten)}, đợt bảo lưu của ${x} (từ ${fmtS(v.msg.resStart || v.day)}) kết thúc ngày ${fmtS(v.day)}. Khoá học đã mở lại, hạn mới đến ${fmt(e)}. ${X} quay lại học nhé!`,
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
