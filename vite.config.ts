import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ command }) => {
  const https = command === 'serve' && process.env.VITE_HTTPS === 'true';
  return {
    server: { host: true },
    test: {
      // Tests must not depend on, or reach, the project in the local .env.
      env: {
        VITE_SUPABASE_URL: 'http://localhost:54321',
        VITE_SUPABASE_ANON_KEY: 'test-key',
      },
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    plugins: [
      ...(https ? [basicSsl()] : []),
      react(),
      tailwindcss(),
      VitePWA({
        // main.tsx decides when an update may reload the page.
        registerType: 'prompt',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        workbox: {
          // Make sure the browser never keeps serving assets/caches from a
          // previous deployment once a new service worker takes over.
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          importScripts: ['sw-takeover.js'],
          runtimeCaching: [
            {
              // Photos already seen stay available offline.
              urlPattern: ({ url }) =>
                /\/storage\/v1\/(object|render\/image)\/sign\/memory-images\//.test(
                  url.pathname,
                ),
              handler: 'CacheFirst',
              options: {
                cacheName: 'memory-images',
                expiration: {
                  maxEntries: 400,
                  maxAgeSeconds: 60 * 24 * 60 * 60,
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [200] },
                plugins: [
                  {
                    // Signed URLs change every hour; the photo does not.
                    cacheKeyWillBeUsed: async ({ request }) => {
                      const url = new URL(request.url);
                      const variant = url.searchParams.get('v');
                      return `${url.origin}${url.pathname}?v=${variant}`;
                    },
                  },
                ],
              },
            },
          ],
        },
        manifest: {
          name: 'Memory Trip',
          short_name: 'MemoryTrip',
          description: 'Lưu giữ những kỷ niệm đáng nhớ trong mỗi chuyến đi',
          theme_color: '#aa3bff',
          icons: [
            {
              src: 'favicon.png',
              sizes: 'any',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'favicon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'favicon.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'favicon.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
      }),
    ],
  };
});
