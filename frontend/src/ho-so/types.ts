import type { Phieu } from './features/PhieuDanhGia'
// Kiểu dữ liệu Hồ sơ học viên trả về từ máy chủ (backend/app/ho_so).
import type { Tone, User } from '../core/api/types'

export type { CaRole, Role, Staff, Tone, User } from '../core/api/types'

export interface Pancake { name: string; page: string; conv: string }

export interface EnrollmentSummary {
  id: number
  code: string
  baseCode: string
  studentId: number
  fb: string
  goi: string
  status: string
  tone: Tone
  pancake: Pancake | null
}

export interface Template { t: string; anh?: number }

export interface Meta {
  user: User
  today: string
  realToday: string
  allowDateTravel: boolean
  /** 12/12: luật gói đọc từ file chung copilot/data/luat-goi.json (máy chủ trả về, không viết cứng ở giao diện) */
  packages: { code: string; days: number; bonus: number; res: boolean; weeks: number; name: string }[]
  defaultPackage: string
  courses: string[]
  studyPaths: string[]
  extraKinds: Record<string, string>
  resMax: number
  templates: Record<string, Template>
  troLy: { connected: boolean; server: boolean; files: { xn?: { luc: number; n: number }; nt?: { luc: number }; tm?: { luc: number; dem: Record<string, number> } } }
  snapshot: { sheetDay: string | null; source: string | null; loadedAt: string | null }
}

export type Light = { color: 'xam' | 'xanh' | 'cho' | 'vang' | 'do'; text: string; by?: 'tro-ly' } | null

export interface Task {
  id: string
  key: string
  /** Khoá việc theo cách bản cũ / tiện ích Trợ lý ghi: "<mã khoá>|l1@<số ngày>" */
  oldId: string
  group: 'hoc' | 'khoa' | 'kh' | 'bl'
  kind: 'hoc' | 'l1' | 'l2' | 'kh' | 'bl'
  day: string
  text: string
  overdue: boolean
  done: boolean
  doneOn: string | null
  manual: { by: string; on: string | null; via: 'local' | 'tro-ly' | 'pancake' } | null
  leftToday: { reason: string; by: string } | null
  phieu?: Phieu | null
  light: Light
  enrollment: EnrollmentSummary
  resIndex?: number
  renewal?: { result: string | null; why: string }
  msg: {
    salutation: string | null
    regType: 'first' | 'renewal'
    /** Nhắc 2 của người trả bài kém: không có phiếu, chọn sẵn câu không phiếu */
    noReport?: boolean
    /** Nhắc 1 của người trả bài kém: chọn sẵn câu "không nhận được clip" */
    fewClips?: boolean
    rd: string | null
    sd: string | null
    end: string | null
    resStart: string | null
    pancakeName: string
    /** 11/12: nhắc lần 1 mà học viên đã có khoá mới chưa kích hoạt (KIEU_KM bản gốc); kieu = kiểu máy chọn sẵn */
    /** 14/12: học viên đã gia hạn mà chưa có câu được duyệt ⇒ vì sao để trống, không soạn câu mời gia hạn */
    noTemplate?: string | null
    newCourse?: { code: string; activateFrom: string; activateBy: string; lastWork: string | null; kieu: 'A' | 'B' }
    /** 19/12 thầy duyệt: nhắc lần 2 khi còn khoá mới chưa kích hoạt (hoặc Sales đã chốt chưa có hồ sơ) ⇒ ba tin CSKH thật.
     *  goi = gói khoá mới ("" khi chưa biết); since = mốc 6 tháng (sinceOld: là ngày hết hạn khoá cũ) */
    newCourse2?: { code: string; goi: string; since: string; sinceOld: boolean; activateBy: string }
    /** 19/12 thầy: Nhắc học, các tin trong bộ tài liệu (/gtl1–/gtl4) Sales đã gửi lúc tạo hồ sơ */
    salesSent?: string[]
  }
  /** 19/12 thầy (câu 15): việc Còn tồn quá 7 ngày, gom vào nhóm gập "Quá 7 ngày" */
  old?: boolean
  /** 02/12: việc Hết bảo lưu: dòng "máy định tháo tag Bảo lưu" (chỉ báo) */
  tag?: string | null
}

