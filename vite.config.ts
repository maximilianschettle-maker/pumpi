import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './': die App läuft unter jedem Pfad (GitHub Pages /<repo>/), Routing über den Hash.
export default defineConfig({
  base: './',
  plugins: [react()],
})
