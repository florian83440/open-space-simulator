/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // PHP 8.3 (WebAssembly) tourne dans un Worker module : le binaire est référencé par
  // `new URL(…, import.meta.url)`, que le pré-bundling casserait. @php-wasm/universal, lui, doit
  // rester pré-bundlé : il dépend de modules CommonJS (ini).
  optimizeDeps: { exclude: ['@php-wasm/web-8-3'] },
  worker: { format: 'es' },
  test: {
    environment: 'node',
  },
})
