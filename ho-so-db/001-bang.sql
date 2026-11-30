-- Kho dữ liệu Hồ sơ học viên (DL-035). Postgres, dự kiến chạy trên Supabase.
-- Nguyên tắc:
--   * Trang web KHÔNG đọc/ghi bảng trực tiếp. Mọi việc đi qua hàm máy chủ (edge function),
--     hàm kiểm quyền theo vai rồi mới ghi. Vì vậy mọi bảng bật RLS và không có policy nào cho anon.
--   * Không xoá cứng dữ liệu nghiệp vụ: bảo lưu, cộng ngày… chỉ đánh dấu xoa_luc + lý do.
--   * Nhật ký chỉ được thêm, không sửa, không xoá (trigger chặn).
--   * Ngày hết hạn, trạng thái, việc hôm nay: KHÔNG lưu, máy tính lại mỗi lần (giống bản web).

create table nguoi_dung (
  id          bigint generated always as identity primary key,
  ten         text not null,
  vai         text not null check (vai in ('cskh', 'gv', 'ql')),
  ma_bam      text unique,                 -- mã 6 số đã băm; null = chưa cấp hoặc đã thu
  cap_ma_luc  timestamptz,
  ngung_luc   timestamptz,                 -- người nghỉ việc: khoá, không xoá
  tao_luc     timestamptz not null default now()
);

create table ho_so (
  id          bigint generated always as identity primary key,
  ma          text not null check (ma ~ '^[A-Z][0-9]{5}$'),
  goi         text not null check (goi in ('20W', '12W', '8W')),
  ten_fb      text not null default '',
  ho_ten      text not null default '',
  gmail       text not null default '',
  sdt         text not null default '',    -- số gõ tay; số từ Sales/Pancake để ở bảng sdt
  khoa_hoc    text not null default '',
  lo_trinh    text not null default '',
  loai        text not null default '',    -- Đăng ký lần đầu / Gia hạn
  ho_so_cu_id bigint references ho_so (id),-- hồ sơ trước, khi là gia hạn
  ngay_dk     date,
  ngay_bd     date,                        -- null = chưa kích hoạt
  ngay_free   integer not null default 0,
  gia_han     text,                        -- Đã gia hạn / Không gia hạn / null
  ghi_chu     text not null default '',
  ghi_chu_bl  text not null default '',
  ghi_chu_ten text not null default '',
  -- Chỉ để đối chiếu thời gian chạy song song với sheet cũ
  cu_het_han  date,
  cu_trang_thai text not null default '',
  tao_luc     timestamptz not null default now(),
  tao_boi     bigint references nguoi_dung (id),
  unique (ma, goi)                         -- sheet cũ có 109 mã dùng lại ở 2 gói
);
create index ho_so_gmail on ho_so (lower(gmail));

create table bao_luu (
  id          bigint generated always as identity primary key,
  ho_so_id    bigint not null references ho_so (id),
  tu_ngay     date not null,
  den_ngay    date not null check (den_ngay > tu_ngay),
  trang_thai  text not null default 'chot' check (trang_thai in ('chot', 'cho_duyet', 'khong_duyet')),
  ly_do       text not null default '',    -- bắt buộc khi xin vượt 90 ngày
  nhap_boi    bigint references nguoi_dung (id),
  nhap_luc    timestamptz not null default now(),
  duyet_boi   bigint references nguoi_dung (id),
  duyet_luc   timestamptz,
  ly_do_khong_duyet text,
  xoa_luc     timestamptz,
  xoa_boi     bigint references nguoi_dung (id),
  ly_do_xoa   text
);
create index bao_luu_ho_so on bao_luu (ho_so_id) where xoa_luc is null;

create table lo_cong_ngay (                -- một lần "Cộng ngày hàng loạt", để Hoàn tác cả lô
  id          bigint generated always as identity primary key,
  mo_ta       text not null,
  tao_boi     bigint references nguoi_dung (id),
  tao_luc     timestamptz not null default now(),
  hoan_tac_luc timestamptz
);

