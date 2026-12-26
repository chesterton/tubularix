// Versión web: instalable, sin conexión, aviso de versión nueva y enlace de invitación. Sirve web/ en localhost.
const { chromium } = require('/opt/node-tools/node_modules/playwright'), http = require('http'), fs = require('fs'), path = require('path');
const dir = fs.mkdtempSync('/tmp/tubweb-'), wait = ms => new Promise(r => setTimeout(r, ms)), ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x);
fs.cpSync('/tmp/work/web', dir, { recursive: true });
let slow = 0, hits = [];
const srv = http.createServer(async (q, r) => { const f = q.url.split(/[?#]/)[0].replace('/tubularixJS/', '') || 'index.html', p = path.join(dir, path.basename(f)); hits.push(f); if (slow) await wait(slow); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } const tag = `"${fs.statSync(p).mtimeMs}"`; const h = { 'cache-control': 'max-age=60', etag: tag, 'content-type': { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png' }[path.extname(p)] }; if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); } r.writeHead(200, h); r.end(fs.readFileSync(p)); });
srv.listen(9131, '127.0.0.1', async () => {
  const U = 'http://localhost:9131/tubularixJS/', b = await chromium.launch(), c = await b.newContext({ locale: 'fr-FR' }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(U); await p.waitForURL('**/tubularix.html'); ok('la carpeta lleva al juego, en el idioma del navegador', (await p.textContent('#play')) === 'Jouer');
  await p.evaluate(() => navigator.serviceWorker.ready); await wait(600);
  const cdp = await c.newCDPSession(p), man = await cdp.send('Page.getAppManifest'), inst = await cdp.send('Page.getInstallabilityErrors'); ok('manifiesto sin errores e instalable', !man.errors.length && !inst.installabilityErrors.filter(e => e.errorId !== 'in-incognito').length, JSON.stringify([man.errors, inst.installabilityErrors]));
  await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.asked = 1; }; dispatchEvent(e); }); await p.click('#home [data-do=install]'); ok('botón de instalar', await p.evaluate(() => window.asked === 1));
  await c.setOffline(true); srv.closeAllConnections(); await p.reload(); await wait(300); ok('sin conexión se abre y se juega', await p.isVisible('#play')); await p.click('#play'); await wait(800); ok('y avanza', await p.evaluate(() => Tubularix.debug.match.s.tick > 50)); await c.setOffline(false); errs.length = 0;
  // versión nueva
  const next = f => fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(dir, f), 'utf8').replaceAll(old, 'aaaaaaaaaa')), old = JSON.parse(fs.readFileSync(path.join(dir, 'version.json'))).build;
  await p.reload(); await wait(300); ok('sin aviso si es la última', !await p.isVisible('#update')); next('tubularix.html'); next('version.json'); next('sw.js');
  await p.click('#home [data-do=online]'); await p.waitForSelector('#online #update', { timeout: 4000 }).catch(() => {}); ok('aviso de versión nueva al ir al online', await p.isVisible('#online #update')); await p.screenshot({ path: '/tmp/work/w0.png' }); await p.click('#online #update'); await wait(1500); await p.waitForSelector('#play'); ok('actualiza con un toque', (await p.content()).includes("WEB = 'aaaaaaaaaa'") && !await p.isVisible('#update'));
  for (let i = 0; i < 50 && (await p.evaluate(() => caches.keys())).join() !== 'tubularix-aaaaaaaaaa'; i++) await wait(200); ok('borra la copia vieja', (await p.evaluate(() => caches.keys())).join() === 'tubularix-aaaaaaaaaa', JSON.stringify(await p.evaluate(() => caches.keys())));
  slow = 7000; const t = Date.now(); await p.reload(); ok('con red muy lenta usa la copia', Date.now() - t < 6500, `${Date.now() - t} ms`); slow = 0;
  const q = await c.newPage(); await q.goto(`${U}tubularix.html#ABC234`); await wait(400); ok('el enlace de invitación entra solo', await q.isVisible('#online') && !q.url().includes('#')); await q.close();
  // iPhone
  const m = await (await b.newContext({ locale: 'es-ES', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })).newPage(); await m.goto(`${U}tubularix.html`); await m.tap('#home [data-do=install]'); ok('en iPhone explica cómo', (await m.textContent('#help')).includes('Compartir')); await m.screenshot({ path: '/tmp/work/w1.png' });
  console.log(errs.length ? 'ERRORES ' + errs.join('\n') : 'sin errores de consola'); await b.close(); srv.close(); srv.closeAllConnections(); fs.rmSync(dir, { recursive: true });
});
