// Mỗi công cụ một bộ CSS gốc riêng (Hồ sơ: goc.css, Đăng ký ca: ca.css), trùng tên lớp nhưng khác kiểu.
// Chỉ gắn bộ của công cụ đang mở, gỡ ra khi rời công cụ, để hai bộ không đè nhau.
import { useLayoutEffect, type ReactNode } from 'react'

export function CssRieng({ css, ten, children }: { css: string; ten: string; children: ReactNode }) {
  useLayoutEffect(() => {
    const el = document.createElement('style')
    el.dataset.cssRieng = ten
    el.textContent = css
    document.head.appendChild(el)
    return () => el.remove()
  }, [css, ten])
  return <>{children}</>
}
