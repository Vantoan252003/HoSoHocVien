"""Nạp đủ bảng của mọi công cụ (để create_all tạo bảng còn thiếu). Mỗi công cụ thêm một dòng ở đây."""
from .core import models as core_models  # noqa: F401
from .ho_so import models as ho_so_models  # noqa: F401
from .ho_so import san_pham as san_pham_models  # noqa: F401
from .ho_so import don as don_models  # noqa: F401
from .ho_so import chuyen as chuyen_models  # noqa: F401
from .dang_ky_ca import models as dang_ky_ca_models  # noqa: F401
