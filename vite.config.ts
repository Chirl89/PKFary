/// <reference types="vitest/config" />
import fs from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const appVersion = fs.readFileSync(new URL('./VERSION', import.meta.url), 'utf8').trim() || '0.7.0';
const basePath = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'PKFary — Zona Safari Pokémon',
        short_name: 'PKFary',
        description: 'Gestión de Zona Safari Pokémon, cría genética, hábitats y expediciones basado en ChirlGold.',
        theme_color: '#202731',
        background_color: '#202731',
        display: 'standalone',
        orientation: 'any',
        start_url: basePath,
        scope: basePath,
        lang: 'es',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        globIgnores: ['**/followers/**', '**/habitats/**', '**/breeding/**', '**/battle/**', '**/arenas/**'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /\/habitats\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pkfary-habitats-hgss-v3',
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/breeding\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pkfary-breeding-hgss-v2',
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/arenas\/[a-z0-9_-]+\.(?:webp|png)(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pkfary-arenas-hgss-v1',
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/battle\/(?:shiny\/)?(?:\d+|safari_ball)\.png$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pkfary-battle-hgss-v1',
              expiration: {
                maxEntries: 2500,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/followers\/(?:shiny\/)?\d+\.png$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pkfary-followers-hgss-v1',
              expiration: {
                maxEntries: 2500,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/play\.pokemonshowdown\.com\/sprites\/gen5(?:-shiny)?\/.*\.png$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'pkfary-sprites-gen5-v1',
              expiration: {
                maxEntries: 2500,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('src/data/species.json') || id.includes('src\\data\\species.json')) {
            return 'species-data';
          }
          if (
            id.includes('src/data/moves.json') ||
            id.includes('src\\data\\moves.json') ||
            id.includes('src/data/learnsets.json') ||
            id.includes('src\\data\\learnsets.json') ||
            id.includes('src/data/league.ts') ||
            id.includes('src\\data\\league.ts')
          ) {
            return 'battle-data';
          }
          if (id.includes('node_modules/@firebase/firestore') || id.includes('node_modules/firebase/firestore')) {
            return 'firebase-firestore';
          }
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase-auth';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