export interface VideoItem { key?: string; why: string; gmail?: string; held?: boolean; kind?: string; enrollment: EnrollmentSummary }

export interface TaskBoard {
  today: string
  overdue: Task[]
  groups: { kh: Task[]; hoc: Task[]; l1: Task[]; l2: Task[]; bl: Task[] }
  video: { go: VideoItem[]; give: VideoItem[]; keep: VideoItem[] }
  /** fromOld: 12/12, đăng ký khi khoá cũ chưa hết ⇒ hạn tính từ ngày hết hạn khoá cũ */
  activationCountdown: { enrollment: EnrollmentSummary; deadline: string; left: number; remindOn: string; rd: string; fromOld: string | null; reopened: boolean; expired: boolean }[]
  activationOverdue: { enrollment: EnrollmentSummary; deadline: string; left: number; remindOn: string; rd: string; fromOld: string | null; reopened: boolean; expired: boolean }[]
  expiryCountdown: { enrollment: EnrollmentSummary; end: string; left: number; remindedL1: boolean; renewed: boolean }[]
  lights: { read: string | null; from: string | null; to: string | null } | null
  /** Việc CSKH tự đánh dấu mà máy chưa thấy tin trên Pancake (chỉ quản lý xem) */
  selfMarked: { enrollment: EnrollmentSummary; key: string; by: string; at: number | null }[]
}

/** Nhắc trả bài: file nhac-tra-bai.json máy chủ Trợ lý dựng sẵn (giữ đúng tên trường của bản gốc) */
export interface NtbDauHieu { ma?: string; muc: string; nhan: string; n?: number; goi?: string; viec?: string }
export interface NtbNguoi {
  conv: string
  ma: string[]
  ten?: string
  nhom: 'ton' | 'nay' | 'da' | 'khong'
  tre?: number
  im: number
  /** 14/12: k = "new" | "group" (câu dùng chung mọi dãy) hoặc rỗng; vi = vì sao dùng câu này */
  cau: { ma: string; s?: unknown; i?: unknown; k?: string; vi?: string }
  dh?: NtbDauHieu[]
  canh?: string[]
  gianGC: string[]
  /** 12/12: người GIÃN (nhắc cuối tuần): gn = nay | ton | da | bo | cho */
  gian?: { gn: string; tre?: number; nguon?: string; baiCuoi?: string | null; nhacCuoi?: string | null } | null
  /** 01/12 đêm: tới hạn trong đợt nghỉ nhắc (Dồn từ đợt nghỉ) */
  don?: { han: string; hanN: number; ten: string } | null
  /** đã nhắc 5 lần chưa đáp ⇒ câu riêng do máy soạn */
  cr?: boolean
  an?: string
  ev?: { ai: string; k: string; n: number }[]
  kq?: { rieng?: boolean; ai?: string }
  khoa?: { loai?: string; den?: string; nguon?: string; ai?: string; lydo?: string; luc?: number }
  /** 01/12: số lần đã nhắc chưa đáp, Gmail và xưng hô của học viên, mục Liên hệ qua Gmail */
  lien?: number
  gm?: string
  xh?: string
  /** thu: các thư đã gửi (may = máy gửi qua Apps Script sau 2 lần duyệt, d1 = người duyệt lần 1); hoi = học viên trả lời thư sau lần gửi cuối (chỉ ngày + số thư) */
  gmail?: { tu: string; thu: { ngay: string; n: number; ai?: string; may?: boolean; d1?: string | null; luc?: number }[]; hoi?: { ngay: string; n: number; cach?: number } | null } | null
  hv: EnrollmentSummary | null
}
export interface Ntb {
  luc: number
  ds: NtbNguoi[]
  dem: { ton: number; nay: number; da: number; khong: number; cr?: number }
  luot?: { ds: { conv: string }[]; ai: string; luc: number } | null
  quetLuc?: number
  chuaQuet?: number
  dangHoc?: number
  /** 01/12: máy chủ Trợ lý đã nối Apps Script gửi thư bằng thayminhpiano (true) — không thì CSKH tự gửi trong Gmail rồi bấm Đã gửi */
  guiMay?: boolean
  /** Đợt nghỉ nhắc (quản lý khai) và bảng theo ngày */
  nghi?: { tu: string; den: string; tuN: number; ten: string; ai?: string; dang?: boolean }[]
  theoNgay?: { ngay: string; toiHan: number; xuLy: number; tuNhan?: number; rot: number | null; bu: number; nghi?: boolean }[]
}

