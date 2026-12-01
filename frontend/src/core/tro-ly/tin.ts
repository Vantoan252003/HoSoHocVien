// Các tin nhắn giữa web Hồ sơ và tiện ích Trợ lý (copilot/extension/nhan-ho-so.js).
// GIỮ ĐÚNG tên và nội dung như bản gốc để tiện ích không phải sửa. Thêm tin mới thì thêm ở cả hai bên.

/** Kết quả máy chủ Trợ lý trả về qua tiện ích: có `loi` là hỏng */
export type KetQua = { loi?: string } & Record<string, unknown>

/** Thông tin học viên Sales chuyển từ Pancake sang để điền form hồ sơ */
export type TuPancake = Record<string, unknown> & { hetHan?: boolean; conv?: string }

/** Web → tiện ích, không chờ trả lời */
export interface TinGuiDi {
  'hoi-tro-ly': Record<string, never>
  'xin-tu-pancake': Record<string, never>
  've-pancake': { conv: string; ma: string; ghiChu: string }
  'ho-so-tu-luu': { conv: string; ok: boolean; ly?: string }
  'the-hv': { k: string; ngay: number; the: unknown }
  'the-hv-xoa': { k: string }
  'cho-ma': { ma: string; ten: string; dong: string }
  'viec-cskh': { d: { ngay: number; luc: number; ai: string; ds: unknown[] } }
}

/** Web → tiện ích → máy chủ Trợ lý, chờ kết quả (tiện ích trả về tin `<tên>-kq` cùng id) */
export interface TinHoi {
  'quyen-video': { d: { hanh: string; gmail?: string; cu?: string; moi?: string; thuMuc?: string[]; thu?: boolean; ai: string } }
  'nhac-tb': { path: 'danh-dau' | 'luat' | 'luot' | 'xem' | 'tay'; body: Record<string, unknown> }
  /** 01/12: soạn thư (Duyệt 1 = máy chủ giữ bản thư), gửi thư (Duyệt 2), xem hạn mức gửi trong ngày */
  'gui-thu': { path: 'soan' | 'gui' | 'han'; body: Record<string, unknown> }
  'phieu-luong': { d: { thang: string; ds: { ten: string; html: string }[] } }
}

/** Tiện ích → web */
export interface TinNhan {
  'tro-ly-co': Record<string, never>
  'tu-pancake': { data: TuPancake }
  'xem-hv': { ma: string }
}
