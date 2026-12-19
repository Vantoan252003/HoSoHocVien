// Việc hôm nay của CSKH, y chang renderCSKH bản gốc (demo/ho-so-hoc-vien-thu.html):
// ô tìm, hàng thẻ mục (bấm thẻ nào chỉ hiện mục đó), từng nhóm việc với khung soạn tin ngay trong dòng,
// danh sách đếm ngược, quyền xem video, Nhắc trả bài.
import { NutPhieu } from '../features/PhieuDanhGia'
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNtb, useSearch, useTasks, useWrite, useMeta } from '../api'
import type { EnrollmentSummary, Task, TaskBoard, VideoItem } from '../types'
import { Loading } from '../../core/components/bits'
import { bao, GoiY } from '../../core/components/GocUi'
import { moPancakeChepTen, NutPK } from '../pancake'
import { Pill } from '../../core/components/Pill'
import { NhomNTB } from '../features/NhacTraBai'
import { copyText, fmt, fmtS, fmtTime } from '../../core/lib/format'
import { compose, KIEU_CHON } from '../messages'
import { ChonXungHo } from '../features/ChonXungHo'
import { congNgay } from '../../core/lib/ngay'
import { useSession } from '../../core/session'
import { ROLE_TABS } from '../tabs'
import { useTroLy } from '../../core/tro-ly/useTroLy'
import { HopTagBaoLuu } from '../features/HopTag'
import { useNeoDong } from '../features/NeoDong'
import { mucViec } from '../mucViec'

/** Giữ lựa chọn khi rời tab rồi quay lại (như biến S của bản gốc) */
const nho: { q: string; mo: string | null; tin: Record<string, string>; kieu: Record<string, string>; qua7: boolean } = { q: '', mo: null, tin: {}, kieu: KIEU_CHON, qua7: false }

const MAU_NHOM: Record<string, string> = { hoc: 'hoc', khoa: 'khoa', bl: 'bl' }
const TK_TEN: Record<string, string> = { kh: 'Nhắc kích hoạt', hoc: 'Nhắc học', l1: 'Nhắc lần 1', l2: 'Nhắc lần 2', bl: 'Hết bảo lưu' }
const con = (a: Task[]) => a.filter((v) => !v.done).length
const chepDS = (ds: string[], loai: string) => {
  const u = [...new Set(ds.filter(Boolean))]
  copyText(u.join(', ')).then((ok) => bao(ok ? `Đã chép ${u.length} ${loai}, cách nhau bằng dấu phẩy.` : 'Không chép được.'))
}

/** Cột tên ở đầu mỗi dòng: tên (bấm xem hồ sơ), nút Pancake, mã · gói */
function CotTen({ e, goi = true }: { e: EnrollmentSummary; goi?: boolean }) {
  const nav = useNavigate()
  return (
    <div>
      <button className="ten" onClick={() => nav(`/hoc-vien/${e.studentId}`)}>{e.fb}</button>
      <NutPK e={e} />
      <div className="meta">{e.code}{goi && ` · ${e.goi}`}</div>
    </div>
  )
}

