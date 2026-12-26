// La IA de tubularix 0.5.1.7 (MainWindow::aiMovement1). Ya no está en el juego: aquí sirve para comparar el motor con el C++ original.
module.exports = T => {
  function emptyUnder(board, x, y) {
    const { cur: { m }, rows, cols, grid } = board.s, b = T.bounds(m), pos = board.fallY(x, y);
    if (pos < 0) return -1;
    let n = 0;
    for (let j = b.l; j <= b.r; j++) {
      let low = 0;
      for (let i = 3; i >= 0; i--) if (m[i * 4 + j]) { low = i; break; }
      const c = x + j > cols - 1 ? x + j - cols : x + j < 0 ? cols - 1 : x + j;
      for (let i = pos + low + 1; i < rows; i++) if (!grid[i * cols + c]) n++;
    }
    return n;
  }
  return class {
    constructor() { this.empty = -1; }
    classic(b) {
      const p = b.s.cur, { style, cols } = b.s, firstDown = () => T.bounds(p.m).d;
      let pos = b.fallY() + firstDown(), col = p.x, rot = 0;
      if (this.empty === -1) this.empty = emptyUnder(b, p.x, p.y);
      const saved = p.m;
      for (let i = 0; i < 4; i++) {
        p.m = b.rules.matrix(p, (p.rot - i + 4) % 4, { style });
        for (let j = 0; j < cols; j++) {
          const e = emptyUnder(b, j, p.y), y = b.fallY(j, p.y) + firstDown();
          if (y > pos || (y === pos && e < this.empty && e >= 0)) { pos = y; col = j; rot = i; this.empty = e; }
        }
      }
      p.m = saved;
      for (let i = 0; i < rot; i++) b.rotate(-1);
      if (p.x > col) b.move(-1);
      else if (p.x < col) b.move(1);
      else if (!rot) b.speedUp();
      if (!rot) this.empty = -1;
    }
  };
};
