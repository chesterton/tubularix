// Epílogo: rebobinar una partida perdida, seguir desde un punto con las mismas piezas y no tocar los récords.
require('./lib').run({}, async (p, ok) => {
  const st = () => p.evaluate(() => { const D = Tubularix.debug, s = D.match.boards.map(b => b.s); return { serial: s[0].serial, state: s[0].state, score: s[0].score, over: D.match.s.over, epi: !!D.match.epilogue, rew: !!D.rewind, at: D.rewind?.at, goal: D.rewind?.goal, end: D.tape.end, marks: D.tape.marks, grid: s.map(x => x.grid.join('')).join('|'), scores: JSON.stringify(D.scores), won: D.match.keep.won.join() + '/' + D.match.keep.total.join(), next: s[0].next.kind, cur: s[0].cur.kind }; });
  const wait = ms => p.waitForTimeout(ms), shot = n => p.screenshot({ path: `/tmp/work/z${n}.png` });
  const lose = async (key = 'KeyB') => { const kinds = {}; for (let i = 0; i < 60; i++) { const s = await st(); if (s.over) break; kinds[s.serial] = s.cur; await p.keyboard.press(key); await wait(25); } await wait(100); return kinds; };
  await p.click('#play'); await wait(400);
  await p.keyboard.press('KeyE'); ok('en una partida normal no se puede rebobinar', !(await st()).rew);
  const first = await lose(); let s = await st(); ok('partida perdida', s.over && !s.epi, `piezas ${s.serial}, marcas ${s.marks.length}`);
  const score = s.score, dead = s.grid;
  await p.keyboard.press('KeyE'); await wait(200); s = await st(); ok('antes del epílogo pide el nombre para el récord', !s.rew && await p.isVisible('#hs-name'));
  await p.fill('#hs-name', 'Prueba'); await p.keyboard.press('Enter'); await wait(150); const saved = (await st()).scores; await p.click('#scores #close'); await wait(300); s = await st(); ok('y al cerrar entra', s.rew && saved.includes(`"score":${score}`)); await wait(2600); s = await st(); ok('vuelve solo unas piezas atrás', s.at === s.marks.at(-4), JSON.stringify([s.at, s.goal, s.marks.slice(-5)])); await shot(0);
  await p.keyboard.press('ArrowLeft'); await wait(500); s = await st(); ok('tocar: una pieza atrás', s.at === s.marks.at(-5)); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await wait(700); s = await st(); ok('y adelante', s.at === s.marks.at(-3));
  await p.keyboard.down('ArrowLeft'); await wait(900); await p.keyboard.up('ArrowLeft'); const h = (await st()).at; await wait(200); s = await st(); ok('mantener: rebobina y se para', s.at < s.marks.at(-3) && s.at === h);
  await p.mouse.move(640, 300); await p.mouse.wheel(0, 100); await wait(500); ok('rueda', (await st()).marks.includes((await st()).at));
  await p.$eval('#epi-time', e => { e.value = 500; e.dispatchEvent(new Event('input', { bubbles: true })); }); await wait(100); s = await st(); ok('barra', Math.abs(s.at - s.end / 2) < s.end * 0.02);
  await p.click('[data-scrub="-1"]'); await wait(500); const b = await st(); ok('botón: una pieza', b.marks.includes(b.at) && b.at < s.at);
  await p.keyboard.press('KeyP'); await p.click('[data-do=options]'); await wait(500); await p.click('#options #close'); await wait(200); ok('abrir un menú no lo rompe', (await st()).rew);
  await p.keyboard.press('Escape'); await wait(100); s = await st(); ok('salir deja el final como estaba', s.over && !s.rew && s.grid === dead && s.score === score); await shot(1);
  await p.keyboard.press('KeyE'); await wait(2600); const from = await st(); await p.keyboard.press('Enter'); await wait(200); await shot(2); await p.keyboard.press('KeyB'); s = await st(); ok('sigue desde ahí, con cuenta atrás', s.epi && !s.over && s.serial === from.serial && s.grid === from.grid);
  await wait(1500); const again = await lose(); s = await st(); const kinds = Object.keys(again).filter(k => first[k] !== undefined); ok('salen las mismas piezas', kinds.length >= 3 && kinds.every(k => first[k] === again[k]), kinds.length); await wait(900); s = await st(); ok('el récord no cambia ni se pide nombre', s.over && s.scores === saved && !(await p.isVisible('#scores'))); await shot(3);
  await p.keyboard.press('KeyE'); await wait(700); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await wait(500); await p.click('[data-do=playOn]'); await wait(1700); await shot(4); await p.keyboard.press('KeyE'); await wait(1200); ok('se puede rebobinar en mitad del epílogo', (await st()).rew); await p.keyboard.press('Escape'); await wait(1800); s = await st(); ok('y volver a donde se estaba', !s.rew && !s.over && s.epi);
  await p.keyboard.press('KeyP'); await wait(80); ok('la pausa funciona en el epílogo', (await st()).state === 'paused'); await p.keyboard.press('KeyR'); await wait(100); s = await st(); ok('partida nueva: normal otra vez', !s.epi && !s.over && s.serial === 1 && await p.isHidden('#epi'));
  // dos jugadores contra la IA, enviándose líneas
  for (const [rules, mode, foe] of [['tetris', 0, 'normal'], ['columns', 4, 'human']]) {
    await p.evaluate(([r, m, f]) => { const g = Tubularix.debug.cfg.game; Object.assign(g, { players: 2, rules: r, mode: m, who: ['human', f], sendLines: true }); }, [rules, mode, foe]); await p.keyboard.press('KeyR'); await wait(300); await lose(); s = await st(); const won = s.won; await wait(300);
    await p.keyboard.press('KeyE'); await wait(2600); const f = await st(); await shot(rules === 'tetris' ? 5 : 6); await p.keyboard.press('Space'); await wait(1650); s = await st(); ok(`dos jugadores, ${rules}: sigue`, f.rew && s.epi && !s.over && s.serial === f.serial); await lose(); await wait(200); s = await st(); ok('y no cambia el marcador', s.over && s.won === won, won); if (rules === 'tetris') await shot(7);
  }
});
