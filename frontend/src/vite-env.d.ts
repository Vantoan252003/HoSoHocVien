/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Địa chỉ máy chủ API, ví dụ https://api.example.com. Để trống = cùng địa chỉ trang. */
  readonly VITE_API_URL?: string
}
interface ImportMeta {
  readonly env: ImportMetaEnv
}
