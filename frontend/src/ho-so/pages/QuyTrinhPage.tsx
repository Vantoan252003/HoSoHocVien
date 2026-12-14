// Tab QUY TRÌNH, chép theo renderQT của bản gốc (02/12/2026): một ngày làm việc của CSKH, viết như hướng dẫn sử dụng.
// Số bên phải là số việc THẬT hôm nay (chỉ vai CSKH), bấm Mở là sang đúng ngăn đó ở Việc hôm nay.
// Sửa quy trình thì sửa ở đây, cùng lúc với tính năng. Quản lý thấy tab này với tên "Quy trình CSKH" (không có số).
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useNtb, useTasks } from '../api'
import type { Task } from '../types'
import { useSession } from '../../core/session'
import { chonMucViec } from '../mucViec'

const K = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>
type Dem = Record<'sot' | 'l2' | 'l1' | 'bl' | 'hoc' | 'kh' | 'ntb', number | null>

/** qtDem: số việc còn lại hôm nay của từng ngăn (chỉ vai CSKH) */
function useDem(cskh: boolean): Dem | null {
  const t = useTasks().data
  const ntb = useNtb(cskh).data
  if (!cskh || !t) return null
  const con = (a: Task[]) => a.filter((v) => !v.done).length
  const g = t.groups
  return { sot: con(t.overdue), l2: con(g.l2), l1: con(g.l1), bl: con(g.bl), hoc: con(g.hoc), kh: con(g.kh), ntb: ntb ? ntb.dem.nay + ntb.dem.ton : null }
}

