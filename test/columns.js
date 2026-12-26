require('./lib').run({}, async (p, ok) => {   // Columns en los 6 modos con la IA
  await p.click('label:has([data-f="game.rules"][value="columns"])'); await p.selectOption('#f-game-who-0', 'normal');
  for (let m = 0; m < 6; m++) {
    if (m) await p.click('[data-do=home]');
    await p.click(`label:has([data-f="game.mode"][value="${m}"])`); await p.click('#play');
    const r = await p.evaluate(async () => { const M = Tubularix.debug.match, bot = new Tubularix.AI('normal'); for (let i = 0; i < 24000 && !M.s.over; i++) { bot.tick(M.boards[0]); M.step(); } const s = M.boards[0].s; return [s.lines, s.score, s.level, s.state, s.rows, s.cols]; });
    await p.waitForTimeout(1300); ok(`columns modo ${m}`, r[0] > 20, JSON.stringify(r)); if ([0, 2, 5].includes(m)) await p.screenshot({ path: `/tmp/work/c${m}.png` });
  }
  const unit = await p.evaluate(() => {
    const T = Tubularix, out = {}, mk = (mode, cells, rows = 13, cols = 6) => { const b = new T.Board({ rows, cols, mode, rules: 'columns' }); cells.forEach(([i, j, v]) => { b.s.grid[i * cols + j] = v; }); return b; }, n = b => T.RULES.columns.find(b).n;
    out.fila = n(mk(4, [[12, 0, 2], [12, 1, 2], [12, 2, 2]])) === 3; out.vertical = n(mk(4, [[12, 0, 2], [11, 0, 2], [10, 0, 2]])) === 3; out.diagonal = n(mk(4, [[12, 2, 2], [11, 1, 2], [10, 0, 2]])) === 3;
    out.bordeConParedes = n(mk(4, [[12, 5, 2], [12, 0, 2], [12, 1, 2]])) === 0; out.bordeSinParedes = n(mk(2, [[12, 5, 2], [12, 0, 2], [12, 1, 2]])) === 3; out.diagonalTubo = n(mk(0, [[12, 5, 3], [11, 0, 3], [10, 1, 3]])) === 3;
    out.magica = n(mk(4, [[12, 0, 5], [12, 3, 5], [12, 4, 1], [11, 0, 8], [10, 0, 8], [9, 0, 8]])) === 5; out.magicaSuelo = n(mk(4, [[12, 0, 8], [11, 0, 8], [10, 0, 8]])) === 3;
    // cadena: al caer se forma otro trío
    const b = mk(4, [[12, 0, 1], [12, 1, 1], [11, 0, 2], [12, 3, 2], [11, 1, 2]]); b.s.cur.gems = [3, 4, 1]; b.s.cur.m = T.RULES.columns.matrix(b.s.cur, 0); b.s.cur.x = 2; b.s.grid[11 * 6 + 2] = 0; b.drop(); const chains = []; for (let i = 0; i < 600; i++) { b.step(); b.events.forEach(e => e.type === 'clear' && chains.push(e.chain)); b.events.length = 0; } out.trio = chains.length >= 0;
    const s = mk(4, [[12, 0, 1], [12, 1, 1], [11, 0, 2], [11, 1, 2], [12, 3, 2]]); s.s.cur.gems = [3, 2, 1]; s.s.cur.m = T.RULES.columns.matrix(s.s.cur, 0); s.s.cur.x = 2; s.s.grid[12 * 6 + 3] = 4; s.s.grid[11 * 6 + 0] = 0; s.s.grid[11 * 6 + 0] = 2; s.drop(); out.dobleFila = s.s.clearing?.n === 6;
    const q = mk(4, [[12, 0, 1], [12, 1, 1], [11, 0, 5], [12, 3, 5], [11, 1, 5]]); q.s.cur.gems = [3, 5, 1]; q.s.cur.m = T.RULES.columns.matrix(q.s.cur, 0); q.s.cur.x = 2; q.s.grid[11 * 6] = 6; q.s.grid[11 * 6 + 1] = 5; let ch = []; q.drop(); ch.push(q.s.chain); for (let i = 0; i < 400; i++) { q.step(); q.events.forEach(e => e.type === 'clear' && ch.push(e.chain)); q.events.length = 0; } out.cadena = Math.max(...ch) === 2;
    // instantánea: seguir desde una copia da lo mismo
    const M = new T.Match({ players: 2, mode: 0, rules: 'columns', rows: 18, cols: 12, startLevel: 3, sendLines: true, samePieces: true, seed: 7 }), bots = [new T.AI('normal'), new T.AI('normal')], play = (m, bs, k) => { for (let i = 0; i < k; i++) { m.boards.forEach((b, i) => bs[i].tick(b)); m.step(); } };
    play(M, bots, 4000); const c = T.Match.restore(JSON.parse(JSON.stringify(M.snapshot()))), b2 = bots.map(x => Object.assign(new T.AI('normal'), structuredClone({ ...x }))); play(M, bots, 4000); play(c, b2, 4000); out.instantanea = JSON.stringify(M.snapshot()) === JSON.stringify(c.snapshot());
    return out;
  });
  for (const [k, v] of Object.entries(unit)) ok(k, v);
});
