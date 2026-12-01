import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { computeSubpathRedirect, normalizeViteBase } from './src/core/config/routerBase.ts';

const viteBase = normalizeViteBase(process.env.VITE_BASE_PATH);

/**
 * Redirige `/boveda` (sin barra final) -> `/boveda/` en `vite dev` y `vite preview`
 * preservando el querystring, evitando el 404 de `baseMiddleware` en Vite 8.
 */
function subpathRedirectPlugin(base: string): Plugin {
  const middleware = (
    req: { url?: string },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void },
    next: () => void
  ) => {
    const target = computeSubpathRedirect(req.url, base);
    if (target) {
      res.statusCode = 302;
      res.setHeader('Location', target);
      res.end();
      return;
    }
    next();
  };

  return {
    name: 'boveda-subpath-redirect',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: viteBase,
  plugins: [subpathRedirectPlugin(viteBase), react()],
  server: {
    port: 5173,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-router',
              test: /node_modules[\\/]react-router[\\/]/,
              priority: 25,
            },
            {
              name: 'vendor-query',
              test: /node_modules[\\/]@tanstack[\\/]/,
              priority: 25,
            },
            {
              name: 'vendor-radix',
              test: /node_modules[\\/]@radix-ui[\\/]/,
              priority: 20,
            },
            {
              name: 'vendor-icons',
              test: /node_modules[\\/]lucide-react[\\/]/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    testTimeout: 15000,
    maxWorkers: 4,
    exclude: ['node_modules/**', 'dist/**', 'tests/contracts/**'],
  },
});
