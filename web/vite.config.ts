import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const localStats = path.resolve(here, '../.local/stats.json');

/**
 * Dev only: `?data=local` loads your own aggregates from .local/stats.json
 * (git-ignored, produced by `npm run parse`). Never part of a build.
 */
function localStatsPlugin(): Plugin {
  return {
    name: 'claude-wrapped-local-stats',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__local/stats.json', (_req, res) => {
        if (!fs.existsSync(localStats)) {
          res.statusCode = 404;
          res.end('Run `npm run parse` first to create .local/stats.json');
          return;
        }
        res.setHeader('content-type', 'application/json');
        res.setHeader('cache-control', 'no-store');
        res.end(fs.readFileSync(localStats));
      });
    },
  };
}

export default defineConfig({
  root: here,
  plugins: [react(), localStatsPlugin()],
  server: { host: '127.0.0.1', port: 5173 },
  build: { outDir: path.resolve(here, '../dist/web'), emptyOutDir: true },
});
