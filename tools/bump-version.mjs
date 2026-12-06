// Bump the version everywhere and add a CHANGES entry, so every fix can be tracked.
// Whole-number versions only: every change goes up by one (v3, v4, v5...). Stored as N.0.0 in package files.
// Usage: npm run bump -- "what changed"
import { readFileSync, writeFileSync } from 'node:fs';

const note = process.argv.slice(2).join(' ').trim();
if (!note) {
  console.error('Usage: npm run bump -- "short description of the change"');
  process.exit(1);
}
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const cur = pkg.version;
const next = `${parseInt(cur, 10) + 1}.0.0`;

const json = (p, fn) => { const j = JSON.parse(readFileSync(p, 'utf8')); fn(j); writeFileSync(p, JSON.stringify(j, null, 2) + '\n'); };
json('package.json', (j) => { j.version = next; });
json('project-manifest.json', (j) => { j.version = next; });
json('package-lock.json', (j) => { j.version = next; if (j.packages?.['']) j.packages[''].version = next; });

const docs = ['README.md', 'JUDGES.md', 'COMPLIANCE.public.md', 'PRIVACY.md', 'eval/RESULTS.md', 'docs/README.md', 'docs/VIDEO_SCRIPT.md'];
for (const p of docs) {
  const s = readFileSync(p, 'utf8');
  writeFileSync(p, s.replaceAll(`${cur}`, next));
}
const ch = readFileSync('CHANGES.md', 'utf8');
writeFileSync('CHANGES.md', ch.replace(/^(# Changes\n\n(?:Versions are[^\n]*\n\n)?)/, `$1## ${next}\n- ${note}\n\n`));
console.log(`Version ${cur} -> ${next}. Re-run ./run.sh check, then zip as qubro-haunted-board-v${parseInt(next, 10)}.zip`);
