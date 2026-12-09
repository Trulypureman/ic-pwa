import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Layering rule (see docs/adr/0002-folder-layout.md):
 *   app/  may use features/ and core/
 *   features/ may use core/ (and files in their own folder)
 *   core/ uses only core/
 */
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? files(join(dir, d.name)) : d.name.endsWith('.ts') ? [join(dir, d.name)] : [],
  );
const imports = (f: string) => [...readFileSync(f, 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]);

describe('folder layering', () => {
  it('core never imports features or app', () => {
    for (const f of files('src/core'))
      for (const i of imports(f)) expect(i, `${f} imports ${i}`).not.toMatch(/features|\/app\//);
  });
  it('features never import app', () => {
    for (const f of files('src/features'))
      for (const i of imports(f)) expect(i, `${f} imports ${i}`).not.toMatch(/\/app\//);
  });
});
