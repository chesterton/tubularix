// Formas del tubo: capturas, ratón (ida y vuelta punto-columna), pieza arriba con el escenario giratorio, coste por fotograma.
require('./lib').run({ viewport: { width: 1280, height: 720 } }, async (p, ok) => {
  await p.click('#play'); let n = 0;
  for (const shape of process.argv[2]?.split(',') ?? ['round', 'square', 'flower', 'bend', 'twist', 'escher', 'vortex', 'shell', 'morph']) for (const [round, mode, view] of [[1, 0, 'piece'], [0, 0, 'piece'], [1, 1, 'stage']]) {
    await p.evaluate(([s, r, m, v]) => { const c = Tubularix.debug.cfg; c.video.shape = s; c.video.round = !!r; c.game.mode = m; c.play.view = v; }, [shape, round, mode, view]);
    await p.keyboard.press('KeyR'); await p.waitForTimeout(750);
    await p.evaluate(() => { const s = Tubularix.debug.match.boards[0].s; for (let r = 13; r < 18; r++) for (let c = 0; c < 12; c++) s.grid[r * 12 + c] = (c * 3 + r * 5) % 7 < 4 ? 1 + (c + r) % 7 : 0; });
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.evaluate(() => { Tubularix.debug.match.boards[0].s.cur.y = 5; }); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const v = Tubularix.debug.seats[0].view, s = v.board.s; let bad = 0, out = 0;
      for (let k = 0; k < 18; k++) for (let c = 0; c < 12; c++) { const q = v.point(c + 0.5, k + 0.5); if (v.columnAt(...q) !== c) bad++; }
      for (let c = 0; c < 12; c += 0.25) for (const z of v.at(c, 412)) if (z < 0 || z > 835) out++;
      const b = Tubularix.bounds(s.cur.m), mid = v.at(s.cur.x + (b.l + b.r) / 2 + 0.5, v.radius(Math.max(0, s.cur.y + 1))), ce = v.center(v.radius(Math.max(0, s.cur.y + 1)));
      const t = performance.now(); for (let i = 0; i < 40; i++) v.draw(0); return { bad, out, top: Math.round(Math.atan2(mid[0] - ce[0], ce[1] - mid[1]) * 180 / Math.PI), ms: +((performance.now() - t) / 40).toFixed(1) }; });
    ok(`${shape} ${round ? 'redondo' : 'poligonal'} modo ${mode} ${view}`, !r.bad && !r.out && (view === 'piece' || Math.abs(r.top) < 4), JSON.stringify(r)); await p.screenshot({ path: `/tmp/work/f${n++}.png`, clip: { x: 290, y: 40, width: 700, height: 680 } });
  }
});
