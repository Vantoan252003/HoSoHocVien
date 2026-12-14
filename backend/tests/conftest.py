"""Chung cho mọi bài kiểm: không để bài nào gọi nhầm sang máy chủ Trợ lý đang chạy thật (lưu bảo lưu là web gọi, 14/12)."""
import os

os.environ["TRO_LY_URL"] = "http://127.0.0.1:9"
