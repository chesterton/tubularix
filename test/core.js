// Capturas ampliadas del fondo del túnel.
require('./lib').run({ viewport: { width: 1000, height: 1000 } }, async (p, ok) => {
  await p.click('#play'); let n = 0;
  for (const [preset, mode, round, pulse] of [['tunnel', 0, 1, 0], ['tunnel', 0, 0, 0], ['tunnel', 1, 1, 0], ['tunnel', 0, 1, 1], ['original', 0, 1, 0], ['clear', 0, 1, 0]]) {
    await p.evaluate(([a, m, r]) => { const c = Tubularix.debug.cfg; c.colors.preset = a; c.game.mode = m; c.video.round = !!r; c.play.view = 'stage'; }, [preset, mode, round]);
    await p.keyboard.press('KeyR'); await p.waitForTimeout(700);
    await p.evaluate(u => { const s = Tubularix.debug.match.boards[0].s, up = s.mode === 1; for (let r = 14; r < 18; r++) for (let c = 0; c < 12; c++) s.grid[r * 12 + c] = (c * 3 + r * 5) % 7 < 4 ? 1 + (c + r) % 7 : 0; Tubularix.debug.seats[0].view.pulse = u; }, pulse);
    await p.waitForTimeout(120); const b = await p.locator('.well').boundingBox(), z = mode ? 0 : b.width * 0.3; await p.screenshot({ path: `/tmp/work/k${n++}.png`, clip: { x: b.x + z, y: b.y + z, width: b.width - 2 * z, height: b.width - 2 * z } });
  }
});
