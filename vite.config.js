import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 상대 경로를 사용하므로 username.github.io/repository/ 형태의 Pages에서도 동작합니다.
export default defineConfig({
  base: './',
  plugins: [react()],
})
