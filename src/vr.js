/* Realidad virtual con WebXR y WebGL 2: la misma partida, con el tablero construido en 3D delante del jugador.
   Usa el estado del motor y el de cada View (posición visual, destellos, colores); no cambia ninguna regla.
   El aspecto es el de Opciones: formas, colores, estilo de los bloques y efectos. Para no marear, aquí no hay temblor, ni tubo
   inclinado, ni escenario giratorio, y las formas están quietas, salvo que se pida animarlas (`flex`).
   Medidas en metros. El jugador mira hacia -z y la boca del tubo queda a MOUTH de sus ojos. */
(() => {
  const T = Tubularix, TAU = Math.PI * 2, { rgb, mix, degrade } = T.colors;
  const MOUTH = 0.95, RADIUS = 0.62, DEEP = 0.2, HIGH = 0.055, FLOATS = 15, FINE = 2;      // FINE: píxeles de los rótulos por cada uno de sus medidas
  const GLOW = [0.35, 0.6, 0.8, 0.6, 0.35, 0.15], BAND = 0.006;      // aro del fondo
  const BEND = [0.19, -0.11];          // hacia dónde se curvan las formas cuando están quietas
  const LONG = 2.6, COPIES = [1, 0.72, 0.52, 0.37], INNER = BAND * GLOW.length;        // lo que sigue el tubo más allá del fondo, y las repeticiones del infinito
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => 1 - (1 - t) ** 3;

  /* ---------- Matrices, por columnas ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const roll = (z, turn) => { const c = Math.cos(turn), s = Math.sin(turn); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, z, 1]); };        // girado sobre su eje y más lejos
  const WORLD = roll(0, 0);
  const place = (x, y, z, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]); };

  const VERT = `#version 300 es
    layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec4 col; layout(location=3) in vec2 cell; layout(location=4) in vec3 way;
    // Formas animadas: la malla no cambia; aquí se mueve cada punto desde su sitio en la forma quieta. way: ángulo, recorrido y curva.
    // flex: qué se mueve (1 curvas, 2 caracola, 3 metamorfosis), fase, columnas si es poligonal y torsión; bend: curva quieta y movida.
    uniform vec4 flex, bend;
    const float TAU = 6.2831853;
    float stage(int i, float a) { return i == 0 ? 1. : i == 1 ? .93 * pow(pow(abs(cos(a)), 5.) + pow(abs(sin(a)), 5.), -.2) : .95 * (1. + .12 * cos(6. * a)); }
    float morph(float a, float d) { float q = fract(d) * 3., i = min(floor(q), 2.); return mix(stage(int(i), a), stage(int(i + 1.) % 3, a), smoothstep(0., 1., q - i)); }
    float grown(float a) { return morph(a, way.y + flex.y) / morph(a, way.y); }
    uniform mat4 model, view, proj; out vec4 c; out vec2 g; out vec3 p, n; out float z;
    void main() {
      vec3 P = pos, N = nor;
      if (flex.x > .5 && way.y > -5.) {
        vec2 e = P.xy - way.z * bend.xy;
        if (flex.x > 2.5) {
          if (flex.z > .5) { float t = way.x / TAU * flex.z + .5, i = floor(t + 1e-4); e *= mix(grown((i - .5) / flex.z * TAU), grown((i + .5) / flex.z * TAU), t - i); }
          else e *= grown(way.x);
        } else if (flex.x > 1.5) {
          float t = flex.w * (sin((way.y + flex.y) * TAU) - sin(flex.y * TAU) - sin(way.y * TAU)); mat2 m = mat2(cos(t), -sin(t), sin(t), cos(t));
          e = m * e; N.xy = m * N.xy;
        }
        P.xy = e + way.z * bend.zw;
      }
      vec4 q = view * model * vec4(P, 1.); p = q.xyz; n = mat3(view) * mat3(model) * N; c = col; g = cell; z = -pos.z; gl_Position = proj * q; }`;
  // mode 0: pared con rejilla; 1: bloque; 2: color liso; 3: panel con textura.
  // look: 0 plano, 1 relieve, 2 gradiente. kind: brillo redondeado, joya en el pozo, sentido de la luz.
  // hot: luz que sale del fondo al hacer líneas; wave: profundidad y fuerza de la onda; tone: cuánto se atenúan las repeticiones del infinito.
  const FRAG = `#version 300 es
    precision highp float; in vec4 c; in vec2 g; in vec3 p, n; in float z; uniform int mode, look; uniform vec4 line, hot; uniform vec3 kind; uniform vec2 wave, range; uniform float tone, reveal; uniform sampler2D tex; out vec4 o;
    vec3 lights(vec3 v) {
      float k = clamp((z - range.x) / (range.y - range.x), 0., 1.), d = (z - wave.x) / .09;
      v += hot.rgb * hot.a * k * k + vec3(1., .96, .88) * wave.y * exp(-d * d);
      return v * tone * (1. - smoothstep(reveal - .5, reveal, z));
    }
    void main() {
      if (mode == 3) { o = texture(tex, g); return; }
      o = c;
      if (mode == 2) { o.rgb = c.a < .995 ? c.rgb * tone : lights(c.rgb); return; }
      if (mode == 0) { vec2 w = fwidth(g), d = abs(fract(g - .5) - .5), a = 1. - smoothstep(w * .5, w * 1.5, d - .006); o.rgb = mix(o.rgb, min(line.rgb * c.a, 1.), line.a * max(a.x, a.y) * clamp(1.4 - 2.5 * max(w.x, w.y), 0., 1.)); }
      if (mode == 1) {
        vec3 b = c.rgb, l = normalize(-p + vec3(0., .5, 0.)), m = normalize(n); float k = max(dot(m, l), 0.), s = pow(max(dot(reflect(-l, m), normalize(-p)), 0.), 24.) * (1. - smoothstep(1.2, 2.6, length(p)));        // el brillo se apaga al fondo, donde no cabe en un píxel
        float v = kind.z > .5 ? g.y : 1. - g.y;                // 0 hacia fuera (o arriba, en el pozo) y 1 hacia dentro
        if (look == 2) {
          float t = kind.y > .5 ? min(length(vec2(g.x, v) - .4) * 1.35, 1.) : v;
          vec3 deep = vec3(b.r * .62 + b.b * .1, b.g * .5, b.b * .75 + b.r * .12) * .82;
          b = t < .5 ? mix(mix(b, vec3(1.), .55), b, t * 2.) : mix(b, deep, t * 2. - 1.);
          o.rgb = b * (.72 + .33 * k) + s * .1;
        } else if (look == 1) {
          if (kind.x > .5) { vec2 w = fwidth(g) + .01, e = smoothstep(vec2(.17, .62) - w, vec2(.17, .62) + w, vec2(g.x, v)) * (1. - smoothstep(vec2(.83, .76) - w, vec2(.83, .76) + w, vec2(g.x, v))); b = mix(b, vec3(1.), .27 * e.x * e.y); }
          o.rgb = b * (.62 + .5 * k) + s * .16;
        } else o.rgb = b;
        o.rgb *= c.a;
      }
      o = vec4(lights(o.rgb), 1.);
    }`;

  // Reducir una imagen grande a la del visor: cuatro lecturas repartidas por cada píxel.
  const COVER = `#version 300 es
    out vec2 g; void main() { g = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(g * 2. - 1., 0., 1.); }`;
  const SHRINK = `#version 300 es
    precision highp float; in vec2 g; uniform sampler2D tex; uniform int srgb; out vec4 o;
    void main() { vec2 x = dFdx(g) * .25, y = dFdy(g) * .25; vec3 c = (texture(tex, g + x + y) + texture(tex, g + x - y) + texture(tex, g - x + y) + texture(tex, g - x - y)).rgb * .25; if (srgb == 1) c = mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); o = vec4(c, 1.); }`;
  // Parte un texto en renglones que quepan.
  const wrap = (g, text, room) => String(text).split(' ').reduce((l, word) => { const t = l.length ? `${l.at(-1)} ${word}` : word; if (l.length && g.measureText(t).width <= room) l[l.length - 1] = t; else l.push(word); return l; }, []);
  // Velo contra la imagen doble de las pantallas sin gafas: aclara lo oscuro y baja el contraste de todo lo ya dibujado.
  const VEIL = `#version 300 es
    precision highp float; uniform vec3 tint; out vec4 o; void main() { o = vec4(tint, 1.); }`;
  const FULL = 2160, ENOUGH = 35.5, STUCK = 5;      // píxeles de ancho que se buscan por ojo; fotogramas por segundo por debajo de los que se baja la nitidez, en automática y en las demás

  /* Hay navegadores de visor que no dejan pedir más píxeles (en las Pico 4, siempre 1440 x 1584). Con la nitidez máxima se dibuja
     aparte, más grande, y se reduce al tamaño del visor: no da más resolución, pero sí bordes más limpios. */
  // Teclas en realidad virtual, además de las elegidas en las opciones: las mismas que DisplayXR convierte en joystick.
  const KEYS = { KeyF: 'left', KeyH: 'right', KeyG: 'down', KeyT: 'up', Enter: 'drop' };
  const MENU_KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up', Backspace: 'rotateCC' };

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
      this.program = build(gl, COVER, SHRINK); this.srgb = gl.getUniformLocation(this.program, 'srgb'); this.vao = gl.createVertexArray();
    }
    // Pasa lo dibujado al rectángulo `v` del visor.
    shrink(target, v, srgb = false) {
      const { gl, w, h } = this;
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.one);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(v.x, v.y, v.width, v.height);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.program); gl.uniform1i(this.srgb, +srgb); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
    }
    drop() { const { gl } = this; for (const f of [this.many, this.one]) gl.deleteFramebuffer(f); for (const b of [this.color, this.depth]) gl.deleteRenderbuffer(b); gl.deleteTexture(this.tex); gl.deleteProgram(this.program); gl.deleteVertexArray(this.vao); }
  }

  /* La capa propia. Comprobado en unas Pico 4 con PICO Browser: solo vale la que hace el navegador por su cuenta, sin decirle nada
     (sin profundidad o en lista, se cierra), y con el permiso «layers» pedido la capa normal no funciona. Los dos ojos suelen compartir
     textura, uno al lado del otro. Se dibujan aparte, con bordes suaves y ya en su sitio, y se copian juntos: al copiar con bordes
     suaves, GL exige que origen y destino sean el mismo rectángulo. */
  const PASTE = `#version 300 es
    precision highp float; in vec2 g; uniform sampler2D tex; uniform int srgb; out vec4 o;
    void main() { vec3 c = texture(tex, g).rgb; if (srgb == 1) c = mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); o = vec4(c, 1.); }`;
  class Sharp {
    constructor(gl, session) {
      this.gl = gl; this.frames = this.fresh = 0; this.kind = null; this.flat = null; this.w = this.h = 0;
      this.link = new XRWebGLBinding(session, gl); this.layer = this.link.createProjectionLayer({});
      session.updateRenderState({ layers: [this.layer] }); session.updateRenderState({ depthNear: 0.1, depthFar: 30 });
      this.many = gl.createFramebuffer(); this.mid = gl.createFramebuffer(); this.out = gl.createFramebuffer(); this.color = gl.createRenderbuffer(); this.depth = gl.createRenderbuffer();
      this.samples = Math.min(2, gl.getParameter(gl.MAX_SAMPLES));        // con 4 no siempre llega a tiempo
    }
    check(what) { const e = this.fresh < 3 ? this.gl.getError() : 0; if (e) throw new Error(`${what}, error gráfico ${e}`); }
    drain() { for (let i = 0; i < 20 && this.gl.getError(); i++); }
    // `clear` prepara el lienzo; `show` dibuja un ojo; `larger` da el lienzo grande, si toca. Devuelve el tamaño de cada ojo y el del grande.
    draw(views, clear, show, larger) {
      const { gl, link, layer } = this, groups = [];
      let w = 0, h = 0;
      if (this.fresh < 3) this.drain();
      for (const eye of views) {
        const sub = link.getViewSubImage(layer, eye), v = sub.viewport, tex = sub.colorTexture, at = sub.imageIndex ?? 0;
        w = Math.max(w, v.x + v.width); h = Math.max(h, v.y + v.height);
        let group = groups.find(g => g.tex === tex && g.at === at);
        if (!group) groups.push((group = { tex, at, eyes: [] }));
        group.eyes.push([eye, v]);
      }
      const [, first] = groups[0].eyes[0], big = larger(first);
      if (!big && (this.w !== w || this.h !== h)) this.reserve(w, h);
      for (const { tex, at, eyes } of groups) {
        if (big) {
          for (const [eye, v] of eyes) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, big.many); gl.viewport(0, 0, big.w, big.h); clear(); show(eye);
            this.attach(tex, at); big.shrink(this.out, v, this.kind.srgb);
          }
          this.check('al reducir');
          continue;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
        clear();
        for (const [eye, v] of eyes) { gl.viewport(v.x, v.y, v.width, v.height); show(eye); }
        this.check('al dibujar');
        this.paste(tex, at);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.frames++; this.fresh++;
      return [[first.width, first.height], big && [big.w, big.h]];
    }
    reserve(w, h) {
      const { gl } = this, store = (buffer, format, point) => { gl.bindRenderbuffer(gl.RENDERBUFFER, buffer); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.samples, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, buffer); };
      this.w = w; this.h = h;
      gl.deleteTexture(this.flat); this.flat = null;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.many);
      store(this.color, gl.RGBA8, gl.COLOR_ATTACHMENT0); store(this.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
      this.check('al reservar');
    }
    // Pone la textura del visor como destino. La primera vez averigua de qué clase es.
    attach(tex, at) {
      const { gl } = this;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.out);
      const simple = () => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0), listed = () => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, at);
      if (this.kind) this.kind.list ? listed() : simple();
      else {
        const fits = fn => { fn(); return !gl.getError() && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; }, list = !fits(simple);
        if (list && !fits(listed)) throw new Error('la textura del visor no se deja pintar');
        const srgb = gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_COLOR_ENCODING) === gl.SRGB;
        this.drain();
        this.kind = { list, srgb, direct: !srgb };
      }
    }
    // De lo dibujado a esa textura: copiando o, si no se deja, pintándola con un triángulo.
    paste(tex, at) {
      const { gl, w, h } = this;
      this.attach(tex, at);
      const copy = to => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
      if (this.kind.direct) { copy(this.out); if (this.fresh < 3 && gl.getError()) { this.drain(); this.kind.direct = false; } }
      if (!this.kind.direct) {
        gl.activeTexture(gl.TEXTURE0);
        if (!this.flat) {
          this.flat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.flat); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
          for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.mid); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.flat, 0);
          this.program ??= build(gl, COVER, PASTE); this.vao ??= gl.createVertexArray();
        }
        copy(this.mid);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.out); gl.viewport(0, 0, w, h);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        gl.useProgram(this.program); gl.uniform1i(gl.getUniformLocation(this.program, 'srgb'), +this.kind.srgb);
        gl.bindVertexArray(this.vao); gl.bindTexture(gl.TEXTURE_2D, this.flat); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
      }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.many); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      this.check('al pasar la imagen');
    }
    // Lo más ligero: menos detalle en el borde de las lentes y bordes sin suavizar.
    ease() {
      const { layer } = this;
      if (layer.fixedFoveation < 1) layer.fixedFoveation = 1;
      this.samples = 0; this.w = 0;
    }
    drop() { const { gl } = this; for (const f of [this.many, this.mid, this.out]) gl.deleteFramebuffer(f); for (const b of [this.color, this.depth]) gl.deleteRenderbuffer(b); gl.deleteTexture(this.flat); }
  }

  // Intentos seguidos con la capa propia que no han llegado a buen fin. En IndexedDB, que asegura que queda escrito aunque el navegador se cierre.
  const tries = {
    async run(mode, fn) {
      const work = new Promise((ok, no) => {
        const ask = indexedDB.open('tubularix-vr', 1);
        ask.onupgradeneeded = () => ask.result.createObjectStore('n'); ask.onerror = no;
        ask.onsuccess = () => { const db = ask.result, tx = db.transaction('n', mode, { durability: 'strict' }), r = fn(tx.objectStore('n')); tx.oncomplete = () => { db.close(); ok(r.result); }; tx.onerror = tx.onabort = no; };
      });
      try { return await Promise.race([work, new Promise(ok => setTimeout(ok, 700))]); } catch { return undefined; }
    },
    async read() { return (await this.run('readonly', s => s.get('n'))) ?? 0; },
    write(n) { return this.run('readwrite', s => s.put(n, 'n')); },
  };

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
      [[3, 0], [3, 3], [4, 6], [2, 10], [3, 12]].forEach(([size, at], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, at * 4); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index);
      gl.bindVertexArray(null);
      this.room = 0;
    }
    clear() { this.n = 0; return this; }
    // Cuatro puntos seguidos, un color (0-255) o uno por punto, y, si hace falta, las coordenadas de rejilla o textura de cada uno.
    quad(a, b, c, d, color, alpha = 1, cells = null) {
      let at = this.n * FLOATS;
      if (at + FLOATS * 4 > this.v.length) { const v = new Float32Array(this.v.length * 2); v.set(this.v); this.v = v; }
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2], v = this.v, many = color[0].length;
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      // La geometría se ve siempre desde la boca y desde dentro: la normal mira al jugador.
      const len = (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1) * (nx * a[0] + ny * a[1] + nz * a[2] > 0 ? -1 : 1);
      nx /= len; ny /= len; nz /= len;
      for (let i = 0; i < 4; i++) {
        const p = i === 0 ? a : i === 1 ? b : i === 2 ? c : d, q = many ? color[i] : color, w = cells && cells[i];
        v[at++] = p[0]; v[at++] = p[1]; v[at++] = p[2]; v[at++] = nx; v[at++] = ny; v[at++] = nz;
        v[at++] = q[0] / 255; v[at++] = q[1] / 255; v[at++] = q[2] / 255; v[at++] = q[3] ?? alpha; v[at++] = w ? w[0] : 0; v[at++] = w ? w[1] : 0;
        v[at++] = p[3] ?? 0; v[at++] = p[4] ?? -9; v[at++] = p[5] ?? 0;      // solo los puntos del tubo se animan
      }
      this.n += 4;
    }
    add(data) {
      const at = this.n * FLOATS;
      while (at + data.length > this.v.length) { const v = new Float32Array(this.v.length * 2); v.set(this.v); this.v = v; }
      this.v.set(data, at);
      this.n += data.length / FLOATS;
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
      this.wall = new Mesh(gl); this.blocks = new Mesh(gl); this.piece = new Mesh(gl); this.glass = new Mesh(gl); this.flat = new Mesh(gl); this.hole = new Mesh(gl); this.drift = new Mesh(gl);
      this.sparks = []; this.wave = [0, 0]; this.hot = [0, 0, 0, 0]; this.range = [MOUTH, 3]; this.reveal = 99; this.copies = null;
      this.badges = [0, 1].map(i => { const p = new Panel(gl, 96, 96, 0.075); p.paint(i, g => { g.beginPath(); g.arc(48, 48, 43, 0, TAU); g.fillStyle = i ? '#0a1c2e' : '#fff'; g.fill(); g.strokeStyle = i ? '#fff' : '#0a1c2e'; g.lineWidth = 7; g.stroke(); g.fillStyle = g.strokeStyle; g.font = '800 62px Saira, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i + 1, 48, 52); }); return p; });
      this.stats = new Panel(gl, 256, 384, 0.3); this.side = new Panel(gl, 256, 512, 0.32); this.note = new Panel(gl, 1024, 512, 0.95); this.pop = new Panel(gl, 512, 192, 0.55);
      this.next = [0, 1].map(() => Object.assign(document.createElement('canvas'), { width: 352, height: 352 })); this.map = document.createElement('canvas');
    }

    /* Geometría: columna c, fila k (0 a rows, con decimales) y altura h sobre la pared, en metros. */
    // Distancia a los ojos de la fila k: a medias entre filas iguales y la perspectiva exagerada del dibujo original,
    // en la que las filas del fondo se alargan para que se distingan.
    depth(k) {
      const { view } = this, { rows } = view.board.s, r = view.radius(k), far = view.inverted ? rows - k : k;
      return MOUTH + (MOUTH * 0.5 * (397 / r - 1) + 0.5 * far * DEEP * (18 / rows)) * this.stretch;        // `stretch`: la profundidad elegida
    }
    // Con el aspecto poligonal, las paredes son planas entre columna y columna.
    at(c, k, h) {
      const { view } = this;
      if (view.tube && !view.opts.round) {
        const i = Math.floor(c + 1e-7), f = c - i;
        if (f > 1e-6) { const a = this.spot(i, k, h), b = this.spot(i + 1, k, h); return a.map((v, i) => v + (b[i] - v) * f); }
        c = i;
      }
      return this.spot(c, k, h);
    }
    spot(c, k, h) {
      const { view } = this, { cols, rows } = view.board.s;
      if (!view.tube) {
        const z = 1.55 / Math.max(rows, cols), y = (view.inverted ? k - rows / 2 : rows / 2 - k) * z;
        return [(c - cols / 2) * z, y, -MOUTH - 0.25 + h * this.stretch];
      }
      // Lo que solo depende de la fila o de la columna se calcula una vez: al hacer líneas se rehacen miles de puntos por fotograma.
      let row = this.known.get(k), col = this.sides.get(c);
      if (!row) {
        const r = view.radius(k), z = this.depth(k), bend = (view.curve(r) * z) / MOUTH, a = view.twisted(r) - Math.PI / 2;
        if (this.known.size > 3000) this.known.clear();
        this.known.set(k, (row = [z, Math.cos(a), Math.sin(a), bend * BEND[0], bend * BEND[1], r, view.shape.core ? view.along(r) : 0, bend]));
      }
      if (!col) {
        const wide = !view.opts.round && view.shape.f === T.SHAPES.round.f ? 1 / Math.cos(Math.PI / cols) : 1, a = ((c - 0.5) / cols) * TAU;
        if (this.sides.size > 3000) this.sides.clear();
        this.sides.set(c, (col = [RADIUS * view.wall(c) * wide, Math.cos(a), Math.sin(a), a]));
      }
      const q = (view.shape.morph ? RADIUS * view.wall(c, row[5]) : col[0]) - h;
      return [(col[1] * row[1] - col[2] * row[2]) * q + row[3], -(col[2] * row[1] + col[1] * row[2]) * q + row[4], -row[0], col[3], row[6], row[7]];
    }

    /* Un bloque: tres contornos (base, canto y cara) unidos por los costados. Cada contorno son dos filas de puntos, de izquierda
       a derecha: la del lado de fuera y la de dentro. Con el aspecto redondeado llevan las esquinas curvas. */
    block(mesh, c, k, v, { glow = 0, squeeze = 0, dim = 0 } = {}) {
      const { view } = this, { round, modern, gradient } = view.opts, { rows, cols, rules, grid } = view.board.s, gem = rules === 'columns', k0 = Math.max(k, 0), k1 = Math.max(k + 1, 0);
      if (k1 - k0 < 0.02) return;
      let color = view.shade(view.colorOf(v), clamp(k, 0, rows - 1)).rgb;
      if (glow) color = mix(color, [255, 255, 255], Math.min(glow, 1) * 0.5);
      if (dim) color = mix(color, rgb(view.palette[8]), dim);
      const flat = !modern, high = (view.tube ? HIGH : 0.07) * (flat ? 0.35 : 1), e = 0.025, b = flat ? 0.05 : gem ? 0.26 : gradient ? 0.08 : 0.1, mid = (k0 + k1) / 2, half = ((k1 - k0) / 2) * (1 - squeeze);
      const small = grid.length > 500, S = round ? (small ? 1 : 2) : 0, M = small ? 0 : round ? 1 : 2;
      // Radio de las esquinas, igual a lo ancho que a lo hondo.
      const wide = view.tube ? (TAU * RADIUS) / cols : 1, deep = view.tube ? Math.abs(this.depth(mid + 0.5) - this.depth(mid - 0.5)) * (k1 - k0) : 1, corner = (gem ? 0.42 : 0.3) * Math.min(wide, deep);
      const ring = (inset, h) => {
        const p = [[], []], y = half * (1 - 2 * inset), qu = round ? clamp(corner / wide - inset, 0.03, 0.49 - inset) : 0, qv = round ? clamp(corner / deep - inset, 0.03, 0.49 - inset) : 0;
        const add = (u, t) => { const x = c + u; p[0].push([this.at(x, mid - y + t * 2 * half, h), [u, inset + t]]); p[1].push([this.at(x, mid + y - t * 2 * half, h), [u, 1 - inset - t]]); };
        for (let i = 0; i <= S; i++) { const a = S ? (i / S) * (Math.PI / 2) : 0; add(inset + qu * (1 - Math.cos(a)), qv * (1 - Math.sin(a))); }
        for (let i = 1; i <= M; i++) add(inset + qu + ((1 - 2 * inset - 2 * qu) * i) / (M + 1), 0);
        for (let i = S; i >= 0; i--) { const a = S ? (i / S) * (Math.PI / 2) : 0; add(1 - inset - qu * (1 - Math.cos(a)), qv * (1 - Math.sin(a))); }
        return p;
      };
      const low = ring(e, 0), edge = ring(e, high * (gem ? 0.4 : 0.72)), top = ring(b, high), n = top[0].length - 1;
      const lit = [...color, 1], dark = [...color, flat ? 0.45 : 0.6];
      const put = (a, b, c, d, x, y) => mesh.quad(a[0], b[0], c[0], d[0], [x, x, y, y], 1, [a[1], b[1], c[1], d[1]]);
      for (let i = 0; i < n; i++) put(top[0][i], top[0][i + 1], top[1][i + 1], top[1][i], lit, lit);
      for (const [p, q, tone] of [[low, edge, dark], [edge, top, lit]]) {
        for (const j of [0, 1]) for (let i = 0; i < n; i++) put(p[j][i], p[j][i + 1], q[j][i + 1], q[j][i], tone, lit);
        for (const i of [0, n]) put(p[0][i], p[1][i], q[1][i], q[0][i], tone, lit);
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
      const { view, wall, flat, hole, drift } = this, { rows, cols, mode } = view.board.s, { modern } = view.opts, empty = rgb(view.palette[0]), d = view.degradation;
      const rowOf = i => (mode === 1 ? rows - i : mode === 3 || mode === 5 ? rows - i - 1 : i), n = view.tube ? 5 : 1;
      wall.clear(); flat.clear(); hole.clear(); drift.clear(); this.copies = null;
      const ink = rgb(view.palette[9]), sum = v => v[0] + v[1] + v[2] || 1, core = view.tube && modern && view.shape.core, tiles = core && rows * cols <= 500;
      for (let i = 0; i < rows; i++) {
        const far = (view.inverted ? rows - i : i) / rows, c = mix(degrade(empty, ...d.empty, rowOf(i)), [0, 0, 0], modern ? (view.tube ? 0.72 * far : 0.25) : 0), shine = sum(degrade(ink, ...d.grid, rowOf(i))) / sum(ink), tile = tiles && mix(c, degrade(empty, 150, 0, 0), 0.3);        // baldosas alternas
        for (let j = 0; j < cols; j++) for (let q = 0; q < n; q++) {
          const a = j + q / n, b = j + (q + 1) / n;
          wall.quad(this.at(a, i, 0), this.at(b, i, 0), this.at(b, i + 1, 0), this.at(a, i + 1, 0), tiles && (i + j) % 2 === 0 ? tile : c, shine, [[a, i], [b, i], [b, i + 1], [a, i + 1]]);
        }
      }
      const rim = modern ? mix(empty, [255, 255, 255], 0.25) : ink;
      if (view.tube) {
        const near = view.inverted ? rows : 0, end = view.inverted ? 0 : rows, N = cols * n, m = 1 / n, middle = this.at(0, end, 0), other = this.at(cols / 2, end, 0), hub = middle.map((v, i) => (v + other[i]) / 2), black = [0, 0, 0];
        const back = ([x, y, z, ...way], far) => [x, y, z - far, ...way], mouth = this.depth(near);
        this.range = [mouth, this.depth(end)];
        // Infinito: el tubo se repite detrás de sí mismo, girado lo mismo que su último anillo.
        // Si el tubo es curvo, cada copia empieza donde acaba el centro de la anterior.
        if (core) {
          this.link = { z: mouth - this.range[1], turn: -view.shape.twist, bend: hub[5] };
          this.chain(BEND);
        }
        const wallColor = mix(empty, black, 0.78);
        for (let i = 0; i < N; i++) {
          const a = i * m, b = a + m;
          flat.quad(this.at(a, near, 0), this.at(b, near, 0), this.at(b, near, -0.03), this.at(a, near, -0.03), rim);       // aro de la boca
          if (core || !modern) { hole.quad(this.at(a, end, 0), this.at(b, end, 0), hub, hub, core ? black : rgb(view.palette[8])); continue; }
          // El fondo, con un aro suave por bandas. Nada se solapa: dos caras en el mismo plano parpadean. Los vértices coinciden con los de la pared.
          GLOW.forEach((v, q) => flat.quad(this.at(a, end, BAND * q), this.at(b, end, BAND * q), this.at(b, end, BAND * (q + 1)), this.at(a, end, BAND * (q + 1)), mix(black, mix(empty, [255, 255, 255], 0.2), v)));
          // Más allá el tubo sigue, cada vez más oscuro, y por él se alejan unos anillos.
          const p = this.at(a, end, INNER), q = this.at(b, end, INNER);
          hole.quad(p, q, back(q, LONG * 0.4), back(p, LONG * 0.4), [wallColor, wallColor, black, black]);
          hole.quad(back(p, LONG * 0.4), back(q, LONG * 0.4), back(q, LONG), back(p, LONG), black);
          hole.quad(back(p, LONG), back(q, LONG), back(hub, LONG), back(hub, LONG), black);
          [0.4, 1, 0.4].forEach((v, h) => drift.quad(...[[a, h], [b, h], [b, h + 1], [a, h + 1]].map(([x, y]) => this.at(x, end, INNER + 0.002 + 0.011 * y)), empty.map(x => x * v), 0.99));
        }
      } else {
        const box = (c0, c1, k0, k1) => { const p = [[c0, k0], [c1, k0], [c1, k1], [c0, k1]], f = p.map(q => this.at(...q, 0.08)), b = p.map(q => this.at(...q, 0)); flat.quad(...f, rim); for (let i = 0; i < 4; i++) flat.quad(f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i], mix(rim, [0, 0, 0], 0.35)); };
        box(-0.25, cols + 0.25, rows, rows + 0.25);
        if (T.hasWalls(mode)) { box(-0.25, 0, 0, rows); box(cols, cols + 0.25, 0, rows); }
        else for (let i = 0; i < rows; i++) for (const x of [-0.2, cols + 0.1]) box(x, x + 0.1, i + 0.3, i + 0.7);
      }
      wall.send(); flat.send(); hole.send(); drift.send();
    }

    // Las repeticiones del infinito, con la curva hacia `to`.
    chain(to) {
      const { z, turn, bend } = this.link, next = roll(z, turn);
      let model = WORLD;
      next[12] = bend * to[0]; next[13] = bend * to[1];
      this.copies = COPIES.map((tone, i) => { if (i) model = mul(model, next); return { tone, last: i === COPIES.length - 1, model }; });
    }
    // Formas animadas, como en la pantalla: las curvas se balancean y la metamorfosis y las torsiones de la caracola avanzan.
    move(t, on) {
      const { shape, tube, opts, board } = this.view, kind = !on || !tube ? 0 : shape.morph ? 3 : shape.wind ? 2 : shape.bend ? 1 : 0;
      if (kind) this.flex = { kind, flow: (t / T.FLOW) % 1, cols: opts.round ? 0 : board.s.cols, wind: shape.wind ?? 0, to: shape.bend ? [BEND[0] * Math.cos(t / 5200), -0.149 * Math.sin(t / 3900 - 0.7)] : BEND };
      else if (this.flex) this.flex = null; else return;
      if (this.copies) this.chain(kind ? this.flex.to : BEND);
    }
    // Lo mismo que hace el sombreador, para lo que no es parte del tubo: números y chispas.
    moved(p) {
      const { flex: f, view } = this, [x, y, z, a, d, b] = p;
      if (!f || d === undefined) return [x, y, z];
      let u = x - b * BEND[0], v = y - b * BEND[1];
      if (f.kind === 3) { const q = view.shape.morph(a, d + f.flow) / view.shape.morph(a, d); u *= q; v *= q; }
      if (f.kind === 2) { const t = f.wind * (Math.sin((d + f.flow) * TAU) - Math.sin(f.flow * TAU) - Math.sin(d * TAU)), c = Math.cos(t), s = Math.sin(t); [u, v] = [u * c + v * s, v * c - u * s]; }
      return [u + b * f.to[0], v + b * f.to[1], z];
    }

    update(view, sec, hidden, stretch = 1, alive = false) {
      const { s } = view.board, { rows, cols, grid, cur, mate } = s, t = (view.time += s.state === 'paused' ? 0 : sec * 1000);
      this.view = view; this.stretch = stretch;
      view.flow = 0;                             // la malla es siempre la de la forma quieta
      if (view.clear && !s.clearing) view.clear = null;
      if (view.overAt && s.state !== 'stopped') view.overAt = 0;
      view.shape = T.SHAPES[view.opts.shape] ?? T.SHAPES.round;
      view.chase(sec);
      const { modern, gradient, round } = view.opts, look = [view.stamp, view.opts.shape, round, modern, gradient, view.opts.turn, view.opts.small, rows, cols, s.mode, s.rules, stretch].join();
      if (this.wall.key !== look) { this.wall.key = look; this.known = new Map(); this.sides = new Map(); this.cells = []; this.buildWall(); }
      this.move(t, alive);
      this.look = modern ? (gradient ? 2 : 1) : 0;
      this.kind = [round && s.rules !== 'columns' ? 1 : 0, !view.tube && s.rules === 'columns' ? 1 : 0, view.inverted ? 0 : 1];
      this.shine(sec, t);

      const { smooth, effects } = view.opts, sh = view.shift && t - view.shift.at < view.shift.ms && smooth ? view.shift : null, back = sh ? 1 - ease((t - sh.at) / sh.ms) : 0;
      const dead = view.overAt ? (t - view.overAt) / 700 : 0;
      for (const [k, at] of view.flash) if (t - at >= 220) view.flash.delete(k);
      const calm = !sh && !view.clear && (!view.flash.size || !modern) && (!dead || dead > 1.1) && !grid.includes(T.MAGIC), key = calm ? `${look} ${hidden} ${dead > 0} ${grid}` : null;
      if (key === null || this.blocks.key !== key) {
        this.blocks.key = key;
        this.blocks.clear();
        if (!hidden) grid.forEach((v, k) => {
          if (!v) return;
          const i = Math.floor(k / cols), j = k % cols, o = {}, at = view.flash.get(k);
          if (at !== undefined && modern) o.glow = (1 - (t - at) / 220) * 0.6;
          if (view.clear?.cells.has(k)) {
            const e = t - view.clear.at;
            let far = Math.abs(j - view.clear.start);
            if (!T.hasWalls(s.mode)) far = Math.min(far, cols - far);
            if (modern && effects) { o.glow = clamp((e - far * (260 / cols)) / 150, 0, 1); o.squeeze = ease(clamp((e - 430) / 250, 0, 1)) * 0.94; }
            else if (Math.floor(e / 170) % 2 === 0) o.dim = 0.55;
          }
          if (dead) o.dim = clamp(dead * 1.6 - (1 - i / rows) * 0.6, 0, 0.62);
          // Los bloques que no han cambiado se copian tal cual.
          const y = i - (sh ? sh.d[k] * back : 0), same = `${view.colorOf(v)} ${y} ${o.glow} ${o.squeeze} ${o.dim}`, was = this.cells[k];
          if (was?.same === same) return this.blocks.add(was.data);
          const from = this.blocks.n;
          this.block(this.blocks, j, y, v, o);
          this.cells[k] = { same, data: this.blocks.v.slice(from * FLOATS, this.blocks.n * FLOATS) };
        });
        this.blocks.send();
      }

      this.piece.clear(); this.glass.clear();
      this.marks = [];
      const falling = !hidden && !s.anim.on && s.state !== 'stopped', live = s.state === 'started';
      const one = (p, x, y, who) => {
        this.pieceAt(p.m, x, y, (c, k, v) => this.block(this.piece, c, k, v));
        if (view.opts.ghost && live) view.board.as(who, () => this.pieceAt(p.m, p.x, view.board.landing(), (c, k, v) => this.ghost(c, k, v)));
        if (live) this.mark(p, x);
      };
      const me = view.hand ?? 0;
      if (falling && mate) [[cur, view.x, view.y, me], [mate.cur, view.other.x, view.other.y, 1 - me]].forEach(([p, x, y, who]) => { const at = this.badge(p, x, y); if (at) this.marks.push([this.badges[who], at]); });
      if (falling && cur.y > -5 && !view.clear) one(cur, view.x, view.y, me);
      if (falling && mate) one(mate.cur, view.other.x, view.other.y, 1 - me);
      if (!hidden) this.light(sec, t);
      this.piece.send(); this.glass.send();
    }

    // Luz del fondo y onda por la pared, al hacer líneas, y el tubo que se enciende al empezar.
    shine(sec, t) {
      const { view } = this, { effects } = view.opts, near = view.inverted ? view.board.s.rows : 0;
      view.pulse *= Math.exp(-sec * 3);
      this.hot = [...mix(rgb(view.palette[0]), [255, 255, 255], 0.55).map(v => v / 255), effects && view.tube && view.pulse > 0.02 ? view.pulse * 0.5 : 0];
      view.waves = view.waves.filter(w => t - w.at < 520);
      const w = view.waves.at(-1), f = w ? ease((t - w.at) / 520) : 0;
      this.wave = w && view.tube ? [this.depth(w.k) + (this.depth(near) - this.depth(w.k)) * f, (1 - f) * 0.5] : [0, 0];
      this.reveal = effects && view.tube && t < 700 ? MOUTH + ease(t / 700) * (this.range[1] + LONG) : 99;
    }
    // Chispas y estela, en transparente.
    light(sec, t) {
      const { view, glass } = this, { cols, rows } = view.board.s, tr = view.trail;
      for (const p of view.sparks) {
        const k = Math.floor(p.k / cols) + 0.5, [x, y, z] = this.moved(this.at((p.k % cols) + 0.5, k, HIGH)), len = Math.hypot(x, y) || 1, any = a => (Math.random() - 0.5) * a, inward = view.tube ? 0.35 + Math.random() * 0.6 : 0;
        this.sparks.push({ p: [x, y, z], v: [(-x / len) * inward + any(0.7), (-y / len) * inward + any(0.7) + (view.tube ? 0 : 0.4), 0.1 + Math.random() * 0.4], color: mix(view.shade(view.colorOf(p.v), Math.floor(k)).rgb, [255, 255, 255], 0.42), size: (0.004 + Math.random() * 0.007) * Math.max(1, -z), age: 0, life: p.life });
      }
      view.sparks = [];
      this.sparks = this.sparks.filter(q => {
        if ((q.age += sec) > q.life) return false;
        if (!view.tube) q.v[1] -= 1.6 * sec;
        q.p = q.p.map((v, i) => v + q.v[i] * sec);
        const [x, y, z] = q.p, d = q.size;
        glass.quad([x - d, y - d, z], [x + d, y - d, z], [x + d, y + d, z], [x - d, y + d, z], q.color, 0.98 * (1 - q.age / q.life));
        return true;
      });
      if (!tr) return;
      const f = 1 - (t - tr.at) / 190, box = T.bounds(tr.m), from = Math.max(0, tr.from + box.u), to = tr.to + box.u;
      if (f <= 0 || to <= from) { if (f <= 0) view.trail = null; return; }
      const color = view.shade(view.colorOf(tr.m.find(v => v)), 0).rgb, steps = Math.ceil(to - from), n = view.tube ? 3 : 1;
      for (let j = box.l; j <= box.r; j++) for (let i = 0; i < steps; i++) for (let q = 0; q < n; q++) {
        const c = ((tr.x + j + cols) % cols) + q / n, a = Math.min(from + i, rows), b = Math.min(from + i + 1, to, rows);
        glass.quad(this.at(c, a, 0.01), this.at(c + 1 / n, a, 0.01), this.at(c + 1 / n, b, 0.01), this.at(c, b, 0.01), color, f * 0.4);
      }
    }
    // En cooperativo, dónde va el número de cada pieza.
    badge(p, x, y) {
      const { cols, rows } = this.view.board.s, spots = p.m.flatMap((v, k) => (v && y + (k >> 2) > -0.5 ? [k] : []));
      if (!spots.length) return null;
      const box = T.bounds(p.m), mid = [(box.l + box.r) / 2, (box.u + box.d) / 2], far = k => Math.hypot((k & 3) - mid[0], (k >> 2) - mid[1]), k = spots.reduce((a, b) => (far(b) < far(a) - 0.01 ? b : a));
      return this.moved(this.at((((x + (k & 3)) % cols) + cols) % cols + 0.5, clamp(y + (k >> 2) + 0.5, 0, rows), HIGH + 0.035));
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
    labels(seat, map, hidden, message, ink, won) {
      const { view } = seat, s = view.board.s, paper = view.palette[11], font = (g, size, weight = 800) => { g.font = `${weight} ${size}px Saira, sans-serif`; };
      const lines = T.t(s.rules === 'columns' ? 'jewels' : 'lines');
      this.stats.paint([s.score, s.level, s.lines, won, ink, T.lang].join(), g => {
        g.fillStyle = ink; g.textAlign = 'right';
        const list = [[s.score, T.t('score')], [s.level, T.t('level')], [s.lines, lines]];
        if (won !== null) list.push([won, T.t('won')]);
        const z = won === null ? 1 : 0.76;
        list.forEach(([v, l], i) => { font(g, (String(v).length > 6 ? 50 : 64) * z); g.fillText(v, 246, (62 + i * 126) * z); font(g, 27 * (z + 1) / 2, 500); g.fillText(l, 246, (95 + i * 126) * z, 240); });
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
        font(g, 42, 500);
        const lines = message.flatMap((text, i) => (i ? wrap(g, text, w - 100) : [text])), step = Math.min(84, (h - 130) / lines.length);
        lines.forEach((text, i) => { let z = i ? Math.min(42, step * 0.72) : 86; do font(g, z--, i ? 500 : 800); while (g.measureText(text).width > w - 100); g.fillText(text, w / 2, h / 2 + (i - (lines.length - 1) / 2) * step); });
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

    // ¿Deja el navegador hacer una capa propia (WebXR Layers)? En las Pico 4 se ve más nítida que la normal.
    static get layers() { try { return 'createProjectionLayer' in XRWebGLBinding.prototype; } catch { return false; } }

    /* Con la nitidez alta y con la automática se entra con la capa propia. Si falla, se prueba enseguida con la normal. Los intentos se apuntan en el disco
       antes de empezar, porque hay visores en los que un fallo cierra el navegador entero: tras dos seguidos, se usa siempre la normal. */
    async enter() {
      if (this.on || this.busy) return;
      this.busy = true; this.failed = false;
      try {
        let own = ['high', 'auto'].includes(this.host.cfg.vr.sharp) && VR.layers && !this.burnt;
        if (own) { this.tries = await tries.read(); own = this.tries < 2; }
        if (own) {
          await tries.write(this.tries + 1);
          try { return await this.begin(true); } catch (e) {
            if (e.name === 'NotAllowedError') { await tries.write(this.tries); throw e; }
            console.warn('VR, capa propia', e); this.burnt = true;
          }
        }
        await this.begin(false);
      } catch (e) { console.warn('VR', e); this.failed = true; } finally { this.busy = false; }
    }
    // Vuelve a dar una oportunidad a la capa propia.
    retry() { this.burnt = false; this.tries = 0; tries.write(0); }

    async begin(own) {
      const session = await navigator.xr.requestSession('immersive-vr', own ? { optionalFeatures: ['layers'] } : undefined);
      // El cierre se escucha desde el principio: si llega a medio preparar, algunas esperas no terminarían nunca.
      let quit, ended = false;
      const closed = new Promise((_, no) => { quit = no; }), wait = p => Promise.race([p, closed, new Promise((_, no) => setTimeout(no, 8000, new Error('el visor no responde')))]);
      closed.catch(() => {});
      session.addEventListener('end', () => {
        ended = true; quit(new Error('el visor cerró la sesión'));
        if (this.session !== session) return;
        if (this.sharp && this.sharp.frames < 72) this.burnt = this.failed = true;      // se cerró nada más empezar
        this.tell(); this.sharp?.drop(); this.own = !!own; this.on = false; this.session = this.sharp = null; this.host.left();
      });
      try {
        this.setup(); this.sharp = null;
        await wait(this.gl.makeXRCompatible?.());
        if (own) this.sharp = new Sharp(this.gl, session); else session.updateRenderState({ baseLayer: this.layer(session), depthNear: 0.1, depthFar: 30 });
        this.space = await wait(session.requestReferenceSpace('local'));
        if (own) try { if ([...(session.supportedFrameRates ?? [])].includes(72)) await wait(session.updateTargetFrameRate(72)); } catch { /* se queda con el suyo */ }
        if (ended) await closed;
      } catch (e) { this.sharp = null; if (!ended) await Promise.race([session.end().catch(() => {}), new Promise(ok => setTimeout(ok, 1000))]); throw e; }
      this.session = session; this.size = this.from = null;
      this.on = true;
      this.base = null;
      this.held = new Map(); this.keyboards = new Map(); this.typed = new Map();
      this.row = 0; this.open = false; this.over = false; this.aimed = -1;
      this.pace = { n: 0 }; this.stage = this.host.cfg.vr.sharp === 'auto' ? 'max' : this.host.cfg.vr.sharp;
      session.addEventListener('visibilitychange', () => { this.pace.last = undefined; if (session.visibilityState !== 'visible') this.host.pause(true); });
      this.meter = { at: 0, n: 0, sum: 0, good: 0, chosen: this.host.cfg.vr.sharp, drops: [], note: own || this.host.cfg.vr.sharp !== 'high' || VR.layers ? null : 'vrNoOwn' };
      this.host.entered();
      const loop = (now, frame) => { if (!this.on || this.session !== session) return; session.requestAnimationFrame(loop); this.gauge(now); this.lag(now); this.frame(frame); };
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
      this.veil = build(gl, COVER, VEIL); this.tint = gl.getUniformLocation(this.veil, 'tint'); this.bare = gl.createVertexArray();
      this.big = null;
      this.at = Object.fromEntries(['model', 'view', 'proj', 'mode', 'line', 'look', 'kind', 'hot', 'wave', 'range', 'tone', 'reveal', 'flex', 'bend'].map(n => [n, gl.getUniformLocation(p, n)]));
      this.scenes = [new Scene(gl), new Scene(gl)];
      this.rings = new Mesh(gl); this.beam = new Mesh(gl);
      this.menu = new Panel(gl, 640, 760, 0.62); this.bar = new Panel(gl, 1024, 230, 0.9);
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

      const { seats, me, cfg, match } = host, two = seats.length > 1, own = two ? me : 0, pair = two && host.pair, list = [], menu = this.list(), hidden = match.paused && !menu?.[this.row]?.look;
      const away = cfg.vr.distance / 100 - MOUTH, models = [];
      seats.forEach((seat, i) => {
        const scene = this.scenes[i], mine = i === own;
        models[i] = mul(this.base, pair ? place(i ? -0.8 : 0.8, 0, -away - 0.55, i ? 0.22 : -0.22) : mine ? place(two ? -0.42 : 0, 0, -away - (two ? 0.4 : 0)) : place(0.98, 0, -away - 0.7, -0.3));
        scene.update(seat.view, ms / 1000, hidden, cfg.vr.depth / 100, cfg.vr.animate);
        scene.labels(seat, cfg.play.map, hidden, menu ? null : this.message(seat, mine), host.ink, two ? match.keep.won[i] : null);
        const w = seat.view.tube ? RADIUS + 0.24 : 0.7, put = (panel, ...a) => list.push([panel, mul(models[i], place(...a))]);
        if (mine && menu) {
          this.board = pair ? mul(this.base, place(0, 0, -0.95)) : two ? mul(this.base, place(0.26, 0, -0.95, -0.2)) : mul(models[i], place(-0.57, -0.02, -MOUTH + 0.1, 0.5));
          list.push([this.menu, this.board]);
        }
        // Con dos personas aquí, la pieza siguiente va por dentro, a la vista; contra un rival, la pieza siguiente al lado y las cuentas debajo.
        if (pair) { put(scene.stats, i ? -0.2 : 0.2, seat.view.tube ? -0.95 : -1.1, -MOUTH); put(scene.side, i ? w - 0.1 : 0.1 - w, 0.15, -MOUTH); }
        else {
          if (!mine) put(scene.stats, 0, seat.view.tube ? -0.95 : -1.1, -MOUTH); else if (two) put(scene.stats, 0, seat.view.tube ? -0.95 : -1.1, -MOUTH); else if (!menu) put(scene.stats, -w, 0.28, -MOUTH, 0.35);
          if (mine && !(two && menu)) two ? put(scene.side, -w, 0.15, -MOUTH, 0.35) : put(scene.side, w, 0.15, -MOUTH, -0.35);
        }
        for (const [panel, [x, y, z]] of scene.marks) put(panel, x, y, z);
        if (scene.pop.shown) put(scene.pop, 0, 0.16, -MOUTH + 0.02);
        if (scene.note.shown) put(scene.note, 0, 0, -MOUTH + 0.06);
      });

      if (menu) { this.paintMenu(menu, seats[0].view); this.point(frame, menu); } else this.beam.clear();
      if (host.rewinding) { this.paintBar(seats[0].view); list.push([this.bar, mul(models[own], place(0, -0.5, -MOUTH + 0.14))]); }
      this.around(seats[0].view);
      const pal = seats[0].view.palette, sky = rgb(pal[8]).map(v => (v / 255) * 0.75), line = rgb(pal[9]).map(v => v / 255);
      const clear = () => { gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(...sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
      const paint = eye => {
        gl.useProgram(this.program);
        gl.uniform4f(this.at.line, ...line, 0.9);
        gl.uniformMatrix4fv(this.at.proj, false, eye.projectionMatrix);
        gl.uniformMatrix4fv(this.at.view, false, eye.transform.inverse.matrix);
        const draw = (mode, mesh, model) => { gl.uniform1i(this.at.mode, mode); gl.uniformMatrix4fv(this.at.model, false, model); mesh.draw(); };
        gl.disable(gl.BLEND); gl.depthMask(true);
        // Cada tablero, con sus luces, y en el infinito también sus repeticiones, de lejos a cerca.
        const once = [{ tone: 1, last: true }], each = fn => models.forEach((m, i) => {
          const s = this.scenes[i];
          gl.uniform1i(this.at.look, s.look); gl.uniform3f(this.at.kind, ...s.kind); gl.uniform4f(this.at.hot, ...s.hot); gl.uniform2f(this.at.wave, ...s.wave); gl.uniform2f(this.at.range, ...s.range); gl.uniform1f(this.at.reveal, s.reveal); this.pose(s.flex);
          for (const copy of (s.copies ?? once).slice().reverse()) { gl.uniform1f(this.at.tone, copy.tone); fn(s, copy.model ? mul(m, copy.model) : m, copy); }
        });
        each((s, m, copy) => { draw(0, s.wall, m); draw(2, s.flat, m); if (copy.last) draw(2, s.hole, m); draw(1, s.blocks, m); draw(1, s.piece, m); });
        gl.enable(gl.BLEND); gl.depthMask(false);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(this.at.tone, 1); this.pose(null);
        if (this.rings.n) draw(2, this.rings, this.base);
        each((s, m) => draw(2, s.glass, m));
        gl.blendFunc(gl.ONE, gl.ONE);                          // los anillos del fondo suman luz
        models.forEach((m, i) => {
          const { drift, view, flex } = this.scenes[i], go = view.opts.effects ? (view.time / 2600) % 1 : 0;
          this.pose(flex);
          if (drift.n) for (let q = 0; q < 4; q++) { const d = (q + (view.inverted ? 1 - go : go)) / 4; gl.uniform1f(this.at.tone, 0.75 * (1 - d) * Math.min(1, d * 5)); draw(2, drift, mul(m, roll(-LONG * d, 0))); }
        });
        gl.uniform1f(this.at.tone, 1); this.pose(null);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);          // los lienzos llevan el color ya multiplicado
        for (const [panel, m] of list) { gl.bindTexture(gl.TEXTURE_2D, panel.tex); draw(3, panel.mesh, m); }
        if (this.beam.n) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); draw(2, this.beam, WORLD); }
        const veil = T.VEILS[host.cfg.stereo.ghost];
        if (veil) {
          gl.useProgram(this.veil); gl.uniform3f(this.tint, ...T.VEIL.map(v => v / 255)); gl.bindVertexArray(this.bare);
          gl.disable(gl.DEPTH_TEST); gl.blendColor(0, 0, 0, veil); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
          gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
        }
      };
      if (this.sharp) {
        try {
          [this.size, this.from] = this.sharp.draw(pose.views, clear, paint, v => this.larger(v));
          if (this.sharp.frames === 72) tries.write((this.tries = 0));
        } catch (e) {
          // No se puede seguir con la capa normal sin pedir otra sesión: se sale, y al volver a entrar se usa esa.
          console.warn('VR, capa propia', e); this.burnt = this.failed = true; this.sharp = null;
          session.end().catch(() => {});
        }
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
        clear();
        for (const eye of pose.views) {
          const v = layer.getViewport(eye);
          if (!v?.width) continue;
          const big = this.larger(v);
          this.size = [v.width, v.height]; this.from = big && [big.w, big.h];
          gl.bindFramebuffer(gl.FRAMEBUFFER, big ? big.many : layer.framebuffer);
          if (big) { gl.viewport(0, 0, big.w, big.h); clear(); } else gl.viewport(v.x, v.y, v.width, v.height);
          paint(eye);
          big?.shrink(layer.framebuffer, v);
        }
      }
      gl.depthMask(true);
      gl.bindVertexArray(null);
    }

    // Le dice al sombreador cómo se mueve ahora la forma de un tablero.
    pose(f) { const { gl, at } = this; gl.uniform4f(at.flex, f?.kind ?? 0, f?.flow ?? 0, f?.cols ?? 0, f?.wind ?? 0); gl.uniform4f(at.bend, ...BEND, ...(f?.to ?? BEND)); }

    // Los anillos tenues del fondo de la página, con la forma del tubo: lejos, detrás de todo y quietos.
    around(view) {
      const { rings, host } = this, key = [host.ink, host.cfg.colors.preset, view.stamp, view.opts.shape].join();
      if (rings.key === key) return;
      rings.key = key; rings.clear();
      if (host.cfg.colors.preset !== 'black') for (let i = 0; i < 6; i++) {
        const { f } = view.shape, q = 4.6 * 1.2 ** i, w = 0.012 * (1 + i / 3), at = (a, d) => [Math.cos(a) * (q + d) * f(a), Math.sin(a) * (q + d) * f(a), -7];
        for (let j = 0; j < 96; j++) { const a = (j / 96) * TAU, b = ((j + 1) / 96) * TAU; rings.quad(at(a, -w), at(b, -w), at(b, w), at(a, w), rgb(host.ink), 0.13 - i * 0.012); }
      }
      rings.send();
    }

    // Lo que se ha usado de verdad y a qué ritmo, para contarlo al salir: hay navegadores que no dan lo que se les pide.
    gauge(now) {
      const { meter: m } = this, ms = now - m.at;
      m.at = now;
      if (ms <= 0 || ms > 200) return;      // ni pausas largas ni el primer fotograma
      m.n++; m.sum += ms;
      if (ms < (1000 / (this.session.frameRate || 72)) * 1.3) m.good += ms;
    }
    tell() {
      const { meter: m, size } = this;
      if (!m || !size || (m.n < 30 && !m.drops.length)) return;
      (this.reports ??= {})[m.chosen] = { chosen: m.chosen, way: this.from ? 'vrBig' : this.sharp && this.stage === 'high' ? 'vrOwn' : 'vrBase', note: m.note, drops: m.drops, size, fps: m.n ? Math.round((1000 * m.n) / m.sum) : 0, good: m.n && this.session.frameRate ? Math.round((100 * m.good) / m.sum) : null };
    }

    /* La nitidez elegida se mantiene, salvo que el juego casi se pare. En automática se empieza por la máxima y se baja mientras no se
       llegue a unos fotogramas por segundo que a este juego le bastan. */
    lag(now) {
      const { pace } = this, auto = this.meter.chosen === 'auto', gap = now - pace.last;
      pace.last = now;
      if (!(gap < 3000)) { pace.at = now + 2000; pace.n = 0; return; }      // al empezar y tras una pausa larga se dan dos segundos
      if (now < pace.at) return;
      if (!pace.n++) { pace.from = now; return; }
      const ms = now - pace.from;
      if (ms < (auto ? 3000 : 5000)) return;
      const fps = (1000 * (pace.n - 1)) / ms;
      pace.n = 0;
      if (fps < (auto ? ENOUGH : STUCK)) this.lower(fps);
    }
    lower(fps) {
      const { stage, meter, pace } = this;
      if (stage === 'normal' || (stage === 'max' && !this.from) || (stage === 'high' && !this.sharp)) return;      // no hay de dónde bajar
      this.stage = stage === 'max' && this.sharp ? 'high' : 'normal';
      if (this.sharp) { this.sharp.fresh = 0; if (this.stage === 'normal') this.sharp.ease(); }
      this.big?.drop(); this.big = null;
      meter.drops.push([stage, Math.round(fps)]); meter.n = meter.sum = meter.good = 0;      // la cuenta es la de lo que queda puesto
      pace.last = undefined;
    }

    // El lienzo grande de la nitidez máxima, si hace falta.
    larger(v) {
      const { gl } = this, zoom = Math.min(1.5, FULL / v.width);
      if (this.stage !== 'max' || zoom < 1.1) return null;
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
      if (!host.over) return [title, ...why];
      return [title, ...(host.placed ? [host.placed] : []), host.asked, ...(host.canRewind() ? [T.t('vrRewind')] : []), T.t('vrMenu'), T.t('vrLeave')];
    }

    // El menú que se usa con las gafas puestas: en pausa, o al terminar si se pide. Las filas las pone main.js.
    list() {
      const { host } = this, on = !host.rewinding && (host.ended || host.match.paused || (this.open && host.over));
      if (!on) { if (this.showing) { this.showing = false; host.shut(); } if (!host.over) this.open = false; return null; }
      if (!this.showing) { this.showing = true; this.page = null; }
      const menu = host.menu();
      if (this.page !== menu.page) { this.page = menu.page; this.row = menu.first ?? 0; this.aimed = null; }
      this.row = Math.min(this.row, menu.length - 1);
      this.arrange(menu);
      return menu;
    }
    get tuning() { return this.on && !!this.showing && !!this.host.menu()[this.row]?.music; }
    // Dónde va cada cosa del menú, en píxeles de su lienzo: arriba el texto, luego el código, las teclas y las filas.
    arrange(menu) {
      const { w, h, canvas } = this.menu, key = [menu.page, menu.length, T.lang, menu.big, menu.text].join('|');
      if (this.plan?.key === key) return;
      const g = canvas.getContext('2d'), cells = menu.filter(m => m.cell).length, side = 72;
      g.font = '500 25px Saira, sans-serif';
      const text = (menu.text ?? []).flatMap(p => wrap(g, p, w - 56)), code = 64 + text.length * 31 + (text.length ? 10 : 0), top = code + (menu.big ? 100 : 0), rows = top + Math.ceil(cells / 8) * side, step = Math.min(50, (h - rows - 50) / (menu.length - cells));
      this.plan = { key, text, code, spots: menu.map((m, i) => (m.cell ? [28 + (i % 8) * 73, top + Math.floor(i / 8) * side, 73, side] : [12, rows + (i - cells) * step, w - 24, step])) };
    }
    // Joystick: la fila o tecla más cercana en esa dirección; al final se vuelve al principio.
    walk(dx, dy) {
      const { spots } = this.plan, mid = ([x, y, w, h]) => [x + w / 2, y + h / 2], [x, y] = mid(spots[this.row]);
      let best = -1, near = Infinity;
      spots.forEach((q, i) => {
        const [a, b] = mid(q), along = (a - x) * dx + (b - y) * dy, off = Math.abs((a - x) * dy) + Math.abs((b - y) * dx);
        if (along > 5 && (dy || off < 5) && along * 4 + off < near) { near = along * 4 + off; best = i; }
      });
      if (best < 0 && dy) best = dy > 0 ? 0 : spots.length - 1;
      if (best >= 0) this.row = best;
    }
    // Apuntar con un mando elige la fila. Si no se apunta al menú, manda el joystick.
    point(frame, menu) {
      const { beam } = this, m = this.board, { wide, high, w: across, h } = this.menu;
      beam.clear(); this.aims = {};
      let aim = -1;
      for (const source of this.session.inputSources) {
        const pose = source.targetRaySpace && source.targetRayMode === 'tracked-pointer' && frame.getPose(source.targetRaySpace, this.space);
        if (!pose) continue;
        const q = pose.transform.matrix, o = [q[12], q[13], q[14]], d = [-q[8], -q[9], -q[10]], away = o.map((v, i) => v - m[12 + i]);
        const into = (v, k) => v[0] * m[k * 4] + v[1] * m[k * 4 + 1] + v[2] * m[k * 4 + 2], far = -into(away, 2) / into(d, 2);
        const x = into(away, 0) + into(d, 0) * far, y = into(away, 1) + into(d, 1) * far, hit = far > 0 && far < 5 && Math.abs(x) < wide / 2 && Math.abs(y) < high / 2;
        if (!hit) continue;
        const end = o.map((v, i) => v + d[i] * far), w = 0.0015;
        for (const [a, b] of [[0, w], [w, 0]]) beam.quad([o[0] - a, o[1] - b, o[2]], [o[0] + a, o[1] + b, o[2]], [end[0] + a, end[1] + b, end[2]], [end[0] - a, end[1] - b, end[2]], [255, 255, 255], 0.5);
        const p = (u, v) => o.map((_, i) => m[12 + i] + m[i] * (x + u) + m[4 + i] * (y + v) + m[8 + i] * 0.004), z = 0.006;
        beam.quad(p(-z, 0), p(0, z), p(z, 0), p(0, -z), [255, 255, 255], 0.98);
        const u = (x / wide + 0.5) * across, v = (0.5 - y / high) * h, at = this.plan.spots.findIndex(([a, b, c, e]) => u >= a && u < a + c && v >= b && v < b + e);
        if (at >= 0) { aim = at; this.aims[source.handedness] = { row: at, dir: u >= 288 && u < 460 ? -1 : 1 }; }
      }
      beam.send();
      // Lo que se esté señalando al abrirlo no cuenta: un mando en reposo no debe elegir nada.
      if (aim !== this.aimed) { const first = this.aimed === null; this.aimed = aim; if (!first && aim >= 0 && aim < menu.length) this.row = aim; }
    }
    paintMenu(menu, view) {
      const { ink } = this.host, { plan } = this, paper = view.palette[11], hot = view.shade(4, 0);
      this.menu.paint([ink, paper, view.stamp, plan.key, this.row, menu.title, ...menu.map(m => `${m.label}:${m.value ?? ''}`)].join('|'), (g, w, h) => {
        const text = (s, x, y, room, size, weight = 500) => { do g.font = `${weight} ${size--}px Saira, sans-serif`; while (g.measureText(s).width > room && size > 12); g.fillText(s, x, y); };
        g.fillStyle = paper; g.globalAlpha = 0.93; g.beginPath(); g.roundRect(0, 0, w, h, 28); g.fill(); g.globalAlpha = 1;
        g.textBaseline = 'middle'; g.fillStyle = ink; g.textAlign = 'left';
        text(menu.title, 28, 34, w - 56, 34, 800);
        plan.text.forEach((line, i) => text(line, 28, 78 + i * 31, w - 56, 25));
        if (menu.big) { g.textAlign = 'center'; text([...menu.big].join(' '), w / 2, plan.code + 46, w - 56, 78, 800); }
        menu.forEach((m, i) => {
          const [x, top, wide, step] = plan.spots[i], y = top + step / 2, on = i === this.row;
          if (m.gap && i) { g.globalAlpha = 0.25; g.fillRect(28, top - 1, w - 56, 2); g.globalAlpha = 1; }
          if (m.cell) { g.globalAlpha = 0.1; g.beginPath(); g.roundRect(x + 4, top + 4, wide - 8, step - 8, 12); g.fill(); g.globalAlpha = 1; }
          if (on) { g.fillStyle = hot.base; g.globalAlpha = 0.28; g.beginPath(); g.roundRect(x + (m.cell ? 4 : 0), top + 2, wide - (m.cell ? 8 : 0), step - 4, 12); g.fill(); g.globalAlpha = 1; g.strokeStyle = hot.base; g.lineWidth = 3; g.stroke(); g.fillStyle = ink; }
          if (m.cell) { g.textAlign = 'center'; return text(m.label, x + wide / 2, y + 2, wide, 38, 800); }
          g.textAlign = 'left';
          if (m.turn) {
            g.font = '500 21px Saira, sans-serif';
            const two = g.measureText(m.label).width > 270 ? wrap(g, m.label, 270) : null;        // los nombres largos, en dos líneas
            if (two?.length === 2) { text(two[0], 28, y - 10, 270, 20); text(two[1], 28, y + 11, 270, 20); } else text(m.label, 28, y, 262, 27);
          } else text(m.label, 28, y, w - 90, 27, 800);
          if (m.more) { g.textAlign = 'center'; text('›', 612, y - 2, 30, 36, 800); }
          if (m.value === undefined) return;
          g.textAlign = 'center';
          g.font = '800 21px Saira, sans-serif';
          if (g.measureText(m.value).width <= 268) text(m.value, 460, y, 268, 27, 800);
          else {
            const words = m.value.split(' '), first = [];
            while (first.join(' ').length < m.value.length / 2 - 2) first.push(words.shift());
            text(first.join(' '), 460, y - 10, 268, 20, 800); text(words.join(' '), 460, y + 11, 268, 20, 800);
          }
          if (on && m.turn) { text('‹', 312, y - 2, 30, 36, 800); text('›', 612, y - 2, 30, 36, 800); }
        });
        g.globalAlpha = 0.8; g.textAlign = 'center'; text(T.t('vrMenuHelp'), w / 2, h - 26, w - 40, 22); g.globalAlpha = 1;
      });
    }
    // La barra del epílogo: por dónde va la cinta y qué hace cada botón.
    paintBar(view) {
      const { ink } = this.host, paper = view.palette[11], hot = view.shade(4, 0).base, { where, at } = this.host.tape(), x = Math.round(at * 960);
      this.bar.paint([ink, paper, hot, T.lang, where, x].join('|'), (g, w, h) => {
        g.fillStyle = paper; g.globalAlpha = 0.93; g.beginPath(); g.roundRect(0, 0, w, h, 28); g.fill(); g.globalAlpha = 1;
        g.textBaseline = 'middle'; g.fillStyle = ink; g.textAlign = 'left';
        g.font = '800 46px Saira, sans-serif'; g.fillText(T.t('epilogue'), 32, 46);
        g.textAlign = 'right'; g.font = '500 38px Saira, sans-serif'; g.fillText(where, w - 32, 46);
        g.globalAlpha = 0.25; g.fillRect(32, 92, w - 64, 10); g.globalAlpha = 1;
        g.fillStyle = hot; g.fillRect(32, 92, x, 10); g.beginPath(); g.arc(32 + x, 97, 16, 0, TAU); g.fill();
        g.fillStyle = ink; g.textAlign = 'center'; g.font = '500 32px Saira, sans-serif';
        const lines = wrap(g, T.t('vrTape'), w - 64);
        lines.forEach((line, i) => g.fillText(line, w / 2, 172 + (i - (lines.length - 1) / 2) * 40));
      });
    }

    // Mandos de las gafas, con los números de botón de WebXR: 0 gatillo, 1 lateral, 3 joystick, 4 A o X, 5 B o Y.
    buttons() {
      const { host } = this;
      for (const source of this.session.inputSources) {
        const pad = source.gamepad;
        if (!pad) continue;
        const id = source.handedness, was = this.held.get(id) ?? {}, stick = pad.axes.length > 2 ? 2 : 0, x = pad.axes[stick] ?? 0, y = pad.axes[stick + 1] ?? 0, on = i => !!pad.buttons[i]?.pressed;
        const flat = this.keyed(id, x, y);
        // Solo manda la dirección dominante, para no bajar la pieza al querer moverla.
        const wide = Math.abs(x) >= Math.abs(y), tall = flat ? y !== 0 : !wide, far = a => (was[a] ? 0.4 : 0.6);
        const now = { left: wide && x < -far('left'), right: wide && x > far('right'), down: tall && y > far('down'), up: tall && y < -far('up'), drop: on(0), pause: on(1), centre: on(3), rotateC: on(4), rotateCC: on(5) };
        this.held.set(id, now);
        for (const a in now) if (now[a] !== !!was[a]) this.button(a, now[a], id === 'left' && host.pair, id, flat);
      }
    }
    /* Mandos que en realidad son un teclado: DisplayXR, en las pantallas 3D sin gafas, se queda con las teclas y convierte T, F, G y H en un
       joystick, y no tiene A ni B. Se conocen porque saltan de 0 a 1 justos, sin valores intermedios. En ellos, arriba gira la pieza. */
    keyed(id, x, y) {
      const whole = Number.isInteger(x) && Number.isInteger(y);
      if (!whole) this.keyboards.set(id, false);
      else if ((x || y) && !this.keyboards.has(id)) this.keyboards.set(id, true);
      return this.keyboards.get(id) === true;
    }
    // Y si las teclas llegan a la página, las mismas hacen lo mismo. Devuelve si la tecla era para esto.
    key(code, down) {
      if (!down && !this.typed.has(code)) return false;
      const menu = this.showing || this.host.over, a = this.typed.get(code) ?? KEYS[code] ?? (menu ? MENU_KEYS[code] : undefined);
      if (!a) return false;
      if (down && this.typed.has(code)) return true;
      down ? this.typed.set(code, a) : this.typed.delete(code);
      if (KEYS[code] !== a || code === 'Enter' || ![...this.keyboards.values()].includes(true)) this.button(a, down, false, 'keys', true);
      return true;
    }
    button(a, down, other, id, flat) {
      const { host } = this, { match } = host;
      if (a === 'centre') { if (down) this.base = null; return; }
      if (host.rewinding) {
        const dir = { left: -1, right: 1 }[a];
        if (dir) down ? host.scrub(dir) : host.unscrub(dir);
        else if (down && (a === 'drop' || a === 'rotateC')) host.playOn();
        else if (down && (a === 'rotateCC' || a === 'pause')) host.leaveRewind();
        return;
      }
      const menu = this.list(), shut = () => { this.open = false; host.shut(); };
      if (menu) {
        if (!down) return;
        const row = menu[this.row], dir = { left: -1, right: 1 }[a];
        if (a === 'up' || a === 'down') this.walk(0, a === 'up' ? -1 : 1);
        else if (dir) row.cell ? this.walk(dir, 0) : row.turn?.(dir);
        else if (a === 'drop' || a === 'rotateC') {
          // Al señalar la flecha izquierda, o esa mitad del valor, se va hacia atrás.
          if (row.turn) row.turn(this.aims?.[id]?.row === this.row ? this.aims[id].dir : 1);
          else if (row.id === 'exit') this.session.end();
          else { if (row.close) shut(); row.act(); }
        } else if (a === 'pause') { if (host.ended) return; if (match.paused) host.pause(false); shut(); }
        else if (a === 'rotateCC') menu.back ? menu.back() : this.session.end();
        return;
      }
      if (down && host.over) {
        if (a === 'drop') host.again();
        else if (a === 'rotateC' && host.canRewind()) host.openRewind();
        else if (a === 'pause') this.open = true;
        else if (a === 'rotateCC') this.session.end();
        return;
      }
      if (a === 'up') { if (!flat) return; a = 'rotateCC'; }
      if (a === 'pause') { if (down) host.pause(true); return; }
      down ? host.press(a, other) : host.release(a, other);
    }
    rumble(force, ms) { for (const s of this.session.inputSources) s.gamepad?.hapticActuators?.[0]?.pulse?.(force, ms); }
  }

  T.VR = VR;
})();
