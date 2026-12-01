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

    # Địa chỉ giao diện được gọi API (cách nhau dấu phẩy)
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:3000"

    @property
    def database_url(self) -> str:
        return (
            f"mysql+pymysql://{self.db_user}:{self.db_password}@{self.db_host}:{self.db_port}/"
            f"{self.db_name}?charset=utf8mb4"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
