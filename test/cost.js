// Consumo: CPU del navegador entero (sin GPU) por segundo y fotogramas dibujados, en varias situaciones. node cost.js [archivo] [fps]
const { chromium } = require('/opt/node-tools/node_modules/playwright'), { execSync } = require('child_process'), fs = require('fs');
const file = process.argv[2] ?? '/tmp/work/tubularix.html', fps = process.argv[3], wait = ms => new Promise(r => setTimeout(r, ms));
const cpu = root => { const all = execSync('ps -eo pid=,ppid=').toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number)), set = new Set([root]); for (let n = 0; n < 6; n++) for (const [p, q] of all) if (set.has(q)) set.add(p); let t = 0; for (const p of set) try { const f = fs.readFileSync(`/proc/${p}/stat`, 'utf8').split(') ')[1].split(' '); t += +f[11] + +f[12]; } catch {} return t * 10; };
(async () => {
  const srv = await chromium.launchServer(), b = await chromium.connect(srv.wsEndpoint()), pid = srv.process().pid;
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' })).newPage(); await p.goto(`file://${file}`);
  if (fps) await p.evaluate(f => { Tubularix.debug.cfg.video.fps = f; }, +fps);
  await p.evaluate(() => { window.N = 0; const d = Tubularix.View.prototype.draw; Tubularix.View.prototype.draw = function (...a) { N++; return d.apply(this, a); }; });
  const take = async name => { await wait(1300); await p.evaluate(() => { N = 0; }); const a = cpu(pid), t = Date.now(); await wait(5000); const s = (Date.now() - t) / 1000, c = cpu(pid) - a; console.log(name.padEnd(28), `${Math.round(c / s)} ms de CPU por segundo`, `${Math.round((await p.evaluate(() => N)) / s)} fps`); };
  await take('menú inicial'); await p.click('#play'); await wait(1000);
  const fill = () => p.evaluate(() => { const s = Tubularix.debug.match.boards[0].s; for (let k = Math.floor(s.rows * 0.55) * s.cols; k < s.grid.length; k++) s.grid[k] = k % 12 !== 5 && (k * 7) % 11 ? 1 + k % 7 : 0; });
  await take('jugando, tubo vacío'); await fill(); await take('jugando, medio lleno');
  await p.keyboard.press('KeyP'); await take('en pausa'); await p.keyboard.press('KeyP');
  await p.evaluate(() => { Tubularix.debug.cfg.video.shape = 'escher'; Tubularix.debug.cfg.colors.preset = 'neon'; }); await p.keyboard.press('KeyR'); await wait(300); await fill(); await take('Escher con Neón, medio lleno');
  await b.close(); await srv.close();
})();
