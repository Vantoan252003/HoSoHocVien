// Khung thanh trên dùng chung (class .top / .brand của bản gốc). Mỗi công cụ tự đặt tên web của mình.
import type { ReactNode } from 'react'

export function Brand({ ten = 'Hồ sơ học viên', phu = 'Team GV Sửa Bài Piano Online' }: { ten?: string; phu?: string }) {
  return <div className="brand"><b>{ten}</b><span>{phu}</span></div>
}

export function TopFrame({ children }: { children: ReactNode }) {
  return <header className="top"><div className="top-in">{children}</div></header>
}
