// Juega miles de partidas al azar en el C++ original y en el motor nuevo y exige el mismo resultado.
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const src = path.join(__dirname, '../src');
for (const f of ['pieces', 'engine']) (0, eval)(fs.readFileSync(`${src}/${f}.js`, 'utf8'));
const T = Tubularix, [from = 0, to = 60] = process.argv.slice(2).map(Number);
const R = n => Math.floor(Math.random() * n);
const stat = { games: 0, lines: 0, over: 0, ai: 0, samples: 0 };
for (let g = from; g < to; g++) {
  const mode = g % 6, custom = R(2), rows = custom ? 8 + R(29) : T.defaultSize(mode).rows, cols = custom ? 8 + R(29) : T.defaultSize(mode).cols;
  const startLevel = 1 + R(R(3) ? 10 : 50), gradual = !!R(2), style = R(4), ai = R(3) === 0;
  const kinds = Array.from({ length: 1500 }, () => R(7)), holes = Array.from({ length: 300 }, () => R(cols));
  const ticks = 12000, cmds = [];
  // sesgo hacia partidas con líneas: tableros estrechos y muchas caídas
  for (let t = R(20); t < ticks; t += 1 + R(25)) cmds.push([t, R(300) === 0 ? 7 : R(6) === 0 ? 6 : [0, 0, 0, 1, 1, 1, 2, 3, 4, 5, 8][R(11)]]);
  if (ai) { cmds.length = 0; for (let t = 24; t < ticks; t += 25) { cmds.push([t, 9]); if (R(400) === 0) cmds.push([t, 7]); } stat.ai++; }
  const input = [rows, cols, mode + 1, startLevel, +gradual, style, kinds.length, ...kinds, holes.length, ...holes, ticks, cmds.length, ...cmds.flat()].join(' ');
  const ref = spawnSync(path.join(__dirname, 'ref'), { input, encoding: 'utf8' }).stdout.trim().split('\n');
  let ki = 0, hi = 0, sent = 0;
  T.RULES.tetris.draw = () => ({ kind: kinds[ki++] });
  T.RULES.tetris.garbage = b => { const r = Array(cols).fill(1); r[holes[hi++]] = 0; return r; };
  const b = new T.Board({ rows, cols, mode, startLevel, gradual, style });
  b.onLines = n => { sent += n; };
  const bot = new (require('./classic.js')(T))(), out = [];
  let k = 0;
  for (let t = 0; t < ticks; t++) {
    for (; k < cmds.length && cmds[k][0] === t; k++) {
      if (b.s.state !== 'started') continue;
      [() => b.move(-1), () => b.move(1), () => b.rotate(1), () => b.rotate(-1), () => b.speedUp(), () => b.restoreSpeed(), () => b.drop(), () => { b.s.pending += 1; }, () => b.moveDown(), () => { if (b.active) bot.classic(b); }][cmds[k][1]]();
    }
    b.step(); b.events.length = 0;
    const s = b.s, on = s.state === 'started';
    if (t % 20 === 0 || !on) {
      let h = 0; for (const c of s.grid) h = (Math.imul(h, 31) + c) >>> 0;
      out.push([t, +on, s.score, s.level, s.lines, s.cur.x, s.cur.y, s.cur.rot, sent, h].join(' '));
    }
    if (!on) break;
  }
  const bad = out.findIndex((l, i) => l !== ref[i]);
  if (bad >= 0 || out.length !== ref.length) {
    console.log('DISTINTO', { g, mode, rows, cols, startLevel, gradual, style, ai }, '\n prev', out[bad - 1], '\n js  ', out[bad], '\n c++ ', ref[bad]); process.exit(1);
  }
  stat.games++; stat.lines += b.s.lines; stat.over += b.s.state !== 'started'; stat.samples += out.length;
}
console.log('iguales', JSON.stringify(stat));
