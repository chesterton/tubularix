// VR: profundidad, epílogo, dos jugadores y online (con otro navegador sin gafas y con otro con ellas). Uso: node vrplay.js solo|menu|online; PEERSRV como en online.js.
const { chromium } = require('/opt/node-tools/node_modules/playwright'), { spawn } = require('child_process'), part = process.argv[2];
const wait = ms => new Promise(r => setTimeout(r, ms)), ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x), PORT = 9125, errs = [];
async function open(vr) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 700, height: 700 }, locale: 'es-ES' });
  p.on('pageerror', e => errs.push(e.stack));
  await p.addInitScript(`addEventListener('DOMContentLoaded', () => { Tubularix.netOptions = { host: '127.0.0.1', port: ${PORT}, path: '/', secure: false }; });`);
  if (vr) {
    await p.addInitScript({ path: '/tmp/work/npm/node_modules/iwer/build/iwer.min.js' });
    await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: false }); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.5, 0); window.dev = d; });
  }
  await p.goto('file:///tmp/work/tubularix.html'); await wait(400);
  const o = { b, p, get: e => p.evaluate(`(()=>{const D=Tubularix.debug,V=D.vr,c=D.cfg,m=D.match,H=V.host;return ${e}})()`), shot: n => p.screenshot({ path: `/tmp/work/vp${n}.png` }) };
  o.btn = async (i, side = 'right', hold = 110) => { await p.evaluate(([i, s]) => dev.controllers[s].updateButtonValue(i, 1), [i, side]); await wait(hold); await p.evaluate(([i, s]) => dev.controllers[s].updateButtonValue(i, 0), [i, side]); await wait(110); };
  o.stick = async (x, y, side = 'right', hold = 90) => { await p.evaluate(([x, y, s]) => dev.controllers[s].updateAxes('thumbstick', x, y), [x, y, side]); await wait(hold); await p.evaluate(s => dev.controllers[s].updateAxes('thumbstick', 0, 0), side); await wait(90); };
  o.go = async label => { for (let i = 0; i < 20 && await o.get('V.list()?.[V.row]?.label') !== label; i++) await o.stick(0, 1); const at = await o.get('V.list()?.[V.row]?.label'); if (at !== label) ok(`fila ${label}`, false, at); };
  o.pick = async label => { await o.go(label); await o.btn('trigger'); };
  if (vr) { await p.evaluate(() => Tubularix.debug.vr.enter()); await wait(2000); }
  return o;
}
const lose = async o => { for (let i = 0; i < 60 && !await o.get('m.s.over'); i++) await o.btn('trigger', 'right', 40); };
(async () => {
  if (part === 'solo') {
    const A = await open(true);
    const long = await A.get('V.scenes[0].range[1]'); await A.btn('squeeze'); await A.go('Profundidad del tubo'); for (let i = 0; i < 5; i++) await A.stick(1, 0); await wait(150);
    ok('la profundidad alarga el tubo', await A.get('V.scenes[0].range[1]') > long * 1.3 && Math.abs(await A.get('V.scenes[0].range[0]') - 0.95) < 0.02, `${long} ${await A.get('V.scenes[0].range[1]')}`); await A.shot(0);
    await A.pick('Tipo de juego'); ok('página de tipo de juego', await A.get('V.list().page') === 'game'); await A.shot(1); await A.btn('b-button'); ok('B vuelve atrás', await A.get('V.on && V.list().page') === 'main'); await A.btn('squeeze');
    await lose(A); await wait(700); ok('fin', await A.get('H.over')); await A.shot(2);
    await A.btn('a-button'); await wait(500); ok('A abre el epílogo', await A.get('H.rewinding')); ok('el récord se apunta', await A.get('Object.keys(D.scores).length') > 0); await A.shot(3);
    const at = await A.get('D.rewind.at'); await A.stick(-1, 0); await wait(300); const at2 = await A.get('D.rewind.at'); await A.stick(-1, 0, 'right', 900); const at3 = await A.get('D.rewind.at'); ok('un toque, una pieza; mantenido, rebobina', at2 < at && at3 < at2, `${at} ${at2} ${at3}`);
    await A.btn('trigger'); await wait(1900); ok('sigue desde ahí', await A.get('m.epilogue && !m.s.over && !D.rewind && m.boards[0].s.state') === 'started');
    await A.btn('squeeze'); await A.pick('Rebobinar otra vez'); await wait(300); ok('rebobinar desde el menú', await A.get('H.rewinding')); await A.btn('b-button'); await wait(1900); ok('salir sin rebobinar', await A.get('!D.rewind && V.on'));
    // dos jugadores
    await A.btn('squeeze'); await A.pick('Tipo de juego'); await A.go('Jugadores'); await A.stick(1, 0); ok('el rival es la IA', await A.get('c.game.players === 2 && c.game.who.join()') === 'human,normal');
    await A.pick('Empezar una nueva'); await wait(2600); ok('contra la IA', await A.get('m.boards.length === 2 && !m.paused')); await A.shot(4);
    await A.btn('squeeze'); await A.pick('Tipo de juego'); await A.go('Jugador 2 (izquierda)'); await A.stick(-1, 0); await wait(100); await A.shot(5); await A.pick('Empezar una nueva'); await wait(2000);
    const x = await A.get('m.boards.map(b=>b.s.cur.x).join()'); await A.stick(1, 0, 'left'); await wait(100); const y = await A.get('m.boards.map(b=>b.s.cur.x).join()'); ok('el mando izquierdo mueve al jugador 2', x.split(',')[0] === y.split(',')[0] && x.split(',')[1] !== y.split(',')[1], `${x} / ${y}`);
    await A.stick(1, 0); ok('y el derecho, al 1', (await A.get('m.boards.map(b=>b.s.cur.x).join()')).split(',')[0] !== y.split(',')[0]); await A.shot(6);
    await A.btn('squeeze'); await wait(150); await A.shot(7); await A.pick('Tipo de juego'); await A.go('Cómo se juega'); await A.stick(1, 0); await A.pick('Empezar una nueva'); await wait(2000);
    const c = await A.get('[m.boards[0].s.cur.x,m.boards[0].s.mate.cur.x].join()'); await A.stick(1, 0, 'left'); await wait(100); const d = await A.get('[m.boards[0].s.cur.x,m.boards[0].s.mate.cur.x].join()'); ok('cooperativo, cada mando su pieza', c.split(',')[0] === d.split(',')[0] && c.split(',')[1] !== d.split(',')[1], `${c} / ${d}`); await A.shot(8);
    await A.b.close();
  } else if (part === 'menu') {
    const A = await open(true);
    // Señala el punto (u, v) del lienzo del menú, en la fila que se llame así.
    const aim = (label, u) => A.p.evaluate(([label, u]) => { const V = Tubularix.debug.vr, i = V.list().findIndex(r => r.label === label), [, y, , h] = V.plan.spots[i], m = V.board, { wide, high } = V.menu, X = (u / 640 - 0.5) * wide, Y = (0.5 - (y + h / 2) / 760) * high, to = [0, 1, 2].map(k => m[12 + k] + m[k] * X + m[4 + k] * Y), c = dev.controllers.right, o = [0.1, -0.3, -0.1], d = to.map((v, k) => v - o[k]), l = Math.hypot(...d), n = d.map(v => v / l), w = 1 - n[2], z = Math.hypot(n[1], n[0], w); c.position.set(o[0], o[1] + 1.6, o[2]); c.quaternion.set(n[1] / z, -n[0] / z, 0, w / z); }, [label, u]);
    const at = async (label, u) => { await aim(label, u); await wait(200); await A.btn('trigger'); return A.get('c.vr.depth'); };
    await A.p.evaluate(() => dev.controllers.left.quaternion.set(0, 1, 0, 0)); await A.p.evaluate(() => { const c = dev.controllers.right; c.position.set(0.1, 1.2, -0.1); c.quaternion.set(0, 0, 0, 1); });
    await A.btn('squeeze'); await wait(200); const D = 'Profundidad del tubo';
    ok('flecha izquierda: baja', await at(D, 312) === 90); ok('mitad izquierda del valor: baja', await at(D, 420) === 80); ok('flecha derecha: sube', await at(D, 612) === 90); ok('el nombre: sube', await at(D, 100) === 100);
    ok('animar, apagado de fábrica', await A.get('c.vr.animate') === false && await A.get('V.scenes[0].flex ?? null') === null); await aim('Animar las formas', 312); await wait(200); await A.btn('trigger'); await A.go('Forma del tubo'); await A.stick(-1, 0); await wait(200); ok('se enciende', await A.get('c.vr.animate && V.scenes[0].flex.kind') === 3); await A.shot(20);
    await A.p.evaluate(() => { const c = dev.controllers.right; c.position.set(0.1, 1.2, -0.1); c.quaternion.set(0, 1, 0, 0); }); await wait(150);
    await A.btn('squeeze'); await lose(A); await wait(600); const note = await A.get('H.placed'); ok('avisa del récord', /Puesto 1, como VR/.test(note), note); await A.shot(21);
    await A.btn('squeeze'); await A.pick('Mejores puntuaciones'); await wait(150); ok('lista de récords', await A.get('V.list().page') === 'scores' && /^1\. VR/.test(await A.get('V.list()[V.row].label')), await A.get('V.list()[V.row].label+V.list()[V.row].value')); await A.shot(22);
    await A.pick('Nombre'); await wait(150); ok('página del nombre', await A.get('V.list().page') === 'name'); for (const c of ['A', 'N', 'A', '␣', 'B', '←', 'B', '2']) await A.p.evaluate(c => Tubularix.debug.vr.list().find(r => r.label === c).act(), c); ok('mayúsculas solas', await A.get('V.list().big').then(v => v.replace(/\u2007/g, ' ')) === 'Ana B2', await A.get('V.list().big')); await wait(150); await A.shot(23);
    await A.stick(1, 0); await A.stick(1, 0); ok('se recorre con el joystick', await A.get('V.row') === 2); await A.pick('Guardar'); await wait(150); ok('el récord cambia de nombre y se guarda', await A.p.evaluate(() => JSON.stringify(localStorage)).then(v => /Ana B2/.test(v)) && /Ana B2/.test(await A.get('V.list()[0].label')));
    await A.btn('b-button'); await wait(100); await A.pick('Salir de la realidad virtual'); await wait(500); ok('fuera de las gafas sigue ahí', await A.p.evaluate(() => { document.querySelector('dialog[open] #close')?.click(); document.querySelector('[data-do=scores]').click(); return document.querySelector('#scores').textContent; }).then(v => /Ana B2/.test(v)));
    await A.b.close();
  } else {
    const srv = spawn('node', [`${process.env.PEERSRV ?? '/tmp/peersrv'}/node_modules/peer/dist/bin/peerjs.js`, '--port', PORT, '--path', '/', '--host', '127.0.0.1'], { stdio: 'ignore' }); await wait(900);
    try {
      const [A, B, C] = await Promise.all([open(true), open(false), open(true)]);
      await A.btn('squeeze'); await A.pick('Jugar online'); await A.shot(10); await A.pick('Crear partida'); await wait(900);
      const code = await A.get('V.list().big'); ok('código', /^[A-Z2-9]{6}$/.test(code), code); await A.shot(11);
      await B.p.click('[data-do=online]'); await B.p.fill('#on-input', code); await B.p.keyboard.press('Enter'); await wait(3000);
      ok('gafas contra ordenador', await A.get('!!D.net?.session && !m.paused && V.on') && await B.get('!!D.net?.session')); ok('sin ventanas en la página de las gafas', !(await A.p.evaluate(() => !!document.querySelector('dialog[open]'))));
      await A.stick(1, 0); await wait(300); ok('se ve en los dos', await A.get('m.boards[0].s.cur.x') === await B.get('m.boards[0].s.cur.x')); await A.shot(12);
      await A.btn('squeeze'); await wait(200); ok('la pausa es de los dos', await B.get('m.paused')); await A.shot(13); await A.btn('trigger'); await wait(200); ok('y sigue', !await B.get('m.paused'));
      await lose(A); await wait(900); await A.shot(14); ok('fin', await A.get('H.over') && await B.get('m.s.over'));
      await A.btn('trigger'); await wait(300); await A.shot(15); await B.p.keyboard.press('KeyR'); await wait(2600); ok('revancha', await A.get('D.net.game') === 2 && await A.get('!m.s.over && m.boards[0].s.state') === 'started');
      await B.b.close(); await wait(11000); const lost = await A.get('D.net.link.state+D.net.why'); ok('se nota si el otro se va', /lost|left|dead/.test(lost), lost); await A.shot(16);
      if (await A.get('!H.ended')) await A.p.evaluate(() => Tubularix.debug.net.link.die('cut')); await wait(250); await A.shot(17); ok('aviso con menú', await A.get('V.list()?.page') === 'ended'); await A.pick('Empezar una nueva'); await wait(1900); ok('y se puede empezar otra', await A.get('!D.net && !m.paused && V.on'));
      // unirse escribiendo el código con las gafas
      await A.btn('squeeze'); await A.pick('Jugar online'); await A.pick('Crear partida'); await wait(800); const two = await A.get('V.list().big');
      await C.btn('squeeze'); await C.pick('Jugar online'); await C.pick('Unirse con un código'); await wait(150);
      const at = async (ch) => { const L = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', to = L.indexOf(ch); for (let i = 0; i < 16; i++) { const r = await C.get('V.row'); if (r === to) break; const dy = Math.floor(to / 8) - Math.floor(r / 8), dx = to % 8 - r % 8; await C.stick(dy ? 0 : Math.sign(dx), Math.sign(dy)); } await C.btn('trigger'); };
      for (let i = 0; i < 6; i++) { if (i === 4) await C.shot(18); await at(two[i]); } await wait(3000);
      ok('dos gafas, escribiendo el código', await A.get('!!D.net?.session && D.net.me === 0') && await C.get('!!D.net?.session && D.net.me === 1'), `${two} ${await C.get('D.net?.why+" "+D.net?.link.code')}`); await C.shot(19);
      await Promise.all([A.b.close(), C.b.close()]);
    } finally { srv.kill(); }
  }
  console.log(errs.join('\n') || 'sin errores'); process.exit();
})().catch(e => { console.log('FALLO', e.stack.slice(0, 500), errs.join('\n')); process.exit(1); });
