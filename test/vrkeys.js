// VR con teclado: el joystick de teclas de DisplayXR (salta de 0 a 1) y las teclas que llegan a la página. Uso: node vrkeys.js
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const wait = ms => new Promise(r => setTimeout(r, ms)), ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x), errs = [];
const open = async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 700, height: 700 }, locale: 'es-ES' });
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript({ path: '/tmp/work/npm/node_modules/iwer/build/iwer.min.js' });
  await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: false }); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.5, 0); window.dev = d; });
  await p.goto('file:///tmp/work/tubularix.html'); await wait(400); await p.evaluate(() => Tubularix.debug.vr.enter()); await wait(2000);
  const get = e => p.evaluate(`(()=>{const D=Tubularix.debug,V=D.vr,m=D.match,s=m.boards[0].s;return ${e}})()`);
  const axes = async (x, y, hold = 110) => { await p.evaluate(([x, y]) => dev.controllers.right.updateAxes('thumbstick', x, y), [x, y]); await wait(hold); };
  const tap = async (x, y) => { await axes(x, y); await axes(0, 0); }, key = async k => { await p.keyboard.down(k); await wait(90); await p.keyboard.up(k); await wait(110); };
  const btn = async n => { await p.evaluate(n => dev.controllers.right.updateButtonValue(n, 1), n); await wait(110); await p.evaluate(n => dev.controllers.right.updateButtonValue(n, 0), n); await wait(110); };
  for (let i = 0; i < 50 && !(await get("V.on && V.scenes?.length && s.state === 'started'")); i++) await wait(100);
  for (let i = 0; i < 12; i++) { const r = await get('s.cur.rot'); await p.evaluate(() => Tubularix.debug.vr.host.press('rotateC')); await wait(60); await p.evaluate(() => Tubularix.debug.vr.host.release('rotateC')); if (await get('s.cur.rot') !== r) break; await p.evaluate(() => { Tubularix.debug.vr.host.press('drop'); Tubularix.debug.vr.host.release('drop'); }); await wait(500); }
  return { b, p, get, axes, tap, key, btn };
};
(async () => {
  await Promise.all([(async () => {                 // 1. las teclas llegan como joystick
    const { b, get, axes, tap, key, btn } = await open(); let r = await get('s.cur.rot'), x = await get('s.cur.x');
    await tap(0, -1); ok('T gira', await get('s.cur.rot') !== r); await tap(1, 0); ok('H mueve', await get('s.cur.x') !== x); x = await get('s.cur.x'); await key('KeyH'); ok('si también llega la tecla, no se mueve dos veces', await get('s.cur.x') === x);
    const n0 = await get('s.serial'), y = await get('s.cur.y'); await axes(0, 1); await axes(1, 1, 200); await axes(0, 0); ok('bajar y mover a la vez', (await get('s.cur.y') > y || await get('s.serial') > n0) && await get('s.cur.x') !== x, `${y} ${await get('s.cur.y')} ${x} ${await get('s.cur.x')}`);
    const n = await get('s.serial'); await btn('trigger'); ok('clic izquierdo suelta', await get('s.serial') > n); await btn('squeeze'); ok('clic central: menú', await get('m.paused && V.showing')); const row = await get('V.row'); await tap(0, 1); ok('G baja por el menú', await get('V.row') !== row); await tap(0, -1); ok('T sube por el menú', await get('V.row') === row); await btn('trigger'); ok('y sigue', !await get('m.paused')); await b.close();
  })(), (async () => {                               // 2. un joystick de verdad hacia arriba no gira
    const { b, get, axes } = await open(), r = await get('s.cur.rot'); await axes(0.05, -0.4, 60); await axes(0.05, -0.97); await axes(0, -1); await axes(0, 0); ok('joystick normal: arriba no gira', await get('s.cur.rot') === r); await b.close();
  })(), (async () => {                               // 3. las teclas llegan a la página
    const { b, get, key } = await open(); let r = await get('s.cur.rot'), x = await get('s.cur.x'); await key('KeyT'); ok('tecla T gira', await get('s.cur.rot') !== r); await key('KeyH'); ok('tecla H mueve', await get('s.cur.x') !== x); x = await get('s.cur.x'); await key('ArrowLeft'); ok('las flechas siguen valiendo', await get('s.cur.x') !== x);
    const f = await get('!!document.fullscreenElement'); await key('KeyF'); ok('F no pone pantalla completa', await get('!!document.fullscreenElement') === f); const n = await get('s.serial'); await key('Enter'); ok('Intro suelta', await get('s.serial') > n);
    await key('KeyP'); const row = await get('V.row'); await key('ArrowDown'); ok('flechas en el menú', await get('V.showing') && await get('V.row') !== row); await key('ArrowUp'); await key('Enter'); ok('Intro elige', !await get('m.paused')); await b.close();
  })()]);
  console.log(errs.length ? errs.join('\n') : 'sin errores');
})();
