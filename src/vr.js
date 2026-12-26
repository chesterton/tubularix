/* Realidad virtual con WebXR y WebGL 2: la misma partida, con el tablero construido en 3D delante del jugador.
   Usa el estado del motor y el de cada View (posición visual, destellos, colores); no cambia ninguna regla.
   Para no marear, aquí no hay temblor, ni tubo inclinado, ni escenario giratorio, y las curvas están quietas.
   Medidas en metros. El jugador mira hacia -z y la boca del tubo queda a MOUTH de sus ojos. */
(() => {
  const T = Tubularix, TAU = Math.PI * 2, { rgb, mix, degrade } = T.colors;
  const MOUTH = 0.95, RADIUS = 0.62, DEEP = 0.2, HIGH = 0.055, FLOATS = 12, FINE = 2;      // FINE: píxeles de los rótulos por cada uno de sus medidas
  const GLOW = [0.35, 0.6, 0.8, 0.6, 0.35, 0.15], BAND = 0.006;      // aro del fondo
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => 1 - (1 - t) ** 3;

  /* ---------- Matrices, por columnas ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const place = (x, y, z, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]); };

  const VERT = `#version 300 es
    layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 col; layout(location=3) in vec2 cell;
    uniform mat4 model, view, proj; out vec4 c; out vec2 g; out vec3 p, n;
    void main() { vec4 q = view * model * vec4(pos, 1.); p = q.xyz; n = mat3(view) * mat3(model) * nor; c = col; g = cell; gl_Position = proj * q; }`;
  // mode 0: pared con rejilla; 1: bloque con luz; 2: color liso; 3: panel con textura.
  const FRAG = `#version 300 es
    precision highp float; in vec4 c; in vec2 g; in vec3 p, n; uniform int mode; uniform vec4 line; uniform sampler2D tex; out vec4 o;
    void main() {
      if (mode == 3) { o = texture(tex, g); return; }
      o = c;
      if (mode == 0) { vec2 w = fwidth(g), d = abs(fract(g - .5) - .5), a = 1. - smoothstep(w * .5, w * 1.5, d - .006); o.rgb = mix(o.rgb, line.rgb, line.a * max(a.x, a.y) * clamp(1.4 - 2.5 * max(w.x, w.y), 0., 1.)); }
      if (mode == 1) { vec3 l = normalize(-p + vec3(0., .5, 0.)), m = normalize(n); float k = max(dot(m, l), 0.), s = pow(max(dot(reflect(-l, m), normalize(-p)), 0.), 24.); o.rgb = o.rgb * (.62 + .5 * k) + s * .16 * (1. - smoothstep(1.2, 2.6, length(p))); }        // el brillo se apaga al fondo, donde no cabe en un píxel
    }`;

  // Reducir una imagen grande a la del visor: cuatro lecturas repartidas por cada píxel.
  const COVER = `#version 300 es
    out vec2 g; void main() { g = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(g * 2. - 1., 0., 1.); }`;
  const SHRINK = `#version 300 es
    precision highp float; in vec2 g; uniform sampler2D tex; out vec4 o;
    void main() { vec2 x = dFdx(g) * .25, y = dFdy(g) * .25; o = vec4((texture(tex, g + x + y) + texture(tex, g + x - y) + texture(tex, g - x + y) + texture(tex, g - x - y)).rgb * .25, 1.); }`;
  const FULL = 2160, SLOW = 1.3;      // píxeles de ancho que se buscan por ojo; cuánto se puede alargar un fotograma antes de renunciar

  /* Hay navegadores de visor que no dejan pedir más píxeles (en las Pico 4, siempre 1440 x 1584). Con la nitidez máxima se dibuja
     aparte, más grande, y se reduce al tamaño del visor: no da más resolución, pero sí bordes más limpios. */
  class Big {
    constructor(gl, w, h) {
      this.gl = gl; this.w = w; this.h = h;
      this.many = gl.createFramebuffer(); this.one = gl.createFramebuffer(); this.tex = gl.createTexture(); this.color = gl.createRenderbuffer(); this.depth = gl.createRenderbuffer();
      const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), store = (buffer, format, point) => { gl.bindRenderbuffer(gl.RENDERBUFFER, buffer); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, buffer); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
      store(this.color, gl.RGBA8, gl.COLOR_ATTACHMENT0); store(this.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
      this.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.one);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
      this.ok &&= gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      this.program = build(gl, COVER, SHRINK); this.vao = gl.createVertexArray();
    }
    // Pasa lo dibujado al rectángulo `v` del visor.
    shrink(target, v) {
      const { gl, w, h } = this;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.one);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(v.x, v.y, v.width, v.height);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.program); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    }
    drop() { const { gl } = this; for (const f of [this.many, this.one]) gl.deleteFramebuffer(f); for (const b of [this.color, this.depth]) gl.deleteRenderbuffer(b); gl.deleteTexture(this.tex); gl.deleteProgram(this.program); gl.deleteVertexArray(this.vao); }
  }

  function build(gl, vert, frag) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, text); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    return p;
  }

  class Mesh {
    constructor(gl) {
      this.gl = gl; this.key = null; this.v = new Float32Array(FLOATS * 4 * 256); this.n = 0;
      this.vao = gl.createVertexArray(); this.buffer = gl.createBuffer(); this.index = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      [[3, 0], [3, 3], [4, 6], [2, 10]].forEach(([size, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, at * 4); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index);
      gl.bindVertexArray(null);
      this.room = 0;
    }
    clear() { this.n = 0; return this; }
    // Cuatro puntos seguidos, un color (0-255) y, si hace falta, las coordenadas de rejilla o textura de cada uno.
    quad(a, b, c, d, color, alpha = 1, cells = null) {
      const at = this.n * FLOATS;
      if (at + FLOATS * 4 > this.v.length) { const v = new Float32Array(this.v.length * 2); v.set(this.v); this.v = v; }
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      // La geometría se ve siempre desde la boca y desde dentro: la normal mira al jugador.
      if (nx * a[0] + ny * a[1] + nz * a[2] > 0) { nx = -nx; ny = -ny; nz = -nz; }
      [a, b, c, d].forEach((p, i) => this.v.set([p[0], p[1], p[2], nx, ny, nz, color[0] / 255, color[1] / 255, color[2] / 255, alpha, cells ? cells[i][0] : 0, cells ? cells[i][1] : 0], at + i * FLOATS));
      this.n += 4;
    }
    send() {
      const { gl } = this, quads = this.n / 4;
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.v.subarray(0, this.n * FLOATS), gl.DYNAMIC_DRAW);
      if (quads > this.room) {
        this.room = Math.ceil(quads * 1.5);
        const list = new Uint32Array(this.room * 6);
        for (let i = 0; i < this.room; i++) list.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
      }
      gl.bindVertexArray(null);
    }
    draw() { if (!this.n) return; const { gl } = this; gl.bindVertexArray(this.vao); gl.drawElements(gl.TRIANGLES, (this.n / 4) * 6, gl.UNSIGNED_INT, 0); }
  }

  // Un rótulo: un lienzo normal pegado a un rectángulo. `x, y` es su centro.
  class Panel {
    constructor(gl, w, h, wide) {
      this.gl = gl; this.w = w; this.h = h; this.canvas = document.createElement('canvas'); this.canvas.width = w * FINE; this.canvas.height = h * FINE;
      this.wide = wide; this.high = (wide * h) / w; this.mesh = new Mesh(gl); this.tex = gl.createTexture(); this.key = null; this.shown = false;
      const a = wide / 2, b = this.high / 2;
      this.mesh.quad([-a, b, 0], [a, b, 0], [a, -b, 0], [-a, -b, 0], [255, 255, 255], 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      this.mesh.send();
    }
    paint(key, fn) {
      if (key === this.key) return;
      this.key = key;
      const { gl, canvas } = this, g = canvas.getContext('2d');
      g.setTransform(FINE, 0, 0, FINE, 0, 0);
      g.clearRect(0, 0, this.w, this.h);
      fn(g, this.w, this.h);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const sharp = gl.getExtension('EXT_texture_filter_anisotropic');      // los rótulos se ven de lado
      if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
    }
  }

  // Un tablero construido en 3D.
  class Scene {
    constructor(gl) {
      this.wall = new Mesh(gl); this.blocks = new Mesh(gl); this.piece = new Mesh(gl); this.glass = new Mesh(gl); this.flat = new Mesh(gl);
      this.stats = new Panel(gl, 256, 384, 0.3); this.side = new Panel(gl, 256, 512, 0.32); this.note = new Panel(gl, 1024, 512, 0.95); this.pop = new Panel(gl, 512, 192, 0.55);
      this.next = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: 352, height: 352 })); this.map = document.createElement('canvas');
    }

    /* Geometría: columna c, fila k (0 a rows, con decimales) y altura h sobre la pared, en metros. */
    // Distancia a los ojos de la fila k: a medias entre filas iguales y la perspectiva exagerada del dibujo original,
    // en la que las filas del fondo se alargan para que se distingan.
    depth(k) {
      const { view } = this, { rows } = view.board.s, r = view.radius(k), far = view.inverted ? rows - k : k;
      return MOUTH * (1 + 0.5 * (397 / r - 1)) + 0.5 * far * DEEP * (18 / rows);
    }
    at(c, k, h) {
      const { view } = this, { cols, rows } = view.board.s;
      if (!view.tube) {
        const z = 1.55 / Math.max(rows, cols), y = (view.inverted ? k - rows / 2 : rows / 2 - k) * z;
        return [(c - cols / 2) * z, y, -MOUTH - 0.25 + h];
      }
      const r = view.radius(k), z = this.depth(k), a = ((c - 0.5) / cols) * TAU + view.twisted(r) - Math.PI / 2, q = RADIUS * view.wall(c) - h, far = 1 - r / 397, bend = view.shape.bend ? (far * far * z) / MOUTH : 0;
      return [Math.cos(a) * q + bend * 0.19, -Math.sin(a) * q - bend * 0.11, -z];
    }

    // Bloque con los cantos biselados. Las joyas de Columns llevan el bisel mucho más ancho.
    block(mesh, c, k, v, { glow = 0, squeeze = 0, dim = 0 } = {}) {
      const { view } = this, gem = view.board.s.rules === 'columns', k0 = Math.max(k, 0), k1 = Math.max(k + 1, 0), { rows } = view.board.s;
      if (k1 - k0 < 0.02) return;
      let color = view.shade(view.colorOf(v), clamp(k, 0, rows - 1)).rgb;
      if (glow) color = mix(color, [255, 255, 255], Math.min(glow, 1) * 0.5);
      if (dim) color = mix(color, rgb(view.palette[8]), dim);
      const high = view.tube ? HIGH : 0.07, e = 0.025, b = gem ? 0.26 : 0.1, mid = (k0 + k1) / 2, half = ((k1 - k0) / 2) * (1 - squeeze), n = view.tube ? 3 : 1;
      const ring = (inset, h) => { const p = [], y = half * (1 - 2 * inset); for (let i = 0; i <= n; i++) { const x = c + inset + ((1 - 2 * inset) * i) / n; p.push([this.at(x, mid - y, h), this.at(x, mid + y, h)]); } return p; };
      const low = ring(e, 0), edge = ring(e, high * (gem ? 0.4 : 0.72)), top = ring(b, high);
      for (let i = 0; i < n; i++) mesh.quad(top[i][0], top[i + 1][0], top[i + 1][1], top[i][1], color);
      for (const [p, q] of [[low, edge], [edge, top]]) {
        for (let i = 0; i < n; i++) for (const j of [0, 1]) mesh.quad(p[i][j], p[i + 1][j], q[i + 1][j], q[i][j], color);
        for (const i of [0, n]) mesh.quad(p[i][0], p[i][1], q[i][1], q[i][0], color);
      }
    }
    pieceAt(m, x, y, fn) {
      const { view } = this, { cols } = view.board.s;
      m.forEach((v, q) => {
        const k = y + (q >> 2), c = (((x + (q & 3)) % cols) + cols) % cols;
        if (!v || k <= -1) return;
        fn(c, k, v);
        if (!view.tube && c > cols - 1) fn(c - cols, k, v);
      });
    }
    // El hueco de destino: un cristal con el borde marcado.
    ghost(c, k, v) {
      const { view } = this, color = view.shade(view.colorOf(v), 0).rgb, n = view.tube ? 4 : 1, h = 0.006, w = 0.07;
      const strip = (c0, c1, k0, k1, a) => { for (let i = 0; i < n; i++) { const x = c0 + ((c1 - c0) * i) / n, y = c0 + ((c1 - c0) * (i + 1)) / n; this.glass.quad(this.at(x, k0, h), this.at(y, k0, h), this.at(y, k1, h), this.at(x, k1, h), color, a); } };
      const a = Math.max(k, 0), b = k + 1;
      if (b <= a) return;
      strip(c + w, c + 1 - w, a + w, b - w, 0.28);
      strip(c, c + 1, a, a + w, 0.95); strip(c, c + 1, b - w, b, 0.95); strip(c, c + w, a + w, b - w, 0.95); strip(c + 1 - w, c + 1, a + w, b - w, 0.95);
    }

    buildWall() {
      const { view, wall, flat } = this, { rows, cols, mode } = view.board.s, empty = rgb(view.palette[0]), d = view.degradation;
      const rowOf = i => (mode === 1 ? rows - i : mode === 3 || mode === 5 ? rows - i - 1 : i), n = view.tube ? 5 : 1;
      wall.clear(); flat.clear();
      for (let i = 0; i < rows; i++) {
        const far = (view.inverted ? rows - i : i) / rows, c = mix(degrade(empty, ...d.empty, rowOf(i)), [0, 0, 0], view.tube ? 0.72 * far : 0.25);
        for (let j = 0; j < cols; j++) for (let q = 0; q < n; q++) {
          const a = j + q / n, b = j + (q + 1) / n;
          wall.quad(this.at(a, i, 0), this.at(b, i, 0), this.at(b, i + 1, 0), this.at(a, i + 1, 0), c, 1, [[a, i], [b, i], [b, i + 1], [a, i + 1]]);
        }
      }
      const rim = mix(empty, [255, 255, 255], 0.25);
      if (view.tube) {
        const near = view.inverted ? rows : 0, end = view.inverted ? 0 : rows, N = cols * n, m = 1 / n, middle = this.at(0, end, 0), other = this.at(cols / 2, end, 0), hub = middle.map((v, i) => (v + other[i]) / 2);
        for (let i = 0; i < N; i++) {
          const a = i * m, b = a + m;
          flat.quad(this.at(a, near, 0), this.at(b, near, 0), this.at(b, near, -0.03), this.at(a, near, -0.03), rim);       // aro de la boca
          // El fondo, a oscuras, con un aro suave por bandas. Nada se solapa: dos caras en el mismo plano parpadean. Los vértices coinciden con los de la pared.
          GLOW.forEach((v, q) => flat.quad(this.at(a, end, BAND * q), this.at(b, end, BAND * q), this.at(b, end, BAND * (q + 1)), this.at(a, end, BAND * (q + 1)), mix([0, 0, 0], mix(empty, [255, 255, 255], 0.2), v)));
          flat.quad(this.at(a, end, BAND * GLOW.length), this.at(b, end, BAND * GLOW.length), hub, hub, [0, 0, 0]);
        }
      } else {
        const box = (c0, c1, k0, k1) => { const p = [[c0, k0], [c1, k0], [c1, k1], [c0, k1]], f = p.map(q => this.at(...q, 0.08)), b = p.map(q => this.at(...q, 0)); flat.quad(...f, rim); for (let i = 0; i < 4; i++) flat.quad(f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i], mix(rim, [0, 0, 0], 0.35)); };
        box(-0.25, cols + 0.25, rows, rows + 0.25);
        if (T.hasWalls(mode)) { box(-0.25, 0, 0, rows); box(cols, cols + 0.25, 0, rows); }
        else for (let i = 0; i < rows; i++) for (const x of [-0.2, cols + 0.1]) box(x, x + 0.1, i + 0.3, i + 0.7);
      }
      wall.send(); flat.send();
    }

    update(view, sec, hidden) {
      const { s } = view.board, { rows, cols, grid, cur, mate } = s, t = (view.time += s.state === 'paused' ? 0 : sec * 1000);
      this.view = view;
      if (view.clear && !s.clearing) view.clear = null;
      if (view.overAt && s.state !== 'stopped') view.overAt = 0;
      view.sparks = []; view.waves = []; view.trail = null;
      view.shape = T.SHAPES[view.opts.shape] ?? T.SHAPES.round;
      view.chase(sec);
      const look = [view.stamp, view.opts.shape, view.opts.round, rows, cols, s.mode].join();
      if (this.wall.key !== look) { this.wall.key = look; this.buildWall(); }

      const { smooth, effects } = view.opts, sh = view.shift && t - view.shift.at < view.shift.ms && smooth ? view.shift : null, back = sh ? 1 - ease((t - sh.at) / sh.ms) : 0;
      const dead = view.overAt ? (t - view.overAt) / 700 : 0;
      for (const [k, at] of view.flash) if (t - at >= 220) view.flash.delete(k);
      const calm = !sh && !view.clear && !view.flash.size && (!dead || dead > 1.1) && !grid.includes(T.MAGIC), key = calm ? `${look} ${hidden} ${dead > 0} ${grid}` : null;
      if (key === null || this.blocks.key !== key) {
        this.blocks.key = key;
        this.blocks.clear();
        if (!hidden) grid.forEach((v, k) => {
          if (!v) return;
          const i = Math.floor(k / cols), j = k % cols, o = {}, at = view.flash.get(k);
          if (at !== undefined) o.glow = (1 - (t - at) / 220) * 0.6;
          if (view.clear?.cells.has(k)) {
            const e = t - view.clear.at;
            let far = Math.abs(j - view.clear.start);
            if (!T.hasWalls(s.mode)) far = Math.min(far, cols - far);
            o.glow = effects ? clamp((e - far * (260 / cols)) / 150, 0, 1) : 0.6;
            o.squeeze = ease(clamp((e - 430) / 250, 0, 1)) * 0.94;
          }
          if (dead) o.dim = clamp(dead * 1.6 - (1 - i / rows) * 0.6, 0, 0.62);
          this.block(this.blocks, j, i - (sh ? sh.d[k] * back : 0), v, o);
        });
        this.blocks.send();
      }

      this.piece.clear(); this.glass.clear();
      const falling = !hidden && !s.anim.on && s.state !== 'stopped', live = s.state === 'started';
      const one = (p, x, y, who) => {
        this.pieceAt(p.m, x, y, (c, k, v) => this.block(this.piece, c, k, v));
        if (view.opts.ghost && live) view.board.as(who, () => this.pieceAt(p.m, p.x, view.board.landing(), (c, k, v) => this.ghost(c, k, v)));
        if (live) this.mark(p, x);
      };
      const me = view.hand ?? 0;
      if (falling && cur.y > -5 && !view.clear) one(cur, view.x, view.y, me);
      if (falling && mate) one(mate.cur, view.other.x, view.other.y, 1 - me);
      this.piece.send(); this.glass.send();
    }
    // Marca de las columnas que ocupa la pieza, en la boca del tubo o bajo el pozo.
    mark(p, x) {
      const { view } = this, { rows, cols } = view.board.s, box = T.bounds(p.m), color = view.shade(view.colorOf(p.m.find(v => v)), 0).rgb, near = view.inverted ? rows : 0;
      for (let j = box.l; j <= box.r; j++) {
        const c = (((x + j) % cols) + cols) % cols;
        if (!view.tube) { if (c <= cols - 0.9) this.glass.quad(this.at(c + 0.1, rows + 0.5, 0.05), this.at(c + 0.9, rows + 0.5, 0.05), this.at(c + 0.9, rows + 0.8, 0.05), this.at(c + 0.1, rows + 0.8, 0.05), color); continue; }
        for (let i = 0; i < 4; i++) { const a = c + 0.08 + 0.21 * i, b = a + 0.21; this.glass.quad(this.at(a, near, -0.038), this.at(b, near, -0.038), this.at(b, near, -0.055), this.at(a, near, -0.055), color); }
      }
    }

    // Rótulos: puntos, pieza siguiente, mapa y avisos.
    labels(seat, map, hidden, message) {
      const { view } = seat, s = view.board.s, ink = view.palette[10], paper = view.palette[11], font = (g, size, weight = 800) => { g.font = `${weight} ${size}px Saira, sans-serif`; };
      const lines = T.t(s.rules === 'columns' ? 'jewels' : 'lines');
      this.stats.paint([s.score, s.level, s.lines, ink, T.lang].join(), g => {
        g.fillStyle = ink; g.textAlign = 'right';
        [[s.score, T.t('score')], [s.level, T.t('level')], [s.lines, lines]].forEach(([v, l], i) => { font(g, String(v).length > 6 ? 50 : 64); g.fillText(v, 246, 62 + i * 126); font(g, 27, 500); g.fillText(l, 246, 95 + i * 126); });
      });
      const next = this.next.slice(0, seat.next.length);
      next.forEach((el, k) => T.drawNext(el, view, hidden, k));
      if (map) T.drawMap(this.map, view, hidden, 540);
      this.side.paint([map, T.lang, next.map(el => el.drawn), map && this.map.drawn].join('|'), g => {
        g.fillStyle = ink; g.textAlign = 'left'; font(g, 27, 500); g.fillText(T.t('next'), 10, 34);
        next.forEach((el, k) => g.drawImage(el, 10 + k * 122, 46, next.length > 1 ? 112 : 160, next.length > 1 ? 112 : 160));
        if (map) { const z = Math.min(236 / this.map.width, 270 / this.map.height); g.drawImage(this.map, 10, 232, this.map.width * z, this.map.height * z); }
      });
      this.note.shown = !!message;
      if (message) this.note.paint([...message, ink, paper].join('|'), (g, w, h) => {
        g.fillStyle = paper; g.globalAlpha = 0.9; g.beginPath(); g.roundRect(20, 40, w - 40, h - 80, 40); g.fill(); g.globalAlpha = 1;
        g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
        message.forEach((text, i) => { let z = i ? 42 : 86; do font(g, z--, i ? 500 : 800); while (g.measureText(text).width > w - 100); g.fillText(text, w / 2, h / 2 + (i - (message.length - 1) / 2) * 84); });
      });
      view.popups = view.popups.filter(p => view.time - p.at < 1100);
      const p = view.popups.findLast(p => view.time >= p.at);
      this.pop.shown = !!p && !message;
      if (p) this.pop.paint([p.note, p.level, p.text, p.sub, ink].join('|'), (g, w, h) => {
        font(g, p.note?.length === 1 ? 170 : 78); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = paper; g.fillStyle = ink;
        const text = p.note ?? (p.level ? `${T.t('level')} ${p.level}` : `${p.text} ${p.sub}`.trim());
        g.strokeText(text, w / 2, h / 2, w - 20); g.fillText(text, w / 2, h / 2, w - 20);
      });
    }
  }

  class VR {
    constructor(host) {
      this.host = host;
      this.on = false;
      this.failed = false;
      this.onState = () => {};
      this.state = 'wait';
      const settle = state => { this.state = state; this.onState(); };
      if (!navigator.xr) this.state = isSecureContext ? 'no' : 'https';
      else {
        const look = () => navigator.xr.isSessionSupported('immersive-vr').then(ok => settle(ok ? 'yes' : 'no'), () => settle('no'));
        look();
        navigator.xr.addEventListener?.('devicechange', look);
      }
    }

    async enter() {
      if (this.on) return;
      this.failed = false;
      let session;
      try {
        session = await navigator.xr.requestSession('immersive-vr');
        this.setup();
        await this.gl.makeXRCompatible?.();
        session.updateRenderState({ baseLayer: this.layer(session), depthNear: 0.1, depthFar: 30 });
        this.space = await session.requestReferenceSpace('local');
      } catch (e) { console.warn('VR', e); this.failed = true; session?.end().catch(() => {}); return; }
      this.session = session;
      this.on = true;
      this.base = null;
      this.held = new Map();
      this.slow = false; this.pace = { at: 0, n: 0, sum: 0 };
      session.addEventListener('end', () => { this.on = false; this.session = null; this.host.left(); });
      session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible') this.host.pause(true); });
      this.host.entered();
      const loop = (now, frame) => { if (!this.on) return; session.requestAnimationFrame(loop); this.frame(frame); };
      session.requestAnimationFrame(loop);
    }

    // Los visores dan de fábrica menos píxeles de los que tienen. La escala nativa pide uno por cada píxel de la pantalla.
    layer(session) {
      const { sharp } = this.host.cfg.vr;
      let scale = 1;
      if (sharp !== 'normal') {
        try { scale = XRWebGLLayer.getNativeFramebufferScaleFactor(session); } catch { scale = 1.3; }        // si el navegador no la sabe
        scale = Math.max(1, scale || 1) * (sharp === 'max' ? 1.25 : 1);
      }
      let layer;
      try { layer = new XRWebGLLayer(session, this.gl, { antialias: true, framebufferScaleFactor: scale }); } catch (e) { if (scale === 1) throw e; layer = new XRWebGLLayer(session, this.gl); }
      // Sin rebajar la nitidez de los bordes, salvo en la calidad normal.
      if (sharp !== 'normal' && layer.fixedFoveation) layer.fixedFoveation = 0;
      return layer;
    }

    setup() {
      if (this.gl && !this.gl.isContextLost()) return;
      const gl = (this.gl = document.createElement('canvas').getContext('webgl2', { xrCompatible: true, antialias: true, alpha: false }));
      const p = (this.program = build(gl, VERT, FRAG));
      this.big = null;
      this.at = Object.fromEntries(['model', 'view', 'proj', 'mode', 'line'].map(n => [n, gl.getUniformLocation(p, n)]));
      this.scenes = [new Scene(gl), new Scene(gl)];
    }

    // Pone el tablero delante de donde se está mirando, a la altura de los ojos y siempre vertical.
    centre(pose) {
      const m = pose.transform.matrix, { x, y, z } = pose.transform.position;
      this.base = place(x, y, z, Math.atan2(m[8], m[10]));
    }

    frame(frame) {
      const { gl, host, session } = this, layer = session.renderState.baseLayer;
      this.buttons();
      const now = performance.now(), ms = host.step(now);
      if (!this.on || ms === null) return;
      host.messages();
      const pose = frame.getViewerPose(this.space);
      if (!pose) return;
      if (!this.base) this.centre(pose);

      const { seats, me, cfg, match } = host, two = seats.length > 1, own = two ? me : 0, hidden = match.paused, list = [];
      const away = cfg.vr.distance / 100 - MOUTH, models = [];
      seats.forEach((seat, i) => {
        const scene = this.scenes[i], mine = i === own;
        models[i] = mul(this.base, mine ? place(two ? -0.42 : 0, 0, -away - (two ? 0.4 : 0)) : place(0.98, 0, -away - 0.7, -0.3));
        scene.update(seat.view, ms / 1000, hidden);
        scene.labels(seat, cfg.play.map, hidden, this.message(seat, mine));
        const w = seat.view.tube ? RADIUS + 0.24 : 0.7, put = (panel, ...a) => list.push([panel, mul(models[i], place(...a))]);
        if (mine) put(scene.stats, -w, 0.28, -MOUTH, 0.35); else put(scene.stats, 0, seat.view.tube ? -0.95 : -1.1, -MOUTH);
        if (mine) two ? put(scene.side, -w - 0.32, 0.2, -MOUTH + 0.12, 0.6) : put(scene.side, w, 0.15, -MOUTH, -0.35);
        if (scene.pop.shown) put(scene.pop, 0, 0.16, -MOUTH + 0.02);
        if (scene.note.shown) put(scene.note, 0, 0, -MOUTH + 0.06);
      });

      const pal = seats[0].view.palette, sky = rgb(pal[8]).map(v => (v / 255) * 0.75), line = rgb(pal[9]).map(v => v / 255);
      const clear = () => { gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
      gl.clearColor(...sky, 1);
      clear();
      gl.enable(gl.DEPTH_TEST);
      for (const eye of pose.views) {
        const v = layer.getViewport(eye);
        if (!v?.width) continue;
        const big = this.larger(v, now);
        this.size = [v.width, v.height]; this.from = big && [big.w, big.h];
        gl.bindFramebuffer(gl.FRAMEBUFFER, big ? big.many : layer.framebuffer);
        if (big) { gl.viewport(0, 0, big.w, big.h); clear(); } else gl.viewport(v.x, v.y, v.width, v.height);
        gl.useProgram(this.program);
        gl.uniform4f(this.at.line, ...line, 0.9);
        gl.uniformMatrix4fv(this.at.proj, false, eye.projectionMatrix);
        gl.uniformMatrix4fv(this.at.view, false, eye.transform.inverse.matrix);
        const draw = (mode, mesh, model) => { gl.uniform1i(this.at.mode, mode); gl.uniformMatrix4fv(this.at.model, false, model); mesh.draw(); };
        gl.disable(gl.BLEND); gl.depthMask(true);
        models.forEach((m, i) => { const s = this.scenes[i]; draw(0, s.wall, m); draw(2, s.flat, m); draw(1, s.blocks, m); draw(1, s.piece, m); });
        gl.enable(gl.BLEND); gl.depthMask(false);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        models.forEach((m, i) => draw(2, this.scenes[i].glass, m));
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);          // los lienzos llevan el color ya multiplicado
        for (const [panel, m] of list) { gl.bindTexture(gl.TEXTURE_2D, panel.tex); draw(3, panel.mesh, m); }
        big?.shrink(layer.framebuffer, v);
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    }

    // El lienzo grande, si hace falta. Si con él no se llega a los fotogramas del visor, se deja de usar hasta la próxima vez.
    larger(v, now) {
      const { gl, pace } = this, zoom = Math.min(1.5, FULL / v.width);
      if (this.host.cfg.vr.sharp !== 'max' || this.slow || zoom < 1.1) return null;
      if (now !== pace.at) {
        const ms = now - pace.at;
        pace.at = now;
        if (ms < 200) { pace.sum += ms; pace.n++; }      // las pausas largas no cuentan
        if (pace.n >= 150) { this.slow = pace.sum / pace.n > (1000 / (this.session.frameRate || 72)) * SLOW; pace.n = pace.sum = 0; if (this.slow) return null; }
      }
      const w = Math.round(v.width * zoom), h = Math.round(v.height * zoom);
      if (this.big?.w !== w || this.big?.h !== h) { this.big?.drop(); this.big = new Big(gl, w, h); }
      return this.big.ok ? this.big : null;
    }

    // El aviso del tablero, con los botones de las gafas en vez de teclas.
    message(seat, mine) {
      const { host } = this, title = seat.msg.querySelector('strong')?.textContent;
      if (!title) return null;
      const why = [...seat.msg.querySelectorAll(':scope > span')].map(e => e.textContent).filter(Boolean);
      if (!mine) return [title];
      if (host.match.paused) return [title, T.t('vrPaused'), T.t('vrLeave')];
      return host.over ? [title, T.t('vrAgain'), T.t('vrLeave')] : [title, ...why];
    }

    // Mandos de las gafas, con los números de botón de WebXR: 0 gatillo, 1 lateral, 3 joystick, 4 A o X, 5 B o Y.
    buttons() {
      for (const source of this.session.inputSources) {
        const pad = source.gamepad;
        if (!pad) continue;
        const id = source.handedness, was = this.held.get(id) ?? {}, stick = pad.axes.length > 2 ? 2 : 0, x = pad.axes[stick] ?? 0, y = pad.axes[stick + 1] ?? 0, on = i => !!pad.buttons[i]?.pressed;
        // Solo manda la dirección dominante, para no bajar la pieza al querer moverla.
        const wide = Math.abs(x) >= Math.abs(y), far = a => (was[a] ? 0.4 : 0.6);
        const now = { left: wide && x < -far('left'), right: wide && x > far('right'), down: !wide && y > far('down'), drop: on(0), pause: on(1), centre: on(3), rotateC: on(4), rotateCC: on(5) };
        this.held.set(id, now);
        for (const a in now) if (now[a] !== !!was[a]) this.button(a, now[a]);
      }
    }
    button(a, down) {
      const { host } = this, { match } = host;
      if (a === 'centre') { if (down) this.base = null; return; }
      if (down && (match.paused || host.over)) {
        if (a === 'drop') match.paused ? host.pause(false) : host.again();
        else if (a === 'pause' && match.paused) host.pause(false);
        else if (a === 'rotateCC') this.session.end();
        return;
      }
      if (a === 'pause') { if (down) host.pause(true); return; }
      down ? host.press(a) : host.release(a);
    }
    rumble(force, ms) { for (const s of this.session.inputSources) s.gamepad?.hapticActuators?.[0]?.pulse?.(force, ms); }
  }

  T.VR = VR;
})();
