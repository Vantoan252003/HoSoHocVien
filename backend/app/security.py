"""Mã đăng nhập 6 số và phiên đăng nhập.

Mã chỉ đăng nhập bằng 6 số (không có tên), nên máy phải tìm được người theo mã: lưu HMAC-SHA256(khoá bí mật, mã).
Khoá bí mật (SECRET_KEY) nằm trong backend/.env, không nằm trong cơ sở dữ liệu. Không bao giờ lưu mã gốc.
Nhập sai 5 lần liền (theo máy) thì khoá 15 phút.
"""
from __future__ import annotations

import hashlib
import hmac
import re
import secrets

from .config import get_settings


def hash_code(code: str) -> str:
    key = get_settings().secret_key.encode()
    return hmac.new(key, code.encode(), hashlib.sha256).hexdigest()


def weak_code(c: str) -> bool:
    return bool(
        re.fullmatch(r"(\d)\1{5}", c)
        or c in "0123456789"
        or c in "9876543210"
        or re.fullmatch(r"(\d\d)\1\1", c)
        or re.fullmatch(r"(\d{3})\1", c)
    )


def new_code(taken_hashes: set[str] | None = None) -> str:
    taken_hashes = taken_hashes or set()
    while True:
        c = str(100000 + secrets.randbelow(900000))
        if not weak_code(c) and hash_code(c) not in taken_hashes:
            return c


def new_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
