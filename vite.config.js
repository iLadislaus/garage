import { defineConfig } from 'vite';

// VITE_BASE: путь сайта. Для GitHub Pages это /garage/, для Cloudflare Pages /.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  server: { host: true },
  build: { target: 'es2022' },
});
