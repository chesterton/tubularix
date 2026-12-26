// Límite de fotogramas con pantallas de 60 a 240 Hz (reloj simulado), dibujo reutilizado igual al directo y avisos de conexión.
const { run } = require('./lib');
const clock = () => { let t = 1000, cb = null; performance.now = () => t; window.requestAnimationFrame = f => { cb = f; return 1; }; window.HZ = (hz, s) => { const gaps = []; let last = null; const V = Tubularix.View.prototype, d = V.draw; V.draw = function (...a) { if (last !== null) gaps.push(t - last); last = t; return d.apply(this, a); }; for (let n = 0; n < hz * s; n++) { t += 1000 / hz; const f = cb; f(t); } V.draw = d; gaps.sort((a, b) => a - b); return [Math.round(gaps.length / s), +gaps[0].toFixed(1), +gaps.at(-1).toFixed(1), Tubularix.debug.match.s.tick]; }; };
(async () => {
  await run({ init: clock }, async (p, ok) => {
    await p.evaluate(() => HZ(60, 1)); ok('menú a 144 Hz: 60', (await p.evaluate(() => HZ(144, 2)))[0] === 60);
    await p.evaluate(() => document.querySelector('#play').click()); await p.evaluate(() => HZ(144, 2));
    for (const [hz, fps, want] of [[60, 0, 60], [60, 30, 30], [60, 60, 60], [60, 120, 60], [59.94, 60, 60], [60.05, 60, 60], [75, 60, 60], [144, 0, 144], [144, 60, 60], [144, 120, 120], [144, 30, 30], [240, 120, 120], [240, 60, 60]]) {
      const r = await p.evaluate(([hz, fps]) => { const D = Tubularix.debug; D.cfg.video.fps = fps; document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', bubbles: true })); HZ(hz, 1.5); const a = D.match.s.tick, r = HZ(hz, 2); return [...r.slice(0, 3), r[3] - a]; }, [hz, fps]);
      ok(`${hz} Hz, límite ${fps || 'no'}`, Math.abs(r[0] - want) <= 1 && r[2] - r[1] <= 1000 / hz + 0.2 && Math.abs(r[3] - 400) <= 4, JSON.stringify(r));
    }
    await p.evaluate(() => { Tubularix.debug.cfg.video.fps = 0; document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', bubbles: true })); HZ(144, 1); Tubularix.debug.match.pause(true); HZ(144, 2); }); const q = await p.evaluate(() => HZ(144, 2)); ok('en pausa, 8', q[0] <= 9, q);
    await p.evaluate(() => dispatchEvent(new Event('pointermove'))); const w = await p.evaluate(() => HZ(144, 0.5)); ok('y al tocar algo, todos', w[0] >= 140, w);
  });
  // mismo dibujo con y sin partes reutilizadas
  await run({ init: clock }, async (p, ok) => {
    await p.evaluate(() => { document.querySelector('#play').click(); HZ(60, 1); });
    const bad = []; let n = 0;
    for (const mode of [0, 1, 2]) for (const rules of ['tetris', 'columns']) {
      await p.evaluate(([m, r]) => { Object.assign(Tubularix.debug.cfg.game, { mode: m, rules: r }); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', bubbles: true })); document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', bubbles: true })); HZ(60, 2); }, [mode, rules]);
      for (const look of ['modern', 'gradient', 'classic']) for (const shape of ['round', 'escher']) {
        const d = await p.evaluate(([look, shape]) => {
          const D = Tubularix.debug, v = D.seats[0].view, s = D.match.boards[0].s; Object.assign(v.opts, { look, modern: look !== 'classic', gradient: look === 'gradient', shape }); v.stamp++;
          for (let k = s.grid.length >> 1; k < s.grid.length; k++) s.grid[k] = (k * 7) % 11 ? 1 + k % 5 : 0;
          const px = () => { for (let i = 0; i < 30; i++) v.draw(0); return v.ctx.getImageData(0, 0, v.canvas.width, v.canvas.width).data; };
          for (let i = 0; i < 90; i++) v.draw(16); const a = px(), used = v.layers.cells.done && v.layers.well.done; v.layer = (n, k, f) => f(); const b = px(); delete v.layer; let max = 0, many = 0; for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - b[i]); if (e > max) max = e; if (e > 12) many++; } return [used, max, many];
        }, [look, shape]); n++; if (!d[0] || d[1] > 40 || d[2] > 600) bad.push([mode, rules, look, shape, ...d].join(' '));
      }
    }
    ok(`${n} imágenes iguales`, !bad.length, bad.join('; '));
  });
  await run({}, async (p, ok) => {
    await p.click('[data-do=options]').catch(() => {}); await p.evaluate(() => document.querySelector('#home [data-do=options]')?.click()); await p.click('#tab-video'); ok('por defecto, ilimitados', (await p.inputValue('#f-video-fps')) === '0'); await p.selectOption('#f-video-fps', '60'); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/work/fps.png' }); await p.reload(); ok('se recuerda', await p.evaluate(() => +Tubularix.debug.cfg.video.fps === 60));
    const T = await p.evaluate(() => ['why_noServer', 'why_noDirect', 'why_cut', 'onStuck'].flatMap(k => ['es', 'en', 'gl', 'cs'].map(l => { const was = Tubularix.lang; Tubularix.lang = l; const s = Tubularix.t(k); Tubularix.lang = was; return s; }))); ok('avisos con VPN en 4 idiomas', T.length === 16 && new Set(T).size === 16 && T.every(s => s.includes('VPN')));
  });
})();
