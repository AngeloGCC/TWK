import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const ghRepo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = process.env.VITE_BASE_PATH ?? (ghRepo ? `/${ghRepo}/` : './');

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['twk-icon.svg', 'twk-icon.png', 'atlas-cities.json'],
      manifest: {
        name: 'TWK — Three Wise Kings',
        short_name: 'TWK',
        description: 'Software de Astrologia Ocidental Tradicional 100% offline com efemérides embutidas.',
        theme_color: '#0b0e14',
        background_color: '#0b0e14',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'twk-icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: 'twk-icon.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,wasm,data,woff2,json}'],
        globIgnores: ['manual.html', 'manual-img/**'],
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.endsWith('/manual.html') || url.pathname.includes('/manual-img/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'twk-manual-cache',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  optimizeDeps: {
    exclude: ['swisseph-wasm'],
  },
  build: {
    target: 'es2022',
  },
});
