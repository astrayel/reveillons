// Statique + relais WebSocket. Aucun état de jeu ici : la TV simule, les téléphones envoient leurs entrées.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';

const { PORT = 8080, PUBLIC_URL = '', WIFI_SSID = '', WIFI_PASS = '' } = process.env;
const ROOT = path.join(import.meta.dirname, 'public');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.txt': 'text/plain', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.webm': 'video/webm' };
const BINARY = /^(image\/webp|font|audio|video)/;        // médias : mis en cache une journée, sans charset
const MAX = 10;
const esc = s => s.replace(/([\\;,":])/g, '\\$1');
const wifi = WIFI_SSID && `WIFI:T:${WIFI_PASS ? 'WPA' : 'nopass'};S:${esc(WIFI_SSID)};P:${esc(WIFI_PASS)};;`;

const server = http.createServer(async (req, res) => {
  const reply = (code, type, body) => res.writeHead(code, {
    'Content-Type': BINARY.test(type) ? type : `${type}; charset=utf-8`, 'Cache-Control': BINARY.test(type) ? 'max-age=86400' : 'no-cache', 'X-Content-Type-Options': 'nosniff' }).end(body);
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/config') return reply(200, 'application/json', JSON.stringify({ url: PUBLIC_URL, ssid: WIFI_SSID }));
    if (url.pathname === '/qr') {
      const data = url.searchParams.has('wifi') ? wifi : (url.searchParams.get('d') || '').slice(0, 300);
      return data ? reply(200, MIME['.svg'], await QRCode.toString(data, { type: 'svg', margin: 2 })) : reply(404, 'text/plain', '');
    }
    const name = { '/': '/phone.html', '/tv': '/tv.html' }[url.pathname] ?? decodeURIComponent(url.pathname);
    const file = path.join(ROOT, name);
    if (!file.startsWith(ROOT + path.sep)) return reply(403, 'text/plain', '');
    reply(200, MIME[path.extname(file)] ?? 'application/octet-stream', await readFile(file));
  } catch { reply(404, 'text/plain', '404'); }
});

const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 100_000, perMessageDeflate: false,
  verifyClient: ({ origin, req }) => !origin || URL.canParse(origin) && new URL(origin).host === req.headers.host,
});
const players = new Map();          // id -> { id, name, av, ws }
const gone = new Set();             // ids retirés : pas de reconnexion automatique, seulement via « JOUER »
let tv = null;
const send = (ws, m) => ws?.readyState === 1 && ws.send(JSON.stringify(m));
const roster = () => send(tv, { t: 'players', list: [...players.values()].map(({ ws, ...p }) => ({ ...p, on: !!ws })) });
const validAvatar = a => Number.isInteger(a) && a >= 0 && a < 1000
  || typeof a === 'string' && a.length < 60_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(a);

function join(ws, m) {
  const id = String(m.id).slice(0, 40), name = String(m.name ?? '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 32).trim();
  if (!name || !validAvatar(m.av)) return;
  if (m.auto && gone.has(id)) return send(ws, { t: 'kicked' });
  gone.delete(id);
  if (!players.has(id) && players.size >= MAX) {
    const left = [...players.values()].find(p => !p.ws);   // une place abandonnée est réattribuée
    if (!left) return send(ws, { t: 'full' });
    players.delete(left.id);
  }
  const old = players.get(id)?.ws;
  players.set(id, { id, name, av: m.av, ws });
  ws.pid = id;
  if (old && old !== ws) old.close(4000);
  send(ws, { t: 'joined', tv: !!tv });
  roster();
  send(tv, { t: 'hello', id });
}

wss.on('connection', (ws, req) => {
  const isTv = req.url.includes('role=tv');
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  if (isTv) { tv?.close(4000); tv = ws; roster(); for (const id of players.keys()) send(tv, { t: 'hello', id }); }
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (ws === tv) {
      if (m.t === 'kick') {              // sans id : tout le monde
        for (const p of m.id ? [players.get(m.id)] : [...players.values()]) if (p) { players.delete(p.id); gone.add(p.id); send(p.ws, { t: 'kicked' }); }
        return roster();
      }
      const { to, ...msg } = m;
      for (const p of to ? [players.get(to)] : players.values()) send(p?.ws, msg);
    } else if (isTv) return;
    else if (m.t === 'join') join(ws, m);
    else if (players.get(ws.pid)?.ws === ws) send(tv, { ...m, id: ws.pid });
  });
  ws.on('close', () => {
    if (ws === tv) { tv = null; for (const p of players.values()) send(p.ws, { t: 'v', k: 'wait', msg: 'TV déconnectée…' }); }
    const p = players.get(ws.pid);
    if (p?.ws === ws) { p.ws = null; roster(); }
  });
});
setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 5000);

server.listen(PORT, () => console.log(`TV : http://<ip-du-serveur>:${PORT}/tv   Téléphones : http://<ip-du-serveur>:${PORT}/`));
