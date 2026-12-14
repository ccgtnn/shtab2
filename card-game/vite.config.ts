import { defineConfig } from 'vite'
export default defineConfig({
  base: '/shtab2/card-game/',
  build: { rollupOptions: { input: 'sandbox/index.html' } },
})
