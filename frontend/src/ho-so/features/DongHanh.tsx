// Huy hiệu "★ Đồng Hành" (học viên được lên Khoá Đồng Hành từ 01/01/2027), theo bản gốc 12/12/2026 (huyHieuDH, dòng dh-ghi).
// Ai được lên do máy chủ xét (backend/app/ho_so/dong_hanh.py, danh sách mã thầy duyệt); ở đây chỉ vẽ.
import type { PersonDetail } from '../types'

export function HuyHieuDH({ to }: { to?: boolean }) {
  return <span className={`dh-huy${to ? ' to' : ''}`} title="Được lên Khoá Đồng Hành từ 01/01/2027">★ Đồng Hành</span>
}

/** Dòng dưới tên ở trang học viên: các khoá được lên, "(chưa kích hoạt)" nếu chưa học */
export function GhiDH({ ds }: { ds: PersonDetail['dongHanh'] }) {
  if (!ds.length) return null
  return (
    <div className="dh-ghi">★ Lên Khoá Đồng Hành từ 01/01/2027: {ds.map((h, i) => (
      <span key={h.code}>{i > 0 && ', '}<b>{h.code}</b>{h.notActivated ? ' (chưa kích hoạt)' : ''}</span>
    ))}. Giữ nguyên số ngày còn lại.</div>
  )
}
