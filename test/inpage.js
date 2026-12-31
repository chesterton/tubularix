/* 3D dentro de la página, con un navegador DisplayXR simulado. `node inpage.js [fake-env.js]`: con el simulador de displayxr-web
   (tools/inline3d-tools/lib/check/fake-env.js) si se le da, y si no, con uno mínimo. */
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const MINI = `(() => { const S = window.__s = { live: 0, layers: [] };
  Object.defineProperty(navigator, 'xr', { configurable: true, value: { isSessionSupported: async () => false, requestSession: async m => { if (m !== 'inline-3d' || window.__no) throw new DOMException('no', 'NotSupportedError'); S.live++; const e = new EventTarget(); let end = false;
    return Object.assign(e, { requestReferenceSpace: async () => ({}), requestAnimationFrame: f => requestAnimationFrame(t => !end && !window.__mute && S.layers.some(l => l.open) && f(t, { getViewerPose: () => null })), end: async () => { end = true; S.live--; e.dispatchEvent(new Event('end')); } }); } } });
  window.XRDisplayLayer = class { constructor(s, c, i) { S.layers.push(this); this.canvas = c; this.open = true; this.init = i; } close() { this.open = false; } }; })()`;
(async () => {
  const b = await chromium.launch(), errs = [], ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x), D = 'Tubularix.debug';
  const open = async (pre, no) => { const p = await b.newPage({ viewport: { width: 1600, height: 900 }, locale: 'es-ES' }); p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    if (no) await p.addInitScript('window.__no = true'); if (pre) await p.addInitScript(pre.path ? pre : { content: pre }); await p.goto(`file://${process.env.PAGE ?? '/tmp/work/t3d/tubularix.html'}`); await p.waitForTimeout(400); return p; };
  const p = await open(MINI);
  await p.click('#play'); await p.waitForTimeout(1800);
  const flat = await p.evaluate(() => document.querySelector('.well').getBoundingClientRect().toJSON());
  await p.keyboard.press('Digit3'); await p.waitForTimeout(500);
  const look = () => p.evaluate(() => { const c = document.querySelector('.pane'), w = document.querySelector('.well'), r = c?.getBoundingClientRect(); return { size: c && [c.width, c.height], box: r?.toJSON(), cover: w.classList.contains('cover'), layers: window.__s.layers.filter(l => l.open).length, live: window.__s.live, eyes: document.documentElement.dataset.eyes, twin: !!document.querySelector('#eye2'), full: !!document.fullscreenElement }; });
  let s = await look();
  ok('un lienzo doble, sin partir la página ni pasar a pantalla completa', s.size && s.size[0] === 2 * s.size[1] && !s.eyes && !s.twin && !s.full, JSON.stringify(s));
  ok('ocupa lo mismo que el tablero normal', ['x', 'y', 'width', 'height'].every(k => Math.abs(s.box[k] - flat[k]) < 1));
  ok('al principio lo tapa el tablero plano', s.cover);
  await p.screenshot({ path: '/tmp/work/ip_cover.png' });
  await p.waitForTimeout(1500); s = await look();
  ok('luego se destapa, con una sola capa', !s.cover && s.layers === 1 && s.live === 1);
  await p.screenshot({ path: '/tmp/work/ip_raw.png' });
  // Mismo dibujo por ojo que en el lado a lado: se comparan con View.stereo a la misma profundidad.
  ok('cada mitad es la vista de su ojo', await p.evaluate(() => { const S = Tubularix.debug.stereo, q = S.page.panes.values().next().value, w = q.canvas.height, g = q.canvas.getContext('2d'); S.page.draw(q);
    const same = (c, i) => { const a = c.getContext('2d').getImageData(0, 0, w, w).data, d = g.getImageData(i * w, 0, w, w).data; let n = 0; for (let k = 0; k < a.length; k++) if (Math.abs(a[k] - d[k]) > 2) n++; return n / a.length; };
    return same(q.eyes[0], 0) < .001 && same(q.eyes[1], 1) < .001 && same(q.eyes[0], 1) > .01; }));
  ok('nada de lo que contiene el lienzo lleva filtro, opacidad o movimiento', await p.evaluate(() => { for (let e = document.querySelector('.pane'); e; e = e.parentElement) { const c = getComputedStyle(e); if (c.filter !== 'none' || c.opacity !== '1' || c.mixBlendMode !== 'normal' || c.clipPath !== 'none' || (e.id === 'stage' && c.transform !== 'none')) return false; } return true; }));
  // Teclado: la pieza se mueve con las flechas y baja con Espacio.
  const col = () => p.evaluate(`${D}.match.boards[0].s.cur.x`);
  ok('el tablero se sigue dibujando', await p.evaluate(async () => { const c = document.querySelector('.pane'), a = c.toDataURL(); await new Promise(r => setTimeout(r, 900)); return a !== c.toDataURL(); }));
  const c0 = await col(); await p.keyboard.press('ArrowLeft', { delay: 60 }); await p.waitForTimeout(80); ok('las flechas llegan al juego', c0 !== await col(), `${c0} > ${await col()}`);
  const moved = await p.evaluate(() => new Promise(r => { Tubularix.debug.match.boards[0].events.push({ type: 'clear', n: 4, cells: [], points: 0, chain: 1, p: 0 }); let m = 0, n = 0, most = 0; const f = () => { m ||= document.querySelector('#stage').style.transform !== ''; most = Math.max(most, ...Tubularix.debug.stereo.page.shift.map(Math.abs)); if (++n < 15) requestAnimationFrame(f); else r([m, most]); }; f(); }));
  ok('el temblor no mueve el lienzo, solo el dibujo', !moved[0] && moved[1] > 0, JSON.stringify(moved));
  await p.keyboard.press('KeyP'); await p.waitForTimeout(400); ok('el aviso de pausa queda encima', await p.evaluate(() => { const m = document.querySelector('.msg'), r = m.getBoundingClientRect(); return m.textContent && m.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 12)); }));
  await p.setViewportSize({ width: 1300, height: 700 }); await p.waitForTimeout(300); s = await look(); ok('al cambiar de tamaño se vuelve a tapar', s.cover && s.size[1] < 700, s.size); await p.waitForTimeout(1500); ok('y se destapa', !(await look()).cover);
  await p.setViewportSize({ width: 1600, height: 900 });
  await p.evaluate(() => { const g = Tubularix.debug.cfg.game; g.players = 2; g.who = ['normal', 'fast']; }); await p.keyboard.press('KeyR'); await p.waitForTimeout(2200); s = await look();
  ok('dos tableros, dos capas', s.layers === 2 && await p.evaluate(() => document.querySelectorAll('.pane').length) === 2, s.layers);
  await p.evaluate(() => document.querySelector('[data-do=options]').click()); await p.click('#tab-3d'); await p.waitForTimeout(1800); await p.screenshot({ path: '/tmp/work/ip_opts.png' });
  await p.click('#f-stereo-inpage'); await p.waitForTimeout(400); s = await look(); ok('al quitar la opción, lado a lado', s.eyes === 'sbs' && !s.size && !s.live);
  await p.evaluate(() => { document.querySelector('#f-stereo-inpage').click(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); }); await p.waitForTimeout(400); s = await look(); ok('y al ponerla, vuelve', !s.eyes && s.live === 1);
  await p.keyboard.press('Digit3'); await p.waitForTimeout(400); s = await look(); ok('la tecla 3 lo quita sin dejar rastro', !s.size && !s.live && !s.layers && !s.cover);
  ok('y el tablero normal se dibuja', await p.evaluate(() => { const c = document.querySelector('.well'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n / d.length > .1; }));
  const z = await open(`window.__mute = true; ${MINI}`); await z.click('#play'); await z.keyboard.press('Digit3'); await z.waitForTimeout(2500);
  ok('si la sesión se calla, tablero plano y vivo', await z.evaluate(async () => { const c = document.querySelector('.well'), pic = () => c.toDataURL(), a = pic(); await new Promise(r => setTimeout(r, 900)); return c.classList.contains('cover') && a !== pic(); }));
  const q = await open(MINI, true); await q.click('#play'); await q.keyboard.press('Digit3'); await q.waitForTimeout(500);
  ok('si el navegador no puede, lado a lado', await q.evaluate(() => document.documentElement.dataset.eyes === 'sbs'));
  const n = await open(); await n.evaluate(() => document.querySelector('[data-do=options]').click()); await n.click('#tab-3d');
  ok('en otros navegadores no sale la opción', !await n.$('#f-stereo-inpage')); await n.keyboard.press('Escape'); await n.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await n.click('#play').catch(() => {}); await n.keyboard.press('Digit3'); await n.waitForTimeout(400); ok('y el 3D es el de siempre', await n.evaluate(() => document.documentElement.dataset.eyes === 'sbs' && !document.querySelector('.pane')));
  if (process.argv[2]) { const f = await open({ path: process.argv[2] }); await f.click('#play'); await f.keyboard.press('Digit3'); await f.waitForTimeout(2500);
    ok('con el simulador de DisplayXR', await f.evaluate(() => document.querySelectorAll('.pane').length === 1 && !document.querySelector('.cover') && __dxrCheck.liveSessions === 1 && __dxrCheck.layers.length === 1 && !__dxrCheck.errors.length), await f.evaluate(() => JSON.stringify([__dxrCheck.frames, __dxrCheck.errors, __dxrCheck.isSessionSupportedCalls.length]))); }
  console.log([...new Set(errs)].join('\n') || 'sin errores'); await b.close();
})();
