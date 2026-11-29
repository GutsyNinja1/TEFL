// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pwaOptions, basePath } from '../../pwa.config';

const root = join(__dirname, '..', '..');

describe('PWA options', () => {
  it('updates the service worker automatically', () => {
    expect(pwaOptions.registerType).toBe('autoUpdate');
  });

  it('names the app "Mr. Isaac\'s English Book" and runs full-screen', () => {
    const manifest = pwaOptions.manifest as Record<string, unknown>;
    expect(manifest.name).toBe("Mr. Isaac's English Book");
    expect(manifest.display).toBe('standalone');
  });

  it('lists placeholder icons that exist in public/', () => {
    const icons = (pwaOptions.manifest as { icons: { src: string }[] }).icons;
    expect(icons.length).toBeGreaterThan(0);
    for (const icon of icons) {
      expect(existsSync(join(root, 'public', icon.src))).toBe(true);
    }
  });

  it('precaches the app shell, content and images', () => {
    const patterns = pwaOptions.workbox?.globPatterns ?? [];
    const joined = patterns.join(' ');
    for (const ext of ['js', 'css', 'html', 'json', 'png', 'webp', 'svg']) {
      expect(joined).toContain(ext);
    }
  });

  it('falls back to index.html for offline navigation', () => {
    expect(pwaOptions.workbox?.navigateFallback).toBe('index.html');
  });
});

describe('basePath', () => {
  it('is "/" when no repo name is given', () => {
    expect(basePath(undefined)).toBe('/');
    expect(basePath('')).toBe('/');
  });

  it('wraps the repo name in slashes', () => {
    expect(basePath('young-learner-book')).toBe('/young-learner-book/');
    expect(basePath('/young-learner-book/')).toBe('/young-learner-book/');
  });
});

describe('deploy workflow', () => {
  const file = join(root, '.github', 'workflows', 'deploy.yml');

  it('exists', () => {
    expect(existsSync(file)).toBe(true);
  });

  it('builds on push to main and deploys to GitHub Pages with the repo name as base', () => {
    const yml = readFileSync(file, 'utf8');
    expect(yml).toMatch(/push:\s*\n\s*branches:\s*\[\s*main\s*\]/);
    expect(yml).toContain('npm test');
    expect(yml).toContain('npm run build');
    expect(yml).toContain('BASE_PATH: ${{ github.event.repository.name }}');
    expect(yml).toContain('actions/deploy-pages');
  });
});
