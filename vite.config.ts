import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { handleApiRequest } from './server/index.mjs';

function kanjiSenseiApiPlugin(): Plugin {
  return {
    name: 'kanjisensei-auth-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/api/')) {
          void handleApiRequest(req, res, next);
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.startsWith('/api/')) {
          void handleApiRequest(req, res, next);
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), kanjiSenseiApiPlugin(), viteSingleFile()],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
});