/** Khung soạn tin trong dòng việc */
function Soan({ v }: { v: Task }) {
  const meta = useMeta()
  const nav = useNavigate()
  const [xung, datXung] = useState(v.msg.salutation)
  const [kieu, datKieu] = useState<string | undefined>(nho.kieu[v.id])
  const [sua, datSua] = useState<string | undefined>(nho.tin[v.id])
  const boSua = () => { for (const k of Object.keys(nho.tin)) if (k === v.id || k.startsWith(v.id + '#')) delete nho.tin[k]; datSua(undefined) }
  // Người khác vừa đổi xưng hô trong hồ sơ ⇒ hiện đúng chữ mới và soạn lại tin
  const [xungGoc, datXungGoc] = useState(v.msg.salutation)
  if (xungGoc !== v.msg.salutation) { datXungGoc(v.msg.salutation); if (xung !== v.msg.salutation) { datXung(v.msg.salutation); boSua() } }
  if (!meta) return null
  if (v.msg.noTemplate) {
    return (
      <div className="soan">
        <div className="canh" style={{ margin: 0 }}>{v.msg.noTemplate}</div>
        {v.enrollment.pancake && <div className="soan-n"><button className="btn phu" onClick={() => moPancakeChepTen(v.enrollment)}>Mở Pancake, chép tên</button></div>}
      </div>
    )
  }
  const c = compose({ ...v, msg: { ...v.msg, salutation: xung } }, meta.templates, kieu, (g) => meta.packages.find((p) => p.code === g)?.weeks)
  const xh = <span className="xh">Xưng hô: <ChonXungHo studentId={v.enrollment.studentId} value={xung} onDoi={(x) => { datXung(x); boSua() }} /></span>
  const moPK = v.enrollment.pancake ? <button className="btn phu" onClick={() => moPancakeChepTen(v.enrollment)}>Mở Pancake, chép tên</button> : null
  // 19/12 thầy (câu 17): Nhắc học = bộ tài liệu /gtl1–/gtl4, bỏ tin Sales đã gửi lúc tạo hồ sơ. Web không có chữ các phím tắt này: chỉ ghi phải gửi gì.
  if (c.phim) {
    const da = v.msg.salesSent || []
    return (
      <div className="soan">
        <div className="soan-h"><span className="pill p-ok">Bộ tài liệu · {c.phim.length} tin</span></div>
        <div className="meta">Gửi trên Pancake, khung Trợ lý điền sẵn: {c.phim.map((p) => `/${p.sc}${p.ghi ? ` (${p.ghi})` : ''}`).join(', ')}</div>
        {da.length > 0 && <div className="meta">Sales đã gửi lúc tạo hồ sơ, không gửi lại: {da.map((m) => '/' + m).join(', ')}</div>}
        {moPK && <div className="soan-n">{moPK}</div>}
      </div>
    )
  }
  // 19/12 thầy duyệt (câu 13): Nhắc 2 khi còn khoá mới chưa kích hoạt ⇒ ba tin gửi lần lượt
  if (c.parts) {
    const chepTin = (s: string) => copyText(s).then((ok) => bao(!ok ? 'Không chép được, hãy bôi đen rồi chép tay.' : 'Đã chép tin.'))
    return (
      <div className="soan">
        <div className="soan-h"><span className="pill p-ok">Còn khoá chưa kích hoạt · {c.parts.length} tin</span>{xh}</div>
        {c.parts.map((p, i) => {
          const k = `${v.id}#${i}`, s = nho.tin[k] ?? p
          return (
            <div key={i} style={{ marginBottom: 8 }}>
              <textarea rows={i === 1 ? 5 : 2} value={s} aria-label={`Tin ${i + 1}`} onChange={(e) => { nho.tin[k] = e.currentTarget.value; datSua(e.currentTarget.value) }} />
              <div className="soan-n"><button className="btn" onClick={() => chepTin(s)}>Chép tin {i + 1}</button></div>
            </div>
          )
        })}
        {moPK && <div className="soan-n">{moPK}</div>}
      </div>
    )
  }
  const tin = sua ?? c.text
  const pk = !!v.enrollment.pancake
  const anh = c.hasImage ? <span className="meta" title="Phím tắt gốc kèm 1 ảnh: muốn gửi cả ảnh thì gõ phím tắt trên Pancake">Có ảnh: /{c.shortcut}</span> : null
  const chep = () => copyText(tin).then((ok) => bao(!ok ? 'Không chép được, hãy bôi đen rồi chép tay.' : 'Đã chép tin.'))
  return (
    <div className="soan">
      <div className="soan-h">
        {c.shortcut ? <span className="pill p-ok">Phím tắt Pancake /{c.shortcut}</span> : <span className="pill p-warn">Chưa duyệt</span>}
        {xh}
      </div>
      {c.kieu && (
        <div className="xh" style={{ marginBottom: 8 }}>Kiểu: {c.kieu.map((k) => (
          <button key={k.k} className={c.chosen === k.k ? 'on' : ''} onClick={() => { nho.kieu[v.id] = k.k; datKieu(k.k); boSua() }}>{k.k} · {k.ten}</button>
        ))}</div>
      )}
      <textarea id="tin" rows={c.shortcut ? 6 : 3} value={tin} autoFocus onChange={(e) => { nho.tin[v.id] = e.currentTarget.value; datSua(e.currentTarget.value) }} />
      <div className="soan-n">
        <button className="btn" onClick={chep}>Chép tin</button>
        {pk && <button className="btn phu" onClick={() => moPancakeChepTen(v.enrollment)}>Mở Pancake, chép tên</button>}
        {anh}
        {!pk && <span className="meta">Gửi xong thì bấm Đã nhắc.</span>}
        {v.group === 'bl' && v.key.startsWith('bl:') && (
          <button className="lk" onClick={() => nav(`/hoc-vien/${v.enrollment.studentId}?sua-dot=${v.key.slice(3)}`)}>Ngày bảo lưu sai? Sửa</button>
        )}
      </div>
    </div>
  )
}

