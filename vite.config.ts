import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// Every publish gets the next number. The date is the day it was built.
const version = { number: Number(process.env.GITHUB_RUN_NUMBER ?? 0), date: new Date().toISOString().slice(0, 10) }

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  // GitHub Pages serves the app from https://<user>.github.io/my-wardrobe/
  base: '/my-wardrobe/',
  plugins: [
    react(),
    // The open app compares itself with this file, which is never kept offline.
    { name: 'version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(version) }) } },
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
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'], globIgnores: ['**/ort*', 'link-preview.png'], runtimeCaching: [{ urlPattern: /\.(wasm|onnx|mjs)$/, handler: 'CacheFirst', options: { cacheName: 'cutout', expiration: { maxEntries: 4 } } }] },
    }),
  ],
  worker: { format: 'es' },
  test: { include: ['tests/*.test.ts'] },
})
