// 19/12 SCT bản giao mục 10 (BÍ THƯ duyệt), thầy chốt: trả nốt + Tạm dừng – nợ học phí. Máy chủ: backend/app/ho_so/tra_not.py.
// Thầy: "khách ko trả nốt thì khoá bị suspend ngay tại khúc đó"; "trả nốt đủ, ko trừ tiền. Và 14 ngày đó coi là gap, ko ai nợ ai cái gì".
// Ngày tạm dừng là khoảng trống: mở lại thì hạn kết thúc lùi đúng số ngày dừng. Không phải bảo lưu, không trừ 90 ngày. Chỉ Quản lý bấm.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '../../core/api/client'
import { daysBetween, fmtDu, fmtTime } from '../../core/lib/format'
import { useSession } from '../../core/session'
import { useMeta, useWrite } from '../api'
import type { EnrollmentDetail } from '../types'

const ten1 = (ai: string | null) => String(ai || '').split(' · ')[0]
const tien = (n: number) => n.toLocaleString('vi-VN') + 'đ'
const GIU = 10
/** Vừa bấm (giữ qua lần tải lại hồ sơ): mã khoá → hết giờ hoàn tác, id đợt, bước */
const VUA: Record<number, { het: number; id: number; buoc: 'tam' | 'mo' }> = {}
/** Vừa bấm Đã trả đủ: mã khoá → hết giờ hoàn tác */
const VUA_DU: Record<number, number> = {}

