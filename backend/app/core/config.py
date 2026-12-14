"""Cấu hình đọc từ biến môi trường (file backend/.env)."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore")

    db_host: str = "127.0.0.1"
    db_port: int = 3306
    db_user: str = "hoso"
    db_password: str = "hoso"
    db_name: str = "ho_so_hoc_vien"

    # Khoá bí mật để băm mã đăng nhập. Đổi khoá = mọi mã cũ hết dùng.
    secret_key: str = "doi-khoa-nay-trong-file-env"

    # Mã đăng nhập: sai quá số lần này thì khoá tạm
    login_max_fail: int = 5
    login_lock_minutes: int = 15
    session_hours: int = 12

    # Múi giờ để tính "hôm nay"
    timezone: str = "Asia/Ho_Chi_Minh"

    # Cho phép đổi ngày xem thử (nút ‹ › trên thanh trên). Tắt khi chạy thật.
    allow_date_travel: bool = True

    # Nối Trợ lý (chỉ đọc): thư mục máy chủ Trợ lý ghi các file .json, và địa chỉ máy chủ Trợ lý.
    # Để trống tro_ly_dir = không nối.
    tro_ly_dir: str = ""
    tro_ly_url: str = "http://127.0.0.1:8787"
    # 13/12: khoá chung để máy chủ Trợ lý xin phiên tạo hồ sơ (POST /api/auth/tro-ly). Không ghi = <tro_ly_dir>/../tro-ly/khoa-ho-so-app.txt
    tro_ly_khoa_file: str | None = None

    # 12/12: luật gói dùng chung (copilot/data/luat-goi.json). Không ghi = file trong kho.
    luat_goi_file: str | None = None
    # 12/12: danh sách mã khoá được lên Khoá Đồng Hành do thầy duyệt (copilot/data-private/dong-hanh/duoc-len.json).
    # Không ghi = suy từ tro_ly_dir (…/data-private/ho-so-hoc-vien → …/data-private/dong-hanh/duoc-len.json). Ghi rỗng = tắt.
    dong_hanh_file: str | None = None

    # 14/12: khung Giám đốc. Mã nhân sự được vào (cách nhau dấu phẩy, vd NSxx), người đó vẫn phải đang có vai Quản lý. Để trống = không ai vào được.
    giam_doc_ids: str = ""
    # Thư mục file số gộp. Không ghi = suy từ tro_ly_dir (…/data-private/ho-so-hoc-vien → …/data-private/giam-doc)
    giam_doc_dir: str | None = None

    # Ô "Bản thử: mã của từng người" ở màn đăng nhập (như bản gốc). CHỈ bật ở bản thử trên máy này (HIEN_MA_THU=true);
    # bản thật để tắt. Mã đọc từ file ma-dang-nhap.txt (tạo lúc nạp dữ liệu), chỉ hiện mã còn đúng với mã đang dùng.
    hien_ma_thu: bool = False
    ma_thu_file: str | None = None

    # Địa chỉ giao diện được gọi API (cách nhau dấu phẩy)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:3000"

    @property
    def database_url(self) -> str:
        return (
            f"mysql+pymysql://{self.db_user}:{self.db_password}@{self.db_host}:{self.db_port}/"
            f"{self.db_name}?charset=utf8mb4"
        )

    @property
    def ma_thu_path(self) -> Path:
        return Path(self.ma_thu_file) if self.ma_thu_file else BACKEND_DIR / "ma-dang-nhap.txt"

    @property
    def luat_goi_path(self) -> Path:
        return Path(self.luat_goi_file) if self.luat_goi_file else BACKEND_DIR.parent / "copilot" / "data" / "luat-goi.json"

    @property
    def dong_hanh_path(self) -> Path | None:
        """None = tắt (ghi rỗng, hoặc không có tro_ly_dir để suy ra)."""
        if self.dong_hanh_file is not None:
            return Path(self.dong_hanh_file) if self.dong_hanh_file.strip() else None
        d = self.tro_ly_dir.strip()
        return Path(d).parent / "dong-hanh" / "duoc-len.json" if d else None

    @property
    def giam_doc_ma(self) -> set[str]:
        return {x.strip() for x in self.giam_doc_ids.split(",") if x.strip()}

    @property
    def giam_doc_path(self) -> Path | None:
        if self.giam_doc_dir:
            return Path(self.giam_doc_dir)
        d = self.tro_ly_dir.strip()
        return Path(d).parent / "giam-doc" if d else None


@lru_cache
def get_settings() -> Settings:
    return Settings()
