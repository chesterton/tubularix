// Una red que no deja abrir la conexión directa: los dos jugadores ven el aviso de la VPN. Necesita el servidor local de online.js.
const { chromium } = require('/opt/node-tools/node_modules/playwright'), { spawn } = require('child_process'), PORT = 9124;
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x);
(async () => {
  const srv = spawn('node', [`${process.env.PEERSRV ?? '/tmp/peersrv'}/node_modules/peer/dist/bin/peerjs.js`, '--port', PORT, '--path', '/', '--host', '127.0.0.1'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch(), P = [];
  for (let i = 0; i < 2; i++) { const p = await (await b.newContext({ locale: 'es-ES' })).newPage(); await p.addInitScript(`addEventListener('DOMContentLoaded', () => { Tubularix.netOptions = { host: '127.0.0.1', port: ${PORT}, path: '/', secure: false, config: { iceServers: [], iceTransportPolicy: 'relay' } }; });`); await p.goto('file:///tmp/work/tubularix.html'); await p.click('#home [data-do=online]'); P.push(p); }
  const [A, B] = P; await A.click('#on-create'); await A.waitForSelector('#on-code'); const code = await A.textContent('#on-code'); await B.fill('#on-input', code); await B.keyboard.press('Enter');
  const seen = p => p.waitForSelector('#online .bad', { timeout: 30000 }).then(e => e.textContent()); const [a, c] = await Promise.all([seen(A), seen(B)]);
  ok('quien crea la partida', a.includes('VPN') && await A.isVisible('#on-code'), a); ok('quien se une', c.includes('VPN'), c); await A.screenshot({ path: '/tmp/work/vpn.png' }); await b.close(); srv.kill();
})();
