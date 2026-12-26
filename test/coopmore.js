// Cooperativo en el móvil y con dos mandos.
const { run } = require('./lib'), wait = ms => new Promise(r => setTimeout(r, ms));
const pads = () => { const mk = i => ({ id: `Mando ${i}`, index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })), vibrationActuator: { playEffect: async () => { R.push(i); return 'complete'; } } }); window.R = []; window.G = [mk(0), mk(1)]; navigator.getGamepads = () => G; };
const xs = p => p.evaluate(() => { const s = Tubularix.debug.match.boards[0].s; return [s.cur.x, s.mate.cur.x]; });
(async () => {
  await run({ init: pads }, async (p, ok) => {
    await p.click('label:has(#f-game-players-2)'); await p.click('label:has(#f-game-team-coop)'); await p.selectOption('#f-game-who-1', 'human'); await p.click('#play'); await wait(900);
    const tap = async (g, b) => { for (const v of [true, false]) { await p.evaluate(([g, b, v]) => { G[g].buttons[b].pressed = v; }, [g, b, v]); await wait(60); } };
    const a = await xs(p); await tap(0, 15); const b = await xs(p); await tap(1, 14); const c = await xs(p);
    ok('cada mando mueve su pieza', b[0] !== a[0] && b[1] === a[1] && c[1] !== b[1] && c[0] === b[0], JSON.stringify([a, b, c]));
  });
  let n = 0;
  for (const [w, h] of [[390, 664], [360, 560], [750, 342], [667, 320]]) await run({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1.5 }, async (p, ok) => {
    await p.tap('label:has(#f-game-players-2)'); await p.tap('label:has(#f-game-team-coop)'); await p.selectOption('#f-game-who-1', 'normal'); await p.tap('#play'); await wait(1000);
    const a = await xs(p); await p.tap('#touch [data-act=right], #touch [data-op=right], #touch button:nth-of-type(2)').catch(e => console.log(e.message.slice(0, 200))); await wait(100); const b = await xs(p); ok(`móvil ${w}x${h}`, a[0] !== b[0], JSON.stringify([a, b])); const hit = await p.evaluate(() => { const r = ['.tl', '.pair', '.tr small', '.map', '#touch div:first-child', '#touch div:last-child', '.quick'].map(q => [q, document.querySelector(q).getBoundingClientRect()]), out = []; r.forEach(([a, x], i) => { if (x.left < 0 || x.right > innerWidth || x.bottom > innerHeight) out.push(a + ' fuera'); r.slice(i + 1).forEach(([b, y]) => { if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) out.push(a + ' con ' + b); }); }); return out; }); ok('nada se pisa', !hit.length, hit.join('; ')); await wait(1500); await p.screenshot({ path: `/tmp/work/cm${n++}.png` });
  });
})();
