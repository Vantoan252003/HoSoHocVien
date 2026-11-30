import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Giao diện chạy riêng. Mọi gọi /api được chuyển sang máy chủ Python (API_PROXY, mặc định cổng 8000).
//   npm run dev      sửa code, tự tải lại   → http://127.0.0.1:5173
//   npm run start    bản đã build (hằng ngày) → http://127.0.0.1:3000
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const proxy = { '/api': env.API_PROXY || 'http://127.0.0.1:8000' }
  return {
    plugins: [react()],
    server: { host: '127.0.0.1', port: 5173, proxy },
    preview: { host: '127.0.0.1', port: 3000, strictPort: true, proxy },
  }
})