/** Một dòng việc (hangViec bản gốc) */
function HangViec({ v, sot, mo, datMo }: { v: Task; sot?: boolean; mo: string | null; datMo: (id: string | null) => void }) {
  const L = v.light
  const xong = v.done
  const dangMo = mo === v.id && !xong
  const tk = v.manual
  const ai = tk?.by || ''
  const danhDau = useWrite<void, { via: string; note?: string }>(() => ({ path: '/tasks/mark', body: { enrollmentId: v.enrollment.id, key: v.key } }), { ok: (r) => r.note ? 'Đã đánh dấu. ' + r.note : '' })
  const hoanTac = useWrite<void>(() => ({ path: '/tasks/undo', body: { enrollmentId: v.enrollment.id, key: v.key } }))
  const nutHoan = tk && tk.via !== 'pancake' ? <button className="lk" onClick={() => hoanTac.mutate()}>Hoàn tác</button> : null
  const nhac = () => { if (mo === v.id) datMo(null); danhDau.mutate() }
  const nutSoan = <button className="btn phu" onClick={() => datMo(dangMo ? null : v.id)}>{dangMo ? 'Đóng' : 'Soạn tin'}</button>

  const nut = L?.color === 'xanh' ? <span className="da">✓ Đã hoàn thành</span>
    : tk?.via === 'pancake' ? <><span className="da">✓ Đã hoàn thành</span><span className="meta"> · gửi qua Trợ lý ({ai})</span></>
    : tk ? <><span className="xntay">Đã hoàn thành · {ai} tự đánh dấu{L && <i className="rung" title="Máy chưa thấy tin này trên Pancake, máy sẽ đọc lại" />}</span> {nutHoan}</>
    : !L && xong ? <span className="da">✓ Đã hoàn thành</span>
    : L ? (
      <div className="nut2">{nutSoan}
        <span className="dd-o"><button className="dd" onClick={nhac} disabled={danhDau.isPending} title="Gửi trên Pancake thì máy tự thấy, không cần bấm. Chỉ bấm khi đã nhắc cách khác.">Đánh dấu hoàn thành</button><small>Không bắt buộc</small></span>
      </div>
    ) : (
      <div className="nut2">{nutSoan}<button className="btn" onClick={nhac} disabled={danhDau.isPending}>Đã nhắc</button></div>
    )

  return (
    <div className={`row${xong ? ' xong' : ''}`} data-mau={sot ? MAU_NHOM[v.group] : undefined} data-neo={v.id + '@' + v.day}>
      <CotTen e={v.enrollment} />
      <div className="viec">
        {sot ? <><b>{fmtS(v.day)}</b> · {v.text}</> : v.text}
        {L && <div className={`den den-${L.color}`}><i />{L.text}</div>}
        {v.leftToday && !xong && <div className="meta">Để lại hôm nay: {v.leftToday.reason} · {v.leftToday.by}</div>}
      </div>
      <div>{nut}</div>
      {xong && v.group === 'khoa' && (
        <div className="kqgh">Kết quả: <b>{v.renewal?.result || 'chưa có'}</b>{v.renewal?.why && <> <span className="meta">{v.renewal.why}</span></>}</div>
      )}
      {v.phieu && (v.phieu.done || v.phieu.makeOn || v.phieu.none) && <div className="kqgh"><NutPhieu p={v.phieu} /></div>}
      {v.group === 'bl' && v.tag && <div className="kqgh">{v.tag}</div>}
      {dangMo && <Soan v={v} />}
    </div>
  )
}

