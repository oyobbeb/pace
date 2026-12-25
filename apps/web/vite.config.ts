import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const desktop = mode === 'desktop'
  return {
    base: desktop ? './' : '/',
    plugins: [
      react(),
      desktop && {
        name: 'pace-bundled-webview',
        transformIndexHtml: {
          order: 'post',
          // WKWebView loads these bundled assets from disk. Classic scripts can
          // load without a file-origin module fetch or an embedded HTTP server.
          handler: html => html.replace(/<script type="module" crossorigin/g, '<script defer')
            .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
        },
      },
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': 'http://127.0.0.1:8080',
        '/healthz': 'http://localhost:8080',
        '/graphql': 'http://localhost:8080',
        '/sync': { target: 'ws://localhost:8080', ws: true },
      },
    },
    build: desktop ? {
      outDir: '../../desktop/dist/web',
      emptyOutDir: true,
      modulePreload: false,
      target: 'safari16',
      rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
    } : { outDir: 'dist' },
  }
})
