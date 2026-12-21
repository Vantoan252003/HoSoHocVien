// Khối "Luật đang áp" đầu phần Đăng ký ca của tab Quy trình (BÍ THƯ chốt 20/12).
// Lời thầy: "cho module bên quản lý có thể manipulate luôn ... Nếu có đổi gì thì bên đó có thể thay đổi và xác nhận một cái thì mô tả này cũng đổi theo".
// Ai cũng đọc. Quản lý (và Giám đốc) bấm Sửa → sửa số → xem trước câu mới → Xác nhận → Hoàn tác 10 giây. Lịch sử đổi luật gấp lại bên dưới.
// Câu dựng ở máy chủ (luat_sua.mo_ta); ở đây không ghép số vào câu.
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../../core/api/client'
import { useGhi, useLuat, type Luat, type LuatSo, type MoTa } from '../api'
import { toast } from '../toast'

const TEN: [Exclude<keyof LuatSo, 'can'>, string][] = [
  ['tuDuyet', 'Số lần web tự duyệt mỗi tuần'], ['toiDa', 'Tổng số lần xin đổi giờ mỗi tuần'],
  ['moiLan', 'Số giờ thêm hoặc bỏ tối đa mỗi lần'], ['hanGio', 'Giờ hạn gửi lịch Chủ Nhật'],
]
type Form = Record<Exclude<keyof LuatSo, 'can'>, string> & { can: string[] }
type XemTruoc = { moTa: MoTa; doi: string[]; canhBao: string[] }
const HOAN_TAC = { het: 0 } // để ngoài component cho khỏi mất khi trang vẽ lại

const hang = (ten: string, chu: string, id?: string) => (
  <div className="qt-d qt-neu" data-luat={id}><span>{ten}</span><span>{chu}</span></div>
)

/** Ô nào đang sai (Uỷ ban ĐẸP 20/12: ô sai phải đỏ, kể cả số ngoài khoảng; "tự duyệt quá tổng" đỏ cả hai ô) */
function oSai(f: Form, L: Luat): Set<string> {
  const gh = L.gioiHan!, out = new Set<string>()
  const so = (s: string) => (/^\d+$/.test(s.trim()) ? +s : NaN)
  const ngoai = (s: string, [a, b]: [number, number]) => { const x = so(s); return Number.isNaN(x) || x < a || x > b }
  if (ngoai(f.toiDa, gh.toiDa)) out.add('toiDa')
  if (ngoai(f.moiLan, gh.moiLan)) out.add('moiLan')
  if (ngoai(f.hanGio, gh.hanGio)) out.add('hanGio')
  if (Number.isNaN(so(f.tuDuyet))) out.add('tuDuyet')
  else if (!out.has('toiDa') && so(f.tuDuyet) > so(f.toiDa)) { out.add('tuDuyet'); out.add('toiDa') }
  f.can.forEach((s, i) => { if (ngoai(s, gh.can)) out.add('can-' + i) })
  return out
}

function soCua(f: Form, L: Luat): LuatSo | string {
  const gh = L.gioiHan!
  const so = (s: string) => (/^\d+$/.test(s.trim()) ? +s : NaN)
  const v: LuatSo = { tuDuyet: so(f.tuDuyet), toiDa: so(f.toiDa), moiLan: so(f.moiLan), hanGio: so(f.hanGio), can: f.can.map(so) }
  if ([v.tuDuyet, v.toiDa, v.moiLan, v.hanGio, ...v.can].some((x) => Number.isNaN(x))) return 'Không để trống ô nào, chỉ gõ số.'
  if (v.toiDa < gh.toiDa[0] || v.toiDa > gh.toiDa[1]) return `Tổng số lần phải từ ${gh.toiDa[0]} tới ${gh.toiDa[1]}.`
  if (v.tuDuyet > v.toiDa) return 'Số lần web tự duyệt không quá tổng số lần.'
  if (v.moiLan < gh.moiLan[0] || v.moiLan > gh.moiLan[1]) return `Số giờ mỗi lần phải từ ${gh.moiLan[0]} tới ${gh.moiLan[1]}.`
  if (v.hanGio < gh.hanGio[0] || v.hanGio > gh.hanGio[1]) return `Giờ hạn gửi phải từ ${gh.hanGio[0]} tới ${gh.hanGio[1]}.`
  if (v.can.some((x) => x < gh.can[0] || x > gh.can[1])) return `Số người cần mỗi ca phải từ ${gh.can[0]} tới ${gh.can[1]}.`
  return v
}