const MAU_SEC: Record<string, string> = { 'n-hoc': 'hoc', 'n-l1': 'khoa', 'n-l2': 'khoa', 'n-bl': 'bl' }

function Nhom({ id, ten, sub, ds, sot, mo, datMo }: { id: string; ten: string; sub?: string; ds: Task[]; sot?: boolean; mo: string | null; datMo: (id: string | null) => void }) {
  // 19/12 thầy chốt (câu 15) "Gập trong Còn tồn": việc quá 7 ngày vẫn ở Còn tồn, gom cuối ngăn, mặc định gập
  const cu = sot ? ds.filter((v) => v.old) : []
  return (
    <section className={`nhom${sot ? ' sot' : ''}`} id={id} data-mau={MAU_SEC[id]}>
      <h2>{ten} <span className="n">{con(ds)}</span>{sub && <GoiY t={sub} />}
        {ds.length > 0 && <button className="lk" style={{ marginLeft: 'auto' }} onClick={() => chepDS(ds.map((v) => v.enrollment.fb), 'tên')}>Chép danh sách tên</button>}
      </h2>
      <div className="list">
        {ds.length ? ds.filter((v) => !v.old).map((v) => <HangViec key={v.id + v.day} v={v} sot={sot} mo={mo} datMo={datMo} />) : null}
      </div>
      {cu.length > 0 && (
        <details className="go-bo" open={nho.qua7} onToggle={(e) => { nho.qua7 = e.currentTarget.open }}>
          <summary>Quá 7 ngày · còn {con(cu)}/{cu.length}</summary>
          <div className="list">{cu.map((v) => <HangViec key={v.id + v.day} v={v} sot={sot} mo={mo} datMo={datMo} />)}</div>
        </details>
      )}
    </section>
  )
}

/** Dòng của danh sách đếm ngược (dongDem) */
function DongDem({ e, phai, children }: { e: EnrollmentSummary; phai: React.ReactNode; children: React.ReactNode }) {
  return <div className="row" data-neo={'dem@' + e.id}><CotTen e={e} /><div className="viec">{children}</div><div className="dem-phai">{phai}</div></div>
}

function DemKH({ d }: { d: TaskBoard }) {
  const T = d.today
  const ds = d.activationCountdown, qua = d.activationOverdue
  return (
    <section className="nhom" id="n-kh-dem">
      <h2>Đang chờ kích hoạt <span className="n">{ds.length}</span><GoiY t="Mọi khoá chưa có ngày bắt đầu, xếp theo hạn gần nhất. Điền ngày bắt đầu trong hồ sơ thì khoá rời khỏi danh sách này." /></h2>
      <div className="list">
        {ds.length ? ds.map((x) => (
          <DongDem key={x.enrollment.id} e={x.enrollment} phai={x.reopened ? <span className="meta">Quản lý đã mở lại</span> : x.left <= 31 ? <span className="pill p-warn">còn {x.left} ngày</span> : <span className="meta">còn {x.left} ngày</span>}>
            {x.reopened ? <>Hết hạn kích hoạt {fmt(x.deadline)}, đã mở lại · đăng ký {fmtS(x.rd)}</> : <>Hạn kích hoạt <b>{fmt(x.deadline)}</b> · đăng ký {fmtS(x.rd)}{x.fromOld && ` · tính từ hết hạn khoá cũ ${fmtS(x.fromOld)}`}</>}
            {!x.reopened && <div className="meta">{x.remindOn > T ? 'Nhắc ngày ' + fmtS(x.remindOn) : x.remindOn === T ? 'Nhắc hôm nay' : 'Đã tới tháng nhắc (' + fmtS(x.remindOn) + ')'}</div>}
          </DongDem>
        )) : null}
      </div>
      {qua.length > 0 && (
        <details className="go-bo"><summary>Hết hạn kích hoạt {qua.length} khoá</summary>
          <div className="list">{qua.map((x) => (
            <DongDem key={x.enrollment.id} e={x.enrollment} phai={<span className="meta">quá {-x.left} ngày</span>}>Hạn kích hoạt {fmt(x.deadline)} · đăng ký {fmtS(x.rd)}</DongDem>
          ))}</div>
        </details>
      )}
    </section>
  )
}

