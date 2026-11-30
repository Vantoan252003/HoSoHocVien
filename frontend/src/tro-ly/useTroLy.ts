import { useContext } from 'react'
import { TroLyCtx } from './context'

/** `co`: trang đang có tiện ích Trợ lý */
export const useTroLy = () => useContext(TroLyCtx)
