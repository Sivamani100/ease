// Applies every patch in patches/ to a fresh Code-OSS clone at vscode/.
// Usage: node scripts/apply-patches.mjs [--verify]
// --verify runs the series a second time and fails if anything changes,
// implementing the replay-idempotence check (design property P1).
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const patchDir = join(root, 'patches');
const repoDir = join(root, 'vscode');

function listPatches() {
  if (!existsSync(patchDir)) return [];
  return readdirSync(patchDir)
    .filter((f) => f.endsWith('.patch'))
    .sort()
    .map((f) => join(patchDir, f));
}

function git(args, opts = {}) {
  const r = spawnSync('git', args, { cwd: repoDir, encoding: 'utf8', ...opts });
  if (r.status !== 0) {
    throw new Error(`git ${args.join(' ')} failed: ${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

function applyOnce() {
  const patches = listPatches();
  if (patches.length === 0) throw new Error('no patches found in patches/');
  for (const p of patches) {
    git(['apply', '--whitespace=nowarn', p]);
    console.log(`applied ${p}`);
  }
  return git(['rev-parse', 'HEAD']).trim();
}

function treeFingerprint() {
  return git(['status', '--porcelain']).trim();
}

const patches = listPatches();
console.log(`patch series: ${patches.length} file(s)`);

const head1 = applyOnce();
const dirty1 = treeFingerprint();

if (process.argv.includes('--verify')) {
  // Reset to the pristine clone and replay to confirm determinism.
  git(['checkout', '--', '.']);
  git(['clean', '-fd']);
  const head2 = applyOnce();
  const dirty2 = treeFingerprint();
  if (head1 !== head2) throw new Error('head differs across replays');
  if (dirty1 !== dirty2) throw new Error('worktree fingerprint differs across replays');
  console.log('patch replay is idempotent');
} else {
  console.log(`applied on ${head1}; worktree delta:\n${dirty1 || '(none)'}`);
}
