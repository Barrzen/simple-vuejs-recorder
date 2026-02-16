import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
const apiPort = Number(process.env.RECORDER_API_PORT) || 5174

export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api': {
        target: `http://localhost:${apiPort}`,
        changeOrigin: true,
      },
      '/temp-recordings': {
        target: `http://localhost:${apiPort}`,
        changeOrigin: true,
      },
    },
  },
})
