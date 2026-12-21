// Trang một học viên: chép theo renderNguoi của bản gốc (demo/ho-so-hoc-vien-thu.html).
// Bố cục, chữ, class giữ nguyên để dùng chung styles/goc.css. Số liệu tính ở máy chủ (/api/students/:id).
import { GhiDH, HuyHieuDH } from '../features/DongHanh'
import { DongPhieu } from '../features/PhieuDanhGia'
import { DriveThat } from '../features/DriveThat'
import { ChonXungHo } from '../features/ChonXungHo'
import { TraNotKhoa } from '../features/TraNot'
import { notifications } from '@mantine/notifications'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useStudent, useWrite, useMeta } from '../api'
import type { EnrollmentDetail, ExtraRequest, PersonDetail, ReservationView } from '../types'
import { ROLE_TABS } from '../tabs'
import { Loading } from '../../core/components/bits'
import { Pill } from '../../core/components/Pill'
import { FormCongNgay, FormDoiGmail, FormHoSo, FormSuaDot, MoLaiKichHoat } from '../features/FormSua'
import { copyText, fmt, fmtS, hienSDT, pancakeUrl } from '../../core/lib/format'
import { useSession } from '../../core/session'
import { Ava } from '../../core/shell/Ava'
import { DaChuyenDi, DongChuyen, FormChuyen, HoanTacChuyen } from '../features/ChuyenHoSo'

/** Form đang mở (S.fHS bản gốc): mỗi lúc một form, gắn vào một mã khoá */
type HopThoai = { kind: 'hs' | 'them' | 'gm' | 'chuyen'; id: number; sua?: ExtraRequest } | null

const bao = (message: string) => notifications.show({ message })
const ten1 = (ai: string) => String(ai).split(' · ')[0]

const PK_ICON = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
)
const SACH = (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 5.5C2 4.7 2.7 4 3.5 4H9a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H3.5A1.5 1.5 0 0 1 2 16.5z" />
    <path d="M22 5.5c0-.8-.7-1.5-1.5-1.5H15a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h6.5a1.5 1.5 0 0 0 1.5-1.5z" />
  </svg>
)

/** Tên người có ava nhỏ phía trước (avaAi bản gốc) */
function AvaAi({ ai, px = 16 }: { ai: string; px?: number }) {
  return <span className="ten-ava"><Ava ten={ten1(ai)} px={px} />{ai}</span>
}

/** Nút đi thẳng sang hội thoại Pancake (nutPKHoSo). Chỉ page lớn mới mở thẳng; còn lại mở Pancake và chép tên để tìm. */
function NutPancake({ d }: { d: PersonDetail }) {
  const p = d.student.pancake
  if (p?.conv && p.page === 'LON') {
    return <a className="pk-mo" href={pancakeUrl(p.conv)} target="pancake-cskh" rel="noopener" title="Mở hội thoại trên Pancake">{PK_ICON}</a>
  }
  const ten = p?.name || d.student.fb || d.student.gmail
  const mo = () => {
    window.open('https://pancake.vn/hocvienlegato', 'pancake-cskh', 'noopener')
    copyText(ten).then((ok) => bao(ok ? `Đã chép "${ten}". Nhiều kết quả thì chọn hội thoại có ${d.cards.code}.` : 'Không chép được tên.'))
  }
  return (
    <button className="pk-mo pk-thieu" onClick={mo}
      title={`${p?.conv ? 'Mới thấy hội thoại ở Page nhỏ' : 'Chưa nối được hội thoại'}, hồ sơ phải có hội thoại Page lớn. Bấm: mở Pancake, chép tên để tìm; nhiều kết quả thì chọn hội thoại có ghi chú ${d.cards.code}`}>
      {PK_ICON}
    </button>
  )
}

const VIDEO = {
  on: <Pill tone="ok">Đang có quyền xem video</Pill>,
  off: <Pill tone="mute">Đã khoá quyền xem video</Pill>,
  none: <Pill tone="mute">Chưa có quyền xem video</Pill>,
}

