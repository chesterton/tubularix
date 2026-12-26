// De una versión publicada a la siguiente. Necesita /tmp/work/web10/tubularixJS (la 1.0) y /tmp/work/web (la nueva), y PEERSRV como online.js.
const { chromium } = require('/opt/node-tools/node_modules/playwright'), { spawn } = require('child_process'), http = require('http'), fs = require('fs'), path = require('path');
const wait = ms => new Promise(r => setTimeout(r, ms)), ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x), OLD = '/tmp/work/web10/tubularixJS', NEW = '/tmp/work/web';
let dir = OLD;
const type = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(dir, path.basename(q.url.split(/[?#]/)[0]) || 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'cache-control': 'max-age=60', 'content-type': type[path.extname(f)] }); r.end(fs.readFileSync(f)); });
srv.listen(9141, '127.0.0.1', async () => {
  const peer = spawn('node', [`${process.env.PEERSRV ?? '/tmp/peersrv'}/node_modules/peer/dist/bin/peerjs.js`, '--port', 9124, '--path', '/', '--host', '127.0.0.1'], { stdio: 'ignore' });
  const b = await chromium.launch(), c = await b.newContext({ locale: 'es-ES' }), p = await c.newPage(), U = 'http://localhost:9141/tubularix.html', errs = [];
  p.on('pageerror', e => errs.push(e.stack));
  try {
    await p.goto(U); await p.evaluate(() => navigator.serviceWorker.ready); await wait(500);
    await p.evaluate(() => { localStorage.setItem('tubularix.scores', JSON.stringify({ 'tetris.0': [{ name: 'MIG', score: 777, level: 2, lines: 9, at: 1 }] })); document.querySelector('#home [data-do=options]').click(); document.querySelector('#tab-video').click(); document.querySelector('#f-video-shape-flower').click(); document.querySelector('#options #close').click(); });
    dir = NEW;
    await p.click('#home [data-do=online]'); await p.waitForSelector('#online #update', { timeout: 5000 }).catch(() => {}); ok('quien tiene la 1.0 abierta recibe el aviso', await p.isVisible('#online #update'));
    await p.click('#online #update'); await wait(1500); await p.waitForSelector('#play');
    const s = await p.evaluate(() => [!!Tubularix.VR, Tubularix.debug.cfg.video.shape, Tubularix.debug.scores['tetris.0'][0].score, Tubularix.debug.cfg.stereo.depth, Tubularix.debug.cfg.vr.distance]); ok('pasa a la nueva con sus ajustes y récords', s.join() === 'true,flower,777,40,110', s.join());
    let copies = 0; for (let i = 0; i < 20 && copies !== 1; i++) { await wait(250); copies = (await p.evaluate(() => caches.keys())).length; } ok('queda una sola copia guardada', copies === 1); await c.setOffline(true); srv.closeAllConnections(); await p.reload(); await wait(400); ok('y sin conexión abre la nueva', await p.evaluate(() => !!Tubularix.VR)); await c.setOffline(false);
    await p.click('#home [data-do=help]'); ok('Ayuda dice la versión', /Versión \d\.\d/.test(await p.textContent('#help')));
    // Online entre versiones
    const net = `addEventListener('DOMContentLoaded', () => { Tubularix.netOptions = { host: '127.0.0.1', port: 9124, path: '/', secure: false, config: { iceServers: [] } }; });`;
    const open = async (file, other) => { const q = await (await b.newContext({ locale: 'es-ES' })).newPage(); q.setDefaultTimeout(8000); await q.addInitScript(net); let html = fs.readFileSync(file, 'utf8'); if (other) html = html.replace(/(const VERSION = ')[0-9a-f]{10}/, '$1ffffffffff'); const f = `/tmp/work/peer${other ? 1 : 0}${path.basename(path.dirname(file))}.html`; fs.writeFileSync(f, html); await q.goto('file://' + f); return q; };
    const meet = async (A, B) => { await A.click('#home [data-do=online]'); await A.click('#on-create'); await A.waitForSelector('#on-code'); const code = await A.textContent('#on-code'); await B.click('#home [data-do=online]'); await B.fill('#on-input', code); await B.keyboard.press('Enter'); await wait(2500); return Promise.all([A, B].map(q => q.evaluate(() => ({ live: !!Tubularix.debug.net?.session, text: document.querySelector('#online').textContent })))); };
    const now = '/tmp/work/web/tubularix.html', old = OLD + '/tubularix.html';
    let r = await meet(await open(old), await open(now)); ok('mismas reglas: la 1.0 y la nueva juegan juntas', r[0].live && r[1].live);
    r = await meet(await open(now), await open(now, true)); ok('reglas distintas: se avisa', !r[0].live && !r[1].live && /versiones distintas/.test(r[1].text), r.map(x => x.text.slice(0, 110)).join(' // '));
  } catch (e) { console.log('FALLO', e.message.slice(0, 500)); }
  console.log(errs.join('\n') || 'sin errores'); await b.close(); peer.kill(); srv.close(); srv.closeAllConnections();
});
