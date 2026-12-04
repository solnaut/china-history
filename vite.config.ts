import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { readFileSync } from 'node:fs'
import metadata from './package.json'

const rawBase = process.env.VITE_BASE_PATH || './'
const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
const androidGradle = readFileSync(new URL('./android/app/build.gradle', import.meta.url), 'utf8')

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(metadata.version),
    __ANDROID_VERSION_CODE__: Number(androidGradle.match(/^\s*versionCode\s+(\d+)/m)?.[1]),
  },
  plugins: [react(), tailwindcss()],
  build: {
    outDir: process.env.VITE_OUT_DIR || 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          view: ['react','react-dom/client','framer-motion'],
          basemap: ['world-atlas/countries-110m.json','topojson-client','d3-geo'],
        },
      },
    },
  },
})