export function QuyTrinhPage() {
  const { role } = useSession()
  const nav = useNavigate()
  const D = useDem(role === 'cskh')
  const ben = (k: keyof Dem) => !D || D[k] == null ? null : (
    <span className={`ben${D[k] ? '' : ' het'}`}>còn <b>{D[k]}</b><button className="lk" onClick={() => { chonMucViec(k); nav('/viec') }}>Mở</button></span>
  )
  const buoc = (ds: [ReactNode, ReactNode, (keyof Dem)?][]) => (
    <div className="qt-b">{ds.map(([t, vs, k], i) => (
      <div className="qt-d" key={i}><span className="qt-so">{i + 1}</span><span><b>{t}</b>{vs ? <span className="vs">{vs}</span> : null}</span>{k ? ben(k) : <span />}</div>
    ))}</div>
  )
  const neu = (ds: [ReactNode, ReactNode][], tay?: boolean) => (
    <div className="qt-b">{ds.map(([a, b], i) => <div className={`qt-d qt-neu${tay ? ' tay' : ''}`} key={i}><span>{a}</span><span>{b}</span></div>)}</div>
  )

  return (
    <div className="qt">
      <h1>Một ngày làm việc của CSKH</h1>
      <p className="dan">Cả ngày làm trong Pancake, theo khung Trợ lý. Không mở sheet, không ghi sổ. Trang này để đọc lại khi quên một bước.</p>

      <section className="qt-k"><h2>Mở ca <small>khoảng 1 phút</small></h2>{buoc([
        ['Mở trang web này và đăng nhập, rồi cứ để đó.', 'Trợ lý lấy danh sách việc hôm nay từ trang này. Đóng trang thì danh sách trên Pancake đứng yên, không cập nhật.'],
        ['Mở Pancake page lớn, đăng nhập Trợ lý bằng mã 6 số của mình.', 'Mọi việc trong ca được ghi theo tên của mã này, nên đừng dùng chung mã.'],
        [<>Trong khung Trợ lý, mở <K>Việc hôm nay</K>.</>, 'Mỗi ngăn ghi “còn 3/10”: 10 người có việc, còn 3 người chưa làm.'],
      ])}</section>

      <section className="qt-k"><h2>Làm lần lượt 7 ngăn <small>việc gấp đứng trước</small></h2>{buoc([
        ['Còn tồn', 'Việc của mấy ngày trước chưa xong. Làm đầu tiên, vì những học viên này đã bị trễ.', 'sot'],
        ['Hết hạn hôm nay', <>Khoá kết thúc đúng hôm nay. Gửi câu nhắc lần 2, rồi dán ảnh phiếu đánh giá: bấm <K>Chép ảnh</K>, vào ô soạn nhấn Ctrl+V. Không có phiếu thì chỉ gửi câu nhắc.</>, 'l2'],
        ['Sắp hết hạn', 'Còn 7 ngày nữa hết khoá. Gửi câu nhắc lần 1 để học viên kịp gia hạn.', 'l1'],
        ['Hết bảo lưu', 'Đợt bảo lưu kết thúc hôm nay. Gửi câu /hhbl, ngày đã điền sẵn. Gỡ tag Bảo lưu trên Pancake.', 'bl'],
        ['Nhắc học', 'Học viên hẹn bắt đầu học hôm nay. Nhắn mời vào bài đầu tiên.', 'hoc'],
        ['Nhắc kích hoạt', 'Đã mua khoá nhưng chưa hẹn ngày học, sắp hết hạn 6 tháng. Nhắc học viên chọn ngày bắt đầu.', 'kh'],
        ['Nhắc trả bài', 'Học viên đang học mà im lặng đủ 5 ngày. Làm nhóm Hôm nay trước, tới Tồn, rồi mỗi ngày gỡ thêm một ngày trong nhóm Dồn từ đợt nghỉ.', 'ntb'],
      ])}</section>

      <section className="qt-k"><h2>Với mỗi học viên <small>lặp lại cho từng người trong ngăn</small></h2>{buoc([
        [<>Bấm <K>Làm</K> ở đầu ngăn.</>, 'Trợ lý mở đúng hội thoại và điền sẵn câu vào ô soạn. Lúc này chưa có gì được gửi.'],
        ['Đọc vài tin gần nhất trước khi gửi.', 'Học viên vừa nhắn, báo bận, báo ốm hay nhà có việc buồn thì đừng gửi câu mẫu: sửa lại câu, hoặc để lại người này.'],
        ['Kiểm xưng hô và ngày trong câu, rồi tự bấm Gửi trên Pancake.', 'Máy không bao giờ gửi thay. Ai bấm gửi thì người đó chịu trách nhiệm về câu ấy.'],
        ['Gửi xong không cần đánh dấu gì.', 'Máy thấy tin, ghi “Đã hoàn thành” và mở người kế tiếp.'],
        [<>Cần nghỉ giữa chừng thì bấm <K>Dừng</K>.</>, <>Khi quay lại bấm <K>Làm tiếp</K>, máy mở đúng người đang dở. Ô soạn còn chữ chưa gửi thì xoá đi trước khi rời hội thoại.</>],
      ])}</section>

      <section className="qt-k"><h2>Gặp trường hợp này thì làm vậy</h2>{neu([
        ['Hôm nay chưa nên nhắc người này', <>Bấm <K>Để lại người này</K> (ở Nhắc trả bài là <K>Bỏ qua người này</K>) và ghi lý do một dòng. Mai người đó nằm ở Còn tồn, không bị quên.</>],
        ['Học viên xin nghỉ một thời gian', <>Ở Nhắc trả bài, bấm <K>Tạm ngưng tới ngày…</K>. Tới ngày đó máy tự đưa học viên trở lại danh sách.</>],
        ['Học viên xin bảo lưu mà giáo viên chưa làm', <>Mở tab Bảo lưu, tìm học viên, nhập ngày rồi bấm <K>Chốt &amp; chép tin gửi học viên</K>. Mỗi đợt tối thiểu 7 ngày; tổng quá 90 ngày thì chờ quản lý duyệt.</>],
        ['Không nên nhắc trả bài người này nữa', <>Bấm <K>Ngưng nhắc</K> và ghi lý do. Quản lý đọc được lý do này, nên ghi cho người khác hiểu.</>],
        ['Nhắc trả bài dùng câu nào', <>Theo thứ tự <K>/new</K> → câu 1 → <K>/group</K> → câu 2 → câu 3… Học viên đã gửi bài mà chưa nhận /group thì câu kế là /group. Máy điền sẵn đúng câu và ghi lý do ngay cạnh.</>],
        ['Người có nhãn Câu riêng', <>Đã nhắc 5 lần mà chưa đáp, câu mẫu không còn tác dụng. Bấm <K>Máy soạn</K>, chờ khoảng 10 giây, đọc kỹ và sửa cho đúng người rồi mới gửi.</>],
        ['Facebook báo không gửi được', <>Trợ lý hiện <K>Liên hệ qua Gmail</K>. Bấm <K>Xác nhận</K>, đọc lại thư, rồi <K>Gửi</K>. Người đó rời danh sách nhắc cho tới khi liên lạc lại được.</>],
        ['Trợ lý báo ghi chú chưa có mã khoá', <>Bấm <K>Điền mã vào ghi chú</K> rồi nhấn Enter. Thiếu mã thì lần sau không ai tìm ra người này trên Pancake.</>],
        ['Một người có hai việc cùng ngày', <>Trợ lý ghi “Người này còn việc khác”. Bấm <K>Làm luôn</K> để xử lý ngay trong hội thoại đang mở.</>],
        ['Ngày bảo lưu trong hồ sơ bị sai', 'Trên trang web này, ngăn Hết bảo lưu, mở Soạn tin rồi bấm “Ngày bảo lưu sai? Sửa” và ghi lý do.'],
        ['Đã nhắc bằng cách khác (gọi điện, Zalo)', <>Trên trang web này bấm <K>Đánh dấu hoàn thành</K>. Chỉ dùng khi thật sự đã nhắc: quản lý thấy những việc đánh dấu mà máy không tìm ra tin.</>],
      ])}</section>

      <section className="qt-k"><h2>Máy đã làm thay <small>không cần làm tay nữa</small></h2>{neu([
        ['Ghi “đã nhắc” vào sheet', 'Bỏ hẳn. Máy đọc Pancake và tự ghi ai đã được nhắc, ngày nào, ai gửi.'],
        ['Ghi Đã gia hạn / Không gia hạn', 'Máy tự xác nhận từ hồ sơ mới và tin trên Pancake.'],
        ['Viết phiếu đánh giá cuối khoá', 'Máy viết xong từ hôm trước ngày hết hạn. CSKH chỉ dán ảnh phiếu khi nhắc lần 2. Người trả bài quá thưa thì không có phiếu, máy chọn sẵn câu nhắc không kèm phiếu.'],
        ['Lọc người cần nhắc trả bài', 'Máy lọc trong số học viên đang học, đúng người im lặng đủ 5 ngày.'],
        ['Gỡ và cấp quyền xem video', 'Máy gỡ khi học viên bắt đầu bảo lưu hoặc hết hạn khoá, và cấp lại khi hết bảo lưu hoặc vào khoá mới. Ngăn Video ở Việc hôm nay cho biết hôm nay máy gỡ và cấp cho ai.'],
      ], true)}</section>

      <section className="qt-k"><h2>Hết ca</h2>{buoc([
        ['Nhìn lại các ngăn: ngăn nào về 0 là xong.', ''],
        ['Ngăn còn số thì không cần ghi lại.', 'Những người đó tự sang Còn tồn ngày mai; riêng Nhắc trả bài thì sang nhóm Tồn.'],
        ['Không cần viết báo cáo.', 'Quản lý xem được mỗi ngày bao nhiêu việc tới hạn, bao nhiêu đã làm và ai làm.'],
      ])}</section>
    </div>
  )
}
