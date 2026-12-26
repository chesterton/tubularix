const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1400, height: 760 }, locale: 'es-ES' });
  const errs = []; p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => ['error', 'warning'].includes(m.type()) && errs.push(m.text().slice(0, 400)));
  await p.addInitScript({ path: '/tmp/work/npm/node_modules/iwer/build/iwer.min.js' });
  await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: true }); d.installRuntime({ forceInstall: true }); d.position.set(0.3, 1.5, 0.2); window.dev = d; const L = window.XRWebGLLayer; window.asked = []; window.XRWebGLLayer = class extends L { constructor(s, g, o) { super(s, g, o); asked.push(o?.framebufferScaleFactor); } static getNativeFramebufferScaleFactor() { return 1.5; } }; });
  await p.goto('file:///tmp/work/tubularix.html'); await p.waitForTimeout(600);
  const D = 'Tubularix.debug', shot = async n => p.screenshot({ path: `/tmp/work/${n}.png` });
  const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x);
  const press = async (id, side = 'right', ms = 150) => { await p.evaluate(([i, s]) => dev.controllers[s].updateButtonValue(i, 1), [id, side]); await p.waitForTimeout(ms); await p.evaluate(([i, s]) => dev.controllers[s].updateButtonValue(i, 0), [id, side]); await p.waitForTimeout(ms); };
  const st = () => p.evaluate(`(()=>{const s=${D}.match.boards[0].s;return {x:s.cur.x,y:s.cur.y,rot:s.cur.rot,serial:s.serial,state:s.state,over:${D}.match.s.over,on:${D}.vr.on}})()`);
  console.log(await p.evaluate(() => [Tubularix.debug.vr.state, typeof IWER, typeof window.dev, String(navigator.xr), isSecureContext].join()), errs.join('|'));
  ok('visor detectado', await p.evaluate(`${D}.vr.state`) === 'yes');
  await p.evaluate(() => { document.querySelector('[data-do=options]').click(); document.querySelector('[data-tab="3d"]').click(); });
  await p.evaluate(() => document.querySelector('#govr').click()); await p.waitForTimeout(600);
  await shot('v0');
  await p.waitForTimeout(2500);
  let a = await st(); ok('en marcha', a.on && a.state === 'started', JSON.stringify(a));
  const fill = () => p.evaluate(() => { const s = Tubularix.debug.match.boards[0].s, { rows, cols } = s; for (let r = rows - 6; r < rows; r++) for (let c = 0; c < cols; c++) s.grid[r * cols + c] = (c * 7 + r * 3) % 5 ? 1 + (c + r) % 7 : 0; });
  await press('a-button'); let c = await st(); ok('A gira', c.rot !== a.rot, `${a.rot} ${c.rot}`);
  await p.evaluate(() => dev.controllers.right.updateAxes('thumbstick', 1, 0.2)); await p.waitForTimeout(120); await p.evaluate(() => dev.controllers.right.updateAxes('thumbstick', 0, 0)); await p.waitForTimeout(100);
  a = await st(); ok('joystick mueve', a.x !== c.x, `${c.x} ${a.x}`);
  await fill(); await p.waitForTimeout(400); await shot('v1');
  await press('trigger'); c = await st(); ok('gatillo suelta', c.serial !== a.serial || c.y > a.y + 3, JSON.stringify(c));
  await press('squeeze'); await p.waitForTimeout(200); ok('lateral pausa', (await st()).state === 'paused'); await shot('v2');
  await press('trigger'); ok('gatillo continúa', (await st()).state === 'started');
  // cabeza ladeada, y volver a centrar
  await p.evaluate(() => { dev.position.set(0.6, 1.3, 0.2); }); await p.waitForTimeout(400); await shot('v3');
  await press('thumbstick'); await p.waitForTimeout(300);
  for (const [shape, look] of [['flower', 'gradient'], ['bend', 'modern'], ['escher', 'modern'], ['square', 'modern'], ['twist', 'modern']]) { await p.evaluate(([s, l]) => { const c = Tubularix.debug.cfg; c.video.shape = s; c.video.look = l; for (const q of Tubularix.debug.seats) q.view.opts.shape = s; }, [shape, look]); await p.waitForTimeout(500); await shot('vs_' + shape); }
  await p.evaluate(() => { for (const q of Tubularix.debug.seats) q.view.opts.shape = 'round'; });
  console.log('ms de CPU por fotograma, todo rehaciéndose:', await p.evaluate(() => { const v = Tubularix.debug.vr, q = Tubularix.debug.seats[0], s = v.scenes[0], t = performance.now(); for (let i = 0; i < 60; i++) { s.blocks.key = null; s.update(q.view, 0.001, false); } const a = (performance.now() - t) / 60, u = performance.now(); for (let i = 0; i < 60; i++) s.update(q.view, 0.001, false); return [a.toFixed(2), 'en calma', ((performance.now() - u) / 60).toFixed(2)].join(' '); }));
  for (const [m, r] of [[1, 'tetris'], [2, 'columns'], [5, 'tetris'], [0, 'columns']]) {
    await p.evaluate(([m, r]) => { const g = Tubularix.debug.cfg.game; g.mode = m; g.rules = r; g.custom = false; }, [m, r]); await p.keyboard.press('KeyR'); await p.waitForTimeout(1700); await fill(); await p.waitForTimeout(400); await shot(`vm${m}${r}`);
  }
  await p.evaluate(() => { const g = Tubularix.debug.cfg.game; g.mode = 0; g.rules = 'tetris'; g.players = 2; g.who = ['human', 'normal']; }); await p.keyboard.press('KeyR'); await p.waitForTimeout(3500); await shot('v2p');
  await p.evaluate(() => { const g = Tubularix.debug.cfg.game; g.players = 1; }); await p.keyboard.press('KeyR'); await p.waitForTimeout(600);
  await p.evaluate(() => { const s = Tubularix.debug.match.boards[0].s; s.score = 50; s.fast = 1; for (let r = 1; r < 18; r++) for (let c = 0; c < 12; c++) s.grid[r * 12 + c] = c === r % 12 ? 0 : 1; });
  await p.evaluate(() => { const b = Tubularix.debug.match.boards[0], s = b.s; for (let r = 0; r < 18; r++) for (let c = 0; c < 12; c++) s.grid[r * 12 + c] = c === r % 12 ? 0 : 1; });
  await press('trigger');
  for (let i = 0; i < 40 && !(await st()).over; i++) { await p.waitForTimeout(150); await p.evaluate(() => Tubularix.debug.match.pilot(0).drop()); }
  await p.waitForTimeout(1200); ok('fin de partida sin menú', (await st()).over && !(await p.evaluate(() => !!document.querySelector('dialog[open]')))); await shot('v9');
  await press('trigger'); a = await st(); ok('gatillo reinicia', !a.over); ok('récord apuntado', await p.evaluate(`Object.keys(${D}.scores).length`) > 0);
  await press('squeeze'); await press('b-button'); await p.waitForTimeout(400); a = await st(); ok('B sale', !a.on);
  await p.waitForTimeout(300); await shot('v10');
  for (const [sharp, want] of [['high', 1.5], ['max', 1.875], ['normal', 1]]) { await p.evaluate(s => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); Tubularix.debug.cfg.vr.sharp = s; return Tubularix.debug.vr.enter(); }, sharp); await p.waitForTimeout(300); const got = await p.evaluate(() => asked.at(-1)); ok(`nitidez ${sharp}`, got === want, got); await p.evaluate(() => Tubularix.debug.vr.session.end()); await p.waitForTimeout(200); }
  // Con el visor fijo en pocos píxeles, la máxima dibuja más grande y reduce; si va lenta, renuncia.
  { const r = await p.evaluate(async () => {
    const V = Tubularix.debug.vr, wait = ms => new Promise(r => setTimeout(r, ms)), out = {}, real = XRWebGLLayer.prototype.getViewport;
    XRWebGLLayer.prototype.getViewport = function (e) { const v = real.call(this, e); return v.width ? { x: v.x, y: v.y, width: Math.min(v.width, 400), height: Math.min(v.height, 440) } : v; };
    Tubularix.debug.cfg.vr.sharp = 'max'; await V.enter();
    for (let i = 0; i < 60 && !V.from; i++) await wait(20);
    out.from = V.from; out.size = V.size; out.error = V.gl.getError();
    V.pace = { at: performance.now(), n: 149, sum: 149 * 50 }; await wait(400); out.slow = V.slow; out.after = V.from;
    await V.session.end(); XRWebGLLayer.prototype.getViewport = real; return out;
  }); ok('máxima: dibuja más grande', r.from?.[0] === 600 && r.size[0] === 400 && !r.error, JSON.stringify(r)); ok('máxima: renuncia si va lenta', r.slow && !r.after); }
  console.log([...new Set(errs)].join('\n') || 'sin errores'); await b.close();
})();
