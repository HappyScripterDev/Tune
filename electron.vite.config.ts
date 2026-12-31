import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

const alias = { '@shared': resolve('src/shared') }

export default defineConfig({
  main: { resolve: { alias } },
  preload: {
    resolve: { alias },
    build: {
      rollupOptions: {
        input: { app: resolve('src/preload/app.ts'), player: resolve('src/preload/player.ts'), bar: resolve('src/preload/bar.ts') },
        // Preloads in einer Sandbox muessen CommonJS sein
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    resolve: { alias },
    plugins: [
      react(),
      tailwindcss(),
      // Der Websocket in der CSP ist nur fuer den Entwicklungsserver
      { name: 'strict-csp', apply: 'build', transformIndexHtml: (html) => html.replaceAll(" ws:", '') },
    ],
    build: { rollupOptions: { input: { index: resolve('src/renderer/index.html'), player: resolve('src/renderer/player.html'), bar: resolve('src/renderer/bar.html') } } },
  },
})
