import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API = process.env.BRECHA_API ?? 'http://localhost:3030'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    host: true,
    proxy: {
      '/api': API,
      '/ws': { target: API.replace('http', 'ws'), ws: true },
    },
  },
})
