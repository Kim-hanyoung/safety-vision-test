import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,

    // ✅ ngrok 도메인 허용 (둘 중 하나 선택)
    // A) 전부 허용
    allowedHosts: true,
    // B) 화이트리스트 방식 (원한다면)
    // allowedHosts: ['.ngrok-free.app', '.ngrok.app', '.ngrok.io'],

    proxy: {
      '/detect': { target: 'http://192.168.0.25:8000', changeOrigin: true },
      '/model' : { target: 'http://192.168.0.25:8000', changeOrigin: true },
      '/health': { target: 'http://192.168.0.25:8000', changeOrigin: true },
    },

    // 🔧 HMR(개발용 핫리로드) 웹소켓이 HTTPS 프록시 뒤에서도 붙도록
    hmr: {
      clientPort: 443,   // ngrok는 443으로 들어와서 내부 5173으로 포워딩됨
      protocol: 'wss'
      // host는 생략해도 현재 페이지 호스트를 사용함
    }
  }
})
