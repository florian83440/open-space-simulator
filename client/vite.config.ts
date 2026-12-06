/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  // Version affichée sur l'écran d'accueil.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // PHP 8.3 (WebAssembly) tourne dans un Worker module : le binaire est référencé par
  // `new URL(…, import.meta.url)`, que le pré-bundling casserait. @php-wasm/universal, lui, doit
  // rester pré-bundlé : il dépend de modules CommonJS (ini).
  optimizeDeps: { exclude: ['@php-wasm/web-8-3'] },
  worker: { format: 'es' },
  // Bêta en salle : le jeu est servi à tout le réseau local (host) et Vite relaie la WebSocket
  // de la partie vers le serveur (cd server && npm run dev, port 2567).
  server: {
    host: true,
    proxy: { '/ws': { target: 'ws://localhost:2567', ws: true } },
  },
  test: {
    environment: 'node',
  },
})
