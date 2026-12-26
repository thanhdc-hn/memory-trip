import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(root, '..');

export default defineConfig(({ mode }) => {
  // Without it, invite links and QR codes would point to the admin site.
  const { VITE_PUBLIC_SITE_URL } = loadEnv(mode, repoRoot);
  if (!URL.canParse(VITE_PUBLIC_SITE_URL ?? ''))
    throw new Error('Set VITE_PUBLIC_SITE_URL to the URL of the public app.');

  return {
    root,
    envDir: repoRoot,
    server: { host: true, port: 5174, strictPort: true },
    resolve: {
      alias: {
        '@admin': path.resolve(root, 'src'),
        '@': path.resolve(repoRoot, 'src'),
      },
    },
    plugins: [react(), tailwindcss()],
  };
});
