import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:8080',
        changeOrigin: true,
        rewrite: (path) => path,
      }
    }
  },
  build: {
    // Keep default Vite chunking; custom manual chunking caused runtime issues in production
    // Use esbuild minifier to avoid extra terser dependency in CI/deploy
    minify: 'esbuild',
  },
})
