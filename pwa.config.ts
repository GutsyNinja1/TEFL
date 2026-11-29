import type { VitePWAOptions } from 'vite-plugin-pwa';

/** GitHub Pages serves the app from /<repo-name>/; locally it is "/". */
export function basePath(repoName: string | undefined): string {
  const name = (repoName ?? '').replace(/^\/+|\/+$/g, '');
  return name ? `/${name}/` : '/';
}

export const pwaOptions: Partial<VitePWAOptions> = {
  registerType: 'autoUpdate',
  injectRegister: 'auto',
  includeAssets: ['icons/*.svg', 'icons/*.png', 'images/**/*'],
  manifest: {
    name: "Mr. Isaac's English Book",
    short_name: 'English Book',
    description: "Mr. Isaac's English coursebook: lessons, home practice and printable pages.",
    lang: 'en',
    display: 'standalone',
    orientation: 'any',
    start_url: '.',
    scope: '.',
    background_color: '#fffdf7',
    theme_color: '#2f6fde',
    // Placeholder icons until the ChatGPT artwork exists (Task 15).
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  },
  workbox: {
    // Units are bundled into the JS by import.meta.glob; images live in public/images.
    globPatterns: ['**/*.{js,css,html,json,webmanifest,png,webp,jpg,svg,ico}'],
    navigateFallback: 'index.html',
    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
    cleanupOutdatedCaches: true,
  },
};
