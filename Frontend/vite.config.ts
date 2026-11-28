/*
 * vite.config.ts — Configurazione di Vite (Build Tool + Dev Server)
 *
 * Il proxy è fondamentale per lo sviluppo locale:
 *   /api/* → http://localhost:8000  (strip /api, forward al backend FastAPI)
 *   /ws/*  → ws://localhost:8000    (WebSocket, forwarded con protocollo upgrade)
 *
 * In produzione (Docker) è Nginx a fare questo lavoro (vedi frontend/nginx.conf).
 * Il codice sorgente usa sempre path relativi (/api/..., /ws/...) — funziona
 * in entrambi gli ambienti senza modifiche.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // REST API: /api/matches → http://localhost:8000/matches
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      // WebSocket: /ws/matches/xxx → ws://localhost:8000/ws/matches/xxx
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true,          // abilita il proxy WebSocket
        changeOrigin: true,
      },
    },
  },
});
