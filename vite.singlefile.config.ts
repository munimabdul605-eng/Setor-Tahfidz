import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {viteSingleFile} from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  define: {
    'import.meta.env.VITE_SINGLEFILE_OFFLINE': JSON.stringify('true'),
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
      'virtual:pwa-register': path.resolve(import.meta.dirname, 'src/utils/pwaRegisterShim.ts'),
    },
  },
  build: {
    outDir: 'dist-singlefile',
    emptyOutDir: true,
    copyPublicDir: false,
  },
});
