// Cooperativo, sin pantalla: las piezas no se pisan, nada se queda atascado y todo se puede repetir.
const T = (globalThis.Tubularix = {}), S = `${__dirname}/../src`;
for (const f of ['pieces', 'engine', 'ai', 'replay', 'movie', 'session']) require(`${S}/${f}.js`);
const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x);
let seed = 3; const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
const make = (n, extra = {}) => { const rules = n % 3 ? 'tetris' : 'columns', mode = n % 6; return new T.Match({ players: 2, coop: true, rules, mode, ...T.defaultSize(mode, rules, true), startLevel: 3, gradual: n % 2 > 0, style: n % 4, gemColors: 5, seed: n * 7919, ...extra }); };
let bad = [], lines = 0, stuck = 0, movies = 0, len = 0;
for (let n = 1; n <= 60; n++) {
  const m = make(n), b = m.boards[0], bots = [0, 1].map(() => new T.AI(n % 4 ? 'normal' : 'fast')), h = [0, 1].map(i => m.pilot(i)); m.who = ['human', 'normal']; m.log = []; m.onOrder = (...o) => m.log.push(o);
  let since = 0, was = '';
  while (!m.s.over && m.s.tick < 60000) {
    [0, 1].forEach(i => b.as(i, () => { if (n % 5 === 0) { const r = rnd(60), p = h[i]; if (r < 3) p.move(r ? 1 : -1); else if (r === 3) p.rotate(1); else if (r === 4) p.drop(); else if (r === 5) p.speedUp(); } else bots[i].tick(h[i]); }));
    m.step(); const s = b.s, q = s.mate;
    if (s.state === 'started' && !s.anim.on) { if (b.touches(s.cur.x, s.cur.y)) bad.push(`${n}: se pisan en ${s.tick}`); for (const c of [s.cur, q.cur]) if (b.hits(c.x, c.y, c.m)) bad.push(`${n}: dentro de lo colocado`); }
    const now = [s.cur.y, q.cur.y, s.serial, q.serial, s.chain, s.anim.on].join(); if (now !== was) { was = now; since = 0; } else if (++since > 400) { stuck++; break; }
  }
  if (n % 5) lines += b.s.lines;
  if (m.s.over) { const t = T.Movie.pack(m, m.log), r = T.Movie.load(t); len = Math.max(len, t.length); if (!r || r.old || JSON.stringify(r.match.boards[0].s.grid) !== JSON.stringify(b.s.grid)) bad.push(`${n}: repetición distinta`); else movies++; }
}
ok('60 partidas', !bad.length && !stuck, `${bad.length} fallos, ${stuck} atascos, ${lines} líneas entre dos IA, ${movies} repeticiones iguales ${bad.slice(0, 4).join('; ')}`);
// online
let diff = 0, over = 0, redone = 0;
for (let n = 1; n <= 40; n++) {
  let now = 0; const w = [[], []], fails = [], P = [0, 1].map(me => new T.Session(make(n, { startLevel: 9 }), me, { send: x => w[me].push([now + 60 + rnd(80), JSON.stringify(x)]), fail: r => fails.push(r) })), h = P.map((p, i) => p.match.pilot(i));
  P.forEach(p => { p.lag = 80; const r = p.redo; p.redo = function (t) { redone++; return r.call(this, t); }; });
  for (; now < 300000; now += 16) { [0, 1].forEach(i => { let last = 0; for (const x of w[i]) last = x[0] = Math.max(x[0], last); while (w[i].length && w[i][0][0] <= now) P[1 - i].receive(JSON.parse(w[i].shift()[1])); }); [0, 1].forEach(i => { P[i].advance(16); const r = rnd(30); P[i].match.boards[0].as(i, () => { if (r < 2) h[i].move(r ? 1 : -1); else if (r === 2) h[i].rotate(1); else if (r === 3 && rnd(3) === 0) h[i].drop(); }); }); if (fails.length || P.every(p => p.settled)) break; }
  const s = P.map(p => JSON.stringify([p.match.s, p.match.boards[0].s])); if (s[0] !== s[1] || fails.length) { diff++; if (diff < 3) console.log(n, fails); } over += P[0].match.s.over;
}
ok('40 partidas online', !diff && over > 30, `${diff} distintas, ${over} acabadas, ${redone} correcciones`);
