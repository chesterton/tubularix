// Mide la IA en todos los modos: líneas, parte hecha de 4 en 4 y si aguanta 3 minutos. También tamaños raros y Columns.
const fs = require('fs'), S = __dirname + '/../src/'; for (const f of ['pieces', 'engine', 'ai']) (0, eval)(fs.readFileSync(S + f + '.js', 'utf8'));
const T = Tubularix;
for (const [level, rules, mode, rows, cols, min, four] of [...[0, 1, 2, 3, 4, 5].flatMap(m => [['fast', 'tetris', m, 0, 0, 250, 0.3], ['normal', 'tetris', m, 0, 0, 35, 0.3], ['fast', 'columns', m, 0, 0, 300, 0]]), ['fast', 'tetris', 0, 36, 36, 60, 0], ['fast', 'tetris', 4, 14, 8, 60, 0], ['fast', 'tetris', 0, 24, 20, 150, 0]]) {
  const d = T.defaultSize(mode, rules); let n = 0, f = 0, dead = 0, slow = 0;
  for (let seed = 1; seed <= 2; seed++) {
    const M = new T.Match({ players: 1, mode, rules, rows: rows || d.rows, cols: cols || d.cols, startLevel: 1, gemColors: 6, seed, style: 0 }), a = new T.AI(level), b = M.boards[0];
    while (M.s.tick < 36000 && !M.s.over) { const t = performance.now(); a.tick(b); slow = Math.max(slow, performance.now() - t); M.step(); for (const e of b.events) if (e.type === 'clear') { n += e.n; if (e.n === 4) f += 4; } b.events.length = 0; }
    dead += M.s.over;
  }
  console.log(n / 2 >= min && f / n >= four && (!dead || rows) ? 'ok  ' : 'FALLO', level, rules, mode, rows ? `${rows}x${cols}` : '', `${n / 2} líneas, ${Math.round(100 * f / n)}% de 4, muere ${dead}/2, máx. ${slow.toFixed(0)} ms`);
}
