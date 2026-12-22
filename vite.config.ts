import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative assets support both the GitHub Pages subdirectory and the
  // packaged Electron app's restricted custom origin.
  base: './',
  plugins: [react()],
})
