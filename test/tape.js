// La cinta, sin navegador: seguir desde cualquier punto con las mismas órdenes da la misma partida.
const T = (globalThis.Tubularix = {}), S = process.argv[2] ?? `${__dirname}/../src/`;
for (const f of ['pieces', 'engine', 'replay']) require(`${S}/${f}.js`);
let bad = 0, runs = 0, big = 0;
const state = m => JSON.stringify(m.boards.map(b => ({ ...b.s, timer: 0, anim: 0 }))) + m.s.over;
for (let seed = 1; seed <= 60; seed++) {
  const rules = seed % 2 ? 'tetris' : 'columns', mode = seed % 6, players = 1 + (seed % 3 === 0);
  const m = new T.Match({ players, rules, mode, ...T.defaultSize(mode, rules), startLevel: 9, gradual: true, samePieces: true, sendLines: true, gemColors: 4, seed: seed * 977 });
  const ops = [], tape = new T.Tape(), watch = m.boards.map((_, i) => i); tape.record(m, watch);
  const tick = () => { const t = m.s.tick; m.boards.forEach((b, i) => { const o = (ops[t * 2 + i] ??= Math.floor(Math.random() * 60)); if (o < 2) b.move(o ? 1 : -1); else if (o === 2) b.rotate(1); else if (o === 3) b.drop(); }); m.step(); tape.record(m, watch); };
  while (!m.s.over && m.s.tick < 60000) tick();
  const end = state(m), last = m.s.tick; big = Math.max(big, tape.frames.length);
  for (const f of [0.9, 0.5, 0.1]) { tape.resume(m, Math.floor(last * f)); const at = m.s.tick; while (!m.s.over && m.s.tick < 60000) tick(); runs++; if (state(m) !== end || m.s.tick !== last) { bad++; console.log('distinta', seed, f, at, last, m.s.tick); } }
}
console.log(bad ? 'FALLO' : 'ok  ', `${runs} partidas retomadas, ${bad} distintas, ${big} fotogramas como mucho`);
