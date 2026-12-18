import { defineConfig } from 'vite';

export default defineConfig({
  base: '/1337hacktheworld/',
  build: {
    target: 'es2020',
    sourcemap: false
  }
});
