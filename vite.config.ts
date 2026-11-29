/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { basePath, pwaOptions } from './pwa.config';

export default defineConfig({
  base: basePath(process.env.BASE_PATH),
  plugins: [preact(), VitePWA(pwaOptions)],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
