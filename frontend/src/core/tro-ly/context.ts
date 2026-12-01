import { createContext } from 'react'

/** `co`: trang đang có tiện ích Trợ lý */
export const TroLyCtx = createContext<{ co: boolean }>({ co: false })
