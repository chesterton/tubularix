/* Tubularix: lógica del juego.
 *
 * Copyright (C) 2008-2011 Miguel Escudero Gestal (juego original en C++/Qt)
 * Adaptación al navegador, 2026. GPL-3.0-or-later.
 *
 * Este archivo no toca ni la pantalla, ni el teclado, ni el reloj: recibe órdenes
 * (move, rotate, drop...) y pasos de tiempo fijos de 5 ms, y con la misma semilla y
 * las mismas órdenes da siempre el mismo resultado. Todo el estado está en `board.s`
 * y `match.s`, que son JSON plano. Es la base prevista para el modo online.
 */
(() => {
  const T = (globalThis.Tubularix ??= {});

  const TICK = 5;          // ms por paso
  const FAST = 25;         // intervalo de caída rápida del original
  const ANIM = 170;        // intervalo de la animación de líneas del original
  const MODES = ['tubularix', 'invertedTubularix', 'tetrisNoWalls', 'invertedTetrisNoWalls', 'tetris', 'invertedTetris'];
  const isTube = m => m < 2;
  const isInverted = m => m % 2 === 1;
  const hasWalls = m => m >= 4;
  const JEWELS_PER_LEVEL = 35;

  // En cooperativo el tablero es más ancho, para que quepan las dos piezas.
  const defaultSize = (mode, rules, coop) =>
    isTube(mode) ? { rows: 18, cols: coop ? 16 : 12 } : rules === 'columns' ? { rows: 13, cols: coop ? 10 : 6 } : { rows: 23, cols: coop ? 16 : 10 };

  // Generador pseudoaleatorio con el estado en un entero (mulberry32).
  const rand = (s, key, n) => {
    let t = (s[key] = (s[key] + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };

  // Primeras filas y columnas ocupadas de una matriz de 4x4.
  const bounds = m => {
    let l = 4, r = -1, u = 4, d = -1;
    for (let k = 0; k < 16; k++) if (m[k]) {
      const i = k >> 2, j = k & 3;
      if (j < l) l = j;
      if (j > r) r = j;
      if (i < u) u = i;
      if (i > d) d = i;
    }
    return r < 0 ? { l: 0, r: 0, u: 0, d: 0 } : { l, r, u, d };
  };

  /* ---------- Reglas: qué piezas caen y qué se elimina. El modo (tubo, pozo,
     invertido, paredes) es independiente, así que cada juego de reglas sirve para los 6. ---------- */

  const tetris = {
    draw: s => ({ kind: rand(s, 'pieceSeed', 7) }),
    matrix: (p, rot, s) => Array.from(T.PIECES[s.style][p.kind][rot], ch => (ch === '#' ? p.kind + 1 : 0)),
    find(b) {
      const { rows, cols, grid } = b.s, cells = [];
      let n = 0;
      for (let i = rows - 1; i >= 0; i--) {
        let full = true;
        for (let j = 0; j < cols && full; j++) full = grid[i * cols + j] !== 0;
        if (full) { n++; for (let j = 0; j < cols; j++) cells.push(i * cols + j); }
      }
      return { n, cells };
    },
    score: (b, n) => [0, 40, 100, 300, 1200][n] * b.s.level,
    levelStep: 10,
    attack: n => n,
    garbage(b) {
      const row = Array(b.s.cols).fill(1);
      row[rand(b.s, 'garbageSeed', b.s.cols)] = 0;
      return row;
    },
  };

  const MAGIC = 8;
  const columns = {
    draw(s) {
      if (rand(s, 'pieceSeed', 48) === 0) return { gems: [MAGIC, MAGIC, MAGIC] };
      return { gems: [0, 1, 2].map(() => 1 + rand(s, 'pieceSeed', s.gemColors)) };
    },
    // La columna no gira: rotar cambia el orden de sus joyas.
    matrix(p, rot) {
      const m = Array(16).fill(0), shift = rot % 3;
      for (let i = 0; i < 3; i++) m[(i + 1) * 4] = p.gems[(i - shift + 3) % 3];
      return m;
    },
    find(b) {
      const { rows, cols, grid, mode } = b.s, hit = new Set(), wrap = !hasWalls(mode);
      const magic = grid.indexOf(MAGIC);
      if (magic >= 0) {
        for (let k = 0; k < grid.length; k++) if (grid[k] === MAGIC) hit.add(k);
        const under = grid[Math.max(...hit) + cols];
        if (under) grid.forEach((v, k) => v === under && hit.add(k));
      }
      const at = (i, j) => {
        if (i < 0 || i >= rows) return -1;
        if (wrap) j = (j + cols) % cols;
        else if (j < 0 || j >= cols) return -1;
        return i * cols + j;
      };
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
        const v = grid[i * cols + j];
        if (!v || v === MAGIC) continue;
        for (const [di, dj] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
          const a = at(i + di, j + dj), c = at(i + 2 * di, j + 2 * dj);
          if (a >= 0 && c >= 0 && grid[a] === v && grid[c] === v) hit.add(i * cols + j).add(a).add(c);
        }
      }
      return { n: hit.size, cells: [...hit] };
    },
    score: (b, n) => n * 10 * b.s.level * b.s.chain,
    levelStep: JEWELS_PER_LEVEL,
    attack: (n, chain) => Math.floor(n / 3) * chain,
    garbage(b) {
      const { cols, gemColors } = b.s, row = [];
      for (let j = 0; j < cols; j++) {
        let v;
        do v = 1 + rand(b.s, 'garbageSeed', gemColors);
        while (v === row[j - 1] || (j === cols - 1 && v === row[0]));
        row.push(v);
      }
      return row;
    },
  };

  const RULES = { tetris, columns };

  /* ---------- Un tablero ----------
     En cooperativo dos jugadores comparten tablero. `s` tiene lo del jugador 0 y `s.mate` lo del 1; as(1, …)
     los intercambia mientras se atiende al jugador 1, así que las reglas no distinguen quién juega. ---------- */

  const OWN = ['cur', 'next', 'serial', 'timer', 'fast', 'fastHeight', 'pieceSeed'];

  class Board {
    constructor(cfg) {
      this.events = [];
      this.onLines = null;
      const { rows, cols, mode, rules = 'tetris', startLevel = 1, gradual = true, style = 0, gemColors = 6 } = cfg;
      this.rules = RULES[rules];
      this.s = {
        rows, cols, mode, rules, gradual, style, gemColors,
        pieceSeed: cfg.pieceSeed | 0, garbageSeed: cfg.garbageSeed | 0,
        state: 'started', grid: Array(rows * cols).fill(0),
        cur: null, next: null, serial: 0,
        level: startLevel, interval: Math.floor(1000 / (1 + startLevel)),
        score: 0, lines: 0, pending: 0, chain: 0,
        fast: false, fastHeight: 0, clearing: null, clearStep: 0,
        timer: { on: true, every: 0, left: 0 }, anim: { on: false, left: 0 },
      };
      const s = this.s;
      this.setTimer(s.interval);
      s.next = this.make(this.rules.draw(s));
      s.cur = { m: Array(16).fill(0), rot: 0, y: 0, x: isTube(mode) ? 0 : (cols >> 1) - 1 };
      if (cfg.coop) {                              // cada uno empieza en un lado
        if (!isTube(mode)) s.cur.x = Math.floor(cols * 0.75) - 1;
        s.mate = { pieceSeed: s.pieceSeed ^ 0x3c6ef372, serial: 0, fast: false, fastHeight: 0, timer: { ...s.timer }, cur: { ...s.cur, x: isTube(mode) ? cols >> 1 : Math.floor(cols * 0.25) - 1 }, next: null };
        s.turn = 0;
        this.as(1, () => { s.next = this.make(this.rules.draw(s)); });
        this.spawn();
        this.as(1, () => this.spawn());
      } else this.spawn();
    }

    static restore(state) {
      const b = Object.create(Board.prototype);
      return Object.assign(b, { events: [], onLines: null, rules: RULES[state.rules], s: structuredClone(state) });
    }

    get hand() { return this.now ?? 0; }
    as(p, fn) {
      if (!this.s.mate || this.hand === p) return fn();
      const swap = () => { const { s } = this, { mate } = s; for (const k of OWN) [s[k], mate[k]] = [mate[k], s[k]]; };
      const before = this.hand;
      swap();
      this.now = p;
      try { return fn(); } finally { swap(); this.now = before; }
    }

    emit(type, data) { this.events.push(this.s.mate ? { type, p: this.hand, ...data } : { type, ...data }); }
    setTimer(ms) { this.s.timer = { on: true, every: ms, left: ms }; }
    make(def) { return { ...def, rot: 0, x: 0, y: 0, m: this.rules.matrix(def, 0, this.s) }; }

    // Igual que Piece::setPosX del original: fuera de los límites salta al otro extremo.
    setX(x) {
      const { cur, cols, mode } = this.s;
      const left = hasWalls(mode) ? -5 : 0;
      cur.x = x < left ? cols - 1 : x > cols - 1 ? left : x;
    }

    spawn() {
      const s = this.s, old = s.cur, p = s.next, b = bounds(p.m);
      const middle = s.mate ? Math.floor(s.cols * (this.hand ? 0.25 : 0.75)) : s.cols >> 1;
      const x = hasWalls(s.mode) ? middle - 1 - b.l : old.x + bounds(old.m).l - b.l;
      s.cur = p;
      this.setX(x);
      p.y = s.gradual ? -b.d : -b.u;
      s.next = this.make(this.rules.draw(s));
      s.serial++;
      s.chain = 0;
      if (this.hits(p.x, p.y)) { p.y = -5; this.stop(); return; }
      if (s.mate) this.dodge();
      this.emit('spawn');
    }

    // La pieza nueva sale donde está la del compañero: se aparta a la columna libre más cercana.
    dodge() {
      const { cur: p, cols } = this.s, { x } = p;
      for (let d = 1; d < cols && this.touches(p.x, p.y); d++) for (const to of [x + d, x - d]) {
        this.setX(hasWalls(this.s.mode) ? to : (to + cols) % cols);
        if (!this.collides(p.x, p.y)) return;
        p.x = x;
      }
    }

    collides(x, y, m = this.s.cur.m) { return this.hits(x, y, m) || (!!this.s.mate && this.touches(x, y, m)); }
    // ¿Se pisan la pieza de este jugador y la del otro?
    touches(x, y, m = this.s.cur.m, q = this.s.mate.cur) {
      const { cols } = this.s;
      for (let a = 0; a < 16; a++) if (m[a]) for (let b = 0; b < 16; b++) {
        if (q.m[b] && y + (a >> 2) === q.y + (b >> 2) && (x + (a & 3) - q.x - (b & 3)) % cols === 0) return true;
      }
      return false;
    }
    // Choca con el fondo, las paredes o lo ya colocado.
    hits(x, y, m = this.s.cur.m) {
      const { cols, rows, grid, mode } = this.s, b = bounds(m);
      if (hasWalls(mode) && (x + b.l < 0 || x + b.r > cols - 1)) return true;
      if (y >= rows - b.d) return true;
      for (let i = Math.max(0, -y); i <= b.d; i++) for (let j = b.l; j <= b.r; j++) {
        if (!m[i * 4 + j]) continue;
        let c = x + j;
        if (c > cols - 1) c -= cols;
        else if (c < 0) c = cols - 1;
        if (grid[(y + i) * cols + c]) return true;
      }
      return false;
    }

    fallY(x = this.s.cur.x, y = this.s.cur.y, m = this.s.cur.m) {
      while (!this.collides(x, y + 1, m)) y++;
      return y;
    }

    // Dónde acabará la pieza, aunque la del compañero esté ahora en medio.
    landing() { const { x, m } = this.s.cur; let { y } = this.s.cur; while (!this.hits(x, y + 1, m)) y++; return y; }

    get active() { return this.s.state === 'started' && this.s.timer.on && !this.s.anim.on; }

    /* Órdenes */
    move(dx) { return this.moveTo(this.s.cur.x + dx, dx); }
    moveTo(x, dx = 0) {
      if (!this.active || this.collides(x, this.s.cur.y)) return false;
      this.setX(x);
      this.emit('move', { dx });
      return true;
    }
    moveDown() {
      const { cur } = this.s;
      if (!this.active || this.collides(cur.x, cur.y + 1)) return false;
      cur.y++;
      return true;
    }
    rotate(dir) {
      const s = this.s, p = s.cur;
      if (!this.active) return false;
      const rot = (p.rot + dir + 12) % (p.gems ? 3 : 4);
      const m = this.rules.matrix(p, rot, s);
      if (this.collides(p.x, p.y, m)) return false;
      p.rot = rot;
      p.m = m;
      this.emit('rotate', { dir });
      return true;
    }
    speedUp() {
      const s = this.s;
      if (!this.active || s.fast || s.timer.every <= FAST) return;
      this.setTimer(FAST);
      s.fastHeight = this.fallY() - s.cur.y;
      s.fast = true;
    }
    restoreSpeed() {
      const s = this.s;
      if (s.fast && s.timer.every === FAST) {
        const on = s.timer.on;
        this.setTimer(s.interval);
        s.timer.on = on;
        s.fastHeight = 0;
      }
      s.fast = false;
    }
    drop() {
      const s = this.s;
      if (!this.active) return;
      const y = this.fallY(), from = s.cur.y;
      s.fastHeight = y - from;
      s.cur.y = y;
      this.emit('drop', { from, to: y });
      this.gravity();
      s.fastHeight = 0;
    }
    addPending(lines) { this.s.pending += lines / 2; }   // una línea por cada dos eliminadas

    /* Tiempo */
    step() {
      const s = this.s;
      if (s.state !== 'started') return;
      if (s.anim.on) {
        if ((s.anim.left -= TICK) <= 0) { s.anim.left += ANIM; this.as(s.turn ?? 0, () => this.animate()); }
      } else if (s.mate) {
        for (const p of [0, 1]) this.as(p, () => {
          if (s.state !== 'started' || s.anim.on || (s.timer.left -= TICK) > 0) return;
          s.timer.left += s.timer.every;
          this.gravity();
        });
      } else if (s.timer.on && (s.timer.left -= TICK) <= 0) {
        s.timer.left += s.timer.every;
        this.gravity();
      }
    }

    gravity() {
      const s = this.s, p = s.cur;
      if (s.timer.every !== s.interval && s.timer.every !== FAST) { this.setTimer(s.interval); s.fastHeight = 0; }
      if (!this.collides(p.x, p.y + 1)) { p.y++; return; }
      if (s.mate && !this.hits(p.x, p.y + 1)) {
        // Solo estorba la pieza del compañero, que también está cayendo: se espera. Si están enganchadas, bajan juntas.
        const q = s.mate.cur;
        if (!this.hits(q.x, q.y + 1, q.m) && this.touches(q.x, q.y + 1, q.m, p)) { p.y++; q.y++; }
        return;
      }

      this.lock();
      const found = this.rules.find(this);
      s.score += s.fastHeight;
      if (found.n) this.startClear(found);
      if (s.state === 'started') this.restoreSpeed();
      if (found.n || s.pending >= 1) {
        s.timer.on = false;
        s.anim = { on: true, left: 0 };
        if (s.mate) s.turn = this.hand;
      } else if (p.y + bounds(p.m).u < 0) this.stop();
      else this.spawn();
    }

    lock() {
      const { cur: p, cols, grid } = this.s, cells = [];
      for (let k = 0; k < 16; k++) {
        const i = p.y + (k >> 2);
        if (!p.m[k] || i < 0) continue;
        const c = (p.x + (k & 3) + cols) % cols;
        grid[i * cols + c] = p.m[k];
        cells.push(i * cols + c);
      }
      this.emit('lock', { cells });
    }

    startClear({ n, cells }) {
      const s = this.s, step = this.rules.levelStep;
      s.chain++;
      s.clearing = { n, cells };
      s.clearStep = 0;
      const before = s.lines, points = this.rules.score(this, n);
      s.lines += n;
      s.score += points;
      const up = Math.floor(s.lines / step) - Math.floor(before / step);
      this.emit('clear', { n, cells, chain: s.chain, points });
      if (up) {
        s.level += up;
        s.interval = Math.floor(1000 / (1 + s.level));
        this.emit('level', { level: s.level });
      }
    }

    animate() {
      const s = this.s;
      if (s.clearing) {
        if (s.clearStep++ < 4) return;         // cuatro parpadeos y se elimina
        const { n } = s.clearing;
        this.remove(s.clearing.cells);
        s.clearing = null;
        this.onLines?.(this.rules.attack(n, s.chain));
        if (s.rules === 'columns') {
          const again = this.rules.find(this);
          if (again.n) this.startClear(again);
        }
      } else if (s.pending >= 1) this.addGarbage();
      else {
        s.anim.on = false;
        this.setTimer(s.interval);
        this.spawn();
      }
    }

    // Quita celdas y deja caer lo de encima. `fall` guarda cuánto baja cada celda (para la animación).
    remove(cells) {
      const { rows, cols, grid } = this.s, gone = new Set(cells), fall = Array(rows * cols).fill(0);
      for (let j = 0; j < cols; j++) {
        let to = rows - 1;
        for (let i = rows - 1; i >= 0; i--) {
          const k = i * cols + j;
          if (gone.has(k)) continue;
          grid[to * cols + j] = grid[k];
          fall[to * cols + j] = to - i;
          to--;
        }
        for (; to >= 0; to--) grid[to * cols + j] = 0;
      }
      this.emit('remove', { cells, fall });
      if (this.s.mate) {                           // lo que ha bajado no puede quedar encima de la otra pieza
        const q = this.s.mate.cur, down = [1, 2, 3, 4].find(d => !this.hits(q.x, q.y + d, q.m));
        if (this.hits(q.x, q.y, q.m)) { if (down) q.y += down; else while (this.hits(q.x, q.y, q.m) && q.y > -4) q.y--; }
      }
    }

    addGarbage() {
      const s = this.s, { cols, grid } = s;
      s.pending--;
      const over = grid.slice(0, cols).some(v => v);
      grid.splice(0, cols);
      grid.push(...this.rules.garbage(this));
      this.emit('garbage');
      if (over) this.stop();
    }

    stop() {
      const s = this.s;
      if (s.state === 'stopped') return;
      s.state = 'stopped';
      s.timer.on = s.anim.on = false;
      this.emit('over');
    }

    pause(on) {
      const s = this.s;
      if (on && s.state === 'started') s.state = 'paused';
      else if (!on && s.state === 'paused') s.state = 'started';
    }
  }

  /* ---------- Órdenes: todo lo que un jugador puede hacer, con los valores admitidos.
     Con la semilla y las órdenes se reconstruye la partida entera (online y repeticiones). ---------- */

  const ORDERS = {
    move: [-1, 1], moveTo: [-5, 40], moveDown: [0, 0], rotate: [-1, 1], speedUp: [0, 0], restoreSpeed: [0, 0], drop: [0, 0],
    pause: [0, 1], style: [0, 3], gradual: [0, 1],
  };
  const boardsOf = cfg => (cfg.coop ? 1 : +cfg.players);
  const FOR_ALL = ['pause', 'style', 'gradual'];

  // Copia de un tablero. Las matrices de las piezas nunca se modifican, solo se sustituyen; la rejilla
  // sí, pero si no ha cambiado desde la copia `old` se comparte con ella.
  const copyState = (s, old) => ({
    ...s, cur: { ...s.cur }, next: { ...s.next }, timer: { ...s.timer }, anim: { ...s.anim },
    ...(s.mate && { mate: { ...s.mate, cur: { ...s.mate.cur }, next: { ...s.mate.next }, timer: { ...s.mate.timer } } }),
    grid: old && old.grid.every((v, k) => v === s.grid[k]) ? old.grid : s.grid.slice(),
  });

  /* ---------- Una partida de uno o dos jugadores ---------- */

  class Match {
    // cfg: { players, mode, rules, rows, cols, startLevel, gradual, style, samePieces, sendLines, gemColors, seed }
    constructor(cfg) {
      const seed = cfg.seed | 0;
      this.cfg = cfg;
      this.s = { tick: 0, over: false, result: null };
      this.debt = 0;
      this.boards = Array.from({ length: boardsOf(cfg) }, (_, i) => new Board({
        ...cfg,
        pieceSeed: cfg.samePieces ? seed : seed ^ Math.imul(i + 1, 0x9e3779b1),
        garbageSeed: ~seed ^ Math.imul(i + 1, 0x85ebca6b),
      }));
      this.link();
    }

    link() {
      const [a, b] = this.boards;
      if (b && this.cfg.sendLines) {
        a.onLines = n => b.addPending(n);
        b.onLines = n => a.addPending(n);
      }
    }

    snapshot() { return structuredClone({ cfg: this.cfg, s: this.s, boards: this.boards.map(b => b.s) }); }
    static restore(snap) {
      const m = Object.create(Match.prototype);
      Object.assign(m, structuredClone({ cfg: snap.cfg, s: snap.s }), { debt: 0, boards: snap.boards.map(Board.restore) });
      m.link();
      return m;
    }

    get players() { return +this.cfg.players; }
    board(i) { return this.boards[this.cfg.coop ? 0 : i]; }

    // Orden del jugador i. Si hace efecto se avisa a `onOrder`, que la apunta.
    order(i, op, arg = 0) {
      const { tick } = this.s, done = this.apply(i, op, arg);
      if (done !== false) this.onOrder?.(tick, i, op, arg);
      return done;
    }
    apply(i, op, arg) {
      if (op === 'pause') return this.pause(!!arg);
      if (FOR_ALL.includes(op)) { this.boards.forEach(b => { b.s[op] = op === 'gradual' ? !!arg : arg; }); return true; }
      const b = this.board(i);
      return b.as(i, () => b[op](arg));
    }
    // El tablero tal como lo maneja un jugador: igual, pero sus órdenes pasan por order().
    pilot(i) {
      const p = Object.create(this.board(i));
      for (const op in ORDERS) if (!FOR_ALL.includes(op)) p[op] = arg => this.order(i, op, arg);
      return p;
    }

    get paused() { return this.boards.some(b => b.s.state === 'paused'); }
    pause(on) { this.boards.forEach(b => b.pause(on)); }

    // Avanza ms de tiempo real en pasos fijos. onTick se llama antes de cada paso.
    advance(ms, onTick) {
      if (this.s.over || this.paused) return;
      this.debt = Math.min(this.debt + ms, 250);
      while (this.debt >= TICK && !this.s.over) {
        this.debt -= TICK;
        onTick?.(this.s.tick);
        this.step();
      }
    }

    step() {
      this.s.tick++;
      for (const b of this.boards) { b.step(); this.referee(); }
    }

    // Quién gana, como MainWindow::endGame.
    referee() {
      if (this.s.over) return;
      const [a, b] = this.boards, dead = x => x.s.state === 'stopped';
      if (!b) { if (dead(a)) this.finish(null); return; }
      if (this.cfg.sendLines) {                       // pierde quien llega antes arriba
        if (dead(a)) { b.stop(); this.finish(1); }
        else if (dead(b)) { a.stop(); this.finish(0); }
      } else if (dead(a) && dead(b)) {                // gana la puntuación más alta
        this.finish(a.s.score === b.s.score ? null : a.s.score > b.s.score ? 0 : 1);
      }
    }

    finish(winner) {
      this.s.over = true;
      this.s.result = { winner, scores: this.boards.map(b => b.s.score) };
    }
  }

  // Configuración que llega de fuera (del rival o de una repetición), revisada valor a valor. null si no vale.
  const between = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  function safeConfig(c) {
    if (!c || typeof c !== 'object' || !Object.hasOwn(RULES, c.rules)) return null;
    const { rules } = c, [players, mode, rows, cols, startLevel, style, gemColors, seed] = ['players', 'mode', 'rows', 'cols', 'startLevel', 'style', 'gemColors', 'seed'].map(k => +c[k]);
    if (!between(players, 1, 2) || !between(mode, 0, 5) || !between(rows, 8, 36) || !between(cols, 6, 36) || !between(startLevel, 1, 50)) return null;
    if (!between(style, 0, 3) || !between(gemColors, 4, 6) || !between(seed, -(2 ** 31), 2 ** 31)) return null;
    return { players, rules, mode, rows, cols, startLevel, style, gemColors, seed, gradual: !!c.gradual, samePieces: !!c.samePieces, sendLines: !!c.sendLines, custom: !!c.custom, coop: !!c.coop && players === 2 };
  }

  Object.assign(T, { TICK, FAST, MODES, MAGIC, RULES, ORDERS, Board, Match, copyState, safeConfig, boardsOf, bounds, isTube, isInverted, hasWalls, defaultSize });
})();
