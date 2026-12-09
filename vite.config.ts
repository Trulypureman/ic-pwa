import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

/** Every file in a folder, as paths relative to it. */
function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full).map((f) => join(name, f)) : [name];
  });
}

/**
 * Fills in the service worker's file list and version after each build,
 * so phones download the new version automatically.
 */
function serviceWorkerManifest(): Plugin {
  let outDir = 'dist';
  return {
    name: 'synly-service-worker-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const swPath = join(outDir, 'sw.js');
      const files = listFiles(outDir)
        .map((f) => relative('.', f).split('\\').join('/'))
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map'))
        .sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(outDir, f)));
      const sw = readFileSync(swPath, 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 10))
        .replace('__FILES__', JSON.stringify(['./', ...files]));
      writeFileSync(swPath, sw);
    },
  };
}

export default defineConfig({
  // Relative paths so the app works at https://<user>.github.io/<repo>/
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  plugins: [serviceWorkerManifest()],
  test: {
    // fast unit tests only; browser tests live in tests/e2e (Playwright)
    include: ['tests/unit/**/*.test.ts'],
  },
});