function FormSua({ L, xong }: { L: Luat; xong: () => void }) {
  const [f, datF] = useState<Form>(() => ({
    tuDuyet: String(L.luat.tuDuyet), toiDa: String(L.luat.toiDa), moiLan: String(L.luat.moiLan), hanGio: String(L.luat.hanGio), can: L.luat.can.map(String),
  }))
  const [xt, datXt] = useState<XemTruoc | null>(null)
  const [loiXt, datLoiXt] = useState('')
  const sua = useGhi<LuatSo, { ok: boolean; doi: string[] }>('/ca/luat/sua')
  const v = soCua(f, L)
  const sai = oSai(f, L)
  const khoa = typeof v === 'string' ? '' : JSON.stringify(v)
  useEffect(() => {
    if (!khoa) { datXt(null); return }
    let bo = false
    const id = setTimeout(() => {
      api<XemTruoc>('/ca/luat/xem-truoc', { body: JSON.parse(khoa) })
        .then((r) => { if (!bo) { datXt(r); datLoiXt('') } })
        .catch((e: unknown) => { if (!bo) { datXt(null); datLoiXt(e instanceof ApiError ? e.message : 'Chưa xem trước được, thử lại sau.') } })
    }, 250)
    return () => { bo = true; clearTimeout(id) }
  }, [khoa])
  const o = (id: string, khoaO: string, nhan: string, gt: string, dat: (s: string) => void) => (
    <label className="luat-o" key={id}><span>{nhan}</span>
      <input id={id} type="text" inputMode="numeric" value={gt} aria-invalid={sai.has(khoaO)} onChange={(e) => dat(e.currentTarget.value)} />
    </label>
  )
  const daXt = xt && khoa
  return (
    <div className="luat-sua" aria-label="Sửa luật">
      <div className="luat-luoi">
        {TEN.map(([k, t]) => o('luat-' + k, k, t + (k === 'hanGio' ? ' (giờ)' : ''), f[k], (s) => datF({ ...f, [k]: s })))}
      </div>
      <div className="lb">Số người cần mỗi giờ</div>
      <div className="luat-luoi ca">
        {L.ca.map((ten, i) => o('luat-can-' + i, 'can-' + i, 'Ca ' + ten, f.can[i], (s) => datF({ ...f, can: f.can.map((x, j) => (j === i ? s : x)) })))}
      </div>
      {typeof v === 'string' && <div className="warn" id="luat-loi" style={{ marginTop: 10 }}><div>{v}</div></div>}
      {loiXt && <div className="warn" style={{ marginTop: 10 }}><div>{loiXt}</div></div>}
      {daXt && (
        <div className="luat-xt" id="luat-xem-truoc">
          <div className="lb" style={{ marginTop: 12 }}>Xem trước</div>
          {xt.doi.length ? <ul className="luat-doi">{xt.doi.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Chưa đổi số nào.</p>}
          {!!xt.canhBao.length && <div className="warn" id="luat-canh-bao" style={{ margin: '8px 0' }}>{xt.canhBao.map((x) => <div key={x}>{x}</div>)}</div>}
          {!!xt.doi.length && <div className="qt-b">{hang('Đổi giờ', xt.moTa.doiGio)}{hang('Hạn gửi lịch', xt.moTa.han)}{hang('Số người cần', xt.moTa.can)}</div>}
        </div>
      )}
      <div className="actions" style={{ marginTop: 12 }}>
        <button className="btn pri" id="luat-xac-nhan" disabled={!daXt || !xt.doi.length || sua.isPending} onClick={() => sua.mutate(JSON.parse(khoa), {
          onSuccess: (r) => { if (r.doi.length) { HOAN_TAC.het = Date.now() + 10_000; toast('Đã áp luật mới.') } xong() },
        })}>Xác nhận</button>
        <button className="btn" id="luat-quay-lai" onClick={xong}>Quay lại</button>
      </div>
      <p className="note">Áp ngay từ lúc xác nhận, không tính lại: lượt GV đã dùng trong tuần vẫn tính, lịch đã lưu giữ nguyên.</p>
    </div>
  )
}

function NutHoanTac() {
  const [con, datCon] = useState(() => Math.ceil((HOAN_TAC.het - Date.now()) / 1000))
  const ht = useGhi<Record<string, never>>('/ca/luat/hoan-tac')
  const qc = useQueryClient()
  useEffect(() => {
    const id = setInterval(() => datCon(Math.ceil((HOAN_TAC.het - Date.now()) / 1000)), 250)
    return () => clearInterval(id)
  }, [])
  if (con <= 0) return null
  return <button className="btn sm" id="luat-hoan-tac" disabled={ht.isPending} onClick={() => ht.mutate({}, {
    onSuccess: () => { HOAN_TAC.het = 0; toast('Đã hoàn tác. Luật trở lại như trước.') },
    onError: () => { HOAN_TAC.het = 0; qc.invalidateQueries({ queryKey: ['ca'] }) },
  })}>Hoàn tác ({con} giây)</button>
}

export function LuatDangAp() {
  const L = useLuat().data
  const [sua, datSua] = useState(false)
  if (!L) return null
  const m = L.moTa
  return (
    <section className="qt-k" id="luat-dang-ap">
      <h2>Luật đang áp{L.sua && !sua && <button className="btn sm" id="luat-sua" onClick={() => datSua(true)}>Sửa</button>}<NutHoanTac /></h2>
      {sua ? <FormSua L={L} xong={() => datSua(false)} /> : (
        <div className="qt-b">
          {hang('Đổi giờ', m.doiGio, 'doiGio')}
          {hang('Hạn gửi lịch', m.han, 'han')}
          {hang('Số người cần', m.can, 'can')}
          {hang('Hệ số', m.heSo, 'heSo')}
          {hang('Xin nghỉ sớm', m.nghiSom, 'nghiSom')}
          {hang('Vào ca sớm', m.vaoSom, 'vaoSom')}
        </div>
      )}
      {L.lichSu && (
        <details className="luat-ls" id="luat-lich-su">
          <summary>Lịch sử đổi luật</summary>
          {L.lichSu.length ? <ul>{L.lichSu.map((x, i) => <li key={i}><span className="muted">{x.tm} · {x.ai}</span> {x.viec.replace(/^(Sửa|Hoàn tác sửa) luật Đăng ký ca: /, (_, a: string) => (a === 'Sửa' ? '' : 'Hoàn tác: '))}</li>)}</ul>
            : <p className="muted" style={{ margin: '6px 0 0' }}>Chưa có lần đổi nào.</p>}
        </details>
      )}
    </section>
  )
}