function DemHH({ d }: { d: TaskBoard }) {
  const ds = d.expiryCountdown
  return (
    <section className="nhom" id="n-l1-dem" data-mau="khoa">
      <h2>Đếm ngược 7 ngày <span className="n">{ds.length}</span><GoiY t="Mọi khoá còn 1 tới 7 ngày nữa hết hạn. Ngày hết hạn chuyển sang thẻ Hết hạn hôm nay." /></h2>
      <div className="list">
        {ds.length ? ds.map((x) => (
          <DongDem key={x.enrollment.id} e={x.enrollment} phai={<span className={`pill ${x.left <= 2 ? 'p-bad' : 'p-warn'}`}>còn {x.left} ngày</span>}>
            Hết hạn <b>{fmt(x.end)}</b><div className="meta">{x.remindedL1 ? 'Đã nhắc lần 1' : 'Chưa nhắc lần 1'}{x.renewed ? ' · đã gia hạn' : ''}</div>
          </DongDem>
        )) : null}
      </div>
    </section>
  )
}

function NhomGo({ d }: { d: TaskBoard }) {
  const giu = useWrite<{ key: string; on: boolean }>((x) => ({ path: x.on ? '/video-holds' : '/video-holds/undo', body: { key: x.key } }))
  const { go, give, keep } = d.video
  const dong = (r: VideoItem, loai: 'go' | 'cap') => {
    const gm = (r.gmail || '').trim()
    return (
      <div className={`row${r.held ? ' xong' : ''}`} key={r.key}>
        <CotTen e={r.enrollment} />
        <div className="viec">{r.why} · {gm || <span className="go-thieu">chưa có Gmail</span>}</div>
        <div>{r.held
          ? <><span className="meta">{loai === 'go' ? 'Giữ lại' : 'Không cấp'}</span> <button className="lk" onClick={() => giu.mutate({ key: r.key!, on: false })}>Hoàn tác</button></>
          : <button className="lk" onClick={() => giu.mutate({ key: r.key!, on: true })}>{loai === 'go' ? 'Giữ lại' : 'Không cấp'}</button>}</div>
      </div>
    )
  }
  const khoi = (ten: string, ds: VideoItem[], loai: 'go' | 'cap') => (
    <>
      <div className="go-dau"><b>{ten}</b> <span className="n">{ds.filter((r) => !r.held).length}</span>
        {ds.length > 0 && <button className="lk" style={{ marginLeft: 'auto' }} onClick={() => chepDS(ds.filter((r) => !r.held).map((r) => (r.gmail || '').trim()), 'Gmail')}>Chép Gmail</button>}
      </div>
      {ds.length > 0 && <div className="list">{ds.map((r) => dong(r, loai))}</div>}
    </>
  )
  return (
    <section className="nhom" id="n-go">
      <h2>Quyền xem video<GoiY t="Cần gỡ: 1 ngày sau khi bắt đầu bảo lưu, 1 ngày sau khi hết hạn (kể cả khi khoá mới chưa kích hoạt). Cần cấp: 1 ngày trước khi hết bảo lưu, ngày bắt đầu khoá gia hạn, và ngày bắt đầu của học viên hẹn học từ 7 ngày sau đăng ký (hẹn gần hơn thì Sales cấp lúc chốt)." /></h2>
      {khoi('Cần gỡ hôm nay', go, 'go')}
      {khoi('Cần cấp hôm nay', give, 'cap')}
      <div className="go-chan"><span className="meta">Chưa nối Drive: máy chỉ tính ai cần gỡ, cần cấp. Làm tay bằng nút Chép Gmail.</span></div>
      {keep.length > 0 && (
        <details className="go-bo"><summary>Không gỡ {keep.length} người</summary>
          <div className="list">{keep.map((r, i) => (
            <div className="row" key={r.enrollment.id + ':' + i}><CotTen e={r.enrollment} /><div className="viec meta">{r.why}</div><div /></div>
          ))}</div>
        </details>
      )}
    </section>
  )
}

