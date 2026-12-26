const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch(), part = process.argv[2], errs = [];
  const open = async (file) => { const p = await b.newPage({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' }); p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(`file:///tmp/work/${file}/tubularix.html`); await p.waitForTimeout(400); return p; };
  const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x);
  if (part === 'same') {
    // Sin 3D, el dibujo tiene que ser idéntico al de la versión de partida.
    const pages = [await open('base'), await open('t3d')], hashes = [];
    for (const p of pages) hashes.push(await p.evaluate(() => { const T = Tubularix, out = {};
      for (const mode of [0, 1, 2, 5]) for (const shape of ['round', 'flower', 'bend', 'escher']) for (const look of [{ modern: true }, { modern: true, gradient: true }, { modern: false, round: false }]) {
        const m = new T.Match({ players: 1, rules: mode === 2 ? 'columns' : 'tetris', mode, ...T.defaultSize(mode, mode === 2 ? 'columns' : 'tetris', false), startLevel: 1, gemColors: 6, samePieces: true, sendLines: true, gradual: true, style: 0, seed: 7 });
        const c = document.createElement('canvas'); c.width = c.height = 400; const v = new T.View(c); v.opts = { ghost: true, modern: true, effects: false, tilt: true, smooth: true, round: true, turn: false, ...look, shape }; v.reset(m.boards[0]);
        const s = m.boards[0].s; for (let k = s.grid.length - s.cols * 5; k < s.grid.length; k++) s.grid[k] = k % 4 ? 1 + k % 6 : 0;
        for (let i = 0; i < 12; i++) { m.advance(100, () => {}); m.boards[0].events.splice(0).forEach(e => v.handle(e)); v.draw(100, false); }
        const d = c.getContext('2d').getImageData(0, 0, 400, 400).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; out[`${mode} ${shape} ${JSON.stringify(look)}`] = h;
      } return out; }));
    const bad = Object.keys(hashes[0]).filter(k => hashes[0][k] !== hashes[1][k]); ok(`sin 3D, mismos píxeles (${Object.keys(hashes[0]).length} casos)`, !bad.length, bad.join(' | '));
  }
  if (part === 'use') {
    const p = await open('t3d'), D = 'Tubularix.debug';
    await p.click('#play'); await p.keyboard.press('Digit3'); await p.waitForTimeout(700);
    ok('3D activo y a pantalla completa', await p.evaluate(`${D}.stereo.split && !!document.fullscreenElement`));
    // Paralaje medido en la imagen: centro del agujero del fondo y centro de la boca, para cada ojo.
    const gap = await p.evaluate(() => { const S = Tubularix.debug.stereo, v = Tubularix.debug.seats[0].view; v.lean = [0, 0]; const L = v.canvas, R = S.mirror.twin.get(L), edge = (c, y) => { const d = c.getContext('2d').getImageData(0, Math.round(y * c.height), c.width, 1).data, on = []; for (let x = 0; x < c.width; x++) if (d[x * 4 + 3] > 200) on.push(x); return (on[0] + on.at(-1)) / 2 / c.width * 835; }; return { boca: edge(R, .5) - edge(L, .5), igual: L.toDataURL() === R.toDataURL() }; });
    ok('la boca queda en el plano de la pantalla', Math.abs(gap.boca) < 1.5, gap.boca.toFixed(2)); ok('cada ojo ve una imagen distinta', !gap.igual);
    const par = await p.evaluate(() => { const v = Tubularix.debug.seats[0].view, at = (e, r) => { v.eye = e; const x = v.center(r)[0]; v.eye = 0; return x; }; return [397, 300, 200, 100, 40.5].map(r => (at(20, r) - at(-20, r)).toFixed(1)); });
    ok('paralaje según la distancia', par.every((x, i) => !i || +x > +par[i - 1]), par.join(' < '));
    const m1 = await p.evaluate(() => { const S = Tubularix.debug.stereo; return S.mirror.root.querySelector('[data-v=score]').textContent === document.querySelector('[data-v=score]').textContent; }); ok('marcador copiado', m1);
    await p.keyboard.press('KeyP'); await p.waitForTimeout(200); ok('aviso de pausa copiado', await p.evaluate(`${D}.stereo.mirror.root.querySelector('.msg').textContent.includes('pausado')`));
    // Clic en la mitad derecha: el botón del menú, y un desplegable.
    await p.mouse.move(400, 10); await p.waitForTimeout(400);
    const where = q => p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q);
    let [x, y] = await where('#bar nav [data-do=options]'); await p.mouse.click(x + 800, y); await p.waitForTimeout(400);
    ok('clic en la mitad derecha', await p.evaluate(`document.querySelector('#options').open`));
    [x, y] = await where('#f-lang'); await p.mouse.click(x, y); await p.waitForTimeout(300); ok('desplegable por clics', await p.evaluate(`${D}.cfg.lang`) === 'en'); 
    ok('menú copiado en inglés', await p.evaluate(`${D}.stereo.mirror.root.querySelector('#options h2').textContent`) === 'Options');
    [x, y] = await where('#tab-3d'); await p.mouse.click(x + 800, y); await p.waitForTimeout(200);
    [x, y] = await where('#f-stereo-depth'); await p.mouse.click(x + 800 + 20, y); await p.waitForTimeout(200);
    const r = await p.evaluate(`[${D}.cfg.stereo.depth, ${D}.stereo.mirror.root.querySelector('#f-stereo-depth').value, ${D}.stereo.mirror.root.querySelector('#f-stereo-depth+output').textContent]`); ok('barra de profundidad', r[0] !== 40 && r[0] == r[1] && r[0] == r[2], r.join());
    await p.evaluate(() => { document.querySelector('#tab-controls').click(); document.querySelector('#options').scrollTop = 200; }); await p.waitForTimeout(150); ok('desplazamiento copiado', await p.evaluate(`${D}.stereo.mirror.root.querySelector('#options').scrollTop`) > 50); await p.evaluate(() => document.querySelector('#tab-3d').click()); await p.waitForTimeout(150);
    await p.evaluate(() => { const l = document.querySelector('#f-stereo-format-tab'); l.click(); }); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/work/s_tab.png' });
    await p.evaluate(() => document.querySelector('#f-stereo-format-sbs').click()); await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
    await p.evaluate(() => { const g = Tubularix.debug.cfg.game; g.players = 2; g.who = ['normal', 'fast']; }); await p.keyboard.press('KeyR'); await p.waitForTimeout(6000); await p.screenshot({ path: '/tmp/work/s_two.png' });
    await p.evaluate(() => document.querySelector('[data-do=scores]').click()); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/work/s_card.png' });
    await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await p.keyboard.press('Digit3'); await p.waitForTimeout(300);
    ok('al quitarlo no queda rastro', await p.evaluate(() => !document.querySelector('#eye2') && !document.documentElement.dataset.eyes && getComputedStyle(document.body).transform === 'none'));
  }
  if (part === 'looks') {
    const p = await open('t3d'); await p.click('#play'); await p.keyboard.press('Digit3'); let i = 0;
    for (const [mode, rules, shape, look] of [[0, 'tetris', 'flower', 'gradient'], [0, 'tetris', 'escher', 'modern'], [0, 'tetris', 'shell', 'gradient'], [0, 'tetris', 'morph', 'modern'], [1, 'tetris', 'bend', 'modern'], [0, 'columns', 'square', 'gradient'], [4, 'columns', 'round', 'modern'], [5, 'tetris', 'round', 'classic']]) {
      await p.evaluate(a => { const c = Tubularix.debug.cfg; c.game.mode = a[0]; c.game.rules = a[1]; c.game.custom = false; c.video.shape = a[2]; c.video.look = a[3]; }, [mode, rules, shape, look]);
      await p.keyboard.press('KeyR'); await p.waitForTimeout(900);
      await p.evaluate(() => { const s = Tubularix.debug.match.boards[0].s, { rows, cols } = s; for (let r = rows - 5; r < rows; r++) for (let c = 0; c < cols; c++) s.grid[r * cols + c] = (c * 7 + r * 3) % 5 ? 1 + (c + r) % 6 : 0; }); await p.waitForTimeout(250);
      await p.screenshot({ path: `/tmp/work/l${i++}.png` });
    }
    console.log('ms por fotograma en 3D', await p.evaluate(() => { const v = Tubularix.debug.seats[0].view, S = Tubularix.debug.stereo, t = performance.now(); for (let i = 0; i < 40; i++) S.paint(v, 1, false, 1000); return ((performance.now() - t) / 40).toFixed(1); }));
  }
  console.log(part, [...new Set(errs)].join('\n') || 'sin errores'); await b.close();
})();