/** Thanh hạn mức (hanO bản gốc): 45/90 ngày, đổi màu khi gần đủ / đủ / vượt */
function HanO({ dung, max, donVi }: { dung: number; max: number; donVi: string }) {
  const m = dung > max ? 'lo' : dung >= max ? 'day' : dung >= max * 0.8 ? 'sap' : ''
  const ghi = m === 'lo' ? `vượt ${dung - max} ${donVi}` : m === 'day' ? 'đã đủ hạn mức' : m === 'sap' ? `còn ${max - dung} ${donVi}` : ''
  return (
    <span className={`han-o ${m}`}>
      <span><b>{dung}/{max}</b> {donVi}</span>
      <span className="han-v" aria-hidden="true"><i style={{ width: Math.min(100, Math.round((dung / max) * 100)) + '%' }} /></span>
      {ghi && <span className="han-ghi">{ghi}</span>}
    </span>
  )
}

/** Bảng "Ngày cộng thêm" (bangCong bản gốc) */
function BangCong({ h, mo, fhs }: { h: EnrollmentDetail; mo: (x: HopThoai) => void; fhs: HopThoai }) {
  const { role } = useSession()
  const [hoiThuHoi, datHoi] = useState<number | null>(null)
  const thuHoi = useWrite<number>((id) => ({ path: `/requests/${id}/withdraw` }), { ok: 'Đã thu hồi đề nghị.' })
  const boThem = useWrite<number, { endNew: string }>((id) => ({ path: `/extra-days/${id}/delete` }), { ok: (r) => `Đã bỏ. Kết thúc khoá: ${r.endNew}.` })
  const xin = h.requests.filter((x) => x.status === 'pending' || x.status === 'rejected')
  const coCho = xin.some((x) => x.status === 'pending')
  const dongXin = xin.map((x) => {
    const toi = x.status === 'pending' && !!x.mine
    return (
      <div key={x.id} className={`cong-d cong-xin${toi ? ' cua-toi' : ''}`}>
        <span>
          <b>{x.kind}</b> <span className="meta">· {x.reason} · <AvaAi ai={ten1(x.by)} px={15} /> đề nghị {fmtS(x.on)}{x.edited ? `, sửa ${fmtS(x.edited)}` : ''}</span>{' '}
          {x.status === 'rejected'
            ? <><Pill tone="mute">Quản lý không duyệt</Pill>{x.rejectReason && <> <span className="meta">{x.rejectReason}</span></>}</>
            : <Pill tone="warn">Chờ quản lý duyệt</Pill>}
          {toi && (
            <span className="cong-nut">
              {fhs?.kind === 'them' && fhs.sua?.id === x.id ? <span className="meta">Đang sửa đề nghị này</span> : hoiThuHoi === x.id ? (
                <>
                  <span className="cong-hoi">Thu hồi đề nghị này?</span>
                  <button className="lk do" onClick={() => thuHoi.mutate(x.id, { onSuccess: () => datHoi(null) })}>Thu hồi</button>
                  <button className="lk" onClick={() => datHoi(null)}>Không</button>
                </>
              ) : (
                <>
                  <button className="lk" onClick={() => mo({ kind: 'them', id: h.id, sua: x })}>Sửa</button>
                  <button className="lk do" onClick={() => datHoi(x.id)}>Thu hồi</button>
                </>
              )}
            </span>
          )}
        </span>
        <span className="cong-n meta">+{x.days}</span>
      </div>
    )
  })
  if (!h.bonusRows.length) {
    return dongXin.length ? <div className="cong"><div className="cong-h"><span>Ngày cộng thêm</span></div>{dongXin}</div> : null
  }
  const tong = h.bonusRows.reduce((t, x) => t + x.days, 0)
  return (
    <div className="cong">
      <div className="cong-h"><span>Ngày cộng thêm</span><b>+{tong} ngày</b></div>
      {h.bonusRows.map((x, i) => (
        <div key={i} className="cong-d">
          <span>
            <b>{x.kind}</b>{x.note && <> <span className="meta">· {x.note}</span></>}
            {x.web && <> <span className="meta">· cộng trên web</span>{role === 'ql' && x.id && !x.batch && <> <button className="lk" onClick={() => boThem.mutate(x.id!)}>Bỏ</button></>}</>}
          </span>
          <span className="cong-n">+{x.days}</span>
        </div>
      ))}
      {dongXin}
      <div className="cong-d cong-t">
        <span className="meta" title={coCho ? 'Chưa tính phần đang chờ duyệt' : undefined}>{h.pkgDays} ngày gói {h.goi} + {tong} ngày cộng thêm</span>
        <span className="cong-n">= {h.pkgDays + tong} ngày</span>
      </div>
    </div>
  )
}

