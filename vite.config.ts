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
        // Registered in src/lib/app-version.ts, which also handles updates.
        injectRegister: false,
        includeManifestIcons: false,
        workbox: {
          // The app is not precached: that would show the old version first
          // after every deploy.
          globPatterns: [],
          navigateFallback: null,
          clientsClaim: true,
          importScripts: ['sw-takeover.js'],
          runtimeCaching: [
            {
              // Always the latest page. The copy is for offline or very slow
              // networks, and only app-version.ts writes it.
              urlPattern: ({ request, url }) =>
                request.mode === 'navigate' && !/\.\w+$/.test(url.pathname),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'app-shell',
                networkTimeoutSeconds: 3,
                plugins: [
                  {
                    cacheKeyWillBeUsed: async () => '/index.html',
                    cacheWillUpdate: async () => null,
                  },
                ],
              },
            },
            {
              urlPattern: ({ sameOrigin, url }) =>
                sameOrigin && url.pathname.startsWith('/assets/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'app-assets',
                // About two versions. No max age: file names are hashed.
                expiration: { maxEntries: 80 },
                plugins: [
                  {
                    // A host may answer a missing file with index.html.
                    cacheWillUpdate: async ({ response }) =>
                      response.status === 200 &&
                      !response.headers
                        .get('content-type')
                        ?.includes('text/html')
                        ? response
                        : null,
                  },
                ],
              },
            },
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
