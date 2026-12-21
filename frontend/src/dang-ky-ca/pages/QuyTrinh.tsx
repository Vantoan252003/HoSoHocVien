// GV + Quản lý · Quy trình: chép theo renderQT bản gốc (thầy thêm 02/12/2026, bản VIBECODE sửa tới 12/12).
// Mọi quy trình của GV nằm ở đây, chia tab con: Sửa bài · Tình huống · Bảo lưu & hồ sơ · Đăng ký ca · (Quản lý, chỉ quản lý thấy).
// Tên nút ghi đúng như nút thật trên Trợ lý và trên web: đổi tính năng thì sửa ở đây cùng lúc. Nút "Mở" (chỉ GV) nhảy sang đúng tab.
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from '../../core/session'
import { useLuat, useTuan } from '../api'
import { moTuQuyTrinh } from '../goc/may.js'
import { LuatDangAp } from './LuatDangAp'
import { useTuanDangXem } from '../tuan'
import { DemNguoc, Pill } from './bits'

/** [việc, giải thích, tab để mở] */
type Buoc = [ReactNode, ReactNode?, string?]
type Neu = [ReactNode, ReactNode]

let qtNho = 'sb' // tab con đang mở (qtTab bản gốc): giữ khi sang tab khác rồi quay lại

const K = ({ children }: { children: ReactNode }) => <kbd>{children}</kbd>
/** "Lần 1–3" / "Lần 4" (số theo luật đang áp, Quản lý sửa được) */
const lan = (a: number, b: number) => (a === b ? `Lần ${a}` : `Lần ${a}–${b}`)

const khoi = (ten: string, nho: string, than: ReactNode) => (
  <section className="qt-k"><h2>{ten}{nho ? <>{' '}<small>{nho}</small></> : null}</h2>{than}</section>
)
const neu = (ds: Neu[], tay?: boolean) => (
  <div className="qt-b">{ds.map(([a, b], i) => <div key={i} className={'qt-d qt-neu' + (tay ? ' tay' : '')}><span>{a}</span><span>{b}</span></div>)}</div>
)