export function TraNotKhoa({ h }: { h: EnrollmentDetail }) {
  const { role } = useSession()
  const homNay = useMeta()?.today || ''
  const [mo, datMo] = useState<'tam' | 'mo' | null>(null)
  const [hoiDu, datHoiDu] = useState(false)
  const [hoi, datHoi] = useState(false)
  const [ly, datLy] = useState('')
  const [, datNhip] = useState(0)
  const v = VUA[h.id]
  const con = v ? Math.ceil((v.het - Date.now()) / 1000) : 0
  const conDu = VUA_DU[h.id] ? Math.ceil((VUA_DU[h.id] - Date.now()) / 1000) : 0
  useEffect(() => {
    if (con <= 0 && conDu <= 0) return
    const x = setTimeout(() => datNhip((n) => n + 1), 1000)
    return () => clearTimeout(x)
  })
  const tam = useWrite<void, { id: number }>(() => ({ path: `/enrollments/${h.id}/tam-dung`, body: { lyDo: ly.trim() } }),
    { ok: `Đã tạm dừng khoá ${h.code}.` })
  const moLai = useWrite<void, { id: number; soNgay: number; hetMoi: string }>(() => ({ path: `/enrollments/${h.id}/mo-lai-tam-dung` }),
    { ok: (r) => `Đã mở lại khoá ${h.code}. Hạn kết thúc lùi ${r.soNgay} ngày, tới ${fmtDu(r.hetMoi)}.` })
  const hoanTac = useWrite<void>(() => ({ path: `/enrollments/${h.id}/tam-dung/hoan-tac`, body: { id: v?.id, buoc: v?.buoc } }),
    { ok: v?.buoc === 'mo' ? `Đã hoàn tác. Khoá ${h.code} vẫn đang tạm dừng.` : `Đã hoàn tác. Khoá ${h.code} học tiếp như cũ.` })
  const traDu = useWrite<void, { dangTamDung: boolean }>(() => ({ path: `/enrollments/${h.id}/tra-du` }),
    { ok: (r) => r.dangTamDung ? `Đã ghi trả đủ. Khoá ${h.code} vẫn tạm dừng, chờ Quản lý mở lại.` : `Đã ghi khoá ${h.code} trả đủ.` })
  const hoanTacDu = useWrite<void>(() => ({ path: `/enrollments/${h.id}/tra-du/hoan-tac` }), { ok: `Đã hoàn tác. Khoá ${h.code} vẫn còn nợ.` })
  const quayLai = () => { datMo(null); datHoi(false); datLy('') }
  const dang = h.tamDung.find((x) => !x.den)
  const duocTam = h.sd && h.sd <= homNay && !h.dangTamDung && ['Đang học', 'Sắp hết hạn', 'Hết hạn hôm nay'].includes(h.status)
  const ql = role === 'ql'
  if (!h.traNot && !h.tamDung.length && !(ql && duocTam)) return null
  const soNgayDung = dang ? Math.max(0, daysBetween(dang.tu, homNay)) : 0
  return (
    <div style={{ marginTop: 6 }}>
      {h.traNot && !h.traNot.traDuAt && (
        <div className="meta" style={{ color: h.traNot.han < homNay && !h.dangTamDung ? 'var(--danger-fg)' : undefined }}>
          Trả một phần: đã trả <b>{tien(h.traNot.daTra)}</b>, còn lại <b>{tien(h.traNot.conLai)}</b>, hạn trả nốt <b>{fmtDu(h.traNot.han)}</b>
          {(role === 'sales' || ql) && !hoiDu && <> <button className="lk" onClick={() => datHoiDu(true)}>Đã trả đủ</button></>}
        </div>
      )}
      {h.traNot && !h.traNot.traDuAt && hoiDu && (
        <div className="soan" style={{ marginTop: 8 }}>
          <div className="canh" style={{ margin: '0 0 8px' }}>Ghi khoá {h.code} đã trả đủ {tien(h.traNot.conLai)} còn lại?{h.dangTamDung ? ' Khoá vẫn tạm dừng tới khi Quản lý mở lại.' : ''}</div>
          <div className="soan-n">
            <button className="btn danger" disabled={traDu.isPending} onClick={() => traDu.mutate(undefined, { onSuccess: () => { VUA_DU[h.id] = Date.now() + GIU * 1000; datHoiDu(false) } })}>Xác nhận đã trả đủ</button>
            <button className="btn phu" onClick={() => datHoiDu(false)}>Quay lại</button>
          </div>
        </div>
      )}
      {h.traNot?.traDuAt && (
        <div className="meta">
          Đã trả đủ ({tien(h.traNot.daTra)}) · {ten1(h.traNot.traDuBy)} · {fmtTime(Date.parse(h.traNot.traDuAt))}
          {h.dangTamDung && <b style={{ color: 'var(--danger-fg)' }}> · đã trả đủ, chờ Quản lý mở lại</b>}
          {conDu > 0 && <> <button className="btn phu sm" disabled={hoanTacDu.isPending} onClick={() => hoanTacDu.mutate(undefined, { onSuccess: () => { delete VUA_DU[h.id] } })}>Hoàn tác ({conDu})</button></>}
        </div>
      )}
      {h.tamDung.map((x) => (
        <div key={x.id} className="meta" style={{ color: x.den ? undefined : 'var(--danger-fg)' }}>
          {x.den ? `Tạm dừng – nợ học phí từ ${fmtDu(x.tu)} tới ${fmtDu(x.den)} (${x.days} ngày)` : `Đang tạm dừng – nợ học phí từ ${fmtDu(x.tu)}`}
          {' · '}{ten1(x.tamBy)} tạm dừng {fmtTime(Date.parse(x.tamAt))}{x.moBy && x.moAt ? ` · ${ten1(x.moBy)} mở lại ${fmtTime(Date.parse(x.moAt))}` : ''}
          {x.lyDo ? ` · ${x.lyDo}` : ''}
        </div>
      ))}
      {con > 0 && v && h.tamDung.some((x) => x.id === v.id) && (
        <div className="meta">
          {v.buoc === 'tam' ? 'Vừa tạm dừng.' : 'Vừa mở lại.'}{' '}
          <button className="btn phu sm" disabled={hoanTac.isPending} onClick={() => hoanTac.mutate(undefined, { onSuccess: () => { delete VUA[h.id] } })}>Hoàn tác ({con})</button>
        </div>
      )}
      {ql && con <= 0 && !mo && (
        <div className="soan-n" style={{ marginTop: 4 }}>
          {h.dangTamDung
            ? <button className="lk" onClick={() => datMo('mo')}>Mở lại khoá</button>
            : duocTam && <button className="lk" style={{ color: 'var(--danger-fg)' }} onClick={() => datMo('tam')}>Tạm dừng – nợ học phí</button>}
        </div>
      )}
      {ql && mo && (
        <div className="soan" style={{ marginTop: 8 }}>
          {mo === 'tam' && (
            <div className="fld" style={{ margin: '0 0 8px' }}>
              <label htmlFor={'td-' + h.id}>Ghi chú (không bắt buộc)</label>
              <input id={'td-' + h.id} autoFocus maxLength={300} value={ly} disabled={hoi} placeholder="VD: quá hạn trả nốt, đã nhắc 2 lần" onChange={(e) => datLy(e.currentTarget.value)} />
            </div>
          )}
          <div className="canh" style={{ margin: '0 0 8px' }}>
            {mo === 'tam'
              ? `Tạm dừng khoá ${h.code} từ hôm nay. Khoá đứng yên, video khoá như bảo lưu. Mở lại thì hạn kết thúc lùi đúng số ngày dừng. Không tính vào bảo lưu.`
              : `Mở lại khoá ${h.code} từ hôm nay. Đã dừng ${soNgayDung} ngày (từ ${fmtDu(dang?.tu)}), hạn kết thúc lùi ${soNgayDung} ngày.`}
          </div>
          <div className="soan-n">
            {hoi
              ? <button className="btn danger" disabled={tam.isPending || moLai.isPending} onClick={() => {
                  const xong = (r: { id: number }) => { VUA[h.id] = { het: Date.now() + GIU * 1000, id: r.id, buoc: mo }; quayLai() }
                  if (mo === 'tam') tam.mutate(undefined, { onSuccess: xong })
                  else moLai.mutate(undefined, { onSuccess: xong })
                }}>{mo === 'tam' ? 'Xác nhận tạm dừng' : 'Xác nhận mở lại'}</button>
              : <button className="btn danger" onClick={() => datHoi(true)}>{mo === 'tam' ? 'Tạm dừng' : 'Mở lại'}</button>}
            <button className="btn phu" onClick={quayLai}>Quay lại</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Chính sách trả nốt (Quản lý). Trợ lý đọc cùng hai số này. */
interface CaiDat { hanNgay: number; baoTruoc: number; suaBy: string | null; suaAt: string | null }
export function ChinhSachTraNot() {
  const q = useQuery({ queryKey: ['tra-not-cai-dat'], queryFn: () => api<CaiDat>('/tra-not/cai-dat') })
  const [f, datF] = useState<{ hanNgay: string; baoTruoc: string } | null>(null)
  const luu = useWrite<{ hanNgay: number; baoTruoc: number }, CaiDat>((x) => ({ path: '/tra-not/cai-dat', method: 'PUT', body: x }), { ok: 'Đã lưu chính sách trả nốt.' })
  if (!q.data) return null
  const d = q.data
  const so = (t: string) => Number(t.replace(/\D/g, ''))
  const sai = f && (!(so(f.hanNgay) >= 1 && so(f.hanNgay) <= 365) || !(f.baoTruoc.trim() !== '' && so(f.baoTruoc) <= 60))
  return (
    <section className="nhom">
      <div className="mhead" style={{ marginBottom: 6 }}><h2>Trả nốt</h2>{!f && <button className="btn phu sm" onClick={() => datF({ hanNgay: String(d.hanNgay), baoTruoc: String(d.baoTruoc) })}>Sửa</button>}</div>
      <div className="card">
        {f ? (
          <form onSubmit={(e) => { e.preventDefault(); if (!sai) luu.mutate({ hanNgay: so(f.hanNgay), baoTruoc: so(f.baoTruoc) }, { onSuccess: () => datF(null) }) }} style={{ maxWidth: 420 }}>
            <div className="two">
              <div className="fld"><label htmlFor="tn-han">Hạn trả nốt (ngày)</label><input id="tn-han" inputMode="numeric" autoFocus value={f.hanNgay} onChange={(e) => datF({ ...f, hanNgay: e.currentTarget.value.replace(/\D/g, '') })} /></div>
              <div className="fld"><label htmlFor="tn-bao">Báo trước (ngày)</label><input id="tn-bao" inputMode="numeric" value={f.baoTruoc} onChange={(e) => datF({ ...f, baoTruoc: e.currentTarget.value.replace(/\D/g, '') })} /></div>
            </div>
            {sai && <div className="canh" style={{ margin: '0 0 8px' }}>Hạn trả nốt từ 1 tới 365 ngày, báo trước từ 0 tới 60 ngày.</div>}
            <button className="btn" disabled={luu.isPending || !!sai}>Lưu</button>{' '}
            <button type="button" className="btn phu" onClick={() => datF(null)}>Quay lại</button>
          </form>
        ) : (
          <>
            <div>Hạn trả nốt <b>{d.hanNgay} ngày</b> từ lúc chốt · báo trước <b>{d.baoTruoc} ngày</b></div>
            <div className="meta">Khách trả một phần thì học ngay, nợ phần sau. Quá hạn thì Quản lý tạm dừng khoá ở trang học viên.
              {d.suaBy && d.suaAt ? ` Sửa lần cuối: ${ten1(d.suaBy)} · ${fmtTime(Date.parse(d.suaAt))}.` : ''}</div>
          </>
        )}
      </div>
    </section>
  )
}
