# Sao lưu và khôi phục CSDL Hồ sơ (cho VPS)

Hai script trong `scripts/`, dùng chung phần nối CSDL ở `scripts/lib-csdl.sh`:

- `sao-luu.sh`: xuất CSDL ra một file `.sql.gz`.
- `khoi-phuc.sh`: nạp lại một file đó, có hỏi xác nhận và tự sao lưu trước khi đè.

Đã thử trên MySQL 8.4 với bash 3.2 (macOS). Chưa thử trên Linux, bash 5, MariaDB: chạy thử mục 4 một lần khi dựng VPS.

## 1. Cài

1. Cài MySQL 8 (máy chủ và client): cần `mysql`, `mysqldump`, `gzip`, `bash`.
2. Tạo CSDL và tài khoản cho app, chỉ có quyền trên CSDL đó:

   ```sql
   CREATE DATABASE ho_so_hoc_vien CHARACTER SET utf8mb4;
   CREATE USER 'hoso'@'127.0.0.1' IDENTIFIED BY '<mật khẩu>';
   GRANT ALL PRIVILEGES ON ho_so_hoc_vien.* TO 'hoso'@'127.0.0.1';
   ```

3. Chép `backend/.env.example` thành `backend/.env`, điền `DB_*`. File này không lên git. Đặt `chmod 600 backend/.env`.

## 2. Cách script tìm CSDL

Thứ tự ưu tiên: biến môi trường, rồi `backend/.env`, rồi mặc định.

| Biến | Mặc định | Ghi chú |
|---|---|---|
| `DB_HOST`, `DB_PORT` | `127.0.0.1`, `3306` | Bỏ qua khi có `DB_SOCKET` |
| `DB_SOCKET` | trống | Nối qua socket thay cho host:port |
| `DB_USER`, `DB_PASSWORD` | `hoso`, trống | |
| `DB_NAME` | `ho_so_hoc_vien` | CSDL đang dùng |
| `HO_SO_ENV` | `backend/.env` | Đọc file .env ở chỗ khác |
| `MYSQL_BIN` | trống | Thư mục chứa `mysql`, `mysqldump` nếu không có trong PATH |
| `SAO_LUU_DIR` | `sao-luu/` trong kho | Git đã bỏ qua thư mục này |
| `SAO_LUU_GIU` | `0` (giữ hết) | Giữ N bản mới nhất, xoá bản cũ hơn |

Mật khẩu được ghi vào một file cấu hình tạm, quyền 600, xoá ngay khi script xong. Mật khẩu không hiện trên màn hình và không nằm trên dòng lệnh, nên lệnh `ps` không thấy.

## 3. Sao lưu

```bash
scripts/sao-luu.sh
scripts/sao-luu.sh --nhan truoc-nang-cap
```

- Script in ra đường dẫn file vừa tạo, ví dụ `sao-luu/ho-so-20270101-021500.sql.gz`. File có quyền 600, thư mục có quyền 700.
- Script ghi ra file tạm trước. Sau đó kiểm: file giải nén được và có dòng kết thúc của mysqldump. Kiểm đạt thì mới đổi sang tên thật.
- Lỗi thì script trả mã khác 0 và không để lại file dở.
- Script sao lưu cả trigger và routine.
- Không dùng `--databases`, nên file nạp được vào CSDL có tên khác.

Lịch nạp sheet hằng ngày (`backend/scripts/nap_lai.py`, nếu bật) tự sao lưu riêng vào `sao-luu/tu-dong/`, giữ 14 bản. Hai chỗ này không đụng nhau.

## 4. Khôi phục

**Thử trước:** nạp vào một CSDL khác để kiểm file.

```bash
scripts/khoi-phuc.sh sao-luu/ho-so-20270101-021500.sql.gz --vao ho_so_thu
```

Cần tài khoản có quyền tạo CSDL. Tài khoản `hoso` ở trên không có quyền này, nên đặt tạm `DB_USER` và `DB_PASSWORD` của tài khoản quản trị khi chạy. Kiểm xong thì xoá: `DROP DATABASE ho_so_thu;`.

**Đè lên CSDL đang dùng:**

1. Tắt app và lịch nạp tự động.
2. Chạy:

   ```bash
   scripts/khoi-phuc.sh sao-luu/ho-so-20270101-021500.sql.gz --that
   ```

3. Bật lại app và lịch nạp.

Script tự chặn mấy trường hợp sau:

- Không có `--that` thì không đè lên `DB_NAME`. Có `--that` thì cũng không đè lên CSDL nào khác.
- Phải gõ lại đúng tên CSDL đích thì mới chạy. Gõ sai thì dừng, không làm gì.
- File bị cắt ngang, không phải `.gz`, hoặc có lệnh `USE` / `CREATE DATABASE` thì bị từ chối.
- Trước khi đè lên CSDL đang có bảng, script sao lưu nó với nhãn `truoc-khoi-phuc`. Bản này hỏng thì dừng, không đè.

Khi nạp, script xoá mọi bảng và view cũ trong CSDL đích rồi mới nạp file. Nhờ vậy, bảng không có trong file sẽ không còn sót lại. Nạp hỏng giữa chừng thì CSDL có thể đang dở: dùng bản `truoc-khoi-phuc` mà script vừa in ra để khôi phục lại.

## 5. Gợi ý lịch chạy (cron)

Sao lưu mỗi đêm lúc 02:15, giữ 30 bản:

```cron
15 2 * * * cd /duong/dan/toi/kho && SAO_LUU_GIU=30 scripts/sao-luu.sh >> sao-luu/nhat-ky.txt 2>&1
```

- Cron có PATH rất ngắn. Nếu `mysqldump` không nằm ở `/usr/bin`, thêm `MYSQL_BIN=...` vào dòng trên.
- Bản sao lưu chứa dữ liệu học viên thật. Phải chép thêm ra ngoài VPS (ổ khác hoặc kho lưu trữ riêng, có mã hoá). Không đưa lên git.
- Mỗi tháng nên thử khôi phục một lần vào CSDL thử (mục 4) để chắc file dùng được.
