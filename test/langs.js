// Textos: todos los idiomas completos, con los mismos huecos {0}, y sin que nada se corte en menús, móvil y Steam Deck.
const { run } = require('./lib'), wait = ms => new Promise(r => setTimeout(r, ms)), only = process.argv[2]?.split(',');
(async () => {
  await run({}, async (p, ok) => {
    const bad = await p.evaluate(() => { const S = Tubularix.texts(), n = Object.keys(Tubularix.LANGS).length, out = []; const holes = s => (s.match(/\{\d\}/g) ?? []).sort().join(); for (const k in S) { if (S[k].length !== n) out.push(`${k}: ${S[k].length}`); else S[k].forEach((s, i) => { if (!s.trim() || holes(s) !== holes(S[k][0])) out.push(`${k}[${i}]`); }); } return [Object.keys(S).length, n, out]; });
    ok(`${bad[0]} textos en ${bad[1]} idiomas`, !bad[2].length, bad[2].join(' '));
  });
  for (const [w, h, touch] of [[1280, 720], [1024, 640], [390, 664, 1], [360, 560, 1], [750, 342, 1]]) await run({ viewport: { width: w, height: h }, ...(touch ? { hasTouch: true, isMobile: true } : {}) }, async (p, ok) => {
    const cut = [];
    for (const l of only ?? ['es', 'en', 'gl', 'cs', 'it', 'fr', 'de', 'ca', 'eu']) {
      await p.evaluate(l => { Tubularix.debug.cfg.lang = l; Tubularix.lang = l; const g = Tubularix.debug.cfg.game; Object.assign(g, { players: 2, team: 'versus', custom: false, rules: 'columns' }); document.querySelector('#logo').click(); }, l);
      const look = async where => { const r = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop() ?? document.body, out = [], range = document.createRange(); if (d.scrollWidth > d.clientWidth + 1) out.push('ancho'); for (const e of d.querySelectorAll('button, label, h2, h3, legend, p, td, th, .msg strong, .msg span')) { if (!e.offsetParent || !e.textContent.trim()) continue; const box = e.getBoundingClientRect(); range.selectNodeContents(e); const t = range.getBoundingClientRect(); if (t.right > box.right + 2 || t.left < box.left - 2 || (t.bottom > box.bottom + 3 && e.matches('button, .pick label'))) out.push(e.textContent.trim().slice(0, 30)); if (e.matches('.tabs button, .links button, .foot button') && box.height > 72) out.push('alto: ' + e.textContent.trim().slice(0, 30)); } return out; }); if (r.length) cut.push(`${l} ${where}: ${r.join(' | ')}`); };
      await look('menú'); await p.evaluate(() => { document.querySelector('#f-game-team-coop').click(); }); await look('coop');
      await p.evaluate(() => document.querySelector('#home [data-do=options]').click()); for (const t of ['game', 'controls', 'pad', 'colors', 'video', '3d', 'sound']) { await p.evaluate(t => document.querySelector(`#tab-${t}`).click(), t); await look(t); }
      for (const d of ['help', 'scores', 'replays', 'online']) { await p.evaluate(d => { document.querySelector('dialog[open] #close')?.click(); document.querySelector(`[data-do=${d}]`).click(); }, d); await wait(30); await look(d); }
      await p.evaluate(() => { document.querySelector('dialog[open] #close')?.click(); }); await wait(30); await p.evaluate(() => { Tubularix.debug.cfg.game.players = 1; document.querySelector('#play').click(); }); await wait(150);
      const bar = await p.evaluate(() => { const n = document.querySelector('#bar nav'); return n.offsetParent ? [n.scrollWidth - n.clientWidth, Math.max(...[...n.children].map(b => b.offsetHeight)), document.documentElement.scrollWidth - innerWidth] : [0, 0, 0]; }); if (bar[0] > 1 || bar[1] > 50 || bar[2] > 0) cut.push(`${l} barra ${bar}`);
      await p.keyboard.press('KeyP'); await wait(60); await look('pausa'); await p.evaluate(() => { document.querySelector('[data-do=home]').click(); }); await wait(30); await look('continuar');
      if (['de', 'eu', 'fr'].includes(l)) await p.screenshot({ path: `/tmp/work/l-${l}-${w}.png` });
    }
    ok(`${w}x${h}`, !cut.length, '\n' + cut.join('\n'));
  });
})();
