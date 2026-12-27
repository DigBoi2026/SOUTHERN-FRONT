// Shares the finished game, and nothing else, with devices on the same Wi-Fi. Run: node scripts/ipad.mjs
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { networkInterfaces } from 'node:os';
const FILE = new URL('../Southern Front.html', import.meta.url), PORT = 5201;
let at = 0, raw, zip;
const page = () => { const t = statSync(FILE).mtimeMs; if (t !== at) { raw = readFileSync(FILE); zip = gzipSync(raw); at = t; } };
page();
createServer((q, s) => {
  const path = (q.url ?? '').split('?')[0];
  if ((q.method !== 'GET' && q.method !== 'HEAD') || path !== '/') { s.writeHead(404).end(); return; }
  try { page(); } catch { s.writeHead(503).end('The game file is being rebuilt. Try again in a moment.'); return; }
  const gz = /\bgzip\b/.test(q.headers['accept-encoding'] ?? ''), body = gz ? zip : raw;
  s.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': body.length, 'cache-control': 'no-cache', vary: 'accept-encoding', ...(gz && { 'content-encoding': 'gzip' }) });
  s.end(q.method === 'HEAD' ? undefined : body);
  if (q.method === 'GET') console.log(new Date().toLocaleTimeString(), 'sent to', q.socket.remoteAddress, (q.headers['user-agent'] ?? '').slice(0, 90));
}).listen(PORT, '0.0.0.0', () => { for (const [n, L] of Object.entries(networkInterfaces())) for (const a of L) if (a.family === 'IPv4' && !a.internal) console.log(`${n}: http://${a.address}:${PORT}`); });
