require('./lib').run({ viewport: { width: 1000, height: 640 } }, async (p, ok) => {
  const fill = m => p.evaluate(m => { const s = Tubularix.debug.match.boards[0].s; for (let r = s.rows - 5; r < s.rows; r++) for (let c = 0; c < s.cols; c++) s.grid[r * s.cols + c] = (c * 3 + r * 5) % 7 < 5 ? 1 + (c + r * 2) % (s.rules === 'columns' ? 6 : 7) : 0; }, m);
  let n = 0;
  for (const [rules, mode, round] of [['tetris', 0, 1], ['tetris', 1, 1], ['columns', 1, 1], ['tetris', 4, 1], ['columns', 3, 1], ['tetris', 0, 0]]) {
    await p.evaluate(([rules, mode, round]) => { const c = Tubularix.debug.cfg; c.game.rules = rules; c.game.mode = mode; c.game.custom = false; c.video.round = !!round; }, [rules, mode, round]);
    if (n) { await p.click('[data-do=home]'); } else { await p.evaluate(() => document.querySelector('#home').close()); await p.waitForTimeout(100); }
    await p.click('#play'); await p.waitForTimeout(800); await fill(); await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/work/L${n++}.png` });
  }
});
