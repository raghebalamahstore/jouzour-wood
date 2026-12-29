import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The 3D lamp brings three.js. It loads later, on its own
  build: { chunkSizeWarningLimit: 700 },
});
