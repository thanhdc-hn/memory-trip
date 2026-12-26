// Builds the admin site on this machine and deploys it with the Netlify CLI.
// Usage: pnpm deploy:admin [--draft]
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';

// The folder is linked to the public site, so the target is always explicit.
const ADMIN_SITE_ID = '002d0cb4-762d-4989-84ef-5b713177b302'; // admin-memory-trip
const PUBLIC_SITE_URL = 'https://memory-trip.netlify.app';
const DEPLOY_BRANCH = 'develop';

const args = process.argv.slice(2);
const draft = args.includes('--draft');
const unknown = args.filter((arg) => arg !== '--draft');
if (unknown.length > 0) {
  console.error(`Unknown option: ${unknown.join(' ')}`);
  process.exit(1);
}

function run(command, env) {
  console.log(`\n> ${command}`);
  const { status } = spawnSync(command, {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, ...env },
    shell: true,
    stdio: 'inherit',
  });
  if (status !== 0) process.exit(status ?? 1);
}

function confirm(question) {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    // Ctrl+C or no terminal to answer from counts as "no".
    prompt.on('close', () => resolve(false));
    prompt.question(`${question} (y/N) `, (answer) => {
      resolve(/^y(es)?$/i.test(answer.trim()));
      prompt.close();
    });
  });
}

const { stdout } = spawnSync('git', ['branch', '--show-current'], {
  cwd: new URL('..', import.meta.url),
  encoding: 'utf8',
});
const branch = stdout?.trim() || 'unknown (detached HEAD?)';
if (branch !== DEPLOY_BRANCH) {
  console.warn(`\n⚠ Current branch: ${branch}, not ${DEPLOY_BRANCH}.`);
  const target = draft ? 'a draft' : 'PRODUCTION';
  if (!(await confirm(`Deploy it to ${target} anyway?`))) {
    console.log('\nCancelled, nothing was deployed.');
    process.exit(1);
  }
}

// Built here and not by `netlify deploy`: the CLI only gets a masked value of
// VITE_PUBLIC_SITE_URL, and .env points to localhost.
run('pnpm build:admin', { VITE_PUBLIC_SITE_URL: PUBLIC_SITE_URL });

run(
  [
    'netlify deploy --no-build',
    `--site ${ADMIN_SITE_ID}`,
    '--dir admin/dist',
    '--functions admin/netlify/functions',
    '--skip-functions-cache',
    ...(draft ? [] : ['--prod']),
  ].join(' '),
);
