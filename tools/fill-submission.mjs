// Fills every [FILL:KEY] and [PENDING:key] token from submission.config.json, in place.
//   [FILL:KEY]        -> the value (optional keys left empty become "not provided (optional)")
//   [PENDING:key]     -> "VERIFIED on <date>" when done.key has a date, otherwise left as is
//   {{NOT:key|text}}  -> removed when done.key has a date, otherwise "text" is kept (honest limit)
// Usage: npm run fill            (apply)       npm run fill -- --dry-run   (show what would change)
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dry = process.argv.includes('--dry-run');
const cfg = JSON.parse(readFileSync('submission.config.json', 'utf8'));
const values = cfg.values ?? {};
const optional = new Set(cfg.optional ?? []);
const done = cfg.done ?? {};

const missing = Object.keys(values).filter((k) => !optional.has(k) && !String(values[k]).trim());
const urlKeys = ['SUBREDDIT_URL', 'POST_URL', 'DEVPOST_URL', 'VIDEO_URL', 'REPO_URL'];
const badUrls = urlKeys.filter((k) => String(values[k]).trim() && !/^https:\/\/\S+$/.test(values[k].trim()));
if (missing.length || badUrls.length) {
  if (missing.length) console.error(`Missing required values in submission.config.json: ${missing.join(', ')}`);
  if (badUrls.length) console.error(`These must be full https:// links: ${badUrls.join(', ')}`);
  process.exit(1);
}

const SKIP = new Set(['node_modules', 'dist', '.git', 'tools', 'images']);
const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    if (SKIP.has(n)) continue;
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if ((/\.(md|json)$/.test(n) || n === 'LICENSE') && !['package-lock.json', 'submission.config.json', 'package.json'].includes(n)) files.push(p);
  }
};
walk('.');

let changed = 0;
for (const f of files) {
  const before = readFileSync(f, 'utf8');
  let s = before;
  s = s.replace(/\[FILL:([A-Z_]+)\]/g, (m, k) => {
    if (!(k in values)) return m;
    const v = String(values[k]).trim();
    return v || (optional.has(k) ? 'not provided (optional)' : m);
  });
  s = s.replace(/\[PENDING:([a-z_]+)\]/g, (m, k) => (String(done[k] ?? '').trim() ? `VERIFIED on ${String(done[k]).trim()}` : m));
  s = s.replace(/\{\{NOT:([a-z_]+)\|([^}]*)\}\}/g, (m, k, text) => (String(done[k] ?? '').trim() ? '' : text));
  if (s !== before) {
    changed++;
    console.log(`${dry ? 'would update' : 'updated'}: ${f}`);
    if (!dry) writeFileSync(f, s);
  }
}
console.log(`${changed} file(s) ${dry ? 'would change' : 'changed'}. Now run: npm run check:final`);
