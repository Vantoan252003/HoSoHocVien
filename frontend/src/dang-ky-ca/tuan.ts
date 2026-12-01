// Tuần đang xem (dùng chung giữa các tab của Đăng ký ca). null = tuần đang nhận đăng ký (máy chủ tự chọn).
import { createContext, useContext } from 'react'

export const TuanCtx = createContext<{ tuan: string | null; datTuan: (t: string | null) => void }>({ tuan: null, datTuan: () => {} })
export const useTuanDangXem = () => useContext(TuanCtx)
