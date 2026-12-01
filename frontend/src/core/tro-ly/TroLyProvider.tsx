// Biết trang có tiện ích Trợ lý hay không (như TRO_LY_CO của bản gốc): hỏi một lần lúc mở, tiện ích trả "tro-ly-co".
// Các nút cần tiện ích (Nhắc trả bài, Drive thật…) đọc `co` để hiện hay ẩn.
// Cũng nghe tin tiện ích chuyển sang: "tu-pancake" (điền form từ Pancake), "xem-hv" (mở hồ sơ một mã).
import { notifications } from '@mantine/notifications'
import { useEffect, useState, type ReactNode } from 'react'
import { tokenStore } from '../api/client'
import { TroLyCtx } from './context'
import { gui, nghe } from './kenh'
import { baoTuLuu, tuPK, type DuLieuPK } from './tuPancake'

const bao = (message: string) => notifications.show({ message })

export function TroLyProvider({ children }: { children: ReactNode }) {
  const [co, setCo] = useState(false)
  useEffect(() => {
    const bo1 = nghe('tro-ly-co', () => setCo(true))
    const bo2 = nghe('tu-pancake', (t) => {
      const d = t.data as DuLieuPK
      if (!d) return
      if (d.hetHan) { bao('Lần chuyển từ Pancake đã quá 10 phút. Bấm lại nút trên Pancake.'); return }
      if (!tokenStore.get()) {
        if (d.sales?.tuLuu) baoTuLuu(d, false, 'Trang Hồ sơ chưa đăng nhập: nhập mã rồi máy tự lưu.')
        bao('Nhập mã để vào. Vào xong máy tự điền thông tin từ Pancake.')
      }
      tuPK.dat(d)
    })
    const bo3 = nghe('xem-hv', (t) => {
      if (!/^[A-Z]\d{5}$/.test(t.ma || '')) return
      if (!tokenStore.get()) bao(`Nhập mã để vào. Vào xong máy mở hồ sơ ${t.ma}.`)
      tuPK.datXem(t.ma)
    })
    gui('hoi-tro-ly', {})
    if (/#tu-pancake=/.test(location.hash)) gui('xin-tu-pancake', {})
    return () => { bo1(); bo2(); bo3() }
  }, [])
  return <TroLyCtx.Provider value={{ co }}>{children}</TroLyCtx.Provider>
}
