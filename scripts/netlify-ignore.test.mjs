// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { SITE_PATHS, shouldBuild } from './netlify-ignore.mjs';

const REFS = { CACHED_COMMIT_REF: 'old', COMMIT_REF: 'new' };
const ADMIN = { ...REFS, VITE_PUBLIC_SITE_URL: 'https://trip.example' };
const PUBLIC = { ...REFS, VITE_SUPABASE_URL: 'https://db.example' };

/** Files that `entry` imports, directly or not. */
function collectImports(entry, found = new Set()) {
  if (found.has(entry)) return found;
  found.add(entry);
  const source = readFileSync(entry, 'utf8');
  for (const [, id] of source.matchAll(
    /(?:from|import|import\()\s*'([^']+)'/g,
  )) {
    const base = id.startsWith('@/')
      ? path.posix.join('src', id.slice(2))
      : id.startsWith('@admin/')
        ? path.posix.join('admin/src', id.slice(7))
        : id.startsWith('.')
          ? path.posix.join(path.posix.dirname(entry), id)
          : null;
    if (!base) continue;
    const file = ['', '.ts', '.tsx', '/index.ts', '/index.tsx']
      .map((suffix) => base + suffix)
      .find((name) => existsSync(name) && statSync(name).isFile());
    if (!file) throw new Error(`Cannot resolve ${id} in ${entry}`);
    collectImports(file, found);
  }
  return found;
}

describe('netlify ignore script', () => {
  it('lists every shared file the admin site uses', () => {
    const all = [...collectImports('admin/src/main.tsx')];
    const code = all
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    const namespaces = new Set(
      [
        ...code.matchAll(/useTranslation\(\[?'(\w+)'/g),
        ...code.matchAll(/\bt\('(\w+):/g),
      ].map(([, ns]) => ns),
    );
    expect(namespaces).toContain('share');
    // Translations the admin site never shows do not matter.
    const files = all.filter(
      (file) =>
        !file.startsWith('src/i18n/locales/') ||
        namespaces.has(path.posix.basename(file, '.json')),
    );
    expect(files.length).toBeGreaterThan(20);
    const missing = files.filter(
      (file) =>
        !SITE_PATHS.admin.some((p) => file === p || file.startsWith(`${p}/`)),
    );
    expect(missing).toEqual([]);
  });

  it('only lists paths that exist', () => {
    const paths = Object.values(SITE_PATHS).flat();
    expect(paths.filter((p) => !existsSync(p))).toEqual([]);
  });

  it.each([
    ['admin', ADMIN],
    ['public', PUBLIC],
  ])('checks the paths of the %s site', (site, env) => {
    const hasChanges = vi.fn(() => false);
    expect(shouldBuild(env, hasChanges).build).toBe(false);
    expect(hasChanges).toHaveBeenCalledWith('old', 'new', SITE_PATHS[site]);
    expect(shouldBuild(env, () => true).build).toBe(true);
  });

  it('builds when only the parent commit differs', () => {
    expect(shouldBuild(PUBLIC, (from) => from === 'new^').build).toBe(true);
  });

  it('builds when it cannot tell', () => {
    const unchanged = () => false;
    const fail = () => {
      throw new Error('bad object');
    };
    expect(shouldBuild(REFS, unchanged).build).toBe(true);
    expect(shouldBuild(ADMIN, fail).build).toBe(true);
    expect(
      shouldBuild({ ...ADMIN, CACHED_COMMIT_REF: 'new' }, unchanged).build,
    ).toBe(true);
  });
});