export interface PersonRow {
  studentId: number
  fb: string
  gmail: string
  goi: string
  course: string | null
  status: string
  tone: Tone
  end: string | null
  remaining: number | null
  res: string
  regCount: number
  code: string
  pancake: Pancake | null
  /** 12/12: được lên Khoá Đồng Hành */
  dh?: boolean
}

export interface PeopleList {
  total: number
  matched: number
  rows: PersonRow[]
  counts: { status: string; n: number }[]
  renewalRate: { yes: number; no: number; pct: number }
  courses: string[]
  packages: string[]
  /** số người được lên Khoá Đồng Hành (nút lọc "★ Đồng Hành") */
  dhCount: number
}

export interface ReservationView {
  id: number
  index: number
  s: string
  e: string
  days: number
  pending: boolean
  state: string
  tone: Tone
  edited: boolean
  reason: string
  by: string | null
  /** 02/12: giờ máy đã tháo tag Bảo lưu của đợt này */
  tagOff?: string | null
}

export interface ExtraRequest {
  id: number
  kind: string
  days: number
  reason: string
  by: string
  on: string
  status: string
  mine?: boolean
  rejectReason?: string | null
  edited?: string | null
}

export interface EnrollmentDetail extends EnrollmentSummary {
  course: string | null
  studyPath: string
  regType: 'first' | 'renewal'
  regLabel: string
  fullName: string
  gmail: string
  /** SĐT tìm thấy ở sheet Sales / Pancake tự nhận ra trong tin nhắn (gợi ý dưới ô SĐT khi sửa hồ sơ) */
  phonesSales: string[]
  phonesPancake: string[]
  phone: string
  rd: string | null
  sd: string | null
  end: string | null
  legacyBook: string
  merged: boolean
  current: boolean
  pkgDays: number
  allowRes: boolean
  bonusRows: { kind: string; note: string; days: number; id?: number; web?: boolean; batch?: number | null; by?: string; on?: string }[]
  extraTotal: number
  requests: ExtraRequest[]
  deletion: { id: number; reason: string; by: string; on: string } | null
  reservations: ReservationView[]
  resUsed: number
  resMax: number
  renewal: { result: string | null; why: string }
  createdVia: string
  /** 18/12: hạn kích hoạt (khoá chưa kích hoạt); quá hạn ⇒ "Hết hạn kích hoạt", chỉ Quản lý mở lại */
  activateBy: string | null
  activationExpired: boolean
  reopened: { on: string; by: string; reason: string } | null
  /** 19/12 SCT mục 10: khách trả một phần (chỉ Sales, Quản lý nhận được) */
  traNot: { daTra: number; conLai: number; han: string; traDuAt: string | null; traDuBy: string | null } | null
  /** 19/12 thầy: Tạm dừng – nợ học phí, khoảng trống, mở lại thì hạn lùi đúng số ngày dừng; chỉ Quản lý bấm */
  tamDung: { id: number; tu: string; den: string | null; days: number | null; lyDo: string; tamBy: string; tamAt: string; moBy: string | null; moAt: string | null }[]
  dangTamDung: boolean
  /** 19/12 Chuyển hồ sơ: các lần chuyển của khoá (cả yêu cầu chờ duyệt, đã rút, không duyệt) */
  chuyen: Chuyen[]
  /** Ngày khoá chuyển sang người học này (14 ngày đầu) */
  vuaChuyen: string | null
}

