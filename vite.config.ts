import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'SIMURGH_');
  // The browser only talks to this server, so simurgh-core needs no CORS setup.
  const proxy = {
    '/api': { target: env.SIMURGH_CORE_URL || 'http://localhost:8080', changeOrigin: true },
  };

  return {
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { port: 4173, proxy },
    test: { environment: 'jsdom' },
  };
});
