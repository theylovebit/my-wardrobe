import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // GitHub Pages serves the app from https://<user>.github.io/my-wardrobe/
  base: '/my-wardrobe/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        name: 'My Wardrobe',
        short_name: 'Wardrobe',
        description: 'Your pieces, your fits and your next ideas, all in one place.',
        // What holding down the app's icon offers.
        shortcuts: [
          { name: 'New fit', url: './#fit', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Outfits', url: './#outfits', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'To buy', url: './#buy', icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
        ],
        display: 'standalone',
        background_color: '#181417',
        theme_color: '#181417',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // The background remover is large and loads only when it is first used.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['**/ort*', 'link-preview.png'], runtimeCaching: [{ urlPattern: /\.(wasm|onnx|mjs)$/, handler: 'CacheFirst', options: { cacheName: 'cutout', expiration: { maxEntries: 4 } } }] },
    }),
  ],
  worker: { format: 'es' },
  test: { include: ['tests/*.test.ts'] },
})