/** 19/12 Chuyển hồ sơ. A đổi tài khoản · A2 thêm nick phụ · B đổi người học trong nhà · C nhượng khoá */
export type LoaiChuyen = 'A' | 'A2' | 'B' | 'C'
export interface ThongTinChuyen { fb: string; ten: string; gmail: string; sdt: string; conv: string; page: string; xung: string }
export interface ConLai { ngay: number | null; pct: number; dangBaoLuu: boolean; hetHanKichHoat: boolean; lan: number; trangThai: string; ketThuc: string | null }
export interface Chuyen {
  id: number; loai: LoaiChuyen; ten: string; tt: 'cho' | 'ok' | 'no' | 'rut' | 'hoan-tac'
  moi: ThongTinChuyen; cu: (Partial<ThongTinChuyen> & { sid?: number; tienDo?: { ten: string; ngay: string } | null }) | null
  ly: string; phi: number; canCheck: boolean; con: ConLai | null; aiGui: string; aiDuyet: string | null; lyQl: string | null
  at: string; hieuLuc: string | null; enrollment: EnrollmentSummary | null
}
export interface KiemChuyen { error: string | null; warnings: string[]; phi: number; canCheck: boolean; con: ConLai; nguoiMoi: { sid: number; fb: string; code: string } | null }
export interface MucChuyen { phi: number; conToiThieu: number; lanToiDa: number; check: 'bat-buoc' | 'neu-moi' | 'khong' }
export interface CauHinhChuyen { B: MucChuyen; C: MucChuyen; choDangBaoLuu: boolean; choHetHanKichHoat: boolean }
export interface ChuyenDi { id: number; loai: LoaiChuyen; ten: string; code: string; ngay: string; fbMoi: string; sidMoi: number | null; tienDo: { ten: string; ngay: string } | null; ly: string }

export interface PersonDetail {
  student: {
    id: number
    fb: string
    fullName: string
    gmail: string
    salutation: string | null
    status: string
    tone: Tone
    video: 'none' | 'on' | 'off'
    phones: string[]
    phoneFromSales: boolean
    phoneFromPancake: boolean
    pancake: Pancake | null
  }
  currentId: number
  cards: { goi: string; course: string | null; code: string; end: string | null; remaining: number | null; sd: string | null; regCount: number; firstReg: string | null }
  enrollments: EnrollmentDetail[]
  timeline: { d: number; text: string; future: boolean; ongoing: boolean; day: string; day2: string | null; range?: boolean; pending?: boolean; actor?: string; code?: string; tam?: boolean }[]
  notes: { body: string; author: string; on: string | null; code: string; source: 'web' | 'sheet' }[]
  gmailChanges: { old: string; new: string; reason: string; by: string; on: string; code: string }[]
  /** Lịch sử quyền xem video theo hồ sơ (chưa phải nhật ký cấp/gỡ thật), mới nhất trước. cskh = CSKH bấm Giữ lại / Không cấp */
  lichVideo: { ngay: string; bat: boolean; lyDo: string; ai: string; cskh: boolean; duKien?: boolean }[]
  /** 12/12: các khoá được lên Khoá Đồng Hành (rỗng = không có huy hiệu) */
  dongHanh: { code: string; notActivated: boolean }[]
  /** 19/12: khoá người này đã chuyển cho người khác (B, C); daChuyenHet: không còn khoá nào, chỉ còn phần đã chuyển đi */
  daChuyenHet?: boolean
  chuyenDi?: ChuyenDi[]
  progress: {
    code: string
    range: string
    curriculum: string
    items: { from: string; to: string; n: number; lesson: boolean; name: string; loc: string }[]
    current: { from: string; to: string; n: number; lesson: boolean; name: string; loc: string } | null
    note: string
    updated: string
    unapproved?: boolean
    phieu: Phieu | null
  }[]
}

export interface PeopleBucket { counts: Record<string, number>; total: number; people: EnrollmentSummary[] }

export interface Overview {
  today: { new: PeopleBucket; renew: PeopleBucket; start: PeopleBucket; expire: PeopleBucket }
  week: (PeopleBucket & { day: string })[]
  month: { new: Record<string, number>; renew: Record<string, number> }
  status: (PeopleBucket & { status: string })[]
  all: Record<string, number>
  packages: string[]
}

export interface SuggestionMsg { d: number; t: string; id?: string; cau: string; loai: string; nhom: string; nguon: string; day: string; xong?: number }
export interface Suggestion { conv: string; page: string; enrollment: EnrollmentSummary | null; messages: SuggestionMsg[]; block: string | null; teacherDone: boolean }
/** 12/12: đang trong kỳ bảo lưu mà đã gửi bài (gbDanhSach bản gốc). after = số ngày từ đầu kỳ tới lúc gửi bài; cancel = chưa đủ mức tối thiểu ⇒ hỏi huỷ */
export interface GuiBaiKhiBL { key: string; resId: number; s: string; e: string; days: number; sent: string; after: number; cancel: boolean; enrollment: EnrollmentSummary }
export interface Suggestions {
  read: string | null
  resMin: number
  dangGui: GuiBaiKhiBL[]
  days: number
  today: string
  xin: Suggestion[]
  lon: Suggestion[]
  ban: Suggestion[]
  khong: Suggestion[]
  xong: Suggestion[]
  bo: Suggestion[]
  hidden: number
}

