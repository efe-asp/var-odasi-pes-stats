import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { sqliteApiPlugin } from './server/api.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), sqliteApiPlugin()],
  server: { host: true, port: 3000, strictPort: true, allowedHosts: true },
})
