// Local preview outside Reddit: serves dist/client and a small in-memory stand-in for /api.
// It reuses the SAME shared rule engine as the real server, so a preview run is validated the same way.
// Usage: npm run build && npm run preview   (then open http://localhost:4173/splash.html)
import { build } from 'vite';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';

const PORT = Number(process.env.PORT ?? 4173);
const ROOT = join(process.cwd(), 'dist', 'client');
const outDir = mkdtempSync(join(tmpdir(), 'qhhb-'));
await build({
  configFile: false,
  logLevel: 'silent',
  build: { ssr: join(process.cwd(), 'tools', 'engine-entry.mjs'), outDir, emptyOutDir: true, minify: false, rollupOptions: { output: { format: 'es', entryFileNames: 'engine.mjs' } } },
  ssr: { noExternal: true },
});
const out = join(outDir, 'engine.mjs');
const engine = await import(pathToFileURL(out).href);

const today = () => process.env.PREVIEW_DATE ?? new Date().toISOString().slice(0, 10);
const saved = new Map(); // date -> actions
const results = new Map(); // date -> finished
const ghosts = new Map(); // date -> { name, rolls, path }
const community = new Map(); // date -> totals
const extras = (d) => ({
  ghost: ghosts.get(d) ?? null,
  community: community.get(d) ?? { escaped: 0, grabs: 0, duelsPlayed: 0, duelsWon: 0 },
});
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const body = (req) => new Promise((r) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });
const rows = () => [...results.entries()].slice(0, 1).map(([, f], i) => ({ rank: i + 1, username: 'preview_user', rolls: f.stats.rolls, duelsWon: f.stats.duelsWon, grabs: f.stats.grabs }));
const secondsToNext = () => { const n = new Date(); return Math.floor((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime()) / 1000); };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const date = url.searchParams.get('date') ?? today();
  if (url.pathname === '/api/init') {
    const board = engine.generateBoard(date);
    const fin = results.get(date) ?? null;
    return send(res, 200, { type: 'init', postId: 'preview', username: 'preview_user', board, isToday: date === today(), savedActions: saved.get(date) ?? [], forfeited: false, ...extras(date), finished: fin, streak: { current: fin ? 1 : 0, best: fin ? 1 : 0, lastDate: fin ? date : null }, leaderboard: rows(), totalPlayers: results.size, secondsToNext: secondsToNext() });
  }
  if (url.pathname === '/api/duel-start' && req.method === 'POST') { const b = await body(req); saved.set(b.date ?? today(), b.actions ?? []); return send(res, 200, { type: 'duelStart', ok: true }); } // preview: no forfeit rule
  if (url.pathname === '/api/progress' && req.method === 'POST') { const b = await body(req); saved.set(b.date ?? today(), b.actions ?? []); return send(res, 200, { type: 'progress', ok: true }); }
  if (url.pathname === '/api/complete' && req.method === 'POST') {
    const b = await body(req); const d = b.date ?? today();
    try {
      const board = engine.generateBoard(d); const replay = engine.replayRun(board, b.actions);
      if (!replay.ok) throw new Error(`Run rejected at step ${replay.index}: ${replay.error}`);
      if (replay.state.phase !== 'done') throw new Error('Run is not finished');
      const stats = replay.stats; const scored = !results.has(d);
      const finished = { stats, rank: 1, shareText: engine.shareText(board, stats) };
      if (scored) {
        results.set(d, finished);
        const c = community.get(d) ?? { escaped: 0, grabs: 0, duelsPlayed: 0, duelsWon: 0 };
        community.set(d, { escaped: c.escaped + 1, grabs: c.grabs + stats.grabs, duelsPlayed: c.duelsPlayed + stats.duelsPlayed, duelsWon: c.duelsWon + stats.duelsWon });
        ghosts.set(d, { name: 'preview_user', rolls: stats.rolls, path: engine.turnPath(board, b.actions) });
      }
      return send(res, 200, { type: 'complete', scored, finished: results.get(d), streak: { current: 1, best: 1, lastDate: d }, leaderboard: rows(), totalPlayers: results.size, ...extras(d) });
    } catch (e) { return send(res, 400, { status: 'error', message: String(e.message ?? e) }); }
  }
  const rel = normalize(url.pathname === '/' ? '/splash.html' : url.pathname).replace(/^(\.\.[/\\])+/, '');
  try { const data = await readFile(join(ROOT, rel)); send(res, 200, data, MIME[extname(rel)] ?? 'application/octet-stream'); }
  catch { send(res, 404, 'not found', 'text/plain'); }
}).listen(PORT, () => console.log(`Preview on http://localhost:${PORT}/splash.html (not Reddit: login and leaderboard are simulated)`));
