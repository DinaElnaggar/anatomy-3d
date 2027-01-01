import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Anatomy 3D',
        short_name: 'Anatomy 3D',
        description: 'Interactive 3D atlas of the human skeleton, joints, muscles, nerves and organs.',
        theme_color: '#14171c',
        background_color: '#14171c',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // App shell + part lists are cached on install; the large 3D models and
        // descriptions are cached the first time they are opened.
        globPatterns: ['**/*.{js,mjs,wasm,css,html,svg,png,webmanifest}', 'data/*.json'],
        // blosc, lz4, zstd: zarr readers inside NiiVue that this app never uses
        globIgnores: ['desc/**', 'assets/{blosc,lz4,zstd}-*.js'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/models/'),
            handler: 'CacheFirst',
            options: { cacheName: 'models', expiration: { maxEntries: 10 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/desc/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'descriptions', expiration: { maxEntries: 1000 } },
          },
        ],
      },
    }),
  ],
  // its web worker is lost when the dev server pre-bundles it
  optimizeDeps: { exclude: ['@niivue/dcm2niix'] },
  worker: { format: 'es' },
  build: {
    chunkSizeWarningLimit: 1500,
  },
});