/** Quản lý kiểm: việc tự đánh dấu hoàn thành mà máy chưa thấy tin (tuKhaiHop) */
function TuKhaiHop({ d }: { d: TaskBoard }) {
  const ds = d.selfMarked || []
  if (!ds.length) return null
  const luc = (ms: number | null) => (ms ? fmtTime(ms) : '')
  return (
    <details className="tk-hop"><summary>Tự đánh dấu hoàn thành, máy chưa thấy tin trên Pancake: <b>{ds.length}</b> việc</summary>
      <div className="list">{ds.map((r, i) => (
        <div className="row" key={r.enrollment.id + r.key + i}>
          <CotTen e={r.enrollment} goi={false} />
          <div className="viec">{TK_TEN[r.key.replace(/[@\d].*$/, '')] || r.key} · {r.by} tự đánh dấu · {luc(r.at)}</div><div />
        </div>
      ))}</div>
    </details>
  )
}

/** Ô tìm học viên và kết quả ngay dưới (veKQ) */
function TimNhanh() {
  const nav = useNavigate()
  const { role } = useSession()
  const [q, datQ] = useState(nho.q)
  const [dq] = useDebouncedValue(q, 150)
  const r = useSearch(dq)
  const co = dq.trim().length >= 2
  return (
    <>
      <div className="search"><input id="q" placeholder="Tên, mã khoá, Gmail, SĐT" value={q} autoComplete="off"
        onChange={(e) => { nho.q = e.currentTarget.value; datQ(e.currentTarget.value) }} /></div>
      <div className="kq" id="kq">
        {co && r.data && (
          <div className="list">{r.data.length ? r.data.slice(0, 6).map((h) => (
            <button key={h.id} onClick={() => nav(`/hoc-vien/${h.studentId}`)}>
              <b>{h.fb}</b><span className="meta">{h.code} · {h.goi}</span><span style={{ marginLeft: 'auto' }}><Pill tone={h.tone}>{h.status}</Pill></span>
            </button>
          )) : (
            <div className="trong">Không thấy "{dq.trim().slice(0, 40)}".
              {ROLE_TABS[role].includes('moi') && <> <button className="lk" onClick={() => nav('/ho-so-moi')}>Tạo hồ sơ mới →</button></>}</div>
          )}</div>
        )}
      </div>
    </>
  )
}

type Muc = { k: string; n: number; t?: string; do?: boolean; mau?: string; video?: boolean }

