import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { crearManejadorHttpRanking } from './server/ranking.mjs';

/** Middleware local para probar /api/ranking en desarrollo y preview exactamente igual que en Docker */
function pluginApiRankingLocal(): Plugin {
  const rutaLocal = path.resolve('.ranking-dev.json');
  const manejar = crearManejadorHttpRanking(rutaLocal);

  return {
    name: 'api-ranking-local',
    configureServer(server) {
      server.middlewares.use('/api/ranking', (req, res) => {
        void manejar(req, res);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/ranking', (req, res) => {
        void manejar(req, res);
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [pluginApiRankingLocal()],
  server: {
    host: true,
    port: 5173,
    strictPort: false,
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
