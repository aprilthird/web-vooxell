/// <reference types="vitest/config" />
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';

// Vite en modo librería: genera un único bundle ESM (dist/index.js) + dist/styles.css.
// React y su runtime JSX quedan fuera del bundle (peerDependencies): la app aporta su copia.
export default defineConfig({
  plugins: [
    react(),
    svgr({
      include: '**/*.svg?react',
      svgrOptions: {
        icon: true,
        svgProps: { 'aria-hidden': 'true', focusable: 'false' },
      },
    }),
  ],
  css: {
    modules: {
      // Prefijo estable para depurar; el hash evita colisiones con la app.
      generateScopedName: 'vx-[local]-[hash:base64:5]',
    },
  },
  build: {
    lib: {
      entry: resolve(import.meta.dirname, 'src/index.ts'),
      formats: ['es'],
      fileName: 'index',
      cssFileName: 'styles',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    },
    sourcemap: true,
    emptyOutDir: true,
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
