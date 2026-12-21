// Nhắc lần 1 khi học viên ĐÃ CÓ KHOÁ MỚI CHƯA KÍCH HOẠT, theo bản gốc 11/12/2026 (KIEU_KM, dsKieu, doanDau).
// Vẫn dùng phím tắt /nhac1A… hoặc /nhac1B…, giữ đoạn đầu của phím tắt, thay phần dưới bằng đoạn riêng.
// A · có trả bài 1–2 tháng gần nhất ⇒ hỏi lơi kích hoạt từ ngày hết hạn cũ + 1. B · không trả bài ⇒ hỏi han, nhắc còn khoá, khuyên khoan kích hoạt.
// Máy chủ (backend/app/ho_so/kich_hoat.py) xét có khoá mới không và chọn sẵn A/B; ở đây chỉ có chữ.
// Giống server/viec-cskh.mjs (kieuCoKhoaMoi) của Trợ lý: đổi bên nào đổi cả hai.
import type { Task } from './types'
import { cap, fmtDu as fmt, fmt as fmtS } from '../core/lib/format' // câu gửi khách: giữ cách ghi ngày cũ (fmtS = dd/mm, khác năm đủ năm, như Trợ lý)

type KhoaMoi = NonNullable<Task['msg']['newCourse']>
export interface KieuKM { k: string; ten: string; sc: Record<string, string>; doan: (m: KhoaMoi, x: string) => string }

// 19/12 thầy (câu 20): xưng hô lấy từ hồ sơ ⇒ không dùng mẫu viết cho trẻ em (…AK, …BK có chữ "mẹ"): "con" dùng mẫu …T rồi đổi chữ.
// Web chỉ có xưng hô của hồ sơ nên không bao giờ dùng mẫu …K (Trợ lý còn dùng khi hồ sơ trống mà hội thoại xưng "con").
export const KIEU_KM: KieuKM[] = [
  { k: 'A', ten: 'Có trả bài · mời kích hoạt khoá mới', sc: { em: 'nhac1AT', chị: 'nhac1AG' },
    doan: (m, x) => `Thầy kích hoạt khoá mới cho ${x} từ ngày ${fmt(m.activateFrom)} luôn nhen?` },
  { k: 'B', ten: 'Không trả bài · còn khoá chưa kích hoạt', sc: { em: 'nhac1BT', chị: 'nhac1BG' },
    doan: (m, x) => `Dạo này ${x} đang bận việc gì, hay tập tới chỗ nào bị vướng mà chưa gửi bài cho thầy được nè? ${cap(x)} kể thầy nghe với nha.\n\n${cap(x)} vẫn còn 1 khoá chưa kích hoạt (hạn kích hoạt tới ${fmt(m.activateBy)}). Nếu thời gian tới mình chưa sắp xếp tập và trả bài đều được thì ${x} khoan kích hoạt vội nha, để dành tới lúc sẵn sàng rồi nhắn thầy kích hoạt cũng chưa muộn.` },
]

/** coKhoaMoi: chỉ nhắc lần 1, và chỉ khi máy chủ thấy khoá mới chưa kích hoạt */
export const coKhoaMoi = (v: Task) => (v.kind === 'l1' && v.msg.newCourse ? v.msg.newCourse : null)

/** Giữ đoạn đầu của phím tắt, thay phần còn lại bằng đoạn riêng */
export const doanDau = (t: string, doan: string) => t.split(/\n\s*\n/)[0].trimEnd() + '\n\n' + doan

/** 19/12 thầy duyệt (câu 13): Nhắc lần 2 khi còn khoá mới chưa kích hoạt, hoặc Sales đã chốt mà chưa có hồ sơ ⇒ ba tin, đúng ba đoạn CSKH
 *  thật đã gửi. Chỉ thay xưng hô, số tuần của gói (chưa biết gói thì bỏ), ngày hết hạn khoá cũ và hạn kích hoạt 6 tháng (mọi gói).
 *  Giống kieuNhac2KhoaMoi (copilot/server/viec-cskh.mjs): đổi bên nào đổi cả hai. */
export const nhac2KhoaMoi = (m: NonNullable<Task['msg']['newCourse2']>, x: string, tuan: number | undefined) => [
  `Hi ${x}! Hôm nay là ngày hết hạn khoá học của mình, mình vẫn còn 1 khóa ${tuan ? tuan + ' tuần ' : ''}chưa kích hoạt nhen`,
  `À mà mình lưu ý giúp thầy: trong vòng 6 tháng kể từ ${m.sinceOld ? 'ngày hết hạn khóa cũ' : 'ngày đăng ký khóa mới'} (${fmt(m.since)}) tức là đến ${fmt(m.activateBy)} nếu mình chưa sắp xếp kích hoạt khóa thì khóa học này sẽ bị hệ thống hủy bỏ theo quy định nha. Và khi kích hoạt lại (trước ngày ${fmtS(m.activateBy)}) thì quyền lợi của khóa và thời hạn đăng ký vẫn giữ nguyên ${x} nè. Mình đừng lo lắng nhé!!`,
  'Nào mình học lại mình ới thầy nhe',
]
