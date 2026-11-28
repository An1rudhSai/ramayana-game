// Publish dist/ to the gh-pages branch (no GitHub Actions needed).
// Usage: npm run deploy   (runs the build first)
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html not found — run `npm run build` first');
  process.exit(1);
}
const remote = execSync('git remote get-url origin', { cwd: root }).toString().trim();
const sha = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();

const tmp = mkdtempSync(join(tmpdir(), 'gh-pages-'));
cpSync(dist, tmp, { recursive: true });
writeFileSync(join(tmp, '.nojekyll'), '');
const run = (cmd) => execSync(cmd, { cwd: tmp, stdio: 'inherit' });
run('git init -q -b gh-pages');
run('git add -A');
run(`git -c user.name="deploy" -c user.email="deploy@local" commit -q -m "Deploy ${sha}"`);
run(`git push -q --force "${remote}" gh-pages:gh-pages`);
rmSync(tmp, { recursive: true, force: true });
console.log(`Deployed ${sha} to gh-pages`);
