import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// En développement, /api et /media sont relayés vers l'API Node (port 8000 par défaut).
const target = process.env.VITE_DEV_API || 'http://localhost:8000';
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': target, '/media': target } },
  test: { environment: 'node', include: ['tests/**/*.test.{js,jsx}'] },
});
