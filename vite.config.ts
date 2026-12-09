import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
    watch: {
      ignored: ['**/target-repo/**', '**/data/**', '**/server/**'],
    },
    proxy: {
      '/api': 'http://localhost:4000',
      '/target': 'http://localhost:4000',
    },
  },
})

