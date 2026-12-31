// VR con un mando normal (menú) y opción contra la imagen doble, en VR y en pantalla. Uso: node vrpad.js
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const wait = ms => new Promise(r => setTimeout(r, ms)), ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x), errs = [];
(async () => {
  await Promise.all([(async () => {
    const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 700, height: 700 }, locale: 'es-ES' });
    p.on('pageerror', e => errs.push(e.stack));
    await p.addInitScript({ path: '/tmp/work/npm/node_modules/iwer/build/iwer.min.js' });
    await p.addInitScript(() => {
      const d = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: false }); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.5, 0); window.dev = d;
      window.G = [{ id: 'DualSense (Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }]; navigator.getGamepads = () => G;
    });
    await p.goto('file:///tmp/work/tubularix.html'); await wait(400); await p.evaluate(() => Tubularix.debug.vr.enter());
    const get = e => p.evaluate(`(()=>{const D=Tubularix.debug,V=D.vr,m=D.match,c=D.cfg,s=m.boards[0].s;return ${e}})()`);
    const pad = async (i, hold = 110) => { await p.evaluate(i => { G[0].buttons[i].pressed = true; }, i); await wait(hold); await p.evaluate(i => { G[0].buttons[i].pressed = false; }, i); await wait(110); };
    const go = async l => { for (let i = 0; i < 25 && await get('V.list()?.[V.row]?.label') !== l; i++) await pad(13); return await get('V.list()?.[V.row]?.label') === l; };
    for (let i = 0; i < 60 && !(await get("V.on && V.scenes?.length && s.state === 'started'")); i++) await wait(100);
    await wait(1700);                              // la cuenta atrás
    const x = await get('s.cur.x'); await pad(15); ok('en la partida mueve', await get('s.cur.x') !== x); await pad(9); ok('Options: menú', await get('m.paused && V.showing'));
    const r = await get('V.row'); await pad(13); ok('la cruceta baja', await get('V.row') === r + 1); await pad(12); ok('y sube', await get('V.row') === r);
    await p.evaluate(() => { G[0].axes[1] = 1; }); await wait(120); await p.evaluate(() => { G[0].axes[1] = 0; }); await wait(110); ok('el joystick también', await get('V.row') === r + 1); await pad(13, 900); ok('mantenida, sigue bajando', await get('V.row') > r + 3, await get('V.row'));
    ok('fila contra la imagen doble', await go('Menos imagen doble'));
    const light = () => p.evaluate(() => new Promise(done => requestAnimationFrame(() => setTimeout(() => done(1), 60)))).then(() => p.screenshot()).then(s => p.evaluate(async u => { const i = await createImageBitmap(await (await fetch(u)).blob()), c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data; let lo = 255, hi = 0; for (let k = 0; k < d.length; k += 4) { const v = (d[k] + d[k + 1] + d[k + 2]) / 3; lo = Math.min(lo, v); hi = Math.max(hi, v); } return [Math.round(lo), Math.round(hi)]; }, `data:image/png;base64,${s.toString('base64')}`));
    const a = await light(); await pad(15); ok('a la derecha: suave', await get('c.stereo.ghost') === 'soft'); const s1 = await light(); await pad(0); ok('✕ cambia: fuerte', await get('c.stereo.ghost') === 'strong'); const s2 = await light(); ok('el velo aclara lo oscuro y baja los blancos', a[0] < s1[0] && s1[0] < s2[0] && a[1] > s1[1] && s1[1] > s2[1], JSON.stringify([a, s1, s2]));
    await p.screenshot({ path: '/tmp/work/vg.png' }); await pad(14); await pad(14); ok('a la izquierda: apagada', await get('c.stereo.ghost') === 'off');
    ok('va a Tipo de juego', await go('Tipo de juego')); await pad(0); ok('✕ entra', await get('V.list().page') === 'game'); await pad(1); ok('○ vuelve', await get('V.list().page') === 'main'); await pad(1); ok('○ en la primera página sigue jugando, sin salir', await get('!m.paused && V.on'));
    for (let i = 0; i < 60 && !await get('m.s.over'); i++) await pad(2, 40); await wait(700); ok('fin', await get('m.s.over && !V.showing')); await pad(9); ok('menú al terminar', await get('V.showing')); await pad(9); ok('y se cierra', await get('!V.showing')); await pad(0); await wait(1800); ok('✕ empieza otra', await get("!m.s.over && s.state === 'started'"));
    ok('sin error gráfico', await get('V.gl.getError()') === 0); await b.close();
  })(), (async () => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' }); p.on('pageerror', e => errs.push(e.stack));
    await p.goto('file:///tmp/work/tubularix.html'); await wait(400); await p.click('#play'); await wait(500); await p.keyboard.press('Digit3'); await wait(500);
    await p.evaluate(() => { document.querySelector('[data-do=options]').click(); document.querySelector('[data-tab="3d"]').click(); }); ok('en opciones', await p.evaluate(() => !!document.querySelector('#f-stereo-ghost'))); ok('sin velo de fábrica', await p.evaluate(() => !document.querySelector('.veil')));
    await p.selectOption('#f-stereo-ghost', 'strong'); await wait(200); ok('velo por encima del menú', await p.evaluate(() => document.querySelector('.veil').matches(':popover-open') && Tubularix.debug.cfg.stereo.ghost === 'strong')); await p.screenshot({ path: '/tmp/work/sg.png' });
    await p.evaluate(() => document.querySelector('dialog[open] #close').click()); await wait(200); await p.evaluate(() => document.querySelector('[data-do=help]').click()); await wait(200); await p.screenshot({ path: '/tmp/work/sg2.png' }); await p.evaluate(() => document.querySelector('dialog[open] #close').click()); await wait(100);
    await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('Digit3'); await wait(200); ok('sin 3D, sin velo', await p.evaluate(() => !document.querySelector('.veil'))); await b.close();
  })()]);
  console.log(errs.length ? errs.join('\n') : 'sin errores');
})();
