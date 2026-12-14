// Tab Học viên: chép theo renderHV + veBang của bản gốc (mỗi người một dòng, gộp mọi lần đăng ký).
// Lọc, tìm, sắp xếp làm ở máy chủ (/api/students); giao diện chỉ vẽ.
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStudents } from '../api'
import type { PersonRow } from '../types'
import { Loading } from '../../core/components/bits'
import { Pill } from '../../core/components/Pill'
import { fmt } from '../../core/lib/format'
import { HuyHieuDH } from '../features/DongHanh'

const MOI_LAN = 40
const SAP_XEP = [['het', 'Sắp hết hạn trước'], ['moi', 'Đăng ký mới nhất'], ['ten', 'Tên A–Z']] as const
/** Ngày hết hạn quá bao lâu mà chưa thấy gì thì máy tính là không gia hạn (GH_KHONG_SAU bản gốc) */
const GH_KHONG_SAU = 14

type Loc = { loc: string; goi: string; khoa: string; q: string; sx: string; n: number }
const MAC_DINH: Loc = { loc: 'all', goi: 'all', khoa: 'all', q: '', sx: 'het', n: MOI_LAN }
// Giữ bộ lọc khi mở một học viên rồi quay lại, như bản gốc (S.hv)
let nho: Loc = MAC_DINH

export function StudentsPage() {
  const [o, datO] = useState<Loc>(nho)
  const doi = (x: Partial<Loc>) => datO((cu) => (nho = { ...cu, ...x }))
  const [q] = useDebouncedValue(o.q, 150)
  const r = useStudents({ q, status: o.loc, goi: o.goi, course: o.khoa, sort: o.sx, offset: 0, limit: o.n })
  const nav = useNavigate()
  const d = r.data
  if (!d) return <Loading />

  const { yes: dg, no: kg, pct } = d.renewalRate
  const coLoc = o.loc !== 'all' || o.goi !== 'all' || o.khoa !== 'all' || !!o.q
  const mo = (p: PersonRow) => nav(`/hoc-vien/${p.studentId}`)

  return (
    <>
      <div className="sum">
        <button className={`chip ${o.loc === 'all' ? 'on' : ''}`} onClick={() => doi({ loc: 'all', n: MOI_LAN })}>Tất cả <b>{d.total}</b></button>
        {/* 14/12 thầy: mọi vai cùng thấy, số 0 vẫn hiện */}
        <button className={`chip ${o.loc === 'moi' ? 'on' : ''}`} onClick={() => doi({ loc: 'moi', n: MOI_LAN })}>Tạo mới hôm nay <b>{d.newToday}</b></button>
        {d.counts.map((c) => (
          <button key={c.status} className={`chip ${o.loc === c.status ? 'on' : ''}`} onClick={() => doi({ loc: c.status, n: MOI_LAN })}>
            {c.status} <b>{c.n}</b>
          </button>
        ))}
      </div>
      <div className="loc">
        <input placeholder="Tìm tên, Gmail, SĐT, mã khoá hoặc chữ trong ghi chú" value={o.q} autoComplete="off" onChange={(e) => doi({ q: e.currentTarget.value, n: MOI_LAN })} />
        <div className="seg sm">
          {['all', ...d.packages].map((g) => (
            <button key={g} className={o.goi === g ? 'on' : ''} onClick={() => doi({ goi: g, n: MOI_LAN })}>{g === 'all' ? 'Mọi gói' : g}</button>
          ))}
          {/* 12/12: lọc người được lên Khoá Đồng Hành */}
          {d.dhCount > 0 && (
            <button className={o.goi === 'dh' ? 'on' : ''} title="Học viên được lên Khoá Đồng Hành từ 01/01/2027" onClick={() => doi({ goi: 'dh', n: MOI_LAN })}>★ Đồng Hành <b>{d.dhCount}</b></button>
          )}
        </div>
        <select aria-label="Khoá học" value={o.khoa} onChange={(e) => doi({ khoa: e.currentTarget.value, n: MOI_LAN })}>
          <option value="all">Mọi khoá học</option>
          {d.courses.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <select aria-label="Sắp xếp" value={o.loc === 'moi' ? 'moi' : o.sx} disabled={o.loc === 'moi'} onChange={(e) => doi({ sx: e.currentTarget.value })}>
          {SAP_XEP.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </div>
      <p className="meta" style={{ margin: '0 0 8px' }}
        title={`Máy tự xác nhận: có hồ sơ mới hoặc thấy trên Pancake. Hết hạn quá ${GH_KHONG_SAU} ngày mà chưa thấy gì thì tính không gia hạn.`}>
        Tỷ lệ gia hạn: <b>{pct}%</b> ({dg} gia hạn / {dg + kg} học viên đã hết hạn có kết quả)
      </p>
      <div className="list bang" style={{ opacity: r.isFetching ? 0.7 : 1 }}>
        <div className="r hd"><div>Học viên</div><div className="c-goi">Gói</div><div>Trạng thái</div><div className="c-ed">Kết thúc</div><div className="c-con">Còn lại</div><div className="c-bl">Bảo lưu</div></div>
        {d.rows.length ? d.rows.map((p) => (
          <div key={p.studentId} className="r" role="button" tabIndex={0} onClick={() => mo(p)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mo(p) } }}>
            <div><b>{p.fb}</b>{p.dh && <HuyHieuDH />}<div className="meta">{p.gmail}</div>
              {p.made?.map((x) => <div key={x.code} className="meta">{[x.code, x.at, x.by, x.renewal && 'Gia hạn'].filter(Boolean).join(' · ')}</div>)}</div>
            <div className="c-goi">{p.goi}{p.regCount > 1 && <div className="meta">{p.regCount} lần đăng ký</div>}</div>
            <div><Pill tone={p.tone}>{p.status}</Pill></div>
            <div className="c-ed">{fmt(p.end)}</div>
            <div className="c-con">{p.remaining != null ? p.remaining + ' ngày' : '—'}</div>
            <div className="c-bl">{p.res ?? '—'}</div>
            <div className="c-mob meta">
              {p.goi} · kết thúc {fmt(p.end)}{p.remaining != null ? ' · còn ' + p.remaining + ' ngày' : ''}{p.regCount > 1 ? ' · ' + p.regCount + ' lần đăng ký' : ''}
            </div>
          </div>
        )) : (
          <div className="trong-list">
            Không có học viên nào khớp.{coLoc && <> <button className="lk" onClick={() => doi({ ...MAC_DINH, sx: o.sx })}>Bỏ lọc, xem tất cả</button></>}
          </div>
        )}
      </div>
      {d.matched > d.rows.length && (
        <div style={{ textAlign: 'center', marginTop: 10 }}>
          <button className="btn phu" onClick={() => doi({ n: o.n + MOI_LAN })}>Xem thêm ({d.matched - d.rows.length})</button>
        </div>
      )}
    </>
  )
}
