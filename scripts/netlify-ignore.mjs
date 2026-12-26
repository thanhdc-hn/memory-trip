// Netlify runs this before a build: exit code 0 skips the build, 1 runs it.
// Only Node built-ins work here, dependencies are not installed yet.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SHARED = [
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.json',
];

// The admin bundle holds every translation, but only shows these.
const ADMIN_LOCALES = ['en', 'ja', 'vi'].flatMap((language) =>
  ['common', 'share'].map((ns) => `src/i18n/locales/${language}/${ns}.json`),
);

export const SITE_PATHS = {
  public: ['src', 'public', 'index.html', 'vite.config.ts', ...SHARED],
  // Files in src/ that the admin site uses. The test fails if one is missing.
  admin: [
    'admin',
    'src/components/share',
    'src/components/ui',
    'src/hooks/use-toast.ts',
    'src/i18n/index.ts',
    'src/i18n/resources.ts',
    ...ADMIN_LOCALES,
    'src/lib/utils.ts',
    'src/style.css',
    'src/utils/constants.ts',
    'src/utils/invite-url.ts',
    'src/utils/slugify.ts',
    'src/utils/storage.ts',
    ...SHARED,
  ],
};

const NOT_DEPLOYED = [
  ':(exclude,glob)**/*.test.*',
  ':(exclude)src/test',
  ':(exclude)admin/netlify.toml',
];

export function detectSite(env) {
  // Only the admin site has this variable, and it cannot build without it.
  if (env.VITE_PUBLIC_SITE_URL) return 'admin';
  if (env.VITE_SUPABASE_URL) return 'public';
  return null;
}

/** `hasChanges(from, to, paths)` may throw, which also means "build". */
export function shouldBuild(env, hasChanges) {
  const site = detectSite(env);
  const { CACHED_COMMIT_REF: lastBuilt, COMMIT_REF: current } = env;

  if (!site) return { build: true, reason: 'unknown site' };
  // Same commit: deployed by hand, or without cache.
  if (!lastBuilt || !current || lastBuilt === current)
    return { build: true, reason: `${site}: requested deploy` };

  try {
    // The parent is checked too, in case the last build was a preview that
    // already contained these changes.
    const changed = [lastBuilt, `${current}^`].some((from) =>
      hasChanges(from, current, SITE_PATHS[site]),
    );
    return { build: changed, reason: `${site}: changed files = ${changed}` };
  } catch (error) {
    return {
      build: true,
      reason: `${site}: cannot compare (${error.message})`,
    };
  }
}

function gitHasChanges(from, to, paths) {
  const args = ['diff', '--name-only', from, to, '--', ...paths];
  const files = execFileSync('git', [...args, ...NOT_DEPLOYED], {
    encoding: 'utf8',
  });
  return files.trim() !== '';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { build, reason } = shouldBuild(process.env, gitHasChanges);
  console.log(`${build ? 'Building' : 'Skipping build'} - ${reason}`);
  process.exit(build ? 1 : 0);
}
