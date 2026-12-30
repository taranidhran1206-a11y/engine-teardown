import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Two pages share one engine. Each is built into a single self-contained file that opens
// from disk, any static host, or an artifact: index.html, and classic.html with --mode classic.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), viteSingleFile()],
  build: { chunkSizeWarningLimit: 3000, emptyOutDir: mode !== 'classic', rollupOptions: { input: mode === 'classic' ? 'classic.html' : 'index.html' } },
}))
