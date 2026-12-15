// Nhắc lần 1 khi học viên ĐÃ CÓ KHOÁ MỚI CHƯA KÍCH HOẠT, theo bản gốc 11/12/2026 (KIEU_KM, dsKieu, doanDau).
// Vẫn dùng phím tắt /nhac1A… hoặc /nhac1B…, giữ đoạn đầu của phím tắt, thay phần dưới bằng đoạn riêng.
// A · có trả bài 1–2 tháng gần nhất ⇒ hỏi lơi kích hoạt từ ngày hết hạn cũ + 1. B · không trả bài ⇒ hỏi han, nhắc còn khoá, khuyên khoan kích hoạt.
// Máy chủ (backend/app/ho_so/kich_hoat.py) xét có khoá mới không và chọn sẵn A/B; ở đây chỉ có chữ.
// Giống server/viec-cskh.mjs (kieuCoKhoaMoi) của Trợ lý: đổi bên nào đổi cả hai.
import type { Task } from './types'
import { cap, fmtDu as fmt } from '../core/lib/format' // câu gửi khách: giữ cách ghi ngày cũ

type KhoaMoi = NonNullable<Task['msg']['newCourse']>
export interface KieuKM { k: string; ten: string; sc: Record<string, string>; doan: (m: KhoaMoi, x: string) => string }

export const KIEU_KM: KieuKM[] = [
  { k: 'A', ten: 'Có trả bài · mời kích hoạt khoá mới', sc: { em: 'nhac1AT', chị: 'nhac1AG', con: 'nhac1AK' },
    doan: (m, x) => `Thầy kích hoạt khoá mới cho ${x} từ ngày ${fmt(m.activateFrom)} luôn nhen?` },
  { k: 'B', ten: 'Không trả bài · còn khoá chưa kích hoạt', sc: { em: 'nhac1BT', chị: 'nhac1BG', con: 'nhac1BK' },
    doan: (m, x) => `Dạo này ${x} đang bận việc gì, hay tập tới chỗ nào bị vướng mà chưa gửi bài cho thầy được nè? ${cap(x)} kể thầy nghe với nha.\n\n${cap(x)} vẫn còn 1 khoá chưa kích hoạt (hạn kích hoạt tới ${fmt(m.activateBy)}). Nếu thời gian tới mình chưa sắp xếp tập và trả bài đều được thì ${x} khoan kích hoạt vội nha, để dành tới lúc sẵn sàng rồi nhắn thầy kích hoạt cũng chưa muộn.` },
]

/** coKhoaMoi: chỉ nhắc lần 1, và chỉ khi máy chủ thấy khoá mới chưa kích hoạt */
export const coKhoaMoi = (v: Task) => (v.kind === 'l1' && v.msg.newCourse ? v.msg.newCourse : null)

/** Giữ đoạn đầu của phím tắt, thay phần còn lại bằng đoạn riêng */
export const doanDau = (t: string, doan: string) => t.split(/\n\s*\n/)[0].trimEnd() + '\n\n' + doan
