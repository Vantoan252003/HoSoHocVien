// Dữ liệu khung Giám đốc (backend/app/giam_doc). Cặp [số đơn, số tiền].
export type Cap = [number, number]
export type Mang = 'O' | 'V' | 'S'

export interface Tong { tu: string; den: string; tong: Cap; mang: Record<Mang, Cap>; loai: { moi: Cap; lai: Cap } }
/** Kỳ đang xem; kỳ trước và cùng kỳ năm trước đã cắt cùng số ngày. Thiếu = không có số để so */
export interface SoSanh { ten: string; tron: boolean; nay: Tong; truoc?: Tong; namTruoc?: Tong }
export interface TinhTrang { toi: string | null; taiLuc: string | null; loi?: string | null; loiLuc?: string | null }

export interface MucMat { ma: string; n: number; ten: string; phu: string }
export interface DemHocVien { dangHoc: number; baoLuu: number; trangThai: { ten: string; n: number }[]; sapHet: { ngay: number; tong: number; giaHan: number } }
export interface NamThang { nam: number; thang: (Cap | null)[]; do: number | null }

export interface ToanCanh {
  homNay: string
  so: TinhTrang
  doanhThu: { thang: SoSanh; nam: SoSanh; theoThang: { namTruoc: NamThang; namNay: NamThang } } | null
  hocVien: DemHocVien
  deMat: MucMat[]
  deMatCon: number
}

export type Ky = 'thang' | 'quy' | 'nam'
export interface Dong { ten: string; nay: Cap; namTruoc: Cap | null; loai?: 'congTy' | 'caNhan' | 'khac' }
export interface DotBF { nam: number; ngay: Cap[]; dot: Cap; sau: Cap | null }
export interface DoanhThu {
  so: TinhTrang
  ky: Ky
  ma: string | null
  chuoi?: { ma: string; ten: string; tong: Cap; mang: Record<Mang, Cap>; do: boolean }[]
  soSanh?: SoSanh
  chia?: Record<'kenh' | 'ai' | 'khuVuc' | 'goi' | 'buoi' | 'gv' | 'tk', Dong[]>
  blackFriday?: { tu: string; soNgayDot: number; coNgay: number; nay: DotBF; namTruoc: DotBF } | null
}

export interface HocVien extends DemHocVien {
  homNay: string
  so: TinhTrang
  lich: { tu: string; den: string; tong: number; giaHan: number }[]
  nhomKhach: { quy: string; khach: number; quayLai: number; tien: number; du: boolean }[]
}

export interface KiemSoat {
  homNay: string
  so: TinhTrang
  deMat: MucMat[]
  quanLy: {
    tu: string | null
    ai: string[]
    tong: number
    bang: { viec: string; n: number[] }[]
    moiNhat: { viec: string; ai: string; luc: string; chiTiet: string; ma: string; n: number }[]
  }
  cskh: { nhac: { ngay: string; toiHan: number; xuLy: number; rot: number | null; nghi: boolean }[]; danhDauTay: { tong: number; ai: { ten: string; n: number }[] } }
  dayDu: { thang: string; don: number; khuVuc: number; nguon: number; giao: number }[]
}

export interface DanhSach extends MucMat { cot: string[]; dong: { sid: number | null; do?: boolean; o: string[] }[] }
