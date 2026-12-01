// Mảnh nhỏ dùng chung, y chang bản gốc: chữ "i" gợi ý (goiY), biểu tượng mở Pancake, báo nhanh (toast).
import { notifications } from '@mantine/notifications'

export const bao = (message: string) => notifications.show({ message })

export const PK_ICON = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
)

/** Chữ "i" tròn, rê chuột / chạm thì hiện lời giải thích */
export function GoiY({ t }: { t: string }) {
  return <span className="i" tabIndex={0} role="note" aria-label={t} data-tip={t}>i</span>
}
