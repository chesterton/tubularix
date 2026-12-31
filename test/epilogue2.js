// Epílogo con mando, ajustes de la versión anterior, partida larga y móvil.
const { run } = require('./lib'), wait = ms => new Promise(r => setTimeout(r, ms));
const old = { v: 3, input: { keys: { pause: 'KeyP', restart: 'KeyR', music: 'KeyM', p1: { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', drop: 'KeyE', rotateCC: 'ArrowUp', rotateC: 'Space' }, p2: { left: 'KeyA', right: 'KeyD', down: 'KeyS', drop: 'KeyX', rotateCC: 'KeyW', rotateC: 'KeyQ' } } }, pad: { map: { left: [14], right: [15], down: [13], drop: [6], rotateCC: [1], rotateC: [0], pause: [9], restart: [8] } } };
const pads = `window.G = [{ id: 'Mando', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }]; navigator.getGamepads = () => G; localStorage['tubularix.settings'] = '${JSON.stringify(old)}';`;
const lose = p => p.evaluate(() => { const b = Tubularix.debug.match.boards[0]; for (let i = 0; i < 9; i++) { b.drop(); Tubularix.debug.tape.record(Tubularix.debug.match, [0]); Tubularix.debug.match.step(); } });
(async () => {
  await run({ init: pads }, async (p, ok) => {
    const c = await p.evaluate(() => Tubularix.debug.cfg); ok('ajustes viejos: tecla y botón libres', c.v === 5 && c.input.keys.epilogue === 'KeyT' && c.input.keys.p1.drop === 'KeyE' && c.pad.map.epilogue[0] === 7 && c.pad.map.drop[0] === 6, JSON.stringify([c.input.keys.epilogue, c.pad.map.epilogue]));
    const btn = (b, v) => p.evaluate(([b, v]) => { G[0].buttons[b].pressed = v; }, [b, v]), tap = async b => { await btn(b, true); await wait(60); await btn(b, false); await wait(60); };
    const st = () => p.evaluate(() => { const D = Tubularix.debug; return { rew: !!D.rewind, at: D.rewind?.at, marks: D.tape.marks, over: D.match.s.over, epi: !!D.match.epilogue, rot: D.match.boards[0].s.cur.rot }; });
    await p.evaluate(() => { for (let i = 0; i < 10; i++) (Tubularix.debug.scores['tetris.0'] ??= []).push({ name: 'x', score: 1e6, level: 1, lines: 1, at: 0 }); });
    await tap(9); await wait(500); await lose(p); await wait(300); ok('perdida', (await st()).over); await tap(7); await wait(2600); let s = await st(); ok('R2 rebobina', s.rew); const a = s.at;
    await tap(14); await wait(500); s = await st(); ok('cruceta: una pieza', s.at < a && s.marks.includes(s.at)); await tap(5); await wait(500); ok('R1: siguiente', (await st()).at === a);
    await btn(14, true); await wait(700); await btn(14, false); ok('mantener la cruceta', (await st()).at < a); await tap(0); await wait(1600); s = await st(); ok('✕ sigue jugando y no gira la pieza', s.epi && !s.over && !s.rew && s.rot === 0);
    await tap(7); await wait(300); await tap(1); await wait(100); ok('○ sale', !(await st()).rew);
    // una hora de partida
    const ms = await p.evaluate(() => { const D = Tubularix.debug, m = D.match, b = m.boards[0]; for (let i = 0; i < 40000; i++) { b.s.cur.x = i % 12; b.s.serial += i % 25 === 0; m.s.tick += 40; D.tape.record(m, [0]); } b.drop(); let t = performance.now(); for (let i = 0; i < 50; i++) { D.tape.marks; D.tape.record(m, [0]); } return [(performance.now() - t) / 50, D.tape.frames.length]; }); ok('partida larga', ms[0] < 1.5 && ms[1] <= 30000, JSON.stringify(ms));
    await p.click('[data-do=options]'); await p.click('#tab-pad'); ok('se ve en Mando', await p.isVisible('#pad-epilogue')); await p.click('#options #close'); await p.click('[data-do=help]'); await p.$eval('#help', e => { e.scrollTop = 200; }); await wait(200); await p.screenshot({ path: '/tmp/work/y0.png' });
  });
  await run({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, async (p, ok) => {
    await p.evaluate(() => { for (let i = 0; i < 10; i++) (Tubularix.debug.scores['tetris.0'] ??= []).push({ name: 'x', score: 1e6, level: 1, lines: 1, at: 0 }); });
    await p.tap('#play'); await wait(700); await lose(p); await wait(300); await p.tap('[data-do=epilogue]'); await wait(2500); await p.screenshot({ path: '/tmp/work/y1.png' }); await p.tap('[data-scrub="-1"]'); await wait(300); await p.tap('[data-do=playOn]'); await wait(300); ok('móvil', await p.evaluate(() => Tubularix.debug.match.epilogue && document.documentElement.scrollWidth <= innerWidth)); await p.screenshot({ path: '/tmp/work/y2.png' });
  });
})();
