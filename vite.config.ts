import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  esbuild: { legalComments: 'none', drop: ['debugger'] },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
