const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 760 } });
  const errs = []; p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file:///tmp/work/tubularix.html'); await p.waitForTimeout(5000);
  await p.screenshot({ path: '/tmp/work/s1.png' });
  await p.click('#play'); await p.waitForTimeout(1500);
  for (const k of ['ArrowLeft', 'ArrowUp', 'KeyB', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'Space', 'KeyB']) { await p.keyboard.press(k); await p.waitForTimeout(80); }
  // anillo casi lleno para ver una línea
  await p.evaluate(() => { const s = Tubularix.debug.match.boards[0].s; for (let r = 14; r < 18; r++) for (let c = 0; c < 12; c++) s.grid[r * 12 + c] = 1 + (c + r) % 7; for (let r = 14; r < 18; r++) s.grid[r * 12] = 0; s.cur.kind = 1; s.cur.m = Tubularix.RULES.tetris.matrix(s.cur, 0, s); s.cur.rot = 0; s.cur.x = 11; s.cur.y = 3; });
  await p.waitForTimeout(60); await p.keyboard.press('KeyB'); await p.waitForTimeout(330);
  await p.screenshot({ path: '/tmp/work/s2.png' }); console.log('shake', await p.evaluate(() => Tubularix.debug.shake));
  await p.waitForTimeout(450); await p.screenshot({ path: '/tmp/work/s3.png' });
  await p.click('[data-do=options]'); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/work/s4.png' });
  console.log('errors', errs); await b.close();
})();
