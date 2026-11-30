// Biết trang có tiện ích Trợ lý hay không (như TRO_LY_CO của bản gốc): hỏi một lần lúc mở, tiện ích trả "tro-ly-co".
// Các nút cần tiện ích (Nhắc trả bài, Drive thật…) đọc `co` để hiện hay ẩn.
import { useEffect, useState, type ReactNode } from 'react'
import { TroLyCtx } from './context'
import { gui, nghe } from './kenh'

export function TroLyProvider({ children }: { children: ReactNode }) {
  const [co, setCo] = useState(false)
  useEffect(() => {
    const bo = nghe('tro-ly-co', () => setCo(true))
    gui('hoi-tro-ly', {})
    return bo
  }, [])
  return <TroLyCtx.Provider value={{ co }}>{children}</TroLyCtx.Provider>
}
