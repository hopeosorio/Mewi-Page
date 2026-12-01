import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import compression from 'vite-plugin-compression';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function htmlIncludePlugin() {
  return {
    name: 'html-include',
    transformIndexHtml(html) {
      return html.replace(/<!--\s*@include\s+([\w\/.\-]+)\s*-->/g, (match, file) => {
        try {
          return fs.readFileSync(path.resolve(__dirname, file), 'utf-8');
        } catch (e) {
          return `<!-- include not found: ${file} -->`;
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [
    htmlIncludePlugin(),
    compression({ algorithm: 'gzip' }),
    compression({ algorithm: 'brotliCompress', ext: '.br' }),
  ],
  server: {
    port: 3000,
    open: true,
    host: true
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: 'index.html',
        privacidad: 'privacidad.html',
        soporte: 'soporte.html',
        'eliminar-cuenta': 'eliminar-cuenta.html',
        wifi: 'wifi.html',
        'wifi-terminos': 'wifi-terminos.html',
      }
    }
  },
  optimizeDeps: {
    include: ['gsap'],
    // maplibre-gl arranca su Web Worker con new URL(..., import.meta.url). El
    // prebundle de esbuild reescribe esa URL y el worker nunca levanta: el
    // estilo carga pero los tiles se quedan colgados, sin error. Excluirlo lo
    // deja servirse como ESM tal cual.
    exclude: ['maplibre-gl', '@maplibre/maplibre-gl-leaflet']
  }
});