export function TasksPage() {
  const q = useTasks()
  const { isQl, setDay } = useSession()
  const meta = useMeta()
  const { co: troLy } = useTroLy()
  const ntbQ = useNtb(true)
  const [muc, datMuc] = useState(mucViec.k)
  const [mo, datMoRaw] = useState(nho.mo)
  const datMo = (id: string | null) => { nho.mo = id; datMoRaw(id) }
  useNeoDong(`${q.dataUpdatedAt}|${ntbQ.dataUpdatedAt}`)
  const d = q.data
  if (!d) return <Loading />
  const ntb = ntbQ.data || null

  const g = d.groups
  const sot = d.overdue
  const hom = [...g.kh, ...g.hoc, ...g.l1, ...g.l2, ...g.bl]
  const soGo = d.video.go.filter((r) => !r.held).length, soCap = d.video.give.filter((r) => !r.held).length
  const MUC = ([
    sot.length ? { k: 'sot', n: con(sot), do: true, t: 'Còn tồn' } : null,
    { k: 'kh', n: con(g.kh), t: 'Nhắc kích hoạt' },
    { k: 'hoc', n: con(g.hoc), mau: 'hoc', t: 'Nhắc học' },
    { k: 'l1', n: con(g.l1), mau: 'khoa', t: 'Sắp hết hạn' },
    { k: 'l2', n: con(g.l2), mau: 'khoa', t: 'Hết hạn hôm nay' },
    { k: 'bl', n: con(g.bl), mau: 'bl', t: 'Hết bảo lưu' },
    ntb ? { k: 'ntb', n: ntb.dem.ton + ntb.dem.nay, t: 'Nhắc trả bài' } : null,
    { k: 'go', n: soGo + soCap, video: true },
  ] as (Muc | null)[]).filter((m): m is Muc => !!m)
  const M = MUC.some((m) => m.k === muc) ? muc : (MUC.find((m) => m.n > 0) || MUC[0]).k
  mucViec.k = M
  const chon = (k: string) => { mucViec.k = k; datMuc(k) }
  const DEN = ['sot', 'hoc', 'l1', 'l2', 'bl', 'kh'].includes(M)
  const L = d.lights
  const p = { mo, datMo }

  return (
    <>
      <TimNhanh />
      <div className="sum" role="group" aria-label="Chọn việc">
        {MUC.map((m) => (
          <button key={m.k} type="button" className={`chip${m.do ? ' do' : ''}${m.n ? '' : ' xong'}`} data-mau={m.mau} aria-pressed={m.k === M} onClick={() => chon(m.k)}>
            {m.video ? <>Video: gỡ <b>{soGo}</b> · cấp <b>{soCap}</b></> : <>{m.t} <b>{m.n}</b></>}
          </button>
        ))}
      </div>
      {L && DEN && (
        <div className="chude" title={`Máy đọc Pancake ngày ${fmtS(L.read)}, cho việc ${fmtS(L.from)}–${fmtS(L.to)}`}>
          <span>Pancake {fmtS(L.read)} · việc {fmtS(L.from)}–{fmtS(L.to)}</span>
          {([['xanh', 'đã nhắc'], ['vang', 'cần xem lại'], ['do', 'chưa nhắc'], ['cho', 'chưa tới lúc']] as const).map(([m, t]) => <span key={m} className={`den den-${m}`}><i />{t}</span>)}
        </div>
      )}
      {DEN && isQl && <TuKhaiHop d={d} />}
      {M === 'sot' && <Nhom id="n-sot" ten="Còn tồn" sub={L ? 'Việc mấy ngày trước mà máy chưa thấy tin nhắc.' : 'Lẽ ra phải nhắc mấy ngày trước nhưng chưa ai bấm "Đã nhắc".'} ds={sot} sot {...p} />}
      {DEN && !con(sot) && !con(hom) && (
        <div className="het-viec"><b>Hôm nay hết việc.</b>{hom.length + sot.length ? ` Đã xong ${hom.length + sot.length} việc.` : ''}{' '}
          {meta?.allowDateTravel && <button className="lk" onClick={() => setDay(congNgay(d.today, 1))}>Xem việc ngày mai →</button>}
        </div>
      )}
      {M === 'kh' && <><Nhom id="n-kh" ten="Nhắc kích hoạt hôm nay" sub="Khoá chưa hẹn ngày học phải bắt đầu trong 6 tháng kể từ ngày đăng ký. Máy nhắc vào ngày đầu của tháng chứa hạn." ds={g.kh} {...p} /><DemKH d={d} /></>}
      {M === 'hoc' && <Nhom id="n-hoc" ten="Nhắc học" sub="Học viên đã hẹn ngày, bắt đầu học hôm nay." ds={g.hoc} {...p} />}
      {M === 'l1' && <><Nhom id="n-l1" ten="Nhắc lần 1 hôm nay" sub="Còn 7 ngày nữa hết hạn." ds={g.l1} {...p} /><DemHH d={d} /></>}
      {M === 'l2' && <Nhom id="n-l2" ten="Hết hạn hôm nay" sub="Nhắc lần 2 đúng ngày hết hạn." ds={g.l2} {...p} />}
      {M === 'bl' && <><Nhom id="n-bl" ten="Nhắc hết hạn bảo lưu" sub="Học viên hết bảo lưu hôm nay, mời học lại." ds={g.bl} {...p} /><HopTagBaoLuu /></>}
      {M === 'ntb' && ntb && <NhomNTB ntb={ntb} troLy={troLy} />}
      {M === 'go' && <NhomGo d={d} />}
    </>
  )
}
