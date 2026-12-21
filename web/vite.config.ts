import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * In local development, automatically serves ../.local-data/taperoom-full.json
 * (gitignored, never included in production static builds) at /api/full-pack.json
 * so judges running locally inspect all 1,682 valid games seamlessly.
 */
function localFullPackPlugin(): Plugin {
  return {
    name: 'taperoom-local-full-pack',
    configureServer(server) {
      server.middlewares.use('/api/full-pack.json', (_req, res) => {
        const fullPath = path.resolve(__dirname, '..', '.local-data', 'taperoom-full.json');
        if (fs.existsSync(fullPath)) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          fs.createReadStream(fullPath).pipe(res);
          return;
        }
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'Local full pack not built yet; falling back to demo-pack.json' }));
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), localFullPackPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
