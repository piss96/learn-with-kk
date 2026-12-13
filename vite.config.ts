import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'emit-standalone-dist-index',
      closeBundle() {
        const rootHtmlPath = path.resolve(import.meta.dirname, 'index.html');
        const distHtmlPath = path.resolve(import.meta.dirname, 'dist/index.html');
        if (!fs.existsSync(rootHtmlPath) || !fs.existsSync(path.dirname(distHtmlPath))) return;
        const raw = fs.readFileSync(rootHtmlPath, 'utf-8');
        const prodHtml = raw
          .replace('</head>', '    <link rel="stylesheet" href="./app.css" />\n  </head>')
          .replace(
            /<script id="lwkk-boot"[\s\S]*?<\/script>/,
            '<script type="module" src="./app.js"></script>'
          );
        fs.writeFileSync(distHtmlPath, prodHtml, 'utf-8');
      },
    },
  ],
  experimental: {
    renderBuiltUrl(filename, { hostType }) {
      if (hostType === 'js') {
        return { runtime: `new URL(${JSON.stringify('./' + filename)}, import.meta.url).href` };
      }
      return { relative: true };
    },
  },
  build: {
    target: 'esnext',
    cssCodeSplit: false,
    rollupOptions: {
      input: path.resolve(import.meta.dirname, 'src/main.tsx'),
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.some((n) => n.endsWith('.css')) || assetInfo.name?.endsWith('.css')) {
            return 'app.css';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
});
