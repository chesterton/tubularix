require('./lib').run({}, async (p, ok) => {   // dos jugadores, un teclado, y capturas de modos
  await p.click('label:has([data-f="game.players"][value="2"])'); await p.click('label:has([data-f="game.mode"][value="1"])');
  await p.selectOption('#f-game-who-1', 'human'); await p.click('#play'); await p.waitForTimeout(900);
  const xs = () => p.evaluate(() => Tubularix.debug.match.boards.map(b => b.s.cur.x));
  const a = await xs(); await p.keyboard.press('ArrowRight'); const b = await xs(); await p.keyboard.press('KeyD'); const c = await xs();
  ok('flecha mueve solo al jugador 1', b[0] !== a[0] && b[1] === a[1], JSON.stringify([a, b, c])); ok('D mueve solo al jugador 2', c[1] !== b[1] && c[0] === b[0]);
  ok('mismas piezas', await p.evaluate(() => { const [x, y] = Tubularix.debug.match.boards; return x.s.cur.kind === y.s.cur.kind && x.s.next.kind === y.s.next.kind; }));
  // las dos teclas a la vez, con repetición
  await p.keyboard.down('ArrowLeft'); await p.keyboard.down('KeyA'); await p.waitForTimeout(420); const d = await xs(); await p.keyboard.up('ArrowLeft'); await p.keyboard.up('KeyA');
  ok('repetición simultánea', (c[0] - d[0] + 12) % 12 > 3 && (c[1] - d[1] + 12) % 12 > 3, JSON.stringify([c, d]));
  await p.evaluate(() => { const [x, y] = Tubularix.debug.match.boards, s = x.s; for (let r = 16; r < 18; r++) for (let q = 0; q < 12; q++) s.grid[r * 12 + q] = q ? 3 : 0; for (let q = 1; q < 12; q++) y.s.grid[17 * 12 + q] = 4; s.cur.kind = 1; s.cur.m = Tubularix.RULES.tetris.matrix(s.cur, 0, s); s.cur.rot = 0; s.cur.x = 11; s.cur.y = 2; });
  await p.keyboard.press('KeyB'); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/work/t1.png' }); await p.waitForTimeout(500);
  ok('2 líneas envían 1 al rival (pendiente o ya subida)', await p.evaluate(() => { const y = Tubularix.debug.match.boards[1].s; return y.pending === 1 || y.grid.slice(-12).filter(v => v === 1).length === 11; }));
  await p.keyboard.press('KeyP'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/work/t2.png' });
  const t0 = await p.evaluate(() => Tubularix.debug.match.s.tick); await p.waitForTimeout(300); ok('pausa detiene el tiempo', t0 === await p.evaluate(() => Tubularix.debug.match.s.tick)); await p.keyboard.press('KeyP');
  await p.evaluate(() => Tubularix.debug.match.boards[1].stop()); await p.waitForTimeout(500);
  const m = await p.$$eval('.msg', e => e.map(x => x.innerText)); ok('mensajes de victoria y derrota', /perdido/.test(m[0]) && /ganado/.test(m[1]), JSON.stringify(m));
  await p.keyboard.press('KeyR'); await p.waitForTimeout(300); ok('marcador de partidas', (await p.$$eval('[data-v=won]', e => e.map(x => x.textContent).join())) === '0,1');
  // sin enviar líneas: gana la puntuación
  await p.click('[data-do=home]'); await p.click('#f-game-sendLines'); await p.click('#play'); await p.waitForTimeout(200);
  await p.evaluate(() => { const [x, y] = Tubularix.debug.match.boards; y.s.score = 500; y.stop(); }); await p.waitForTimeout(200);
  ok('espera al otro', /Espera/.test(await p.$eval('.seat[data-p="1"] .msg', e => e.innerText))); await p.evaluate(() => Tubularix.debug.match.boards[0].stop()); await p.waitForTimeout(200);
  ok('gana la puntuación', /ganado/.test(await p.$eval('.seat[data-p="1"] .msg', e => e.innerText)));
});
