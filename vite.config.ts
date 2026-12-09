import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';

const rootDir = import.meta.dirname;

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      viteSingleFile(),
      // Copies src/assets into dist/ and mirrors the self-contained single-file
      // dist/index.html into docs/index.html for GitHub Pages compatibility.
      {
        name: 'copy-unbundled-src-assets-and-docs',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const distIndex = path.join(distDir, 'index.html');
          const docsDir = path.resolve(rootDir, 'docs');
          if (fs.existsSync(distIndex)) {
            const rawHtml = fs.readFileSync(distIndex, 'utf8');
            const sanitizedHtml = rawHtml.replace(
              /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g,
              (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`
            );
            if (sanitizedHtml !== rawHtml) {
              fs.writeFileSync(distIndex, sanitizedHtml, 'utf8');
            }
            fs.mkdirSync(docsDir, {recursive: true});
            fs.copyFileSync(distIndex, path.join(docsDir, 'index.html'));
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
