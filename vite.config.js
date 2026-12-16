import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const BASE = '/study-mane-no-kanji-workshop/'

export default defineConfig({
  base: BASE,
  plugins: [vue()],
  build: {
    outDir: 'output',
    emptyOutDir: true,
    chunkSizeWarningLimit: 650,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
})
