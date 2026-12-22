import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // The standalone landing site uses plain CSS, independent of the Next app.
  css: { postcss: { plugins: [] } },
  plugins: [react()],
})
