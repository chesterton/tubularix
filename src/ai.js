/* Jugador controlado por el ordenador: prueba todas las colocaciones a las que puede llegar
 * y elige la que deja el tablero más limpio.
 *  - "normal": un movimiento cada 125 ms, el ritmo de la IA del original.
 *  - "fast": coloca la pieza y la suelta de golpe, una cada 15 ms. */
(() => {
  const T = Tubularix;
  // Líneas de 4: altura (parte del tablero) a partir de la cual deja de esperarlas, margen de transición, pesos, jugadas
  // que se miran con la pieza siguiente y huecos con los que ya solo limpia. Ajustados midiendo con test/ai.js.
  const HIGH = 0.7, BLEND = 0.3, FOUR = 60, FEW = 20, WELL = 20, DEEP = 6, DIG = 3;

  class AI {
    constructor(level = 'normal') { this.level = level; this.serial = -1; this.wait = 0; }

    // Se llama una vez por paso de 5 ms.
    tick(b) {
      if ((this.wait -= T.TICK) > 0) return;
      this.wait = this.level === 'fast' ? 15 : 125;
      if (!b.active) return;
      if (this.level === 'fast') {
        // Girar y mover no gastan tiempo; el tope solo evita un bucle sin fin.
        let there = false;
        this.held = false;
        for (let n = 0; n < 80 && !there && !this.held; n++) there = this.act(b);
        if (this.held) this.wait = 125;
        if (there || !b.s.mate) b.drop();           // con compañero, si estorba su pieza se espera
      } else if (this.act(b)) b.speedUp();
    }

    // Da un paso hacia el sitio elegido. Devuelve true cuando la pieza ya está encima.
    act(b) {
      const { cur: p, cols, serial } = b.s;
      // En cooperativo, lo que coloca el compañero cambia el plan.
      const key = b.s.mate ? `${serial} ${b.s.mate.serial}` : serial;
      if (this.serial !== key) { this.serial = key; this.side = 0; this.plan = this.best(b); }
      const turns = p.gems ? 3 : 4, { rot, x } = this.plan;
      if (p.rot !== rot) {
        const dir = (rot - p.rot + turns) % turns <= turns / 2 ? 1 : -1;
        if (b.rotate(dir)) return false;
        if (b.s.mate && !b.hits(p.x, p.y, b.rules.matrix(p, (p.rot + dir + turns) % turns, b.s))) { this.held = true; return false; }
      } else if (p.x !== x) {
        const dir = this.side || this.way(b, p.x, x);
        if (b.move(dir)) return false;
        if (b.s.mate && !b.hits(p.x + dir, p.y)) {     // solo estorba el compañero: prueba por el otro lado o espera
          this.held = true;
          if (!T.hasWalls(b.s.mode)) this.side = -dir;     // y sigue por ahí hasta llegar
          return false;
        }
      } else return true;
      // Algo estorba: se busca el mejor sitio desde donde está ahora.
      this.side = 0;
      const plan = this.best(b);
      if (plan.rot === rot && plan.x === x) this.plan = { rot: p.rot, x: p.x };
      else this.plan = plan;
      return p.rot === this.plan.rot && p.x === this.plan.x;
    }
    way({ s: { cols, mode } }, from, to) {
      const d = to - from;
      if (T.hasWalls(mode)) return Math.sign(d);
      return ((d % cols) + cols) % cols <= cols / 2 ? 1 : -1;
    }

    best(b) {
      if (b.s.mate) b = Object.create(b, { s: { value: { ...b.s, mate: undefined } } });
      const { cur: p, next, rows, cols, rules } = b.s, spots = this.spots(b).sort((a, c) => c.score - a.score);
      if (!spots.length) return { rot: p.rot, x: p.x };
      // Entre las mejores decide contando también la pieza siguiente (en rejillas enormes tardaría demasiado).
      if (rules === 'columns' || rows * cols > 500) return spots[0];
      let top = null;
      for (const s of spots.slice(0, DEEP)) {
        const after = Object.create(b, { s: { value: { ...b.s, grid: s.grid, cur: { ...next, x: p.x, y: -T.bounds(next.m).u } } } });
        const then = this.spots(after, true).reduce((a, c) => Math.max(a, c.score), -1e6);
        s.total = s.gain + then;
        if (!top || s.total > top.total) top = s;
      }
      return top;
    }

    // Los sitios a los que puede llegar la pieza, con su puntuación.
    spots(b, later = false) {
      const { cur: p, cols, mode, interval } = b.s, wrap = !T.hasWalls(mode), turns = p.gems ? 3 : 4, list = [];
      for (let rot = 0; rot < turns; rot++) {
        const m = b.rules.matrix(p, rot, b.s), k = Math.abs(rot - p.rot), spins = Math.min(k, turns - k);
        if (b.collides(p.x, p.y, m)) continue;
        // Desde la columna actual, hacia cada lado, hasta donde deje pasar lo ya apilado.
        for (const dir of [1, -1]) for (let i = dir > 0 ? 0 : 1; i < cols; i++) {
          let x = p.x + dir * i;
          if (wrap) { if (i > cols / 2) break; x = (x + cols) % cols; }
          if (b.collides(x, p.y, m)) break;
          const y = b.fallY(x, p.y, m), spot = { rot, x, ...this.judge(b, m, x, y) };
          // A ritmo normal la pieza baja mientras se mueve: mejor no contar con sitios a los que no da tiempo.
          if (!later && this.level !== 'fast' && p.y + ((spins + i) * 125) / interval > y) spot.gain -= 1e4;
          spot.score = spot.gain - spot.mess;
          list.push(spot);
        }
      }
      return list;
    }

    // Cómo quedaría el tablero, con lo completado ya eliminado y lo de encima caído.
    judge(b, m, x, y) {
      const { rows, cols, mode, rules, grid } = b.s, g = grid.slice(), { u, d } = T.bounds(m);
      let above = 0;
      for (let k = 0; k < 16; k++) if (m[k]) {
        const i = y + (k >> 2);
        if (i < 0) above++;
        else g[i * cols + ((x + (k & 3) + cols) % cols)] = m[k];
      }
      const after = { s: { ...b.s, grid: g } }, wrap = !T.hasWalls(mode);
      let gone = 0, chain = 0;
      for (let found; (found = b.rules.find(after)).n;) {
        gone += found.n * ++chain;
        this.collapse(g, found.cells, rows, cols);
        if (rules !== 'columns') break;
      }
      if (rules === 'columns') return { gain: gone * 3 + this.pairs(g, rows, cols, wrap) - this.tallest(g, rows, cols) ** 2 / rows - above * 1000, mess: 0 };

      // `gain` es lo que da la jugada; `mess`, el estado en que queda el tablero.
      const { calm, well } = this.mood(b);
      let gain = -4.5 * (rows - y - (u + d) / 2) - above * 1000 + (1 - calm) * 3.42 * gone, mess = 0;
      if (calm < 1) mess += (1 - calm) * this.mess(g, rows, cols, wrap);
      if (calm > 0) {
        // Con sitio de sobra se deja una columna libre y se espera a completar cuatro filas de una vez.
        let inside = 0;
        for (let k = 0; k < 16; k++) if (m[k] && (x + (k & 3) + cols) % cols === well) inside++;
        gain += calm * (gone === 4 ? FOUR : -FEW * gone - WELL * inside);
        mess += calm * this.mess(g, rows, cols, wrap, well);
      }
      return { gain, mess, grid: g };
    }

    // Lo tranquila que puede jugar: 1 con la pila baja, 0 con la pila alta, y entre medias poco a poco.
    mood(b) {
      const { rows, cols, grid, serial, interval } = b.s;
      if (this.moodOf === serial) return this.now;
      const heights = Array.from({ length: cols }, (_, j) => { let i = 0; while (i < rows && !grid[i * cols + j]) i++; return rows - i; });
      // Con huecos tapados, como los de las líneas que manda el rival, primero hay que limpiar.
      let holes = 0;
      for (let j = 0; j < cols; j++) for (let i = rows - heights[j]; i < rows; i++) if (!grid[i * cols + j]) holes++;
      const calm = Math.max(0, 1 - holes / DIG) * Math.min(1, Math.max(0, (HIGH - Math.max(...heights) / rows) / BLEND)) * (this.level === 'fast' ? 1 : Math.min(1, Math.max(0, (rows * interval) / 125 / cols - 1)));
      // Columna libre: se mantiene mientras siga siendo de las más bajas; con paredes se prefiere la de la derecha.
      const low = Math.min(...heights);
      let well = this.now?.well ?? cols - 1;
      if (heights[well] > low + 1) well = heights.lastIndexOf(low);
      this.moodOf = serial;
      return (this.now = { calm, well });
    }

    // Desorden del tablero con los pesos de El-Tetris (Dellacherie / Yiyuan Lee): cambios lleno-vacío, huecos y pozos.
    // La columna `well`, si se da, cuenta como llena.
    mess(g, rows, cols, wrap, well = -1) {
      let across = 0, down = 0, holes = 0, wells = 0;
      const full = (i, j) => {
        if (j < 0 || j >= cols) { if (!wrap) return true; j = (j + cols) % cols; }
        return j === well || !!g[i * cols + j];
      };
      for (let i = 0; i < rows; i++) for (let j = wrap ? 1 : 0; j <= cols; j++) if (full(i, j) !== full(i, j - 1)) across++;
      for (let j = 0; j < cols; j++) {
        if (j === well) continue;
        let roof = false, deep = 0;
        for (let i = 0; i < rows; i++) {
          const v = !!g[i * cols + j];
          if (v !== (i ? !!g[(i - 1) * cols + j] : false)) down++;
          if (v) { roof = true; deep = 0; continue; }
          if (roof) holes++;
          if (full(i, j - 1) && full(i, j + 1)) wells += ++deep;
          else deep = 0;
        }
        if (!g[(rows - 1) * cols + j]) down++;
      }
      return 3.22 * across + 9.35 * down + 7.9 * holes + 3.39 * wells;
    }

    collapse(g, cells, rows, cols) {
      for (const c of cells) g[c] = 0;
      const hit = new Set(cells);
      for (const j of new Set(cells.map(c => c % cols))) {
        let to = rows - 1;
        for (let i = rows - 1; i >= 0; i--) if (!hit.has(i * cols + j)) { g[to * cols + j] = g[i * cols + j]; to--; }
        for (; to >= 0; to--) g[to * cols + j] = 0;
      }
    }
    // Columns: parejas del mismo color que aún se pueden completar.
    pairs(g, rows, cols, wrap) {
      let n = 0;
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const v = g[i * cols + j];
        if (!v) continue;
        for (const [a, c] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
          const jj = wrap ? (j + c + cols) % cols : j + c;
          if (i + a < rows && jj >= 0 && jj < cols && g[(i + a) * cols + jj] === v) n++;
        }
      }
      return n;
    }
    tallest(g, rows, cols) { const k = g.findIndex(v => v); return k < 0 ? 0 : rows - Math.floor(k / cols); }
  }

  T.AI = AI;
})();
