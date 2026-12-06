// Checks that the documents agree with the code and with each other, and (with --final)
// that no submission placeholder is left. Exit code 1 on any failure.
//   npm run check:docs    consistency checks; open placeholders are reported, not fatal
//   npm run check:final   consistency + zero open placeholders (run before you submit)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const FINAL = process.argv.includes('--final');
const read = (p) => readFileSync(p, 'utf8');
const json = (p) => JSON.parse(read(p));
const errors = [];
const fail = (m) => errors.push(m);
const ok = (m) => console.log(`  ok  ${m}`);

const pkg = json('package.json');
const manifest = json('project-manifest.json');
const lock = json('package-lock.json');
const devvit = json('devvit.json');
const readme = read('README.md');
const changes = read('CHANGES.md');
const v = pkg.version;

// 1. versions
const topChange = (changes.match(/^## (\d+\.\d+\.\d+)/m) ?? [])[1];
const readmeVer = (readme.match(/\*\*Version (\d+\.\d+\.\d+)\*\*/) ?? [])[1];
for (const [name, val] of [['project-manifest.json', manifest.version], ['package-lock.json', lock.version], ['README.md', readmeVer], ['CHANGES.md (top entry)', topChange]]) {
  if (val !== v) fail(`version mismatch: package.json=${v} but ${name}=${val}`);
}
if (!errors.length) ok(`version ${v} is the same in package.json, manifest, lock, README and CHANGES`);

// 2. slug
const slug = devvit.name;
if (!/^[a-z][a-z0-9-]{2,19}$/.test(slug)) fail(`devvit.json name "${slug}" must be 3-20 chars, lowercase letters, digits, hyphens`);
if (pkg.name !== slug) fail(`package.json name "${pkg.name}" differs from devvit.json name "${slug}"`);
if (manifest.slug !== slug) fail(`manifest slug "${manifest.slug}" differs from devvit.json name "${slug}"`);
if (!readme.includes(`developers.reddit.com/apps/${slug}`)) fail('README.md must contain the app listing link developers.reddit.com/apps/<slug>');
else ok(`slug "${slug}" (${slug.length} chars) is valid and used in README`);

// 3. required files
const required = ['README.md', 'LICENSE', 'PRIVACY.md', 'THIRD_PARTY.md', 'JUDGES.md', 'COMPLIANCE.public.md', 'CHANGES.md', 'project-manifest.json', 'devvit.json',
  'docs/README.md', 'docs/USER_GUIDE.md', 'docs/ARCHITECTURE.md', 'docs/API.md', 'docs/LIVE_APP_FOR_JUDGES.md', 'docs/DEVPOST_TEXT.md', 'docs/VIDEO_SCRIPT.md', 'eval/RESULTS.md', 'demo-video/README.md', 'SUBMISSION_CHECKLIST.md'];
const absent = required.filter((f) => !existsSync(f));
if (absent.length) fail(`missing files: ${absent.join(', ')}`); else ok(`${required.length} required files present`);

// 4. README sections the rules ask for
for (const h of ['## How to play', '## Links', '## Competition entry', '## Documentation']) if (!readme.includes(h)) fail(`README.md lacks section "${h}"`);
if (!errors.length) ok('README has How to play, Links, Competition entry, Documentation');

// 5. Devvit claims
const checks = [
  ['redis permission', devvit.permissions?.redis === true],
  ['scheduler task with cron', Object.values(devvit.scheduler?.tasks ?? {}).some((t) => t.cron && t.endpoint)],
  ['menu item', (devvit.menu?.items ?? []).length > 0],
  ['onAppInstall trigger', Boolean(devvit.triggers?.onAppInstall)],
  ['inline (default) and expanded (game) entrypoints', Boolean(devvit.post?.entrypoints?.default && devvit.post?.entrypoints?.game)],
];
for (const [n, pass] of checks) if (!pass) fail(`devvit.json lacks: ${n} (docs claim it)`);
if (!errors.length) ok('devvit.json has redis, scheduler, menu, trigger and both entrypoints (as documented)');

// 6. test count in docs equals the real count
let tests = 0;
const walkTests = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walkTests(p); else if (/\.test\.ts$/.test(n)) tests += (read(p).match(/^\s*(it|test)\(/gm) ?? []).length; } };
walkTests('src');
for (const f of ['README.md', 'eval/RESULTS.md', 'JUDGES.md']) if (!new RegExp(`\\b${tests}\\b`).test(read(f))) fail(`${f} does not mention the real test count (${tests})`);
if (manifest.tests?.tests !== tests || manifest.tests?.passing !== tests) fail(`project-manifest.json says ${manifest.tests?.tests} tests, real count is ${tests}`);
if (!errors.length) ok(`documents state the real test count (${tests})`);

// 7. every direct dependency is credited
const thirdParty = read('THIRD_PARTY.md');
const direct = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})].filter((d) => !d.startsWith('@types/'));
const uncredited = direct.filter((d) => !thirdParty.includes(d) && !thirdParty.includes(d.split('/').pop()));
if (uncredited.length) fail(`THIRD_PARTY.md does not list: ${uncredited.join(', ')}`); else ok('every direct dependency is listed in THIRD_PARTY.md');

