// 28/11: Drive THẬT (đợt thử, chỉ Quản lý), boxDrive / chayDrive bản gốc.
// Web → tiện ích Trợ lý (nhan-ho-so.js) → máy chủ 127.0.0.1:8787 → Apps Script của thầy. Apps Script chỉ nhận Gmail trong danh sách thử,
// chỉ thêm/gỡ quyền NGƯỜI XEM. Gmail mới được cấp ở đúng các thư mục Gmail cũ đang có, cấp được rồi mới gỡ Gmail cũ.
import { useState } from 'react'
import { useSession } from '../../core/session'
import { hoi } from '../../core/tro-ly/kenh'
import { useTroLy } from '../../core/tro-ly/useTroLy'

type ThuMuc = { ten: string }
interface V { buoc: 'dau' | 'truoc' | 'xong'; dang: boolean; loi: string; truoc?: { seCap?: ThuMuc[] }; xong?: { daCap?: ThuMuc[]; daGo?: ThuMuc[]; loi?: string[] } }

export function DriveThat({ cu, moi, dong }: { cu: string; moi: string; dong: () => void }) {
  const { co } = useTroLy()
  const { user } = useSession()
  const [v, datV] = useState<V>({ buoc: 'dau', dang: false, loi: '' })
  const chay = async (thu: boolean) => {
    datV((x) => ({ ...x, dang: true, loi: '' }))
    const kq = await hoi('quyen-video', { d: { hanh: 'doiGmail', cu, moi, thu, ai: user ? `${user.name} · ${user.id}` : '' } },
      { ms: 180_000, loi: 'Chờ quá 3 phút, Drive chưa trả lời.' }) // như goiDrive bản gốc
    datV((x) => kq.loi ? { ...x, dang: false, loi: String(kq.loi) }
      : thu ? { ...x, dang: false, truoc: kq as V['truoc'], buoc: 'truoc' } : { ...x, dang: false, xong: kq as V['xong'], buoc: 'xong' })
  }
  const ds = (x?: ThuMuc[]) => (x || []).map((t, i) => <li key={i}>{t.ten}</li>)
  let than = null
  if (v.buoc === 'dau') than = <><p className="meta" style={{ margin: '6px 0' }}>Bấm Xem trước để biết Gmail cũ đang có quyền xem ở những thư mục nào. Chưa đổi gì.</p>
    <button className="btn" disabled={v.dang} onClick={() => chay(true)}>{v.dang ? 'Đang đọc Drive… (tới 1 phút)' : 'Xem trước'}</button></>
  else if (v.buoc === 'truoc') {
    const n = (v.truoc?.seCap || []).length
    than = n ? <><p style={{ margin: '6px 0' }}>Gmail cũ đang xem được <b>{n} thư mục</b>. Bấm chạy thật thì cấp Gmail mới vào đúng các thư mục này (Google gửi email cho học viên), xong mới gỡ Gmail cũ:</p>
      <ul className="gc">{ds(v.truoc?.seCap)}</ul><button className="btn" disabled={v.dang} onClick={() => chay(false)}>{v.dang ? 'Đang chạy trên Drive…' : 'Chạy thật trên Drive'}</button></>
      : <p className="meta" style={{ margin: '6px 0' }}>Gmail cũ không có quyền xem ở thư mục khoá học nào. Không có gì để đổi.</p>
  } else {
    const x = v.xong || {}
    than = <><p style={{ margin: '6px 0' }}>Đã xong: cấp <b>{(x.daCap || []).length}</b> thư mục cho Gmail mới, gỡ <b>{(x.daGo || []).length}</b> thư mục của Gmail cũ.</p>
      {(x.loi || []).length > 0 && <div className="canh">{(x.loi || []).map((t, i) => <div key={i}>{t}</div>)}</div>}</>
  }
  return (
    <div className="soan" style={{ margin: '12px 0' }}>
      <b>Drive thật</b> <span className="meta">· đợt thử, chỉ Gmail trong danh sách thử · {cu} → {moi}</span>
      {!co ? <p className="meta">Cần tiện ích Trợ lý bản 0.3.6 trở lên đang bật trong Chrome này.</p> : <>
        {than}
        {v.loi && <div className="err" style={{ marginTop: 6 }}>{v.loi}</div>}{' '}
        <button className="btn phu" onClick={dong}>Đóng</button>
      </>}
    </div>
  )
}
