import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [],
    },
  },
  server: {
    port: 5174,
    host: '127.0.0.1',
  },
  assetsInclude: ['**/*.glb', '**/*.mp4'],
});