// 8. relative links and images resolve
const SKIP = new Set(['node_modules', 'dist', '.git']);
const mdFiles = [];
const walk = (d) => { for (const n of readdirSync(d)) { if (SKIP.has(n)) continue; const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.md')) mdFiles.push(p); } };
walk('.');
let broken = 0;
for (const f of mdFiles) for (const m of read(f).matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
  const t = m[1];
  if (/^(https?:|mailto:)/.test(t)) continue;
  if (!existsSync(normalize(join(dirname(f), t)))) { fail(`broken link in ${f}: ${t}`); broken++; }
}
if (!broken) ok(`all relative links and images resolve (${mdFiles.length} markdown files)`);

// 9. no secrets committed
const secretRe = /(-----BEGIN [A-Z ]*PRIVATE KEY-----|client_secret\s*[:=]|api[_-]?key\s*[:=]\s*['"][A-Za-z0-9]{16,})/i;
let leaked = 0;
const walkSrc = (d) => { for (const n of readdirSync(d)) { if (SKIP.has(n)) continue; const p = join(d, n); if (statSync(p).isDirectory()) walkSrc(p); else if (/\.(ts|tsx|json|md|mjs|sh)$/.test(n) && n !== 'package-lock.json' && !p.endsWith('verify-docs.mjs') && secretRe.test(read(p))) { fail(`possible secret in ${p}`); leaked++; } } };
walkSrc('.');
if (!leaked) ok('no secrets found');

// 10. open placeholders
const open = [];
for (const f of [...mdFiles, 'LICENSE', 'project-manifest.json']) {
  if (f === 'SUBMISSION_CHECKLIST.md' || f.endsWith('SUBMISSION_CHECKLIST.md')) continue;
  const hits = read(f).match(/\[FILL:[A-Z_]+\]|\[PENDING:[a-z_]+\]|\{\{NOT:[a-z_]+\|/g);
  if (hits) open.push(`${f}: ${[...new Set(hits)].join(' ')}`);
}
if (open.length) {
  console.log(`\n${FINAL ? 'OPEN' : 'info: still open'} placeholders (fill submission.config.json, run npm run fill):`);
  for (const o of open) console.log(`  - ${o}`);
  if (FINAL) fail(`${open.length} file(s) still contain placeholders`);
} else ok('no open placeholders');

console.log('');
if (errors.length) { console.error(`FAILED (${errors.length}):`); for (const e of errors) console.error(`  x ${e}`); process.exit(1); }
console.log(FINAL ? 'FINAL CHECK PASSED: documents are consistent and complete.' : 'Consistency checks passed.');