create table cong_ngay (
  id          bigint generated always as identity primary key,
  ho_so_id    bigint not null references ho_so (id),
  loai        text not null check (loai in ('Nghỉ lễ', 'Bảo trì', 'Đền bù', 'Tặng thêm')),
  so_ngay     integer not null check (so_ngay <> 0),
  ly_do       text not null,
  lo_id       bigint references lo_cong_ngay (id),
  tao_boi     bigint references nguoi_dung (id),
  tao_luc     timestamptz not null default now(),
  xoa_luc     timestamptz,
  xoa_boi     bigint references nguoi_dung (id)
);
create index cong_ngay_ho_so on cong_ngay (ho_so_id) where xoa_luc is null;

create table nhac (                        -- mỗi lần nhắc một dòng: qua ngày không mất dấu
  id          bigint generated always as identity primary key,
  ho_so_id    bigint not null references ho_so (id),
  viec        text not null,               -- 'hoc' | 'l1@<ngày hết hạn>' | 'l2@<ngày hết hạn>' | 'bl:<id bảo lưu>'
  ngay        date not null,
  cach        text not null default 'pancake' check (cach in ('pancake', 'goi', 'zalo', 'khac', 'sheet_cu')),
  tao_boi     bigint references nguoi_dung (id),
  tao_luc     timestamptz not null default now(),
  xoa_luc     timestamptz                  -- "Hoàn tác"
);
create index nhac_ho_so on nhac (ho_so_id, viec) where xoa_luc is null;

create table sdt (                         -- SĐT lấy tự động từ Sales LEGATO và Pancake
  gmail       text not null,
  sdt         text not null check (sdt ~ '^0[0-9]{9,10}$'),
  nguon       text not null check (nguon in ('sales', 'pancake')),
  thu_tu      integer not null default 0,  -- 0 = mới nhất
  cap_nhat    timestamptz not null default now(),
  primary key (gmail, sdt, nguon)
);

create table nhat_ky (
  id          bigint generated always as identity primary key,
  luc         timestamptz not null default now(),
  ai          bigint references nguoi_dung (id),  -- null = máy
  ho_so_id    bigint references ho_so (id),
  viec        text not null,
  cu          jsonb,
  moi         jsonb,
  ly_do       text
);
create index nhat_ky_ho_so on nhat_ky (ho_so_id, luc desc);

create table cau_hinh (k text primary key, v text not null);
insert into cau_hinh values ('ma_lon_nhat', 'A06974');  -- mã lớn nhất trong sheet cũ (kể cả mã gõ sẵn)

-- Nhật ký chỉ thêm
create function chan_sua_nhat_ky() returns trigger language plpgsql as $$
begin raise exception 'Nhật ký chỉ được thêm, không được sửa hay xoá'; end $$;
create trigger nhat_ky_chi_them before update or delete on nhat_ky
  for each row execute function chan_sua_nhat_ky();

-- Cấp mã khoá mới: lớn hơn mọi mã đã có, không dùng lại số trống (A99999 → B00000 …)
create function cap_ma_moi() returns text language plpgsql as $$
declare n bigint; m text;
begin
  perform pg_advisory_xact_lock(4206);   -- hai người tạo hồ sơ cùng lúc không bị trùng mã
  select greatest(
           (select (ascii(left(v, 1)) - 65) * 100000 + substr(v, 2)::int from cau_hinh where k = 'ma_lon_nhat'),
           coalesce((select max((ascii(left(ma, 1)) - 65) * 100000 + substr(ma, 2)::int) from ho_so), -1)
         ) + 1 into n;
  if n >= 2600000 then raise exception 'Hết mã (đã tới Z99999)'; end if;
  m := chr(65 + (n / 100000)::int) || lpad((n % 100000)::text, 5, '0');
  update cau_hinh set v = m where k = 'ma_lon_nhat';
  return m;
end $$;

-- Không ai ngoài máy chủ chạm được vào bảng
alter table nguoi_dung enable row level security;
alter table ho_so enable row level security;
alter table bao_luu enable row level security;
alter table lo_cong_ngay enable row level security;
alter table cong_ngay enable row level security;
alter table nhac enable row level security;
alter table sdt enable row level security;
alter table nhat_ky enable row level security;
alter table cau_hinh enable row level security;
