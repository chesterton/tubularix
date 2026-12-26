// Dos partidas unidas por una red simulada con retraso, tirones y cortes: tienen que acabar iguales.
const T = (globalThis.Tubularix = {}), S = `${__dirname}/../src`;
for (const f of ['pieces', 'engine', 'session']) require(`${S}/${f}.js`);
let seed = 7; const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
const say = (name, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', name, x);
function game(n, { delay, jitter, cut }) {
  const rules = n % 2 ? 'tetris' : 'columns', mode = n % 6, cfg = { players: 2, rules, mode, ...T.defaultSize(mode, rules), startLevel: 6, gradual: true, samePieces: n % 3 > 0, sendLines: n % 4 < 2, gemColors: 4, seed: n * 31337 };
  const wires = [[], []], fails = [], peers = [0, 1].map(me => { const m = new T.Match(cfg); return new T.Session(m, me, { send: x => wires[me].push({ at: now + delay + rnd(jitter + 1), x: JSON.stringify(x) }), fail: r => fails.push(r) }); });
  let now = 0, redone = 0, worst = 0;
  const pilots = peers.map((p, i) => p.match.pilot(i)), redo = T.Session.prototype.redo;
  peers.forEach(p => { p.lag = delay; p.redo = function (t) { redone++; worst = Math.max(worst, this.head - t); return redo.call(this, t); }; });
  for (; now < 400000; now += 16) {
    [0, 1].forEach(i => {
      const w = wires[i]; let last = 0; for (const m of w) { m.at = Math.max(m.at, last); last = m.at; }      // canal ordenado
      if (cut && now > 9000 && now < 9000 + cut) return;
      while (w.length && w[0].at <= now) peers[1 - i].receive(JSON.parse(w.shift().x));
    });
    [0, 1].forEach(i => {
      if (i && n % 5 === 0 && now > 5000 && now < 5900) return;                                             // uno se atasca
      peers[i].advance(16 + rnd(3) - 1);
      const b = pilots[i], r = rnd(40); if (r < 2) b.move(r ? 1 : -1); else if (r === 2) b.rotate(1); else if (r === 3) b.speedUp(); else if (r === 4) b.restoreSpeed(); else if (r === 5 && rnd(2)) b.drop(); else if (r === 6 && rnd(20) === 0) peers[i].match.order(i, 'pause', 1); else if (peers[i].match.paused && r < 12) peers[i].match.order(i, 'pause', 0);
    });
    if (fails.length || peers.every(p => p.settled)) break;
  }
  const state = p => JSON.stringify([p.match.s, p.match.boards.map(b => b.s)]), same = state(peers[0]) === state(peers[1]);
  // y repetir la partida solo con el registro de órdenes
  peers.forEach(p => { p.snaps = [p.snaps.at(-1)]; });
  return { good: same && !fails.length && peers[0].match.s.over, fails, redone, worst: worst * 5, ticks: peers[0].match.s.tick, orders: peers.map(p => p.sent.length) };
}
for (const [name, net] of Object.entries({ 'red buena': { delay: 15, jitter: 10 }, 'red normal': { delay: 60, jitter: 40 }, 'red mala': { delay: 200, jitter: 250 }, 'corte de 6 s': { delay: 50, jitter: 30, cut: 6000 } })) {
  let bad = 0, worst = 0, redone = 0, ticks = 0; const t = Date.now(); for (let n = 1; n <= 40; n++) { const r = game(n, net); if (!r.good) { bad++; if (bad < 3) console.log(n, JSON.stringify(r)); } worst = Math.max(worst, r.worst); redone += r.redone; ticks += r.ticks; }
  say(name, !bad, `40 partidas, ${bad} mal, ${Math.round(ticks / 200)} s jugados en ${Date.now() - t} ms, ${redone} correcciones, la mayor de ${worst} ms`);
}
// mensajes falsos
const mk = () => { let why; const s = new T.Session(new T.Match({ players: 2, rules: 'tetris', mode: 0, rows: 18, cols: 12, seed: 1 }), 0, { send() {}, fail: r => { why = r; } }); return [s, () => why]; };
const evil = [{ k: 'o', n: 0, t: 5, op: 'constructor', a: 0 }, { k: 'o', n: 0, t: 5, op: '__proto__', a: 0 }, { k: 'o', n: 0, t: -1, op: 'move', a: 1 }, { k: 'o', n: 0, t: 1e8, op: 'move', a: 1 }, { k: 'o', n: 0, t: 5, op: 'moveTo', a: 1e9 }, { k: 'o', n: 0, t: 5, op: 'move', a: '1' }, { k: 'o', n: 3, t: 5, op: 'move', a: 1 }, { k: 't', t: 'x' }];
say('rechaza mensajes falsos', evil.every(m => { const [s, why] = mk(); s.receive(m); return why() === 'bad'; }));
