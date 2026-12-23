import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative assets support both the GitHub Pages subdirectory and the
  // packaged Electron app's restricted custom origin.
  base: './',
  plugins: [react(), {
    name: 'production-connection-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler: () => [{
        tag: 'meta', injectTo: 'head-prepend', attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://api.github.com https://raw.githubusercontent.com https://api.supabase.com https://firebase.googleapis.com https://xakzdffhoysjycqjzmrz.supabase.co; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
        }
      }]
    }
  }],
})
