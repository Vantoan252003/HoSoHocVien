// Tạm khoá đăng nhập (nhập sai nhiều lần): như renderLogin của hai bản gốc — ô nhập và nút Vào mờ đi,
// câu "Thử lại sau m:ss." đếm ngược từng giây, hết giờ thì xoá câu báo và đặt con trỏ lại vào ô.
import { useEffect, useState } from 'react'
import { ApiError } from './api/client'

export function useKhoaDangNhap(hetKhoa: () => void) {
  const [den, setDen] = useState(0)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!den) return
    const t = setInterval(() => {
      if (Date.now() >= den) { setDen(0); hetKhoa() } else tick((x) => x + 1)
    }, 1000)
    return () => clearInterval(t)
    // hetKhoa đổi mỗi lần vẽ lại; chỉ cần bản mới nhất lúc hết giờ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [den])
  const con = den ? Math.max(0, Math.ceil((den - Date.now()) / 1000)) : 0
  return {
    khoa: con > 0,
    /** Gọi khi đăng nhập lỗi: trả về true nếu đó là lỗi tạm khoá (đã bắt đầu đếm ngược). */
    batLoi: (x: unknown) => {
      if (x instanceof ApiError && x.status === 423 && x.retryAfter) { setDen(Date.now() + x.retryAfter * 1000); return true }
      return false
    },
    /** Câu báo của máy chủ, thay giờ còn lại bằng số đang đếm. */
    chu: (msg: string) => con > 0 ? msg.replace(/\d+:\d{2}\.\s*$/, `${Math.floor(con / 60)}:${String(con % 60).padStart(2, '0')}.`) : msg,
  }
}