export function QuyTrinh() {
  const { user } = useSession()
  const laGv = user?.shiftRole !== 'ql'
  const { tuan } = useTuanDangXem()
  const q = useTuan(tuan).data
  const L = useLuat().data?.luat // BÍ THƯ 20/12: số luật theo bản Quản lý đang áp, không ghi cứng
  const moTa = useLuat().data?.moTa
  const [qt, datQt] = useState(qtNho)
  const TAB: [string, string][] = [['sb', 'Sửa bài'], ['th', 'Tình huống'], ['hs', 'Bảo lưu & hồ sơ'], ['ca', 'Đăng ký ca'], ...(laGv ? [] : [['ql', 'Quản lý'] as [string, string]])]
  const qtTab = TAB.some((t) => t[0] === qt) ? qt : 'sb'
  const chon = (k: string) => { qtNho = k; datQt(k); scrollTo(0, 0) }

  const M = (tab: string, chu?: string) => laGv ? <button className="mo" data-qtmo={tab} onClick={() => { moTuQuyTrinh(tab); scrollTo(0, 0) }}>{chu || 'Mở'}</button> : <span />
  const buoc = (ds: Buoc[]) => (
    <div className="qt-b">{ds.map(([t, vs, tab], i) => (
      <div key={i} className="qt-d"><span className="qt-so">{i + 1}</span><span><b>{t}</b>{vs ? <span className="vs">{vs}</span> : null}</span>{tab ? M(tab) : <span />}</div>
    ))}</div>
  )
  // Link sang Hồ sơ học viên cùng web (bản gốc: file ho-so-hoc-vien-thu.html). Người không có vai ở Hồ sơ thì không hiện, như thanh trên.
  const hs = (t: string) => user?.role ? <Link className="mo" to="/">{t}</Link> : null

  const P: Record<string, () => ReactNode> = {
    // ---------- Sửa bài ----------
    sb: () => <>
      <p className="dan">Sửa bài trên Pancake, có khung Trợ lý bên phải. Máy lo phần đọc lại lịch sử và viết câu chữ. GV lo phần xem clip, chẩn đoán và quyết định.</p>
      {khoi('Vào ca', 'khoảng 1 phút', buoc([
        [<>Xem giờ trực và giờ check trình độ của mình ở <K>Lịch làm</K> → <K>Của tôi</K>.</>, 'Hôm nay và Ngày mai được đánh dấu sẵn.', 'lich'],
        ['Mở Pancake page lớn, đăng nhập khung Trợ lý bằng mã 6 số.', 'Cùng mã với trang này. Mọi việc trong ca ghi theo tên của mã này, nên đừng dùng chung mã.'],
        ['Lọc hội thoại có tag HỌC VIÊN và làm từ dưới lên.', 'Tin cũ nhất nằm dưới cùng. Làm từ dưới lên thì không học viên nào bị chờ lâu vì tin mới chen lên trước.'],
        ['Mở một hội thoại mà chưa xử lý xong thì đánh dấu lại Chưa đọc.', 'Không đánh dấu thì hội thoại trôi xuống, người ca sau tưởng đã có người trả lời.'],
      ]))}
      {khoi('Với mỗi học viên: đọc Bối cảnh trước', 'thay cho việc kéo ngược lịch sử chat', buoc([
        ['Bấm vào hội thoại và chờ Trợ lý đọc lịch sử.', 'Lần đầu mất 10–20 giây, học viên chat rất dài thì lâu hơn. Các lần sau mở là có ngay.'],
        ['Nhìn dòng trạng thái ở đầu khung.', <>“Đã xem toàn bộ … tin” là máy đã đọc đủ. Chữ màu cam “Chưa xem tin trước …” là máy chưa đọc hết: đừng coi như học viên không có chuyện gì, bấm <K>↻</K> để đọc lại.</>],
        ['Đọc khối CẦN LƯU Ý trước tiên.', 'Tang, bệnh, sự cố dịch vụ, bảo lưu, tin vui lớn. Có mục này thì câu mở đầu phải khác ngày thường.'],
        ['Xem ĐANG TẬP, LẦN TRƯỚC và LỖI CŨ.', 'Biết học viên đang ở bài nào, lần trước được giao gì, lỗi nào chưa hết. Bấm vào từng khối để xem đúng câu gốc trong chat.'],
        [<>Xem dòng “Cần làm” và ô <K>Phiên này</K>.</>, 'Trợ lý đoán đây là sửa bài, tâm sự, giải đáp hay việc khác. Máy đoán sai thì đổi lại ở ô Phiên này.'],
        [<>Còn thắc mắc về học viên thì gõ vào ô <K>Hỏi</K>.</>, 'Ví dụ “Đã bảo lưu mấy lần?”. Máy trả lời kèm các tin gốc để kiểm lại.'],
      ]))}
      {khoi('Sửa bài: tab Soạn trả lời', 'GV chẩn đoán, máy viết thành lời', buoc([
        ['Xem clip và tự chẩn đoán.', 'Việc này máy không làm thay. Chọn tối đa 3 lỗi trọng tâm, đừng liệt kê hết mọi lỗi nhỏ.'],
        [<>Chọn ở ô <K>Bài này</K>: Chưa đạt, Đạt còn lưu ý, hoặc Qua bài.</>, 'Chưa đạt là sửa rồi trả lại. Đạt còn lưu ý là cho qua, mang lỗi nhỏ sang bài mới. Qua bài là đạt hẳn, không cần tìm lỗi cho có.'],
        ['Với từng lỗi cũ, bấm Vẫn còn hoặc Đã hết.', 'Học viên biết thầy có theo dõi lỗi cũ của mình, không phải mỗi lần sửa một kiểu.'],
        ['Điền Khen, Lỗi mới, Cần tập bằng vài chữ.', 'Ghi ý là đủ, không cần viết thành câu. Máy chỉ dùng đúng điều đã ghi, không tự thêm lỗi hay bài tập.'],
        [<>Chọn ngày ở ô <K>Hẹn</K>.</>, 'Năm ô là năm ngày tới. Hẹn ngày cụ thể để học viên có mốc trả bài.'],
        [<>Bấm <K>Viết câu trả lời</K>.</>, 'Máy viết thành các bong bóng chat theo giọng thầy Minh. Chưa ưng chỗ nào thì sửa thẳng trong bong bóng đó.'],
        [<>Đọc dòng “Kiểm hình thức” bên dưới, rồi bấm <K>Chèn tất cả vào ô chat</K>.</>, 'Máy soát xưng hô, ngày hẹn, không bịa số liệu, không hứa vượt quyền. Máy chưa soát được cảm xúc và độ rõ của lỗi, cách tập: phần đó bạn tự rà.'],
        ['Đọc lại lần cuối trong ô chat và tự bấm Gửi trên Pancake.', 'Máy không bao giờ gửi thay. Ai bấm gửi thì người đó chịu trách nhiệm về câu trả lời.'],
      ]))}
      {khoi('Máy đã làm thay', 'không cần làm tay nữa', neu([
        ['Kéo ngược chat để nhớ lại học viên', 'Thẻ Bối cảnh tóm sẵn, ý nào cũng bấm ra được câu gốc.'],
        ['Nghĩ câu chữ cho từng bong bóng', 'Máy viết từ chẩn đoán của GV. GV sửa và duyệt.'],
        ['Tra bài nằm ở Grade, chương, trang nào', 'Máy tra từ danh mục giáo trình và ghi ngay ở khối ĐANG TẬP.'],
        ['Chụp report cuối ca để tính WU', <>Bỏ hẳn. Việc đã làm được ghi nhận thẳng từ Pancake vào sổ cái. Muốn đối chiếu thì xem sổ cái ở tab <K>Kết quả</K>.</>],
      ], true))}
      {khoi('Vẫn là việc của GV', '', neu([
        ['Xem clip, chẩn đoán, quyết định cho qua hay sửa lại', 'Máy chỉ giúp nói cho rõ. Học viên đã đủ để đi tiếp hay chưa là quyết định của người xem clip.'],
        ['Bấm Gửi', 'Mọi tin gửi học viên đều do người bấm.'],
      ], true))}
    </>,

    // ---------- Tình huống ----------
    th: () => <>
      <p className="dan">Những việc hay gặp trong ca ngoài sửa bài thường ngày. Tìm dòng giống tình huống đang gặp rồi làm theo.</p>
      {khoi('Gặp trường hợp này thì làm vậy', '', neu([
        ['Học viên nhắn thêm khi đang soạn', <>Trợ lý báo “vừa nhắn thêm … tin” và chưa viết. Bấm <K>Cập nhật rồi viết</K> để câu trả lời không thiếu ý.</>],
        ['Phiên chỉ có tâm sự hoặc hỏi đáp, không có bài', 'Máy chỉ viết giúp phiên có sửa bài. Việc khác GV tự viết, dựa vào Bối cảnh và CẦN LƯU Ý. Học viên đang có chuyện buồn thì hỏi thăm trước, đừng ép trả bài.'],
        ['Trợ lý hiện “CÂN NHẮC BÁO CASE KHÓ”', 'Lỗi đã lặp nhiều lần mà chưa hết. Đưa lên nhóm báo case khó và làm theo hướng quản lý chỉ.'],
        ['Học viên đang bệnh, đi xa, bận dài ngày', <>Cuối tab Bối cảnh có mục NHẮC TRẢ BÀI: bấm <K>Tạm ngưng tới ngày…</K> hoặc <K>Ngưng nhắc</K> và ghi lý do, để CSKH không nhắc nhầm người đang có chuyện.</>],
        ['Học viên xin bảo lưu', 'Xem tab Bảo lưu & hồ sơ ở trên.'],
        ['Học viên mới hỏi tài liệu, hoặc chưa nhận được tài liệu', 'Việc của Sales. Chuyển cho Sales kèm tên học viên, rồi báo học viên là sẽ có người hỗ trợ ngay.'],
        ['Trợ lý báo ghi chú chưa có mã khoá', <>Bấm <K>Điền mã vào ghi chú</K> rồi nhấn Enter. Thiếu mã thì lần sau không ai tìm ra học viên này trên Pancake.</>],
        ['Học viên xin hoàn tiền, giảm học phí, quyền lợi riêng', 'Không tự hứa. Ghi nhận, báo quản lý, và nói với học viên là thầy sẽ phản hồi sau.'],
        ['Tới giờ check trình độ', 'Xem video đầu vào, ghi nhận xét vào Ghi chú Pancake để bàn giao Sales. Không tự gửi nhận xét cho khách.'],
      ]))}
    </>,

    // ---------- Bảo lưu & hồ sơ ---------- (cách bấm từng bước nằm ở tab Hướng dẫn của web Hồ sơ; ở đây chỉ nói KHI NÀO sang đó)
    hs: () => <>
      <p className="dan">Bảo lưu và hồ sơ làm trên web Hồ sơ học viên, đăng nhập bằng cùng mã 6 số. Cách bấm từng bước nằm ở tab Hướng dẫn bên đó. {hs('Mở Hồ sơ học viên →')}</p>
      {khoi('Khi nào sang web Hồ sơ', '', neu([
        ['Học viên xin bảo lưu', <>Trên Trợ lý bấm <K>Bảo lưu bên Hồ sơ học viên →</K>. Ghi xong thì gắn tag Bảo lưu và nhắn học viên ngày nghỉ, ngày học lại. Chưa nhắn xác nhận thì chưa xong việc bảo lưu.</>],
        ['Đầu mỗi ca', 'Mở tab Bảo lưu, xem “Đề xuất từ Pancake” để không sót học viên vừa xin nghỉ.'],
        ['Học viên đang bảo lưu mà gửi bài', 'Xem mục “Đang bảo lưu mà đã gửi bài” ở tab Bảo lưu. Chưa đủ 7 ngày bảo lưu thì hỏi huỷ đợt, đủ 7 ngày thì đề nghị kết thúc hôm nay.'],
        ['Cần biết hạn khoá, số ngày bảo lưu đã dùng, tiến độ bài', 'Mở tab Học viên, tìm bằng mã khoá, tên Facebook, Gmail hoặc số điện thoại.'],
        ['Học viên đang học mà chưa có hồ sơ', 'Báo Sales. Sales tạo hồ sơ ngay lúc chốt.'],
      ]))}
      {khoi('Máy đã làm thay', '', neu([
        ['Nhập bảo lưu vào sheet', 'Một nút từ Trợ lý sang web Hồ sơ, thông tin điền sẵn.'],
        ['Tìm học viên nào vừa xin nghỉ', 'Máy đọc Pancake và đưa vào danh sách Đề xuất.'],
        ['Tìm học viên đang bảo lưu mà gửi bài', 'Máy so ngày gửi bài với đợt bảo lưu, ghi sẵn nên hỏi gì.'],
      ], true))}
      {khoi('Nay là việc của Sales', '', neu([
        ['Gửi tài liệu và tạo hồ sơ cho học viên mới, học viên gia hạn', 'Sales làm ngay lúc chốt. Giáo viên vẫn giữ quyền tạo hồ sơ trên web Hồ sơ, chỉ để phòng khi thật cần.'],
      ], true))}
    </>,

    // ---------- Đăng ký ca ----------
    ca: () => {
      if (!L || !moTa) return <p className="muted">Đang tải…</p>
      const td = L.tuDuyet, tong = L.toiDa
      let nay: ReactNode = null
      if (laGv && q?.toi) {
        const me = q.toi, khoa = q.khoa
        nay = <div className="qt-nay"><b>Lịch tuần này</b><Pill t={khoa ? 'chot' : me.tt} /><span className="num">{me.sel.length} giờ</span><span className="muted">{khoa ? 'Đã chốt. Cần đổi thì xin đổi giờ.' : me.tt === 'gui' ? 'Đã gửi. Còn điều chỉnh được tới khi quản lý chốt.' : <>Chưa gửi. Hạn gửi {q.hanTxt} · <DemNguoc han={Date.parse(q.han)} /></>}</span>{M('dk', 'Mở Đăng ký')}</div>
      }
      return <>
        <p className="dan">Mỗi tuần đăng ký một lần. Lịch và kết quả xem ngay trên trang này, không cần mở sheet.</p>
        {nay}
        <LuatDangAp />
        {khoi('Mỗi tuần: đăng ký lịch', `trước ${L.hanGio}:00 Chủ Nhật`, buoc([
          [<>Mở <K>Đăng ký</K>, chọn những giờ mình làm được.</>, <>Giữ chuột kéo để chọn nhiều giờ một lượt; bấm vào số giờ ở đầu ca để chọn cả ca. Tuần giống tuần trước thì bấm <K>Chép lịch tuần trước</K> rồi sửa.</>, 'dk'],
          ['Ưu tiên những ô có chấm đỏ.', `Chấm đỏ là giờ chưa có ai trực. ${moTa.can}`],
          ['Nhìn ô “Tuần này” bên phải trước khi gửi.', 'Máy tự tính hệ số: Ca Chiều x1.5 mọi ngày, sau mốc 30 giờ mỗi giờ cộng thêm 0.5. Không cần gõ hệ số.'],
          [<>Bấm <K>Gửi đăng ký</K>.</>, <><K>Lưu nháp</K> chưa tính là đã gửi. Gửi sau hạn vẫn được, nhưng nhật ký ghi là gửi trễ.</>],
          ['Gửi rồi vẫn sửa được, cho tới khi quản lý chốt.', <>Bấm <K>Điều chỉnh lịch đăng ký</K>, sửa xong bấm <K>Gửi lại</K>. Chưa gửi lại thì quản lý vẫn thấy lịch cũ.</>],
        ]))}
        {khoi('Sau khi quản lý chốt lịch', '', buoc([
          [<>Cần đổi giờ: mở <K>Đăng ký</K>, bấm <K>Xin đổi giờ</K>.</>, <>Chọn lại trên lưới, ghi lý do một dòng, rồi <K>Gửi yêu cầu</K>. Mỗi lần gửi tối đa {L.moiLan} thay đổi; một thay đổi là một ô giờ thêm hoặc bỏ.</>, 'dk'],
          tong === 0 ? ['Hiện không xin đổi giờ trên web được.', 'Quản lý đang đặt 0 lần mỗi tuần. Cần đổi thì nhắn quản lý duyệt thủ công.'] : [`Mỗi tuần (Thứ Hai đến Chủ Nhật) có ${tong} lần gửi.`, (td ? `${lan(1, td)}: web tự duyệt, lịch đổi ngay, có 10 giây để Hoàn tác (hoàn tác thì được trả lần đó). ` : '') + (tong > td ? `${lan(td + 1, tong)}: chờ quản lý duyệt; quản lý từ chối vẫn tính lần. Rút yêu cầu trước khi quản lý xử lý thì không tính. ` : '') + 'Lần chưa dùng không cộng sang tuần sau.'],
          ...(tong ? [[`Hết ${tong} lần thì nút Xin đổi giờ không còn.`, 'Cần đổi thêm thì nhắn quản lý duyệt thủ công.'] as Buoc] : []),
          ['Giờ đã qua hoặc đang chạy không xin đổi được.', 'Trên lưới, các ô đó bị khoá. Cần sửa thì báo quản lý.'],
          [<>Đang trong giờ làm mà phải nghỉ: bấm <K>Xin nghỉ sớm</K>, chọn nghỉ tới giờ nào, ghi lý do.</>, tong ? `Quản lý duyệt. Không tính vào ${tong} lần đổi giờ.` : 'Quản lý duyệt.'],
          ['Nhóm Zalo DAILY AUDIT chỉ để báo sự cố gấp, như mất điện, mất mạng giữa ca.', 'Quản lý sửa lịch trên web cho những sự cố đó, không tính lần đổi giờ của mình. Đổi giờ thường thì làm trên web, không xin trong nhóm.'],
          ['Ô có chấm tím là giờ tăng ca quản lý thêm vào.', 'Quản lý thêm khi khung đó thiếu người. Không nhận được thì báo quản lý ngay.'],
        ]))}
        {khoi('Xem lịch mỗi ngày', '', buoc([
          [<>Mở <K>Lịch làm</K> → <K>Của tôi</K> để xem hôm nay trực giờ nào.</>, 'Hôm nay và Ngày mai được đánh dấu sẵn. Mỗi đoạn giờ liền nhau là một viên, có ghi số giờ.', 'lich'],
          ['Dòng “Check trình độ” là những giờ được giao check trình độ học viên.', 'Viên viền đứt là giờ check trước khi vào ca: giờ đó không ai đang trực được giao check, nên máy mượn người của ca sau.'],
          [<>Muốn biết ai trực cùng: <K>Lịch làm</K> → <K>Cả đội</K>.</>, 'Ô vàng đậm là người check của giờ đó. Ô viền tím là tăng ca. Cột Có/cần cho biết giờ nào đang thiếu người.'],
          ['Cần nhắn về một giờ cụ thể (vào trễ, yêu cầu trực hộ, bàn giao) thì bấm vào tên ở giờ đó và ghi chú.', 'Cả đội đọc được. Ghi chú đã xoá thì quản lý vẫn xem lại được.'],
        ]))}
        {khoi('Xem kết quả', '', buoc([
          [<>Mở <K>Kết quả</K>: giờ làm, WU và WU/giờ.</>, 'Chọn xem theo ngày, tuần, tháng hoặc khoảng tự chọn.', 'kq'],
          ['Thu nhập tạm tính chỉ người đó và quản lý thấy.', <>Bấm <K>Xem cách tính</K> để thấy từng khoản. Đây là số tạm tính; số chính thức theo phiếu lương.</>],
          ['Nhận xét theo ngày và sổ cái cũng nằm ở đây.', 'Sổ cái ghi việc nào đạt, việc nào bị loại và vì sao. Thấy chỗ nào sai thì báo quản lý.'],
          ['Ghi nhận tuần: Khối lượng cao nhất, Hiệu suất cao nhất, Thời lượng cao nhất.', 'Tuần đang chạy là tạm tính, hết Chủ Nhật mới chốt.'],
          ['Ngày có dấu “!” là ngày đã có giờ làm nhưng chưa có WU.', 'Số lấy từ sheet của quản lý. Thấy giờ hoặc WU của mình sai thì báo quản lý, trang này không tự sửa được.'],
        ]))}
        {khoi('Gặp trường hợp này thì làm vậy', '', neu([
          ['Chọn nhầm nhiều ô', <>Nhấn Ctrl+Z hoặc bấm <K>Hoàn tác</K> để lùi từng bước. <K>Xoá hết</K> để chọn lại từ đầu.</>],
          ['Đột xuất không trực được giờ đã chốt', <>Giờ chưa tới: bấm <K>Xin đổi giờ</K> ngay. Đang trong giờ: bấm <K>Xin nghỉ sớm</K>. Ghi chú ở giờ đó trong Lịch làm → Cả đội để người trực cùng biết.</>],
          ['Muốn làm thêm giờ sau khi đã chốt', <>Cũng dùng <K>Xin đổi giờ</K>: chọn thêm giờ trên lưới rồi gửi. {td ? `${lan(1, td)} trong tuần lịch đổi ngay.` : 'Quản lý duyệt rồi lịch mới đổi.'}</>],
          ['Quên mã, hoặc nghi người khác biết mã', 'Báo quản lý cấp mã mới. Mã cũ mất hiệu lực ngay. Mã này dùng chung cho cả web Hồ sơ học viên và Trợ lý.'],
          ['Gõ sai mã 5 lần liền', 'Trang khoá 15 phút. Chờ hết giờ rồi gõ lại, không cần báo ai.'],
        ]))}
      </>
    },

    // ---------- Quản lý (chỉ quản lý thấy) ----------
    ql: () => !L ? <p className="muted">Đang tải…</p> : <>
      {khoi('Mỗi tuần', '', buoc([
        [<>Trước {L.hanGio}:00 Chủ Nhật: mở <K>Độ phủ</K>, xem ai chưa gửi lịch và giờ nào còn thiếu người.</>, 'Ô đỏ là giờ chưa ai trực, ô vàng là thiếu người. Nhắc GV bổ sung trước khi chốt.'],
        [<>Qua hạn gửi: bấm <K>Chốt lịch tuần</K>.</>, 'Từ lúc chốt, GV không tự sửa lịch được nữa, chỉ đổi qua yêu cầu.'],
        [<>Mở <K>Đổi giờ</K> mỗi ngày: bấm <K>Đồng ý</K> hoặc <K>Từ chối</K>.</>, (L.toiDa > L.tuDuyet ? `Chỉ yêu cầu ${lan(L.tuDuyet + 1, L.toiDa).toLowerCase()} trong tuần của GV và Xin nghỉ sớm mới cần duyệt` : 'Chỉ Xin nghỉ sớm mới cần duyệt') + (L.tuDuyet ? `; ${lan(1, L.tuDuyet).toLowerCase()} web tự duyệt, hiện ở mục Đã xử lý với chữ "Tự duyệt".` : '.') + ' Máy báo trước nếu cho bỏ giờ làm khung đó thiếu người. Giờ thêm thì chọn hệ số: Tự tính, x1.0, x1.5 hoặc x2.0.'],
        ['Lần tự duyệt làm một giờ thiếu người thì Độ phủ hiện dòng cảnh báo.', 'Bấm vào giờ trong dòng đó để mở ô, rồi thêm GV tăng ca bù.'],
        ['GV báo sự cố gấp ở nhóm Zalo DAILY AUDIT (mất điện, mất mạng giữa ca)', <>Sửa lịch GV ở <K>Độ phủ</K>, không trừ lần đổi giờ của GV. Nhóm chỉ còn dùng cho sự cố gấp.</>],
        [<>Giờ thiếu người sau khi chốt: ở <K>Độ phủ</K> bấm vào ô đó rồi <K>Thêm GV tăng ca</K>.</>, 'GV thấy giờ tăng ca bằng chấm tím trên lịch của mình. Thêm tăng ca vào giờ đã qua thì bắt buộc ghi lý do.'],
        [<>Sửa lịch GV, kể cả giờ đã qua: ở <K>Độ phủ</K> bấm vào ô giờ. Bỏ giờ thì bấm <K>Bỏ</K> cạnh tên GV. Thêm giờ thì chọn <K>Sửa lịch</K>.</>, 'Bắt buộc ghi lý do. Bỏ nhầm thì bấm Hoàn tác trong 10 giây. Lần sửa hiện ở mục Đã xử lý của tab Đổi giờ.'],
      ]))}
      {khoi('Khi cần', '', buoc([
        [<><K>Thẩm quyền</K>: bật hoặc tắt người được check trình độ.</>, 'Máy chỉ chia giờ check cho những người đang bật.'],
        [<>Cuối mỗi quý: mở <K>Cấp bậc</K> và xếp cấp bậc cho quý sau.</>, 'Kỳ xếp mở từ ngày 1 tháng cuối quý, hạn là ngày cuối quý. Trễ hạn thì mọi tab hiện dòng nhắc đỏ.'],
        [<>GV quên hoặc lộ mã: mở <K>Mã đăng nhập</K>, bấm <K>Cấp mã mới</K>.</>, 'Mã cũ mất hiệu lực ngay.'],
        ['Mọi thao tác chốt, duyệt, thêm tăng ca, sửa lịch, cấp mã đều tự ghi vào Nhật ký.', 'Cần đối chiếu ai làm gì, lúc nào thì mở tab Nhật ký.'],
      ]))}
    </>,
  }

  return (
    <div className="qt">
      <h1>Quy trình</h1>
      <div className="seg qt-tabs" role="group" aria-label="Phần quy trình">{TAB.map(([k, t]) => <button key={k} data-qtt={k} aria-pressed={qtTab === k} onClick={() => chon(k)}>{t}</button>)}</div>
      {P[qtTab]()}
    </div>
  )
}
