// Tab HƯỚNG DẪN cho giáo viên, chép theo renderHD của bản gốc (02/12/2026). KHÁC tab Quy trình:
// quy trình cả ca của GV chỉ nằm ở web Đăng ký ca. Ở đây chỉ trả lời "ở trang này bấm gì để xong việc", đúng ba việc GV làm tại đây:
// ghi bảo lưu, xem đề xuất bảo lưu, tra hồ sơ. Tên nút ghi đúng như nút thật: đổi form bảo lưu, danh sách đề xuất
// hay trang học viên thì sửa ở đây cùng lúc.
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMeta, useSuggestions } from '../api'
import { useSession } from '../../core/session'
import { TABS, type TabKey } from '../tabs'

const K = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>

export function HuongDanPage() {
  const nav = useNavigate()
  const { user } = useSession()
  const dx = useSuggestions().data
  const goiLuat = useMeta()?.packages || []
  /** 15/12: gói có / không có bảo lưu đọc từ luật gói (DH, TH mới), không viết cứng */
  const goiBL = (co: boolean) => goiLuat.filter((g) => g.res === co).map((g) => g.code).join(', ')
  const mo = (tab: TabKey, them?: ReactNode) => <span className="ben">{them}<button className="lk" onClick={() => nav(TABS[tab].path)}>Mở</button></span>
  const buoc = (ds: [ReactNode, ReactNode][]) => (
    <div className="qt-b">{ds.map(([t, vs], i) => <div className="qt-d" key={i}><span className="qt-so">{i + 1}</span><span><b>{t}</b>{vs ? <span className="vs">{vs}</span> : null}</span><span /></div>)}</div>
  )
  const neu = (ds: [ReactNode, ReactNode][]) => (
    <div className="qt-b">{ds.map(([a, b], i) => <div className="qt-d qt-neu" key={i}><span>{a}</span><span>{b}</span></div>)}</div>
  )
  const khoi = (ten: string, ben: ReactNode, than: ReactNode, dan?: string) => (
    <section className="qt-k"><h2>{ten}<span style={{ marginLeft: 'auto' }}>{ben}</span></h2>{dan && <p className="dan" style={{ margin: '-2px 0 8px', fontSize: 13 }}>{dan}</p>}{than}</section>
  )
  const so = dx ? <>cần xem <b>{dx.xin.length + dx.lon.length}</b></> : null

  return (
    <div className="qt">
      <h1>Hướng dẫn cho giáo viên</h1>
      <p className="dan">Ở trang này giáo viên làm ba việc: ghi bảo lưu, xem đề xuất bảo lưu và tra hồ sơ học viên.</p>

      {khoi('1. Ghi bảo lưu', mo('bl'), buoc([
        ['Chọn học viên.', <>Nhanh nhất là bấm <K>Bảo lưu bên Hồ sơ học viên →</K> trên Trợ lý: trang mở đúng người. Hoặc tìm ở tab Bảo lưu bằng mã khoá, tên Facebook, Gmail.</>],
        ['Nhập Từ ngày và Số ngày, mỗi đợt tối thiểu 7 ngày.', 'Máy tự tính Đến ngày và ngày kết thúc khoá mới. Xem dòng “đã dùng …/90” trước khi chốt.'],
        [<>Bấm <K>Chốt &amp; chép tin gửi học viên</K>.</>, 'Câu báo ngày nghỉ và ngày học lại đã được chép sẵn. Sang Pancake dán vào, đọc lại rồi gửi.'],
        ['Gắn tag Bảo lưu cho hội thoại trên Pancake.', 'CSKH và người ca sau nhìn tag là biết học viên đang nghỉ. Đợt hết, bị huỷ hoặc kết thúc sớm thì gỡ tag.'],
      ]))}

      {khoi('Khi máy không cho chốt', '', neu([
        [`Gói ${goiBL(false)}`, `Các gói này không có bảo lưu. Chỉ gói ${goiBL(true)} được.`],
        ['Học viên đã hẹn ngày học nhưng chưa bắt đầu', <>Không cần bảo lưu. Mở trang học viên, bấm <K>Sửa hồ sơ</K> và dời ngày bắt đầu.</>],
        ['Tổng số ngày vượt 90', <>Ghi lý do rồi bấm <K>Gửi quản lý duyệt</K>. Đợt này chỉ có hiệu lực khi quản lý đã duyệt.</>],
        ['Trùng ngày với đợt cũ, hoặc khoá đã hết hạn', 'Máy ghi lý do ngay dưới ô ngày. Kiểm lại ngày với học viên.'],
        ['Đã chốt rồi mới thấy sai ngày', <>Mở trang học viên, bấm <K>Sửa</K> cạnh đợt đó và ghi lý do. Mọi lần sửa đều được lưu lại.</>],
      ]))}

      {khoi('2. Xem đề xuất bảo lưu', mo('bl', so), neu([
        ['Đang bảo lưu mà đã gửi bài', <>Chưa đủ 7 ngày bảo lưu: hỏi học viên có huỷ kỳ không, đồng ý thì bấm <K>Huỷ kỳ</K>. Đủ 7 ngày: đề nghị kết thúc hôm nay, đồng ý thì bấm <K>Kết thúc hôm nay</K>. Học viên muốn giữ thì bấm <K>Giữ kỳ</K>.</>],
        ['Xin bảo lưu', <>Học viên đã nhắn xin nghỉ hoặc tạm dừng. Hỏi rõ ngày, rồi bấm <K>Bảo lưu</K>.</>],
        ['Chuyện lớn', 'Tai nạn, nhập viện, tang, thiên tai. Hỏi thăm trước. Học viên cần nghỉ thì mới bảo lưu.'],
        ['Có thể cần', 'Bận, đi xa, đàn hỏng. Chỉ để biết. Học viên chưa xin thì không tự bảo lưu.'],
        ['GV đã báo bảo lưu trên Pancake', <>Học viên đã được báo ngày nghỉ nhưng hồ sơ chưa có đợt này. Bấm <K>Bảo lưu</K> để ghi vào.</>],
      ]), 'Ở tab Bảo lưu, máy gom những học viên vừa nhắn chuyện nghỉ học. Máy chỉ đoán theo tin nhắn: đọc lại hội thoại rồi mới quyết định.')}

      {khoi('3. Tra hồ sơ học viên', mo('hv'), buoc([
        ['Tìm bằng mã khoá, tên Facebook, Gmail hoặc số điện thoại.', ''],
        ['Đầu trang là trạng thái và ngày kết thúc khoá.', 'Ngày này đã tính cả bảo lưu và ngày cộng thêm.'],
        ['Tiến độ học cho biết học viên đang ở bài nào. Dòng thời gian ghi mọi thay đổi của hồ sơ.', 'Cần biết ai đã sửa gì, ngày nào thì xem Dòng thời gian.'],
        [<>Học viên cần thêm ngày học: bấm <K>+ Cộng ngày học</K>.</>, 'Đây là đề nghị gửi quản lý. Ngày cộng chỉ được tính sau khi quản lý duyệt.'],
        ['Tìm không thấy hồ sơ của học viên đang học: báo Sales.', 'Sales tạo hồ sơ và gửi tài liệu ngay lúc chốt. Tab Hồ sơ mới / Gia hạn của giáo viên chỉ để phòng khi thật cần.'],
      ]))}

      <p className="dan" style={{ marginTop: 22 }}>Thứ tự công việc của cả một ca nằm ở {user?.shiftRole ? <Link className="lk" to="/dang-ky-ca">Đăng ký ca</Link> : 'web Đăng ký ca'}, tab Quy trình.</p>
    </div>
  )
}
