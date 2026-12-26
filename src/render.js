/* Dibujo de un tablero en un canvas. Solo lee el estado del motor y sus eventos.
   La geometría (radios, anillos, proporciones) es la de gameboard.cpp, en su lienzo de 835x835. */
(() => {
  const T = Tubularix, SIZE = 835, C = SIZE / 2, TAU = Math.PI * 2;

  /* ---------- Colores ---------- */
  // 0 casilla vacía, 1-7 piezas, 8 fondo, 9 rejilla, 10 texto, 11 fondo del texto, 12 sin uso, 13 lados abiertos del pozo
  const PIECES = ['#fa4646', '#3c3cfa', '#e6f028', '#32b4f0', '#8214fa', '#fab43c', '#8cf028'];
  const PRESETS = {
    tunnel: ['#0d4147', '#ff5a4d', '#2f7bff', '#ffd23e', '#25d5e4', '#b061ff', '#ff9838', '#58e07c', '#04191d', '#04252a', '#eafaf4', '#02100f', '#ffb27a', '#ffb27a'],
    original: ['#5a5a5a', ...PIECES, '#464646', '#000000', '#fafafa', '#0a0a0a', '#323232', '#646464'],
    black: ['#000000', ...PIECES, '#000000', '#000000', '#fafafa', '#0a0a0a', '#323232', '#646464'],
    dark: ['#141414', ...PIECES, '#000000', '#000000', '#fafafa', '#0a0a0a', '#323232', '#646464'],
    neon: ['#2a1150', '#ff3f6e', '#3f7dff', '#ffe34d', '#2cf0ff', '#c85cff', '#ff9a3d', '#3dffa0', '#0b0419', '#120626', '#f6ecff', '#0a0316', '#ff4fd8', '#ff4fd8'],
    print: ['#dccba3', '#a8392a', '#2b4f80', '#d1951f', '#3b8279', '#6d3f78', '#bf6529', '#5d7a33', '#efe4ca', '#5d4a30', '#3a2a18', '#e2d3b0', '#5d4a30', '#8a6f48'],
    clear: ['#b2b2b2', ...PIECES, '#dcdcdc', '#303030', '#828282', '#dcdcdc', '#646464', '#787878'],
  };

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const css = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // QColor::lighter / darker: escalan el valor HSV; lo que rebosa se resta de la saturación.
  const scaleValue = (c, k) => {
    const max = Math.max(...c), v = max * k;
    if (!max) return c;
    if (v <= 255) return c.map(x => x * k);
    const min = Math.min(...c), sat = (max - min) / max, s2 = Math.max(0, sat - (v - 255) / 255), d = max - min || 1;
    return c.map(x => 255 * (1 - s2 * ((max - x) / d)));
  };
  // GameColors::color(n, h): degradación por fila.
  const degrade = (c, base, mult, row) => {
    const f = base + row * mult;
    return f === 100 ? c : f > 100 ? scaleValue(c, f / 100) : f >= 1 ? scaleValue(c, 100 / (200 - f)) : [0, 0, 0];
  };

  const LIFT = 0.055, BACK = 0.9;      // 3D: altura de los bloques sobre la pared del tubo y profundidad del pozo
  const easeOut = t => 1 - (1 - t) ** 3;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Formas del tubo. `f` dice cuánto se aleja la pared según el ángulo; `twist` retuerce el tubo y `bend` lo curva.
  // Con dos jugadores, las formas con esquinas se encogen para no chocar con el mapa.
  // `fit` lo ajusta al lienzo y `spinFit`, cuando el escenario gira entero. `sharp` es la versión poligonal.
  const one = () => 1, FLOW = 24000;             // ms que tardan en recorrer el tubo la metamorfosis y las torsiones de la caracola
  // Metamorfosis: por el camino hacia el fondo, círculo, cuadrado, flor y otra vez círculo. `d` es la fase, de 0 a 1.
  const STAGES = [one, a => 0.93 * (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** (-1 / 5), a => 0.95 * (1 + 0.12 * Math.cos(6 * a))];
  const morph = (a, d) => {
    const p = (d - Math.floor(d)) * STAGES.length, i = Math.floor(p) % STAGES.length, u = p - Math.floor(p), w = u * u * (3 - 2 * u);
    return STAGES[i](a) * (1 - w) + STAGES[(i + 1) % STAGES.length](a) * w;
  };
  const SHAPES = {
    round: { f: one, twist: 0, bend: 0 },
    square: { f: a => (Math.abs(Math.cos(a)) ** 6 + Math.abs(Math.sin(a)) ** 6) ** (-1 / 6), fit: 0.95, spinFit: 0.8, sharp: a => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), twist: 0, bend: 0 },
    flower: { f: a => 1 + 0.12 * Math.cos(6 * a), fit: 0.9, spinFit: 0.9, twist: 0, bend: 0 },
    bend: { f: one, twist: 0, bend: 1 },
    twist: { f: one, twist: 1.5, bend: 0 },
    // Efecto Droste: anillos en progresión geométrica, en espiral logarítmica, y en el fondo el propio tubo otra vez.
    // La copia va girada lo mismo que el último anillo, así que encaja con él. Con más torsión, las esquinas de un anillo
    // taparían las casillas del anterior.
    escher: { f: a => (Math.abs(Math.cos(a)) ** 6 + Math.abs(Math.sin(a)) ** 6) ** (-1 / 6), fit: 0.95, spinFit: 0.8, sharp: a => 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), twist: Math.PI / 4, bend: 0, core: 76 },
    // El mismo infinito en un cilindro recto.
    vortex: { f: one, twist: 0, bend: 0, core: 76 },
    // Redondo y curvado: cada copia sale desviada y girada respecto a la anterior, como las vueltas de una caracola.
    // Además, `wind` lo retuerce por el camino hacia un lado, hacia el contrario y otra vez hacia el primero.
    shell: { f: one, twist: 0.8, wind: 0.5, bend: 0.9, core: 112 },
    // La sección cambia con la profundidad y acaba como empezó, así que la copia del fondo encaja.
    morph: { f: a => morph(a, 0), morph, fit: 0.93, spinFit: 0.85, twist: Math.PI / 4, bend: 0, core: 76 },
  };

  class View {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.palette = PRESETS.tunnel;
      this.degradation = { empty: [100, 0], grid: [100, 0], piece: [100, 0] };
      this.opts = { ghost: true, modern: true, effects: true, tilt: true, smooth: true, round: true, turn: false, shape: 'round' };
      this.layers = {};            // partes ya dibujadas que se reutilizan mientras no cambien
      this.stamp = 0;
      this.flow = 0;               // fase de la metamorfosis o de la caracola, que avanza despacio
      this.shape = SHAPES.round;
      this.sway = [0, 0];
      this.eye = 0;                // 3D: lo que se desplaza el fondo para este ojo (0, sin 3D)
      this.solid = false;          // 3D: bloques con volumen
      this.lift = 0;               // cuánto sobresale de la pared lo que se está dibujando
      this.reset(null);
    }

    reset(board) {
      this.board = board;
      this.time = 0;
      this.x = this.y = null;      // posición visual de la pieza
      this.other = null;           // y de la del compañero
      this.lean = [0, 0];
      this.shift = null;           // caída animada tras eliminar
      this.clear = null;
      this.sparks = [];
      this.trail = null;
      this.waves = [];
      this.popups = [];
      this.flash = new Map();
      this.pulse = 0;
      this.overAt = 0;
      this.spin = 0;
      this.off = null;             // escenario giratorio: centro de la pieza y retraso del giro
      this.lag = 0;
      if (board) this.layout();
    }

    // Al rebobinar se salta de un momento a otro: fuera los efectos que estuvieran a medias.
    settle() {
      Object.assign(this, { x: null, other: null, shift: null, clear: null, trail: null, overAt: 0, pulse: 0, sparks: [], waves: [], popups: [] });
      this.flash.clear();
    }

    setColors(palette, degradation) {
      this.palette = palette;
      this.degradation = degradation;
      this.shades = null;
      this.stamp++;
    }

    layout() {
      const { rows, cols, mode } = this.board.s;
      this.tube = T.isTube(mode);
      this.inverted = T.isInverted(mode);
      this.sq = Math.floor((38 * 18) / Math.max(rows, cols));
      this.left = Math.floor(C) - Math.floor((this.sq * cols) / 2);
      this.top = this.inverted ? Math.floor(C) + Math.floor((this.sq * rows) / 2) - 20 + this.sq : Math.floor(C) - Math.floor((this.sq * rows) / 2) + 10;
      this.shades = null;
      this.stamp++;
    }

    resize(css) {
      const px = Math.round(css * Math.min(devicePixelRatio || 1, 2));
      if (this.canvas.width !== px) this.canvas.width = this.canvas.height = px;
    }

    // Un fotograma en 3D: el mismo instante visto por los dos ojos. `gap` son los píxeles (de 835) entre las dos vistas del infinito.
    // Mover el centro de cada anillo según su radio equivale exactamente a mover el ojo, porque en un tubo el radio
    // aparente es inverso a la distancia. La boca queda en el plano de la pantalla y lo demás, detrás.
    stereo(dt, hidden, canvases, gap, solid) {
      const { canvas, ctx } = this;
      this.eyes ??= [{ layers: {}, copy: null }, { layers: {}, copy: null }];
      this.solid = solid;
      canvases.forEach((c, i) => {
        const own = this.eyes[i];
        this.canvas = c;
        this.ctx = c.getContext('2d');
        this.layers = own.layers;
        this.copy = own.copy;
        this.eye = (i ? 0.5 : -0.5) * gap;
        this.draw(i ? 0 : dt, hidden);                // el tiempo solo pasa una vez
        own.copy = this.copy;
      });
      Object.assign(this, { canvas, ctx, layers: {}, copy: null, eye: 0, solid: false });
    }

    // Dibuja con `fn` o, si la clave lleva dos fotogramas igual, copia lo que ya dibujó. Sin clave, dibuja siempre.
    layer(name, key, fn) {
      const l = (this.layers[name] ??= { key: null, canvas: null, done: false }), main = this.ctx, w = this.canvas.width;
      if (key === null || l.key !== key) { l.key = key; l.done = false; return fn(); }
      if (!l.done) {
        l.canvas ??= document.createElement('canvas');
        l.canvas.width = l.canvas.height = w;          // también lo borra
        this.ctx = l.canvas.getContext('2d');
        this.ctx.setTransform(w / SIZE, 0, 0, w / SIZE, 0, 0);
        try { fn(); } finally { this.ctx = main; }
        l.done = true;
      }
      main.save();
      main.setTransform(1, 0, 0, 1, 0, 0);
      main.drawImage(l.canvas, 0, 0);
      main.restore();
    }

    /* ---------- Geometría ---------- */
    radius(k) {                                     // k = 0 es la entrada; k = rows, el fondo
      const { rows } = this.board.s, a = this.inverted ? k : rows - k, { core } = this.shape;
      if (core) return core * (397 / core) ** (a / rows);
      return a * (162 / rows + (a * 18 * 10.8) / (rows * rows)) + 40.5;
    }
    point(c, k) {                                   // borde de columna c (0..cols) y de fila k (0..rows)
      const { cols } = this.board.s;
      if (!this.tube) return [this.left + c * this.sq, this.inverted ? this.top - k * this.sq : this.top + k * this.sq];
      const r = this.radius(k), i = Math.floor(c), f = c - i;
      if (this.opts.round) return this.at(c, r);
      const a = this.vertex(i, r), b = f ? this.vertex(i + 1, r) : a;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    // Punto de la pared del tubo en la columna c, a la profundidad que corresponde al radio r.
    at(c, r) {
      const [x, y] = this.center(r), a = this.angle(c, r), q = r * this.wall(c, r) * (1 - this.lift);
      return [x + Math.cos(a) * q, y + Math.sin(a) * q];
    }
    // Lo mismo para las esquinas del tubo poligonal.
    vertex(c, r) { return this.at(c, this.shape.f === one ? r / Math.cos(Math.PI / this.board.s.cols) : r); }
    // Cuánto se aleja la pared del centro en esa columna, a la profundidad del radio r: 1 en el cilindro.
    wall(c, r = 397) {
      const { f, sharp = f, fit, spinFit, morph } = this.shape, a = ((c - 0.5) / this.board.s.cols) * TAU;
      if (morph) return morph(a, this.along(r) + this.flow) * (this.opts.turn ? spinFit : this.opts.small ? 0.84 : fit);
      return f === one ? 1 : (this.opts.round ? f : sharp)(a) * (this.opts.turn ? (sharp === f || this.opts.round ? spinFit : spinFit * 0.89) : this.opts.small && sharp !== f ? 0.84 : fit);
    }
    // Centro del anillo de radio r: se desplaza con la inclinación del tubo y con sus curvas.
    center(r) {
      const d = 1 - r / 397, b = this.curve(r);
      return [C + (this.lean[0] + this.eye) * d + b * this.sway[0], C + this.lean[1] * d + b * this.sway[1]];
    }
    // Cuánto se ha desviado la curva a esa profundidad. En el infinito acaba recta, para seguir sin codo en la copia.
    curve(r) {
      const { bend, core } = this.shape, d = 1 - r / 397, u = core ? d / (1 - core / 397) : 0;
      return bend && bend * (core ? u * u * (3 - 2 * u) : d * d);
    }
    // En los tubos infinitos, qué parte de cada repetición se lleva recorrida: 0 en la boca y 1 en el fondo.
    along(r) { return Math.log(397 / r) / Math.log(397 / this.shape.core); }
    angle(c, r = 397) { return ((c - 0.5) / this.board.s.cols) * TAU + this.spin + this.twisted(r) - Math.PI / 2; }
    // Cuánto se ha retorcido el tubo a la profundidad del radio r.
    twisted(r) {
      const { twist, core, wind } = this.shape;
      if (!twist || !core) return twist && twist * (1 - r / 397);
      const d = this.along(r);
      return twist * d + (wind ? wind * (Math.sin((d + this.flow) * TAU) - Math.sin(this.flow * TAU)) : 0);
    }
    // Columna del tubo que hay bajo un punto del lienzo (para el ratón).
    columnAt(x, y) {
      const { cols } = this.board.s, turn = ([cx, cy], r) => Math.atan2(y - cy, x - cx) + Math.PI / 2 - this.spin - this.twisted(r);
      let r = 397, a = 0;
      for (let i = 0; i < 12; i++) {
        const m = this.center(r);
        a = turn(m, r);
        r = clamp((r + Math.hypot(x - m[0], y - m[1]) / this.wall((a / TAU) * cols + 0.5, r)) / 2, 40, 397);
      }
      return Math.floor(((((a / TAU + 0.5 / cols) % 1) + 1) % 1) * cols);
    }

    // Contorno de una casilla con esquinas redondeadas (en píxeles del lienzo de 835) y, en el tubo, lados curvos.
    rounded(c0, c1, k0, k1, corner) {
      if (this.tube) return this.band(c0, c1, this.radius(k0), this.radius(k1), corner, Math.ceil(Math.abs(k1 - k0)));
      const g = this.ctx, x = this.left + c0 * this.sq, w = (c1 - c0) * this.sq, a = this.inverted ? this.top - k1 * this.sq : this.top + k0 * this.sq, h = (k1 - k0) * this.sq;
      g.beginPath();
      g.roundRect(x, a, w, h, Math.min(corner, w / 2, h / 2));
    }
    // Trozo de anillo entre las columnas c0 y c1 y los radios r0 y r1.
    band(c0, c1, r0, r1, corner, deep = 1) {
      const g = this.ctx, dr = r1 - r0, wide = ((c1 - c0) / this.board.s.cols) * TAU;
      const q = Math.min(corner, Math.abs(dr) / 2, (Math.min(r0, r1) * wide) / 2), e = q * Math.sign(dr);
      const d0 = (q / r0 / wide) * (c1 - c0), d1 = (q / r1 / wide) * (c1 - c0), at = (c, r) => this.at(c, r);
      const plain = this.shape.f === one && !this.shape.twist, steps = Math.max(2, Math.ceil((90 * (c1 - c0)) / this.board.s.cols));
      const arc = (r, from, to) => {
        if (plain) return g.arc(...this.center(r), r * (1 - this.lift), this.angle(from), this.angle(to), to < from);
        for (let i = 0; i <= steps; i++) g.lineTo(...at(from + ((to - from) * i) / steps, r));
      };
      const side = (c, from, to) => { for (let i = 1; i <= deep; i++) g.lineTo(...at(c, from + ((to - from) * i) / deep)); };
      g.beginPath();
      arc(r0, c0 + d0, c1 - d0);
      g.quadraticCurveTo(...at(c1, r0), ...at(c1, r0 + e));
      side(c1, r0 + e, r1 - e);
      g.quadraticCurveTo(...at(c1, r1), ...at(c1 - d1, r1));
      arc(r1, c1 - d1, c0 + d1);
      g.quadraticCurveTo(...at(c0, r1), ...at(c0, r1 - e));
      side(c0, r1 - e, r0 + e);
      g.quadraticCurveTo(...at(c0, r0), ...at(c0 + d0, r0));
      g.closePath();
    }
    quad(c0, c1, k0, k1) {
      if (this.opts.round || (this.tube && k1 - k0 > 1.01)) return this.rounded(c0, c1, k0, k1, 0);
      const g = this.ctx, p = [this.point(c0, k0), this.point(c1, k0), this.point(c1, k1), this.point(c0, k1)];
      g.beginPath();
      g.moveTo(...p[0]);
      for (let i = 1; i < 4; i++) g.lineTo(...p[i]);
      g.closePath();
      return p;
    }
    ring(k, extra = 0) { this.loop(this.radius(k), extra); }
    // Contorno completo del tubo a la profundidad del radio r, agrandado `extra` píxeles.
    loop(r, extra = 0) {
      const g = this.ctx, { cols } = this.board.s, plain = this.shape.f === one, grow = 1 + extra / r, [x, y] = this.center(r);
      if (this.opts.round && plain) { g.arc(x, y, r + extra, 0, TAU); return; }
      const n = this.opts.round ? 120 : cols;
      for (let i = 0; i < n; i++) {
        const [px, py] = this.opts.round ? this.at((i / n) * cols, r) : this.vertex(i, r);
        g.lineTo(x + (px - x) * grow, y + (py - y) * grow);
      }
    }

    // Tonos de cada color en cada fila, calculados una vez.
    shade(v, row) {
      const { rows, mode } = this.board.s;
      this.shades ??= new Map();
      row = clamp(Math.round(row), 0, rows - 1);
      const key = v * 64 + row, hit = this.shades.get(key);
      if (hit) return hit;
      // El original numera al revés las filas de los modos invertidos.
      const h = mode === 1 ? rows - row : mode === 3 || mode === 5 ? rows - row - 1 : row;
      const [b, m] = this.degradation.piece;
      const c = degrade(rgb(this.palette[v] ?? '#ffffff'), b, m, h);
      const deep = mix([c[0] * 0.62 + c[2] * 0.1, c[1] * 0.5, c[2] * 0.75 + c[0] * 0.12], [0, 0, 0], 0.18);
      const s = {
        base: css(c), rgb: c, hi: css(mix(c, [255, 255, 255], 0.42)), lite: css(mix(c, [255, 255, 255], 0.16)),
        lo: css(mix(c, [0, 0, 0], 0.42)), dark: css(mix(c, [0, 0, 0], 0.22)), deep: css(mix(c, [0, 0, 0], 0.62)), ghost: css(c, 0.25), line: css(c, 0.8), gloss: css(mix(c, [255, 255, 255], 0.27)), blink: css(scaleValue(c, 1 / 1.7)),
        // Gradiente: de una versión clara a otra oscura y algo desplazada de tono.
        steps: [css(mix(c, [255, 255, 255], 0.55)), css(c), css(deep)],
      };
      // El mismo degradado en siete tonos, para las paredes onduladas.
      const a = mix(c, [255, 255, 255], 0.55);
      s.fade = Array.from({ length: 7 }, (_, n) => { const t = (n + 0.5) / 3.5; return css(t < 1 ? mix(a, c, t) : mix(c, deep, t - 1)); });
      this.shades.set(key, s);
      return s;
    }
    colorOf(v) {
      if (v !== T.MAGIC) return v;
      return 1 + (Math.floor(this.time / 90) % this.board.s.gemColors);      // la joya mágica cambia de color
    }

    /* ---------- Una casilla ---------- */
    cell(c, k, v, style = {}) {
      if (!this.solid || !this.tube || style.ghost) return this.face(c, k, v, style);
      this.block(c, k, v, style);
      this.lift = LIFT;
      this.face(c, k, v, style);
      this.lift = 0;
    }
    // En el tubo, lo que se ve del bloque además de su cara: el frente, que mira a la boca, y los costados.
    block(c, k, v, { squeeze = 0, dim = 0 }) {
      const g = this.ctx, s = this.shade(this.colorOf(v), k), a = Math.max(k, 0), b = Math.max(k + 1, 0), m = (a + b) / 2, h = ((b - a) / 2) * (1 - squeeze);
      if (b <= a) return;
      const [r1, r0] = [this.radius(m - h), this.radius(m + h)].sort((x, y) => x - y), n = this.opts.round ? 6 : 1;
      const corner = (x, r, up) => { this.lift = up; const p = this.opts.round ? this.at(x, r) : this.vertex(x, r); this.lift = 0; return p; };
      const face = (color, pts) => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fillStyle = color; g.fill(); if (dim) { g.fillStyle = css(rgb(this.palette[8]), dim); g.fill(); } };
      const e = this.opts.round ? 0.05 : 0;                // las esquinas de la cara van redondeadas
      for (const x of [c + e, c + 1 - e]) face(s.lo, [corner(x, r0, 0), corner(x, r1, 0), corner(x, r1, LIFT), corner(x, r0, LIFT)]);
      const front = [];
      for (let i = 0; i <= n; i++) front.push(corner(c + e + ((1 - 2 * e) * i) / n, r0, 0));
      for (let i = n; i >= 0; i--) front.push(corner(c + e + ((1 - 2 * e) * i) / n, r0, LIFT));
      face(s.dark, front);
      g.strokeStyle = this.palette[9]; g.lineWidth = 1; g.stroke();
    }
    // En el pozo, el bloque llega hasta la pared del fondo: se ven los costados que miran al punto de fuga.
    sides(c, k, v) {
      const g = this.ctx, s = this.shade(this.colorOf(v), k), z = this.sq, i = 1;
      const x0 = this.left + c * z + i, x1 = x0 + z - 2 * i, top = this.inverted ? this.top - (k + 1) * z : this.top + k * z, y0 = top + i, y1 = top + z - i;
      const [vx, vy] = this.vanish(), back = (x, y) => [vx + (x - vx) * BACK, vy + (y - vy) * BACK];
      const face = (color, a, b) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...back(...b)); g.lineTo(...back(...a)); g.closePath(); g.fillStyle = color; g.fill(); };
      if (vy < y0) face(s.lo, [x0, y0], [x1, y0]);
      if (vy > y1) face(s.deep, [x0, y1], [x1, y1]);
      if (vx < x0) face(s.deep, [x0, y0], [x0, y1]);
      if (vx > x1) face(s.deep, [x1, y0], [x1, y1]);
    }
    vanish() { return [C + this.eye * 3, C]; }             // el pozo es poco profundo: se exagera la separación de los ojos
    // Costados de varias casillas ([columna, fila, valor]), primero los más alejados del punto de fuga.
    allSides(list) {
      const [vx, vy] = this.vanish(), far = ([c, k]) => Math.hypot(this.left + (c + 0.5) * this.sq - vx, (this.inverted ? this.top - (k + 0.5) * this.sq : this.top + (k + 0.5) * this.sq) - vy);
      list.map(a => [far(a), a]).sort((a, b) => b[0] - a[0]).forEach(([, a]) => this.sides(...a));
    }
    pieceSides(m, x, y) {
      const { cols } = this.board.s, list = [];
      m.forEach((v, q) => {
        const k = y + (q >> 2), c = (((x + (q & 3)) % cols) + cols) % cols;
        if (!v || k <= -1) return;
        list.push([c, k, v]);
        if (c > cols - 1) list.push([c - cols, k, v]);
      });
      this.allSides(list);
    }
    face(c, k, v, { ghost = false, glow = 0, squeeze = 0, dim = 0, blink = false } = {}) {
      const g = this.ctx, s = this.shade(this.colorOf(v), k), gem = this.board.s.rules === 'columns';
      const c0 = c, c1 = c + 1;
      let k0 = Math.max(k, 0), k1 = Math.max(k + 1, 0);
      if (k1 <= k0) return;
      if (squeeze) { const m = (k0 + k1) / 2, h = ((k1 - k0) / 2) * (1 - squeeze); k0 = m - h; k1 = m + h; }
      const round = this.opts.round, size = this.tube ? Math.min(Math.abs(this.radius(k1) - this.radius(k0)), (this.radius((k0 + k1) / 2) * TAU) / this.board.s.cols) : this.sq;
      this.corner = size * (gem ? 0.42 : 0.3);
      if (round) this.rounded(c0, c1, k0, k1, this.corner);
      else this.quad(c0, c1, k0, k1);
      if (ghost) {
        g.fillStyle = s.ghost;
        g.fill();
        g.strokeStyle = this.opts.modern ? s.line : this.palette[9];
        g.lineWidth = this.opts.modern ? 1.6 : 1;
        g.stroke();
        return;
      }
      if (!this.opts.modern) {
        g.fillStyle = blink ? s.blink : s.base;
        g.fill();
        g.strokeStyle = this.palette[9];
        g.lineWidth = 1;
        g.stroke();
        return;
      }
      if (this.opts.gradient) {
        if (gem && !this.tube) {                      // en el pozo, las joyas son esferas
          const lit = this.inverted ? 0.6 : 0.4, [mx, my] = this.point(c0 + 0.4, k0 + (k1 - k0) * lit), [ex, ey] = this.point(c1 - 0.1, k0), [fx, fy] = this.point(c0 + 0.1, k1);
          const f = g.createRadialGradient(mx, my, 0, mx, my, Math.hypot(ex - fx, ey - fy) * 0.75);
          s.steps.forEach((color, n) => f.addColorStop(n / 2, color));
          g.fillStyle = f; g.fill();
        } else this.fade(c0, c1, k0, k1, s);
        g.strokeStyle = this.palette[9]; g.lineWidth = 1.2; g.stroke();
        if (glow) { g.fillStyle = css(mix(s.rgb, [255, 255, 255], 0.38), Math.min(glow, 1)); g.fill(); }
        if (dim) { g.fillStyle = css(rgb(this.palette[8]), dim); g.fill(); }
        return;
      }
      if (round) {
        // Un bloque abombado: contorno, cara iluminada, cara superior y brillo, uno dentro de otro.
        const w = k1 - k0, lit1 = this.tube ? !this.inverted : this.inverted;      // lado que recibe la luz
        const inner = (side, dark, light, corner) => this.rounded(c0 + side, c1 - side, k0 + w * (lit1 ? dark : light), k1 - w * (lit1 ? light : dark), size * corner);
        g.fillStyle = s.lo; g.fill();
        g.strokeStyle = this.palette[9]; g.lineWidth = 1.2; g.stroke();
        inner(0.05, 0.17, 0.05, gem ? 0.4 : 0.26); g.fillStyle = s.hi; g.fill();
        inner(gem ? 0.1 : 0.08, 0.17, 0.17, gem ? 0.36 : 0.22); g.fillStyle = s.base; g.fill();
        if (gem) { inner(0.27, 0.36, 0.24, 0.3); g.fillStyle = s.hi; g.fill(); inner(0.31, 0.36, 0.32, 0.26); g.fillStyle = s.lite; g.fill(); }
        else { inner(0.17, 0.62, 0.24, 0.1); g.fillStyle = s.gloss; g.fill(); }
        if (glow || dim) this.rounded(c0, c1, k0, k1, size * (gem ? 0.42 : 0.3));
        if (glow) { g.fillStyle = css(mix(s.rgb, [255, 255, 255], 0.38), Math.min(glow, 1)); g.fill(); }
        if (dim) { g.fillStyle = css(rgb(this.palette[8]), dim); g.fill(); }
        return;
      }
      const ic = gem ? 0.24 : 0.12, ik = (gem ? 0.27 : 0.16) * (k1 - k0), a = this.point;
      const O = [a.call(this, c0, k0), a.call(this, c1, k0), a.call(this, c1, k1), a.call(this, c0, k1)];
      const I = [a.call(this, c0 + ic, k0 + ik), a.call(this, c1 - ic, k0 + ik), a.call(this, c1 - ic, k1 - ik), a.call(this, c0 + ic, k1 - ik)];
      const face = (color, ...pts) => { g.fillStyle = color; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill(); };
      g.fillStyle = s.dark;
      g.fill();
      // La luz sale del fondo del tubo: la cara que mira hacia él es la clara.
      const inner = this.tube && !this.inverted ? [2, 3, 0, 1] : [0, 1, 2, 3];
      const f = [[O[0], O[1], I[1], I[0]], [O[1], O[2], I[2], I[1]], [O[2], O[3], I[3], I[2]], [O[3], O[0], I[0], I[3]]];
      face(s.hi, ...f[inner[0]]);
      face(s.lo, ...f[inner[2]]);
      if (gem) face(s.lite, ...f[inner[3]]);
      face(gem ? s.lite : s.base, ...I);
      if (gem) face(s.base, I[1], I[2], I[3]);
      g.strokeStyle = this.palette[9];
      g.lineWidth = 1.4;
      this.quad(c0, c1, k0, k1);
      g.stroke();
      if (glow) { g.fillStyle = css(mix(s.rgb, [255, 255, 255], 0.38), Math.min(glow, 1)); g.fill(); }   // más luz, pero siempre en su color
      if (dim) { g.fillStyle = css(rgb(this.palette[8]), dim); g.fill(); }
    }

    // Rellena la casilla ya trazada con un degradado hacia el fondo del tubo (en el pozo, hacia abajo).
    fade(c0, c1, k0, k1, s) {
      const g = this.ctx, fill = f => { s.steps.forEach((color, n) => f.addColorStop(n / 2, color)); g.fillStyle = f; g.fill(); };
      if (!this.tube) {
        const y = [k0, k1].map(k => this.point(c0, k)[1]);
        return fill(g.createLinearGradient(0, Math.min(...y), 0, Math.max(...y)));
      }
      const out = Math.max(this.radius(k0), this.radius(k1)), into = Math.min(this.radius(k0), this.radius(k1));
      if (this.opts.round && this.shape.f === one) return fill(g.createRadialGradient(...this.center(out), out * (1 - this.lift), ...this.center(into), into * (1 - this.lift)));
      if (this.opts.round && this.board.s.grid.length <= 500) {      // en rejillas enormes no se nota y costaría demasiado
        // Pared ondulada: franjas que siguen su forma, recortadas al contorno de la casilla.
        const n = clamp(Math.round((out - into) / 3), 3, 7);
        g.save();
        g.clip();
        for (let i = 0; i < n; i++) {
          this.band(c0, c1, out - ((out - into) * i) / n, into, 0);
          g.fillStyle = s.fade[Math.floor(((i + 0.5) / n) * 7)];
          g.fill();
        }
        g.restore();
        this.rounded(c0, c1, k0, k1, this.corner);
        return;
      }
      // Pared plana, o casi: perpendicular a ella.
      const o = this.radius(k0) > this.radius(k1) ? [k0, k1] : [k1, k0], a = this.point(c0, o[0]), b = this.point(c1, o[0]), e = this.point(c0, o[1]);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (a[1] - b[1]) / len, ny = (b[0] - a[0]) / len, d = (e[0] - a[0]) * nx + (e[1] - a[1]) * ny;
      fill(g.createLinearGradient(a[0], a[1], a[0] + nx * d, a[1] + ny * d));
    }

    // Casillas de una pieza, con x e y fraccionarios.
    pieceCells(m, x, y, style) {
      const { cols } = this.board.s, g = this.ctx;
      const deepFirst = this.solid && this.tube && !this.inverted;      // con volumen, lo cercano tapa lo lejano
      for (let n = 0; n < 16; n++) {
        const q = deepFirst ? 15 - n : n, k = y + (q >> 2);
        if (!m[q] || k <= -1) continue;
        let c = (((x + (q & 3)) % cols) + cols) % cols;
        this.cell(c, k, m[q], style);
        if (!this.tube && c > cols - 1) this.cell(c - cols, k, m[q], style);      // sale por un lado y entra por el otro
      }
      g.globalAlpha = 1;
    }

    /* ---------- Eventos del motor ---------- */
    handle(e) { this.board.as(e.p ?? 0, () => this.react(e)); }
    react(e) {
      const s = this.board.s, fx = this.opts.effects;
      switch (e.type) {
        case 'spawn': if ((e.p ?? 0) === (this.hand ?? 0)) this.x = null; else this.other = null; break;
        case 'move': if (e.dx) this.dir = e.dx; break;
        case 'lock': e.cells.forEach(k => this.flash.set(k, this.time)); break;
        case 'drop':
          if (fx && e.to - e.from > 1) this.trail = { m: s.cur.m.slice(), x: s.cur.x, from: e.from, to: e.to, at: this.time };
          break;
        case 'clear': {
          const start = ((e.p ?? 0) === (this.hand ?? 0) ? this.x : null) ?? s.cur.x;
          this.clear = { cells: new Map(e.cells.map(k => [k, s.grid[k]])), at: this.time, start, n: e.n };
          this.popups.push({ text: `+${e.points}`, sub: e.chain > 1 ? `x${e.chain}` : '', at: this.time, size: 34 + Math.min(e.n, 4) * 7 });
          this.pulse = 1;
          break;
        }
        case 'remove':
          if (fx) {
            const step = Math.ceil(e.cells.length / 60);
            e.cells.forEach((k, i) => { if (i % step === 0) this.burst(k); });
            const row = Math.floor(e.cells[0] / s.cols);
            this.waves.push({ at: this.time, k: row });
          }
          this.shift = { d: e.fall, at: this.time, ms: 240 };
          this.clear = null;
          this.flash.clear();
          break;
        case 'garbage': this.shift = { d: s.grid.map(() => -1), at: this.time, ms: 150 }; this.flash.clear(); break;
        case 'level': this.popups = this.popups.filter(p => !p.level); this.popups.push({ level: e.level, at: this.time + 350, size: 46 }); break;
        case 'over': this.overAt = this.time; break;
      }
    }

    burst(k) {
      const { cols } = this.board.s, i = Math.floor(k / cols), [x, y] = this.point((k % cols) + 0.5, i + 0.5);
      const v = this.clear?.cells.get(k) ?? 1, color = this.shade(this.colorOf(v), i).hi;
      const mid = this.tube && this.center(this.radius(i)), out = this.tube ? Math.atan2(y - mid[1], x - mid[0]) : -Math.PI / 2;
      for (let n = 0; n < 3; n++) {
        const a = out + (Math.random() - 0.5) * (this.tube ? 1.6 : TAU), sp = 90 + Math.random() * 330;
        this.sparks.push({ k, v, d: this.tube ? 1 - this.radius(i + 0.5) / 397 : 0, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.4, age: 0, size: 3 + Math.random() * 6, color });
      }
    }

    /* ---------- Fotograma ---------- */
    // En cooperativo, `hand` es el jugador que mira: su pieza es `cur` y la del otro, `mate`.
    draw(dt, hidden) { this.board?.as(this.hand ?? 0, () => this.paint(dt, hidden)); }
    paint(dt, hidden) {
      const b = this.board, g = this.ctx, w = this.canvas.width;
      if (!b) return;
      const s = b.s, { rows, cols, grid, cur } = s;
      // Online, una orden del rival puede deshacer lo que ya se estaba enseñando.
      if (this.clear && !s.clearing) this.clear = null;
      if (this.overAt && s.state !== 'stopped') this.overAt = 0;
      if (s.state !== 'paused') this.time += dt;      // en pausa también se detienen los efectos
      const t = this.time, sec = dt / 1000, { modern, effects, smooth, tilt } = this.opts, fresh = this.x === null;
      g.setTransform(w / SIZE, 0, 0, w / SIZE, 0, 0);
      g.clearRect(0, 0, SIZE, SIZE);

      this.chase(sec);
      const q = s.mate?.cur;
      const box = T.bounds(cur.m), half = (box.l + box.r) / 2, live = s.state === 'started';
      const intro = effects ? easeOut(clamp(t / 700, 0, 1)) : 1;
      this.shape = SHAPES[this.opts.shape] ?? SHAPES.round;
      // Las curvas se mueven despacio; sin efectos se quedan quietas.
      const flow = effects ? t : 0;
      this.flow = this.shape.morph || this.shape.wind ? (flow / FLOW) % 1 : 0;
      this.sway = [Math.cos(flow / 5200) * 115, Math.sin(flow / 3900 - 0.7) * 90];
      this.turnTo(half, fresh, sec);
      this.spin = this.tube ? (1 - intro) * -0.9 + this.turn : 0;

      // El tubo se inclina hacia la pieza.
      const angle = ((this.x + half) / cols) * TAU - Math.PI / 2 + this.spin;
      const to = this.tube && tilt && live ? [-Math.cos(angle) * 13, -Math.sin(angle) * 13] : [0, 0];
      this.lean = this.lean.map((v, i) => (Math.abs(to[i] - v) < 0.12 ? to[i] : v + (to[i] - v) * (1 - Math.exp(-sec * 3.5))));
      this.pulse *= Math.exp(-sec * 3);

      const still = [w, this.stamp, intro, this.lean, this.spin, this.shape.bend ? this.sway : 0, this.flow, this.opts.shape, this.opts.turn, this.eye, this.solid].join();
      this.layer('well', intro < 1 ? null : still, () => this.drawWell(intro));
      if (this.tube) this.drawCore();
      if (hidden) { this.keepCopy(); return; }

      g.save();
      if (!this.tube) { g.beginPath(); g.rect(this.left, this.inverted ? this.top - rows * this.sq : this.top, cols * this.sq, rows * this.sq); g.clip(); }

      // Casillas fijas
      const sh = this.shift && t - this.shift.at < this.shift.ms && smooth ? this.shift : null;
      const back = sh ? 1 - easeOut((t - sh.at) / sh.ms) : 0;
      const dead = this.overAt ? (t - this.overAt) / 700 : 0;
      for (const [k, at] of this.flash) if (t - at >= 220) this.flash.delete(k);
      const calm = !sh && !this.clear && (!this.flash.size || !modern) && (!dead || dead > 1.1) && !grid.includes(T.MAGIC);
      const falling = cur.y > -5 && !this.clear && !s.anim.on && s.state !== 'stopped', key = calm ? `${still} ${dead > 0} ${grid}` : null;
      const ghosts = () => {
        if (falling && this.opts.ghost && live) this.pieceCells(cur.m, cur.x, b.landing(), { ghost: true });
        if (q && !s.anim.on && s.state !== 'stopped' && this.opts.ghost && live) b.as(1 - (this.hand ?? 0), () => this.pieceCells(q.m, q.x, b.landing(), { ghost: true }));
      };
      if (this.solid && this.tube) ghosts();           // con volumen, los bloques cercanos tapan el hueco
      if (this.solid && !this.tube) {
        this.layer('sides', key, () => this.allSides([...grid.keys()].filter(k => grid[k] && !this.clear?.cells.has(k)).map(k => [k % cols, Math.floor(k / cols) - (sh ? sh.d[k] * back : 0), grid[k]])));
        if (falling) this.pieceSides(cur.m, this.x, this.y);
        if (q && !s.anim.on && s.state !== 'stopped') this.pieceSides(q.m, this.other.x, this.other.y);
      }
      const deepFirst = this.solid && this.tube && !this.inverted;
      this.layer('cells', key, () => { for (let n = 0; n < grid.length; n++) {
        const k = deepFirst ? grid.length - 1 - n : n, v = grid[k];
        if (!v) continue;
        const i = Math.floor(k / cols), j = k % cols, o = {};
        const at = this.flash.get(k);
        if (at !== undefined && modern) { const f = 1 - (t - at) / 220; if (f > 0) o.glow = f * 0.6; else this.flash.delete(k); }
        if (this.clear?.cells.has(k)) {
          const e = t - this.clear.at;
          if (modern && effects) {
            // Un barrido de luz recorre el anillo desde donde cayó la pieza y luego lo cierra.
            let far = Math.abs(j - this.clear.start);
            if (!T.hasWalls(s.mode)) far = Math.min(far, cols - far);
            const p = clamp((e - far * (260 / cols)) / 150, 0, 1);
            o.glow = p;
            o.squeeze = easeOut(clamp((e - 430) / 250, 0, 1)) * 0.94;
          } else if (Math.floor(e / 170) % 2 === 0) { o.blink = true; o.dim = 0.45; }
        }
        if (dead) o.dim = clamp(dead * 1.6 - (1 - i / rows) * 0.6, 0, 0.62);
        this.cell(j, i - (sh ? sh.d[k] * back : 0), v, o);
      } });

      // Pieza, su hueco de destino y la estela de la caída
      if (this.trail) {
        const tr = this.trail, f = 1 - (t - tr.at) / 190, bb = T.bounds(tr.m);
        if (f <= 0) this.trail = null;
        else for (let j = bb.l; j <= bb.r; j++) {
          const c = (tr.x + j + cols) % cols;
          this.quad(c, c + 1, Math.max(0, tr.from + bb.u), tr.to + bb.u);
          g.fillStyle = css(this.shade(this.colorOf(tr.m.find(v => v)), 0).rgb, f * 0.4);
          g.fill();
        }
      }
      if (!this.solid || !this.tube) ghosts();
      if (falling) {
        this.pieceCells(cur.m, this.x, this.y, {});
      }
      if (q && !s.anim.on && s.state !== 'stopped') {
        const me = this.hand ?? 0;
        this.pieceCells(q.m, this.other.x, this.other.y, {});
        this.badge(cur, this.x, this.y, me);
        this.badge(q, this.other.x, this.other.y, 1 - me);
      }
      g.restore();
      if (cur.y > -5 && !s.anim.on && live) {
        this.drawShadow(box, cur, this.x);
        if (q) this.drawShadow(T.bounds(q.m), q, this.other.x);
      }
      this.keepCopy();
      this.drawEffects(sec);
    }

    // Posición visual de las piezas: persiguen a las reales sin perder precisión.
    chase(sec) {
      const s = this.board.s, { cols, cur } = s, { smooth } = this.opts;
      const pull = smooth ? 1 - Math.exp(-sec * 38) : 1;
      if (this.x === null) { this.x = cur.x; this.y = cur.y - (smooth ? 0.6 : 0); }
      let dx = cur.x - this.x;
      if (!T.hasWalls(s.mode)) dx = ((dx + cols * 1.5) % cols) - cols / 2;
      this.x += dx * pull;
      this.y += (cur.y - this.y) * pull;
      if (!T.hasWalls(s.mode)) this.x = (this.x + cols) % cols;

      const q = s.mate?.cur;
      if (q) {
        const o = (this.other ??= { x: q.x, y: q.y - (smooth ? 0.6 : 0) });
        let d = q.x - o.x;
        if (!T.hasWalls(s.mode)) d = ((d + cols * 1.5) % cols) - cols / 2;
        o.x += d * pull;
        o.y += (q.y - o.y) * pull;
        if (!T.hasWalls(s.mode)) o.x = (o.x + cols) % cols;
      }
    }

    // En cooperativo, cada pieza lleva el número de su jugador.
    badge(p, x, y, who) {
      const g = this.ctx, { cols, rows } = this.board.s, spots = p.m.flatMap((v, k) => (v && y + (k >> 2) > -0.5 ? [k] : []));
      if (!spots.length) return;
      const box = T.bounds(p.m), mid = [(box.l + box.r) / 2, (box.u + box.d) / 2], far = k => Math.hypot((k & 3) - mid[0], (k >> 2) - mid[1]);
      const k = spots.reduce((a, b) => (far(b) < far(a) - 0.01 ? b : a)), c = (((x + (k & 3)) % cols) + cols) % cols, i = clamp(y + (k >> 2) + 0.5, 0, rows);
      this.lift = this.solid && this.tube ? LIFT : 0;
      const [px, py] = this.point(c + 0.5, i), size = this.tube ? clamp(this.radius(i) * 0.07, 6, 15) : this.sq * 0.34;
      this.lift = 0;
      g.beginPath(); g.arc(px, py, size, 0, TAU);
      g.fillStyle = who ? '#0a1c2e' : '#fff'; g.fill();
      g.strokeStyle = who ? '#fff' : '#0a1c2e'; g.lineWidth = size * 0.16; g.stroke();
      g.fillStyle = who ? '#fff' : '#0a1c2e';
      g.font = `800 ${size * 1.45}px Saira, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(who + 1, px, py + size * 0.1);
      g.textBaseline = 'alphabetic';
    }

    // Escenario giratorio: el tubo gira lo necesario para que la pieza quede arriba.
    turnTo(half, fresh, sec) {
      const { cols } = this.board.s, { turn, smooth } = this.opts, was = this.turn ?? 0;
      if (!turn || !this.tube) { this.turn = 0; this.off = null; this.lag = 0; return; }
      if (fresh || this.off === null || !smooth) this.off = half;
      else this.off += (half - this.off) * (1 - Math.exp(-sec * 20));
      // En el tubo retorcido la pieza va girando al caer, y el escenario lo compensa.
      const deep = this.radius(clamp(this.y + 1, 0, this.board.s.rows));
      const goal = (-(this.x + this.off) / cols) * TAU - this.twisted(deep);
      // Una pieza nueva sale en otra columna: el tubo va hasta ella en vez de saltar.
      if (fresh && smooth) this.lag = ((((was - goal + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      else this.lag *= smooth ? Math.exp(-sec * 13) : 0;
      this.turn = goal + this.lag;
    }

    drawWell(intro) {
      const g = this.ctx, { rows, cols, mode } = this.board.s, { modern } = this.opts, d = this.degradation;
      const empty = rgb(this.palette[0]), line = rgb(this.palette[9]);
      const rowOf = i => (mode === 1 ? rows - i : mode === 3 || mode === 5 ? rows - i - 1 : i);
      if (this.tube) {
        if (modern) {                                 // aro exterior
          const edge = this.inverted ? rows : 0;
          g.beginPath(); this.ring(edge, 15); g.closePath();
          g.fillStyle = css(mix(empty, [255, 255, 255], 0.2)); g.fill();
          g.beginPath(); this.ring(edge, 11); g.closePath();
          g.fillStyle = css(mix(empty, [0, 0, 0], 0.35)); g.fill();
        }
        const order = this.inverted ? [...Array(rows).keys()].reverse() : [...Array(rows).keys()];
        const seen = Math.ceil(rows * intro);
        order.forEach((i, n) => {
          if (n >= seen && intro < 1) return;
          const c = degrade(empty, ...d.empty, rowOf(i));
          const depth = n / rows;
          g.beginPath(); this.ring(this.inverted ? i + 1 : i); g.closePath();
          g.fillStyle = css(modern ? mix(c, [0, 0, 0], 0.76 * depth) : c);
          g.fill();
          g.strokeStyle = css(degrade(line, ...d.grid, rowOf(i)));
          g.lineWidth = modern ? 1.2 : 1;
          g.stroke();
        });
        if (modern && this.shape.core && rows * cols <= 500) {      // baldosas alternas
          g.fillStyle = css(scaleValue(empty, 1.5), 0.3);
          for (let i = 0; i < rows; i++) for (let j = i % 2; j < cols; j += 2) { this.quad(j, j + 1, i, i + 1); g.fill(); }
        }
        g.strokeStyle = css(line, this.opts.round ? 0.7 : 1);
        g.lineWidth = modern ? (this.opts.round ? 1.3 : 1.8) : 2;
        g.beginPath();
        const cuts = this.shape.twist || this.shape.bend ? rows : 1;
        for (let j = 0; j < cols; j++) for (let i = 0; i <= cuts; i++) { const p = this.point(j, (rows * i) / cuts); i ? g.lineTo(...p) : g.moveTo(...p); }
        g.stroke();
      } else {
        const W = cols * this.sq, H = rows * this.sq, y0 = this.inverted ? this.top - H : this.top;
        if (this.solid) {                             // suelo y paredes del pozo, y la rejilla en el fondo
          const [vx, vy] = this.vanish(), back = (x, y) => [vx + (x - vx) * BACK, vy + (y - vy) * BACK], x1 = this.left + W, y1 = y0 + H, floor = this.inverted ? y0 : y1;
          const plane = (tone, a, b) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...back(...b)); g.lineTo(...back(...a)); g.closePath(); g.fillStyle = css(mix(empty, [0, 0, 0], tone)); g.fill(); };
          if (T.hasWalls(mode)) { plane(0.35, [this.left, y0], [this.left, y1]); plane(0.35, [x1, y0], [x1, y1]); }
          plane(0.15, [this.left, floor], [x1, floor]);
          g.save();
          g.translate(vx * (1 - BACK), vy * (1 - BACK));
          g.scale(BACK, BACK);
        }
        for (let i = 0; i < rows; i++) {
          const c = degrade(empty, ...d.empty, rowOf(i));
          g.fillStyle = css(modern ? mix(c, [0, 0, 0], 0.4 * (1 - i / rows)) : c);
          const y = this.inverted ? this.top - (i + 1) * this.sq : this.top + i * this.sq;
          g.fillRect(this.left, y, W, this.sq);
        }
        g.strokeStyle = css(line);
        g.lineWidth = 1.2;
        g.beginPath();
        for (let i = 0; i <= rows; i++) { g.moveTo(this.left, y0 + i * this.sq); g.lineTo(this.left + W, y0 + i * this.sq); }
        for (let j = 0; j <= cols; j++) { g.moveTo(this.left + j * this.sq, y0); g.lineTo(this.left + j * this.sq, y0 + H); }
        g.stroke();
        if (this.solid) g.restore();
        const wall = css(mix(empty, [255, 255, 255], modern ? 0.3 : 0)), floorY = this.inverted ? y0 - 9 : y0 + H + 1;
        g.fillStyle = wall;
        if (modern) g.fillRect(this.left - 8, floorY, W + 16, 8);
        if (T.hasWalls(mode)) {
          if (modern) { g.fillRect(this.left - 8, y0, 7, H); g.fillRect(this.left + W + 1, y0, 7, H); }
        } else if (modern) {                          // sin paredes: bordes abiertos por los que se cruza
          g.fillStyle = css(rgb(this.palette[13]), 0.75);
          for (let i = 0; i < rows; i++) for (const x of [this.left - 6, this.left + W + 3]) g.fillRect(x, y0 + (i + 0.3) * this.sq, 3, this.sq * 0.4);
        }
      }
    }

    // El fondo: el tubo sigue, cada vez más oscuro, hasta perderse de vista.
    drawCore() {
      const g = this.ctx, R = this.radius(this.inverted ? 0 : this.board.s.rows), [x, y] = this.center(R);
      const hole = r => { g.beginPath(); this.loop(R, r - R); g.closePath(); };
      hole(R);
      if (!this.opts.modern) { g.fillStyle = this.palette[8]; g.fill(); g.strokeStyle = this.palette[9]; g.stroke(); return; }
      const wall = rgb(this.palette[0]), rim = mix(wall, [255, 255, 255], 0.2), hot = mix(wall, [255, 255, 255], 0.55);
      const f = g.createRadialGradient(x, y, 0, x, y, R);
      f.addColorStop(0.2, '#000');
      f.addColorStop(1, css(mix(wall, [0, 0, 0], 0.78)));
      g.fillStyle = f;
      g.fill();
      if (this.shape.core) this.drawCopy(x, y, R);
      else {
      const drift = this.opts.effects ? (this.time / 2600) % 1 : 0, way = this.inverted ? 1 - drift : drift;
      for (let n = 0; n < 4; n++) {                   // anillos que se alejan (o se acercan, en los invertidos)
        const d = (n + way) / 4;
        hole(R * (1 - d) ** 1.6);
        g.strokeStyle = css(wall, 0.75 * (1 - d) * Math.min(1, d * 5));
        g.lineWidth = 1.8 * (1 - d) + 0.3;
        g.stroke();
      }
      }
      hole(R);
      g.strokeStyle = css(mix(rim, hot, Math.min(1, this.pulse)));
      g.lineWidth = 1.6 + this.pulse * 2;
      g.stroke();
      if (this.pulse > 0.02 && this.opts.effects) {   // al hacer líneas sale un destello del fondo
        const W = 60 + this.pulse * 260, h = g.createRadialGradient(x, y, 0, x, y, W);
        h.addColorStop(0, css(hot, this.pulse * 0.6));
        h.addColorStop(1, css(hot, 0));
        g.fillStyle = h;
        g.beginPath(); g.arc(x, y, W, 0, TAU); g.fill();
      }
    }

    // La copia del tubo que se ve en el fondo: el fotograma anterior en pequeño, que a su vez lleva dentro otra copia.
    drawCopy(x, y, R) {
      if (!this.copy) return;
      const g = this.ctx, k = R / 397;
      g.save();
      g.clip();
      g.translate(x, y);
      g.rotate(this.shape.twist);
      g.scale(k, k);
      g.drawImage(this.copy, -C, -C, SIZE, SIZE);
      g.restore();
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fill();
    }
    keepCopy() {
      if (!this.shape.core || !this.opts.modern) { this.copy = null; return; }
      const n = Math.ceil(this.canvas.width * 0.32);
      this.copy ??= document.createElement('canvas');
      if (this.copy.width !== n) this.copy.width = this.copy.height = n;
      const c = this.copy.getContext('2d');
      c.clearRect(0, 0, n, n);
      c.drawImage(this.canvas, 0, 0, n, n);
    }

    // Marca de las columnas que ocupa la pieza, en su color: en el fondo, fuera o bajo el pozo, según el modo.
    drawShadow(box, cur, x0) {
      const g = this.ctx, { rows, cols, rules } = this.board.s, { round } = this.opts;
      // En Columns, el color de la joya que cae primero.
      const s = this.shade(this.colorOf(rules === 'columns' ? cur.m[box.d * 4 + box.l] : cur.m.find(v => v)), 0);
      const paint = () => { g.fillStyle = s.base; g.fill(); };      // lisa y fina, para no confundirla con un bloque
      const hole = this.tube && this.radius(rows);
      for (let j = box.l; j <= box.r; j++) {
        const c = (((x0 + j) % cols) + cols) % cols;
        if (this.tube) {
          const [r0, r1] = this.inverted ? [407, 413] : [hole - 8.5, hole - 4.5];
          this.band(c + 0.12, c + 0.88, r0, r1, round ? 3 : 0);
          paint();
        } else {
          const y = this.inverted ? this.top - rows * this.sq - 14 - this.sq / 3 : this.top + rows * this.sq + 14, x = this.left + c * this.sq, h = this.sq / 3;
          const bar = (a, w) => { if (w <= 0) return; g.beginPath(); g.roundRect(a, y, w, h, round ? Math.min(h, w) / 2 : 0); paint(); };
          bar(x + 2, Math.min(this.sq, this.left + cols * this.sq - x) - 4);
          if (c > cols - 1) bar(this.left + 2, (c - cols + 1) * this.sq - 4);
        }
      }
    }

    drawEffects(sec) {
      const g = this.ctx, t = this.time;
      this.waves = this.waves.filter(w => {
        const f = (t - w.at) / 420;
        if (f >= 1) return false;
        if (this.tube) {
          // En 3D la onda avanza por la pared hacia la boca; si creciera sin acercarse, parecería atravesar el tubo.
          const r = this.radius(w.k), wide = easeOut(f) * 150;
          g.beginPath(); if (this.eye) this.loop(Math.min(397, r + wide)); else this.ring(w.k, wide); g.closePath();
          g.strokeStyle = `rgba(255,245,225,${(1 - f) * 0.7})`;
          g.lineWidth = 9 * (1 - f) + 1;
          g.stroke();
        }
        return true;
      });
      this.sparks = this.sparks.filter(p => {
        if ((p.age += sec) > p.life) return false;
        p.x += p.vx * sec; p.y += p.vy * sec;
        if (!this.tube) p.vy += 700 * sec;
        g.globalAlpha = 1 - p.age / p.life;
        g.fillStyle = p.color;
        const z = p.size * (1 + (this.tube ? p.age * 1.5 : 0));
        g.fillRect(p.x + this.eye * p.d - z / 2, p.y - z / 2, z, z);
        return true;
      });
      g.globalAlpha = 1;
      this.popups = this.popups.filter(p => {
        const f = (t - p.at) / 1100;
        if (f >= 1) return false;
        if (f < 0) return true;
        const y = C - 90 - easeOut(f) * 60;
        g.globalAlpha = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
        g.textAlign = 'center';
        g.font = `800 ${p.size * (0.7 + 0.3 * easeOut(clamp(f * 5, 0, 1)))}px Saira, sans-serif`;
        g.lineWidth = 8; g.lineJoin = 'round';
        g.strokeStyle = css(rgb(this.palette[11]), 0.85);
        g.fillStyle = this.palette[10];
        const text = p.note ?? (p.level ? `${T.t('level')} ${p.level}` : `${p.text} ${p.sub}`.trim());
        const yy = p.level ? y + 190 : y;
        g.strokeText(text, C, yy); g.fillText(text, C, yy);
        return true;
      });
      g.globalAlpha = 1;
    }
  }

  /* ---------- Siguiente pieza y mapa ---------- */
  // Clave de lo que hay dibujado en un lienzo pequeño: si no ha cambiado, no hace falta repetirlo.
  const same = (canvas, key) => { if (canvas.drawn === key) return true; canvas.drawn = key; return false; };
  function drawNext(canvas, view, hidden, who = 0) {
    const g = canvas.getContext('2d'), b = view.board, m = (who && b.s.mate ? b.s.mate : b.s).next.m, box = T.bounds(m), n = canvas.width / 4.4;
    if (same(canvas, [view.stamp, hidden, b.s.rules, m, view.colorOf(T.MAGIC)].join())) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (hidden) return;
    const ox = (canvas.width - (box.r - box.l + 1) * n) / 2, oy = (canvas.height - (box.d - box.u + 1) * n) / 2;
    for (let q = 0; q < 16; q++) if (m[q]) {
      const x = ox + ((q & 3) - box.l) * n, y = oy + ((q >> 2) - box.u) * n, s = view.shade(view.colorOf(m[q]), 0);
      if (view.opts.gradient) {
        const gem = b.s.rules === 'columns', f = gem ? g.createRadialGradient(x + n * 0.36, y + n * 0.32, 0, x + n * 0.36, y + n * 0.32, n * 0.8) : g.createLinearGradient(x, y, x, y + n);
        s.steps.forEach((c, i) => f.addColorStop(i / 2, c));
        g.beginPath(); g.roundRect(x + 1, y + 1, n - 2, n - 2, view.opts.round ? n * (gem ? 0.42 : 0.26) : 0);
        g.fillStyle = f; g.fill(); g.strokeStyle = view.palette[9]; g.lineWidth = 1.5; g.stroke();
        continue;
      }
      if (view.opts.round && view.opts.modern) {
        const pill = (a, b, w, h, r, c) => { g.beginPath(); g.roundRect(x + a * n, y + b * n, w * n, h * n, r * n); g.fillStyle = c; g.fill(); }, gem = b.s.rules === 'columns' ? 0.42 : 0.26;
        pill(0.02, 0.02, 0.96, 0.96, gem, s.lo); pill(0.05, 0.05, 0.9, 0.8, gem, s.hi); pill(0.08, 0.17, 0.84, 0.66, gem * 0.85, s.base);
        continue;
      }
      g.fillStyle = s.base; g.fillRect(x, y, n, n);
      if (view.opts.modern) { g.fillStyle = s.hi; g.fillRect(x, y, n, n * 0.16); g.fillStyle = s.lo; g.fillRect(x, y + n * 0.84, n, n * 0.16); }
      g.strokeStyle = view.palette[9]; g.lineWidth = 1.5; g.strokeRect(x, y, n, n);
    }
  }
  // El mapa sigue el estilo de los bloques: redondeado o no, plano, con relieve o con gradiente.
  function drawMap(canvas, view, hidden, size = 260) {
    const { rows, cols, grid, cur, mate, state, anim } = view.board.s, { round, modern, gradient } = view.opts;
    if (same(canvas, [view.stamp, hidden, rows, cols, view.colorOf(T.MAGIC), state === 'stopped', anim.on, ...[cur, mate?.cur].map(p => p && [p.x, p.y, p.m]), grid].join())) return;
    const z = Math.max(4, Math.floor(size / Math.max(rows, cols))), edge = Math.round((7 * size) / 260), W = cols * z + edge * 2, H = rows * z + edge * 2;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const g = canvas.getContext('2d'), box = (x, y, w, h, q) => { g.beginPath(); g.roundRect(x, y, w, h, round ? q : 0); };
    g.clearRect(0, 0, W, H);
    box(1.5, 1.5, W - 3, H - 3, 9);
    g.fillStyle = view.palette[9]; g.fill();
    g.strokeStyle = css(mix(rgb(view.palette[0]), rgb(view.palette[10]), 0.4)); g.lineWidth = 3; g.stroke();
    const put = (i, j, v) => {
      const x = edge + j * z + 0.5, y = edge + i * z + 0.5, w = z - 1;
      box(x, y, w, w, z * 0.3);
      if (!v) { g.fillStyle = view.palette[0]; g.fill(); return; }
      const s = view.shade(view.colorOf(v), 0);
      if (gradient) { const f = g.createLinearGradient(x, y, x, y + w); s.steps.forEach((c, n) => f.addColorStop(n / 2, c)); g.fillStyle = f; } else g.fillStyle = s.base;
      g.fill();
      if (modern && !gradient && z >= 7) { box(x + w * 0.15, y + w * 0.12, w * 0.7, w * 0.22, z * 0.1); g.fillStyle = s.hi; g.fill(); }
    };
    for (let k = 0; k < grid.length; k++) put(Math.floor(k / cols), k % cols, hidden ? 0 : grid[k]);
    if (!hidden && state !== 'stopped' && !anim.on) for (const p of mate ? [cur, mate.cur] : [cur]) p.m.forEach((v, q) => {
      const i = p.y + (q >> 2);
      if (v && i >= 0) put(i, (p.x + (q & 3) + cols) % cols, v);
    });
  }

  Object.assign(T, { SHAPES, FLOW, colors: { rgb, mix, degrade }, View, PRESETS, drawNext, drawMap, CANVAS: SIZE });
})();