/** Xoá đợt bảo lưu nhập nhầm (formXoa bản gốc): ai cũng xoá được, bắt buộc ghi lý do, có ghi lại */
function FormXoa({ h, r, dong, san = '' }: { h: EnrollmentDetail; r: ReservationView; dong: () => void; san?: string }) {
  const [lydo, datLyDo] = useState(san)
  const xoa = useWrite<void, { endNew?: string }>(() => ({ path: `/reservations/${r.id}/delete`, body: { reason: lydo.trim() } }), { ok: (x) => 'Đã xoá đợt bảo lưu.' + (x.endNew ? ` Kết thúc khoá: ${x.endNew}.` : '') })
  const giam = !r.pending && h.allowRes && h.end
  const eMoi = giam ? new Date(Date.parse(h.end! + 'T00:00:00Z') - r.days * 864e5).toISOString().slice(0, 10) : h.end
  return (
    <div className="soan xoa">
      <b>Xoá đợt {r.index}: {fmtS(r.s)}–{fmtS(r.e)} ({r.days} ngày)?</b>
      <div className="meta" style={{ margin: '4px 0 8px' }}>
        {r.pending ? 'Đợt này đang chờ quản lý duyệt, xoá là rút lại yêu cầu.'
          : <>Tổng bảo lưu {h.resUsed} → {h.resUsed - r.days}/{h.resMax} ngày · kết thúc khoá {fmt(h.end)} → <b>{fmt(eMoi)}</b></>}
      </div>
      <div className="fld" style={{ marginBottom: 8 }}>
        <label htmlFor="xb-l">Lý do xoá</label>
        <input id="xb-l" autoFocus value={lydo} onChange={(e) => datLyDo(e.currentTarget.value)} placeholder="VD: tạo nhầm, học viên không nghỉ nữa" />
      </div>
      <div className="soan-n">
        <button className="btn" style={{ background: 'var(--danger-fg)' }} disabled={!lydo.trim() || xoa.isPending} onClick={() => xoa.mutate(undefined, { onSuccess: dong })}>Xoá đợt này</button>
        <button className="btn phu" onClick={dong}>Huỷ</button>
      </div>
    </div>
  )
}

