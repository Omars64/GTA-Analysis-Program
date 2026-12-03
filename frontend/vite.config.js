import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'gta-intel-version',
      transformIndexHtml() {
        return [{ tag: 'meta', attrs: { name: 'gta-intel-version', content: version } }]
      },
    },
  ],
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://127.0.0.1:5000', changeOrigin: false } },
  },
})