export interface Approvals {
  reservations: {
    id: number; index: number; s: string; e: string; days: number; reason: string; by: string; on: string
    used: number; after: number; endOld: string; endNew: string; enrollment: EnrollmentSummary; [k: string]: unknown
  }[]
  over: { enrollment: EnrollmentSummary; used: number; count: number; note: string }[]
  requests: (ExtraRequest & { enrollment: EnrollmentSummary; endOld?: string; endNew?: string })[]
  deletions: { id: number; reason: string; by: string; on: string; regLabel: string; range: string; warnings: string[]; enrollment: EnrollmentSummary }[]
  chuyen: Chuyen[]
}

export interface Recent { todayCount: number; rows: (EnrollmentSummary & { rd: string; regType: string })[] }

export type Warning = string | { text: string; enrollmentId?: number; studentId?: number }
export const warnText = (w: Warning) => (typeof w === 'string' ? w : w.text)

export interface CheckNew {
  errors: Record<string, string>
  warnings: Warning[]
  code: string | null
  /** Xưng hô đang lưu của người này (gia hạn, hoặc Gmail đã có hồ sơ) */
  salutation: string | null
  preview: { status: string; tone: Tone; end: number | null; endText: string; formula: string; learnDays: number | null; hints: string[]; pancakeNote: string } | null
}

export interface MissingCodes {
  read: number | null
  count: Record<string, number> | null
  rows: (EnrollmentSummary & { tt: string | null; conv: string | null; page: string | null; rd: string | null; note: string; how: string })[]
}

/** 14/12: máy đang gắn, gỡ tag Bảo lưu thật. Chỉ có việc cần người. off = chiều máy chưa làm */
export interface HopTagThat {
  mode: 'that'
  off: ('gan' | 'go')[]
  warnings: string[]
  review: { ma: string; ly: string; luc: string; enrollment: EnrollmentSummary | null }[]
}

/** 02/12: ô "Máy tập gắn, tháo tag Bảo lưu" (chỉ báo, không làm), máy chủ dựng từ tag-bao-luu.json */
export interface HopTag {
  mode: 'bao'
  read: string
  mang: number | null
  gan: number
  ganKhop: number
  thao: number
  thaoKhop: number
  rows: { id: string; ly: string; luc: string; tone: string; real: string; enrollment: EnrollmentSummary }[]
  tay: { luc: string; enrollment: EnrollmentSummary }[]
  ganTay: { luc: string; enrollment: EnrollmentSummary }[]
}

// ---------------------------------------------------------------- Sản phẩm & giá (backend/app/ho_so/san_pham.py)
export type ProductKind = 'goi' | 'sach' | 'combo' | 'mon'
/** price: học phí của gói / combo / món, giá của sách (null = chưa có giá) · books: id các sách trong combo · warning: vì sao Sales chưa thấy combo này
 * mon (15/12): package = món tính ngày theo gói này (null = chưa chọn) · tagDH = Sales chọn món này thì máy gắn tag Đồng hành */
export interface Product { id: number; kind: ProductKind; name: string; package: string | null; price: number | null; bookPrice: number | null; books: number[]; active: boolean; warning: string; tagDH: boolean }
/** goiBan (19/12): gói combo chọn được = gói đang bán riêng + gói mà Tự học, Sửa bài, Đồng hành tính ngày theo (ten = tên món) */
export interface Products { items: Product[]; history: { at: string; by: string; text: string }[]; goiBan?: { ma: string; ten: string | null }[] }
/** GET /san-pham/dang-ban: những gì đang bán. goi chỉ còn gói chưa nghỉ hưu; mon.goi null = chưa chọn cách tính ngày */
export interface DangBan { goi: { ma: string; gia: number | null }[]; mon: { id: number; ten: string; gia: number | null; goi: string | null; tagDH: boolean }[]; goiMoi: string[] }