/** Bảng các đợt bảo lưu (bangDot bản gốc) */
function BangDot({ h }: { h: EnrollmentDetail }) {
  // Từ Việc hôm nay bấm "Ngày bảo lưu sai? Sửa" thì mở sẵn form sửa đợt đó (suabltu bản gốc).
  // Từ khung "Đang bảo lưu mà đã gửi bài" (gui-bai=1): mở form xoá đợt (gbhuy) hoặc sửa đợt với Đến ngày = hôm nay (gbcat), lý do điền sẵn
  const [hoi, datHoi] = useSearchParams()
  const co = (k: string) => { const id = Number(hoi.get(k)); return h.reservations.some((r) => r.id === id) ? id : null }
  const [xoaId, datXoa] = useState<number | null>(() => co('xoa-dot'))
  const [suaId, datSua] = useState<number | null>(() => co('sua-dot'))
  const [san, datSan] = useState(() => (hoi.get('gui-bai') ? { id: xoaId ?? suaId, e: hoi.get('den') || '' } : null))
  useEffect(() => {
    if (xoaId == null && suaId == null) return
    const o = xoaId != null ? 'xb-l' : 'formSua'
    datHoi((p) => { ['sua-dot', 'xoa-dot', 'gui-bai', 'den'].forEach((k) => p.delete(k)); return p }, { replace: true })
    window.setTimeout(() => document.getElementById(o)?.scrollIntoView({ block: 'center' }), 50)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <table className="dot">
      <thead><tr><th>Đợt</th><th>Từ</th><th>Đến</th><th>Ngày</th><th /></tr></thead>
      <tbody>
        {h.reservations.map((r) => r.id === suaId ? (
          <tr key={r.id}><td colSpan={5}><FormSuaDot h={h} r={r} dong={() => { datSua(null); datSan(null) }}
            san={san?.id === r.id ? { e: san.e, lydo: 'Học viên gửi bài, đồng ý kết thúc bảo lưu hôm nay' } : undefined} /></td></tr>
        ) : r.id === xoaId ? (
          <tr key={r.id}><td colSpan={5}><FormXoa h={h} r={r} dong={() => { datXoa(null); datSan(null) }}
            san={san?.id === r.id ? 'Học viên gửi bài khi đang bảo lưu, đồng ý huỷ đợt' : ''} /></td></tr>
        ) : (
          <tr key={r.id}>
            <td>{r.index}</td><td>{fmtS(r.s)}</td><td>{fmtS(r.e)}</td><td>{r.days}</td>
            <td>
              <Pill tone={r.tone}>{r.state}</Pill>{r.edited && <> <Pill tone="warn">đã sửa</Pill></>}{' '}
              {!r.pending && <button className="lk" onClick={() => { datXoa(null); datSan(null); datSua(r.id) }}>Sửa</button>}{' '}
              <button className="lk" style={{ color: 'var(--danger-fg)' }} onClick={() => { datSua(null); datSan(null); datXoa(r.id) }}>Xoá</button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Một lần đăng ký trong cột "Các lần đăng ký" */
function LanDangKy({ h, nay, fhs, mo }: { h: EnrollmentDetail; nay: boolean; fhs: HopThoai; mo: (x: HopThoai) => void }) {
  const { role } = useSession()
  return (
    <div className={`reg${nay ? ' nay' : ''}`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <b><span className="ma-kh">{h.code}</span> · {h.goi}</b><Pill tone={h.tone}>{h.status}</Pill>
      </div>
      <div className="meta">
        {h.regLabel} · {h.course || '—'}{h.studyPath ? ' · lộ trình ' + h.studyPath : ''} · đăng ký {fmt(h.rd)}
        {h.legacyBook && <> · <span title={`Lấy từ sổ lưu trữ ${h.legacyBook}`}>sổ {h.legacyBook}</span></>}
        {h.merged && <> · <span title="Khác Gmail, gộp vì ghi chú Pancake nhắc cả hai mã khoá">khác Gmail</span></>}
      </div>
      <div>{h.sd ? `Học ${fmt(h.sd)} → ${fmt(h.end)}` : h.activationExpired ? 'Hết hạn kích hoạt' : 'Chưa kích hoạt'}</div>
      {!h.sd && <MoLaiKichHoat h={h} />}
      <DongChuyen h={h} />
      {h.sd && <BangCong h={h} mo={mo} fhs={fhs} />}
      <TraNotKhoa h={h} />
      {h.deletion && (
        <div className="meta" style={{ color: 'var(--danger-fg)', marginTop: 6 }}>
          Đề nghị xoá hồ sơ · <AvaAi ai={ten1(h.deletion.by)} px={15} /> · {fmtS(h.deletion.on)} · Lý do: {h.deletion.reason} · Chờ quản lý duyệt
        </div>
      )}
      {!nay && <div className="soan-n" style={{ marginTop: 6 }}>
        {!h.sd
          ? !h.activationExpired && role !== 'gv' && <button className="btn phu" onClick={() => mo({ kind: 'hs', id: h.id })}>Điền ngày bắt đầu học</button>
          : <button className="lk" onClick={() => mo({ kind: 'them', id: h.id })} title={role === 'ql' ? undefined : 'Gửi đề nghị cộng ngày, áp dụng sau khi quản lý duyệt'}>+ Cộng ngày học</button>}
        <button className="lk" onClick={() => mo({ kind: 'hs', id: h.id })}>Sửa hồ sơ</button>
      </div>}
      {fhs?.id === h.id && fhs.kind === 'hs' && <FormHoSo key={'hs' + h.id} h={h} dong={() => mo(null)} doiGmail={() => mo({ kind: 'gm', id: h.id })} />}
      {fhs?.id === h.id && fhs.kind === 'them' && (
        <FormCongNgay key={'th' + h.id + (fhs.sua?.id ?? '')} h={h} sua={fhs.sua} dong={() => mo(null)} suaXin={(x) => mo({ kind: 'them', id: h.id, sua: x })} />
      )}
      {h.allowRes && h.reservations.length > 0 && (
        <>
          <div className="han" aria-label="Bảo lưu đã dùng">
            <span>Bảo lưu</span><HanO dung={h.resUsed} max={h.resMax} donVi="ngày" />
            <span className="han-o"><span><b>{h.reservations.length}</b> đợt</span></span>
          </div>
          <BangDot h={h} />
        </>
      )}
      {h.renewal.result && <div className="meta">Kết quả: <b>{h.renewal.result}</b>{h.renewal.why ? ' · ' + h.renewal.why : ''}</div>}
    </div>
  )
}

/** Một dòng thời gian. Dòng do người làm trên web có ava người đó phía trước. */
function MocThoiGian({ x }: { x: PersonDetail['timeline'][number] }) {
  if (x.range) {
    const [dau, ...sau] = x.text.split(' · ')
    return (
      <li className={`ky${x.future ? ' toi' : ''}`}>
        <span className="d2 ky-d"><span>{fmt(x.day)}</span><i /><span>{x.tam && !x.day2 ? 'nay' : fmt(x.day2)}</span></span>
        <span>
          <b className="ky-t">{dau}</b>{sau.length ? ' · ' + sau.join(' · ') : ''} {x.code && <span className="meta">{x.code}</span>}
          {x.pending ? ' · chờ quản lý duyệt' : ''}
          {x.future ? ' · sắp tới' : x.ongoing && !x.tam ? <> · <b className="ky-t">đang bảo lưu</b></> : ''}
        </span>
      </li>
    )
  }
  let noi: ReactNode = x.text
  if (x.actor && x.text.startsWith(x.actor + ' ')) noi = <><AvaAi ai={x.actor} /> {x.text.slice(x.actor.length + 1)}</>
  return <li className={x.future ? 'toi' : ''}><span className="d2">{fmt(x.day)}</span><span>{noi}{x.future ? ' · sắp tới' : ''}</span></li>
}

/** Hộp tiến độ của một mã khoá (hopTD + tienDo bản gốc) */
function HopTienDo({ p, h }: { p: PersonDetail['progress'][number]; h?: EnrollmentDetail }) {
  const dangHoc = !!h?.sd
  if (!p.curriculum && !dangHoc && !p.phieu) return null
  const bai = p.items.filter((e) => !e.lesson)
  const ds = p.items.slice().sort((a, b) => b.from.localeCompare(a.from) || (a.lesson ? -1 : b.lesson ? 1 : 0))
  return (
    <div className={`gt-hop td-khoa${p.curriculum ? '' : ' trong'}`}>
      <div className="gt-than">
        <div className="td-ma"><span className="ma-kh">{p.code}</span><span className="meta">{dangHoc ? p.range : 'chưa kích hoạt'}</span></div>
        {!p.curriculum ? (
          <div className="td-dau"><span className="meta">{p.note}</span></div>
        ) : (
          <>
            <div className="td-dau"><b className="gt-ten">{p.curriculum}</b></div>
            {p.current && <div className="td-nay">Đang ở <b>{p.current.name}</b> <span className="meta">{p.current.loc}</span></div>}
            {dangHoc && (!ds.length ? (
              <div className="meta">{p.note || 'Chưa thấy bài nào trong khoảng này.'}</div>
            ) : (
              <details className="td">
                <summary title={`Theo tin GV trên Pancake, ngày GV nhắc bài lần đầu${p.unapproved ? '. Danh mục bài chưa duyệt' : ''}. Cập nhật ${fmt(p.updated)}.`}>Các bài đã qua · {bai.length} bài</summary>
                <ol className="td-ds">
                  {ds.map((e, i) => (
                    <li key={i} className={e.lesson ? 'bh' : ''}>
                      <span className="d2">{fmt(e.from)}</span>
                      <span><b>{e.name}</b>{e.loc && <> <span className="meta">{e.loc}</span></>}{!e.lesson && e.n > 1 && <> <span className="meta">· nhắc {e.n} ngày, tới {fmtS(e.to)}</span></>}</span>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </>
        )}
        <DongPhieu p={p.phieu} />
      </div>
    </div>
  )
}

/** Cột Ghi chú (gc bản gốc): ghi chú trên web mới nhất trước, rồi ghi chú từ sheet cũ */
const VD_TOM = { on: 'Đang có quyền', off: 'Đã khoá', none: 'Chưa có quyền' } as const

/** BÍ THƯ 19/12 (việc tồn của thầy): lịch sử bật/tắt quyền xem video, lấy theo hồ sơ; nền tảng video sau này ghi thật vào đây.
 *  Thầy 19/12: "lịch sử quyền xem video nên để bảng riêng, để bên phải khung đi … nên giấu đi, bấm vào mới xổ ra lịch sử.
 *  vậy là chiếm diện tích đúng 1 hàng ngang nhỏ (1 item) thôi" ⇒ cột phải, mặc định gập một hàng. */
function LichVideo({ ds, video }: { ds: PersonDetail['lichVideo']; video: keyof typeof VD_TOM }) {
  const [mo, datMo] = useState(false)
  return (
    <details className="card c-vd" open={mo} onToggle={(e) => datMo(e.currentTarget.open)}>
      <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }} aria-label="Lịch sử quyền xem video">
        <h3 style={{ margin: 0 }}>Lịch sử quyền xem video</h3>
        <span className="meta">· {VD_TOM[video]}</span>
        <span aria-hidden="true" style={{ marginLeft: 'auto', fontSize: 18, lineHeight: 1, color: 'var(--fg-3)', transform: mo ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}>›</span>
      </summary>
      {mo && <>
        <p className="meta" style={{ marginTop: 8 }}>Theo hồ sơ, chưa phải nhật ký cấp, gỡ thật.</p>
        {ds.length ? <ul className="tl">{ds.map((x, i) => (
          <li key={i} className={x.duKien ? 'toi' : ''}><span className="d2">{fmt(x.ngay)}</span>
            <span><Pill tone={x.bat ? 'ok' : 'mute'}>{x.bat ? 'Bật' : x.lyDo.startsWith('Tự xoá') ? 'Xoá' : 'Tắt'}</Pill> {x.lyDo} <span className="meta">· {x.duKien ? 'dự kiến' : x.ai}</span></span></li>
        ))}</ul> : <p className="meta">Chưa có mốc nào.</p>}
      </>}
    </details>
  )
}

function GhiChu({ d }: { d: PersonDetail }) {
  const [txt, datTxt] = useState('')
  const them = useWrite<void>(() => ({ path: `/enrollments/${d.currentId}/notes`, body: { body: txt.trim() } }), { ok: 'Đã thêm ghi chú.' })
  const gui = () => { if (!txt.trim()) { bao('Gõ ghi chú trước đã.'); return } them.mutate(undefined, { onSuccess: () => datTxt('') }) }
  return (
    <section className="card c-gc">
      <h3>Ghi chú{d.notes.length > 0 && <> <span className="meta">· {d.notes.length}</span></>}</h3>
      {d.notes.length > 0 && (
        <ul className="gc">
          {d.notes.map((n, i) => (
            <li key={i}><span className="meta">{n.on ? `${fmt(n.on)} · ` : ''}{n.author} · {n.code}</span>{n.body}</li>
          ))}
        </ul>
      )}
      <div className="gc-o">
        <textarea id="gc-moi" rows={1} aria-label="Thêm ghi chú" title={`Gắn vào ${d.cards.code}, không xoá được`} placeholder="Thêm ghi chú…" value={txt} onChange={(e) => datTxt(e.currentTarget.value)} />
        <button className="btn phu" disabled={them.isPending} onClick={gui}>Thêm</button>
      </div>
      <p className="meta gc-cap">Ghi rồi không xoá được.</p>
    </section>
  )
}

export function StudentPage() {
  const sid = Number(useParams().sid)
  const q = useStudent(sid)
  const { role } = useSession()
  const meta = useMeta()
  const nav = useNavigate()
  const [hop, mo] = useState<HopThoai>(null)
  const [dv, datDv] = useState<{ sid: number; cu: string; moi: string } | null>(null)

  if (q.isError) return <div className="trong">Không thấy học viên này (có thể đã bị xoá hoặc gộp). <Link className="lk" to="/hoc-vien">Về danh sách</Link></div>
  if (!q.data) return <Loading />
  const d = q.data
  // 19/12 Chuyển hồ sơ: người đã chuyển hết khoá đi vẫn mở được, chỉ xem lại
  if (d.daChuyenHet) return (
    <>
      <button className="lk" style={{ fontSize: 14, marginBottom: 10 }} onClick={() => nav(-1)}>‹ Quay lại</button>
      <HoanTacChuyen sid={sid} />
      <div className="card ph"><h2>{d.student.fb}</h2><div className="meta">{d.student.fullName ? d.student.fullName + ' · ' : ''}{d.student.gmail} · không còn khoá nào</div></div>
      <DaChuyenDi d={d} />
    </>
  )
  const s = d.student
  const c = d.enrollments.find((e) => e.id === d.currentId) || d.enrollments[0]
  const k = d.cards
  const homNay = meta?.today || ''
  const gv = role === 'gv'
  const coBL = ROLE_TABS[role].includes('bl') // GV và CSKH
  const dong = () => mo(null)
  const nguon = [s.phoneFromSales && 'có số từ sheet Sales', s.phoneFromPancake && 'có số Pancake tự nhận ra trong tin nhắn'].filter(Boolean).join('; ')
  const chepSo = () => copyText(s.phones[0]).then((ok) => bao(ok ? 'Đã chép số điện thoại.' : 'Không chép được.'))

  return (
    <>
      <button className="lk" style={{ fontSize: 14, marginBottom: 10 }} onClick={() => nav(-1)}>‹ Quay lại</button>
      <div className="card ph">
        <div className="mhead" style={{ margin: 0 }}>
          <div>
            <h2>{s.fb}<NutPancake d={d} /> <Pill tone={s.tone}>{s.status}</Pill>{d.dongHanh.length > 0 && <HuyHieuDH to />}</h2>
            <div className="meta">{s.fullName ? s.fullName + ' · ' : ''}{s.gmail} {VIDEO[s.video]}</div>
            {/* 13/12 thầy: xưng hô chỉ một nguồn là ô này, GV sửa tại chỗ; Trợ lý và tin CSKH đọc theo */}
            <div className="xh">Xưng hô: <ChonXungHo studentId={s.id} value={s.salutation} onDoi={() => {}} /></div>
            <GhiDH ds={d.dongHanh} />
            {s.phones.length ? (
              <div className="sdt">
                📞 {s.phones.map((x, i) => <span key={x}>{i > 0 && ' · '}<b>{hienSDT(x)}</b></span>)}{' '}
                <button className="lk" onClick={chepSo} title={nguon || undefined}>Chép số</button>
              </div>
            ) : <div className="meta">Chưa có SĐT</div>}
          </div>
        </div>
        <div className="nut-hv">
          {(gv || role === 'ql') && <button className="btn phu" onClick={() => mo({ kind: 'gm', id: c.id })}>Đổi Gmail</button>}
          <button className="btn phu" onClick={() => mo({ kind: 'chuyen', id: c.id })}>Chuyển hồ sơ</button>
          {coBL && c.allowRes && c.sd && <button className="btn mau" data-mau="bl" onClick={() => nav(`/bao-luu?ma=${encodeURIComponent(c.code)}`)}>Bảo lưu</button>}
          <button className="btn mau" data-mau="moi" onClick={() => nav(`/ho-so-moi?gia-han=${c.id}&hv=${c.studentId}`)}>Gia hạn</button>
          {c.sd && <button className="btn mau" data-mau="cong" onClick={() => mo({ kind: 'them', id: c.id })} title={role === 'ql' ? undefined : 'Gửi đề nghị cộng ngày, áp dụng sau khi quản lý duyệt'}>+ Cộng ngày</button>}
          <button className="btn phu" onClick={() => mo({ kind: 'hs', id: c.id })}>{c.sd || c.activationExpired || gv ? 'Sửa hồ sơ' : 'Điền ngày bắt đầu'}</button>
        </div>
      </div>
      {hop?.kind === 'gm' && (() => {
        const g = d.enrollments.find((e) => e.id === hop.id) || c
        return <FormDoiGmail key={'gm' + g.id} d={d} c={g} dong={dong} daDoi={role === 'ql' ? (cu, moi) => datDv({ sid: c.studentId, cu, moi }) : undefined} />
      })()}
      {hop?.kind === 'chuyen' && <FormChuyen key={'ch' + c.id} d={d} c={d.enrollments.find((e) => e.id === hop.id) || c} dong={dong} />}
      <HoanTacChuyen sid={sid} />
      {dv && <DriveThat key={dv.moi} cu={dv.cu} moi={dv.moi} dong={() => datDv(null)} />}

      <div className="tk">
        <div className="card"><span className="meta">Gói hiện tại</span><b>{k.goi} · {k.course || '—'}</b><span><span className="ma-kh lon">{k.code}</span></span></div>
        <div className="card">
          <span className="meta">Kết thúc</span><b>{fmt(k.end)}</b>
          <span className="meta">{k.remaining != null ? 'còn ' + k.remaining + ' ngày' : !k.sd ? 'chưa kích hoạt' : k.sd > homNay ? 'bắt đầu ' + fmt(k.sd) : 'đã qua'}</span>
        </div>
      </div>

      <div className="grid2">
        <div className="cot">
          <section className="card c-dk">
            <h3>Các lần đăng ký</h3>
            {d.enrollments.map((h) => <LanDangKy key={h.id} h={h} nay={h.id === c.id} fhs={hop} mo={mo} />)}
          </section>
          <section className="card c-tl">
            <h3>Dòng thời gian</h3>
            <ul className="tl">{d.timeline.map((x, i) => <MocThoiGian key={i} x={x} />)}</ul>
          </section>
        </div>
        <div className="cot">
          <LichVideo ds={d.lichVideo ?? []} video={s.video} />
          <section className="card c-td">
            <h3 className="h-td"><span className="gt-icon">{SACH}</span>Tiến độ học</h3>
            {d.progress.length ? d.progress.map((p) => <HopTienDo key={p.code} p={p} h={d.enrollments.find((e) => e.code === p.code)} />)
              : <p className="meta">Chưa có dữ liệu tiến độ.</p>}
          </section>
          <DaChuyenDi d={d} />
          <GhiChu d={d} />
        </div>
      </div>

    </>
  )
}
