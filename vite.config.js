import { defineConfig } from 'vite';

// Номер сборки: приложение на экране «Домой» сверяет его с version.json и само перезагружается,
// когда вышла новая версия (iPhone держит открытое приложение часами).
const BUILD = new Date().toISOString();

// VITE_BASE: путь сайта. Для GitHub Pages это /garage/, для Cloudflare Pages /.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  server: { host: true },
  build: { target: 'es2022' },
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [{
    name: 'garage-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD }) });
    },
  }],
});
