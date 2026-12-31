/* 3D en pantalla. Los tableros se dibujan dos veces, una por ojo (View.stereo en render.js). En el formato lado a lado, además,
   toda la página se aprieta en la mitad izquierda y a la derecha va una copia, para que menús y textos se vean con los dos ojos. */
(() => {
  const T = Tubularix;
  const FORMATS = ['sbs', 'tab', 'ana'];                 // lado a lado, arriba y abajo, gafas rojo y cian

  /* Menos imagen doble: en las pantallas sin gafas, cada ojo ve un poco de la imagen del otro, y se nota más cuanto más contraste hay.
     Un velo gris aclara lo oscuro y baja los blancos. Cuánto, de 0 a 1. */
  const VEIL = [128, 135, 140], VEILS = { off: 0, soft: 0.18, strong: 0.34 };

  // Copia viva del <body> en un shadow root: sus id y sus botones no existen para el resto del juego.
  class Mirror {
    constructor() {
      this.host = document.createElement('div');
      this.host.id = 'eye2';
      this.host.setAttribute('aria-hidden', 'true');
      const root = this.host.attachShadow({ mode: 'open' }), style = document.createElement('style');
      style.textContent = `dialog { position: fixed; inset: 0; height: fit-content; } ${document.querySelector('style').textContent.replace(/@font-face\s*{[^}]*}/g, '')}
        .focus3d { outline: 3px solid var(--hot); outline-offset: 2px; }`;
      this.root = root;
      root.append(style);
      this.twin = new WeakMap();
      this.watch = new MutationObserver(list => this.update(list));
    }
    copy(node) {
      if (node.nodeName === 'SCRIPT' || node.nodeName === 'STYLE') return document.createComment('');
      const c = node.cloneNode(false);
      if (node === document.body) c.removeAttribute('style');
      this.twin.set(node, c);
      for (const n of node.childNodes) c.append(this.copy(n));
      if (node.nodeType === 1) this.state(node);
      return c;
    }
    // Lo que no está en los atributos: valores, casillas y dibujos.
    state(el) {
      const c = this.twin.get(el);
      if (!c) return;
      if (el.nodeName === 'INPUT') { if (el.type !== 'file') c.value = el.value; c.checked = el.checked; }
      else if (el.nodeName === 'SELECT') c.selectedIndex = el.selectedIndex;
      else if (el.nodeName === 'TEXTAREA') c.value = el.value;
      else if (el.nodeName === 'CANVAS') this.picture(el);
    }
    picture(el) {
      const c = this.twin.get(el);
      if (!c || !el.width) return;
      if (c.width !== el.width || c.height !== el.height) { c.width = el.width; c.height = el.height; }
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(el, 0, 0);
    }
    update(list) {
      for (const m of list) {
        const c = this.twin.get(m.target);
        if (!c) continue;
        if (m.type === 'childList') { c.replaceChildren(...[...m.target.childNodes].map(n => this.copy(n))); if (m.target.nodeName === 'SELECT') this.state(m.target); }
        else if (m.type === 'characterData') c.data = m.target.data;
        else if (m.target !== document.body || m.attributeName !== 'style') {
          const v = m.target.getAttribute(m.attributeName);
          // Cambiar el tamaño de un lienzo lo borra: de eso se encarga quien lo dibuja.
          if (m.target.nodeName === 'CANVAS' && /width|height/.test(m.attributeName)) continue;
          v === null ? c.removeAttribute(m.attributeName) : c.setAttribute(m.attributeName, v);
          if (/checked|value|selected/.test(m.attributeName)) this.state(m.target);
        }
      }
    }
    open() {
      this.root.append(this.copy(document.body));
      this.watch.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
      document.documentElement.append(this.host);
    }
    close() {
      this.watch.disconnect();
      this.root.lastChild.remove();
      this.host.remove();
    }
  }

  /* 3D dentro de la página, en el navegador DisplayXR: la página sigue plana y solo los tableros se ven en 3D. Cada tablero lleva
     encima un lienzo el doble de ancho, con un ojo en cada mitad, y el navegador lo reparte entre los dos ojos en su sitio
     (WebXR «inline-3d» y XRDisplayLayer; github.com/DisplayXR/displayxr-web, docs/authoring-inline-3d.md). */
  class Page {
    static get ready() { return typeof XRDisplayLayer === 'function' && !!navigator.xr?.requestSession; }
    constructor(lost) { this.lost = lost; this.panes = new Map(); this.shift = [0, 0]; this.heard = 0; this.loop = 0; this.open(); }
    async open() {
      try {
        const session = await navigator.xr.requestSession('inline-3d');
        if (this.closed) { session.end().catch(() => {}); return; }
        this.session = session;
        session.addEventListener('end', () => this.fail('fin de la sesión'));
        this.space = await session.requestReferenceSpace('viewer').catch(() => null);
        if (!this.closed) this.tick();
      } catch (e) { this.fail(e); }
    }
    fail(why) { if (this.closed) return; console.warn('3D en la página:', why); this.close(); this.lost(); }
    close() {
      this.closed = true;
      for (const p of this.panes.values()) this.drop(p);
      this.session?.end().catch(() => {});
    }
    drop(p) {
      try { p.layer?.close(); } catch { /* ya cerrada */ }
      p.canvas.remove();
      p.main.classList.remove('cover');
      this.panes.delete(p.main);
    }
    /* La sesión no da fotogramas hasta que tiene una capa (Chromium: XRSession::OnFrame), y los pedidos antes se pierden. Por eso
       las capas las crea el reloj normal de la página y, si la sesión se calla, se le vuelve a pedir y se sigue dibujando aquí. */
    arm() {
      const id = ++this.loop, next = () => this.session.requestAnimationFrame((_, frame) => {
        if (this.closed || id !== this.loop) return;
        next();
        this.heard = performance.now();
        if (this.space) frame.getViewerPose(this.space);
        for (const p of this.panes.values()) if (p.layer) { this.draw(p); p.live = true; }
      });
      this.asked = performance.now();
      try { next(); } catch (e) { this.fail(e); }
    }
    tick() {
      if (this.closed) return;
      requestAnimationFrame(() => this.tick());
      const now = performance.now(), silent = now - this.heard > 100;
      for (const p of [...this.panes.values()]) { this.settle(p, now, silent); if (this.closed) return; }
      if (this.panes.size && now - Math.max(this.heard, this.asked ?? now) > 1000) this.arm();
    }

    // Los dos ojos de un tablero, ya dibujados. Se enseñan en `frame`.
    show(main, eyes) {
      let p = this.panes.get(main);
      if (!p) {
        const canvas = document.createElement('canvas');
        canvas.className = 'pane';
        canvas.setAttribute('aria-hidden', 'true');
        main.after(canvas);
        this.panes.set(main, (p = { main, canvas, layer: null, frames: 0, box: '', since: 0, covered: false, live: false }));
      }
      const { width, style } = main;
      p.eyes = eyes;
      if (p.canvas.style.width !== style.width) p.canvas.style.width = p.canvas.style.height = style.width;
      if (p.canvas.width !== width * 2 || p.canvas.height !== width) { p.canvas.width = width * 2; p.canvas.height = width; this.draw(p); }
    }
    draw({ canvas, eyes }) {
      const g = canvas.getContext('2d'), w = canvas.height, [x, y] = this.shift;
      g.clearRect(0, 0, w * 2, w);
      if (w) eyes.forEach((c, i) => {
        g.save();
        g.beginPath(); g.rect(i * w, 0, w, w); g.clip();
        g.drawImage(c, i * w + x, y, w, w);
        g.restore();
      });
    }
    // El navegador necesita que los lienzos se dibujen en todos los fotogramas, aunque el juego vaya más despacio.
    settle(p, now, silent) {
      if (!p.main.isConnected) { this.drop(p); return; }
      if (silent || !p.live) this.draw(p);
      // Al crear el lienzo, moverlo o cambiarlo de tamaño, el navegador tarda hasta 1,2 s en ponerlo en 3D y mientras se verían
      // las dos mitades aplastadas: ese rato lo tapa el tablero normal, plano. También si la sesión no da fotogramas.
      const r = p.canvas.getBoundingClientRect(), box = [r.left + scrollX, r.top + scrollY, r.width, devicePixelRatio].map(v => Math.round(v * 10)).join();
      if (box !== p.box) { p.box = box; p.since = now; }
      if (!p.layer && ++p.frames > 2) {
        try { p.layer = new XRDisplayLayer(this.session, p.canvas, { viewerIndependent: true }); } catch (e) { this.fail(e); return; }
        p.since = now;
        this.arm();
      }
      const state = p.layer?.wovenState, wait = state === 'woven' ? 0 : state ? 4800 : 1200;
      this.cover(p, !p.live || now - this.heard > 1500 || state === 'withheld' || now - p.since < wait);
    }
    cover(p, on) {
      const g = p.main.getContext('2d'), w = p.main.width;
      if (!on && !p.covered) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, w);
      if (on && w) g.drawImage(p.eyes[0], 0, 0);
      if (on !== p.covered) p.main.classList.toggle('cover', (p.covered = on));
    }
  }

  class Stereo {
    constructor() {
      this.on = false;
      this.cfg = { format: 'sbs', depth: 40, swap: false, volume: true, ghost: 'off', inpage: true };
      this.format = null;                                // el que está en marcha
      this.spare = new WeakMap();
      const twin = f => e => { if (this.mirror) f(e); };
      for (const n of ['input', 'change']) document.addEventListener(n, twin(e => {
        const form = e.target.closest('dialog, #epi');
        form?.querySelectorAll('input, select, textarea').forEach(el => this.mirror.state(el));
        form?.querySelectorAll('output').forEach(el => { const c = this.mirror.twin.get(el); if (c) c.textContent = el.textContent; });
      }));
      document.addEventListener('scroll', twin(e => { const c = this.mirror.twin.get(e.target); if (c) { c.scrollTop = e.target.scrollTop; c.scrollLeft = e.target.scrollLeft; } }), true);
      for (const n of ['focusin', 'focusout']) document.addEventListener(n, twin(() => setTimeout(() => this.mirror && this.focus())));      // cuando la copia ya esté al día
      this.pointer();
    }
    get split() { return this.on && this.format !== 'ana' && !this.page; }

    set(on, cfg) {
      this.cfg = cfg;
      this.shade(on ? VEILS[cfg.ghost] ?? 0 : 0);
      const format = !on ? null : cfg.inpage && Page.ready && !this.denied ? 'page' : cfg.format;
      this.on = on;
      if (format === this.format) return;
      if (this.mirror) { this.mirror.close(); this.mirror = null; this.hands.forEach(h => h.remove()); }
      this.page?.close();
      this.format = format;
      // Si el navegador no puede, queda el formato de siempre.
      this.page = format === 'page' ? new Page(() => { this.denied = true; this.page = null; this.set(this.on, this.cfg); this.changed?.(); }) : null;
      const root = document.documentElement;
      if (this.split) {
        root.dataset.eyes = format;
        document.body.classList.add('stereo');
        this.mirror = new Mirror();
        this.mirror.host.className = format;
        this.mirror.open();
        this.hands.forEach(h => { h.className = `hand ${format}`; root.append(h); });
        this.raise();
      } else {
        delete root.dataset.eyes;
        document.body.classList.remove('stereo');
      }
    }

    shade(amount) {
      if (!amount) { this.veil?.remove(); return; }
      if (!this.veil) { this.veil = document.createElement('div'); this.veil.className = 'veil'; this.veil.popover = 'manual'; this.veil.setAttribute('aria-hidden', 'true'); }
      this.veil.style.background = `rgba(${VEIL}, ${amount})`;
      if (!this.veil.isConnected) { document.documentElement.append(this.veil); this.lift(this.veil); }
    }
    lift(el) { if (!el?.isConnected || !el.showPopover) return; if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); }

    focus() {
      this.focused?.classList.remove('focus3d');
      const el = document.activeElement, at = el?.matches?.(':focus-visible') && (el.closest('.pick label') ?? el);
      this.focused = at ? this.mirror.twin.get(at) : null;
      this.focused?.classList.add('focus3d');
    }

    // Dibuja un tablero para los dos ojos.
    paint(view, ms, hidden, px) {
      const { depth, swap, volume } = this.cfg, gap = depth * (swap ? -1 : 1), main = view.canvas;
      const size = c => { if (c.width !== px || c.height !== px) c.width = c.height = px; return c; };
      size(main);
      if (this.split) {
        const right = this.mirror.twin.get(main);
        if (right) view.stereo(ms, hidden, [main, size(right)], gap, volume);
        return;
      }
      let two = this.spare.get(view);
      if (!two) this.spare.set(view, (two = [document.createElement('canvas'), document.createElement('canvas')]));
      two.forEach(size);
      if (this.page) {
        if (!this.page.session) { view.draw(ms, hidden); return; }
        view.stereo(ms, hidden, two, gap, volume);
        this.page.show(main, two);
        return;
      }
      view.stereo(ms, hidden, two, gap, volume);
      // Rojo para el ojo izquierdo, en gris para que los colores vivos no molesten; verde y azul para el derecho.
      const g = main.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, px, px);
      two.forEach((c, i) => {
        const h = c.getContext('2d');
        this.tint ??= document.createElement('canvas');
        const k = size(this.tint).getContext('2d');
        k.globalCompositeOperation = 'copy';
        k.filter = i ? 'none' : 'saturate(0)';
        k.drawImage(c, 0, 0);
        k.filter = 'none';
        k.globalCompositeOperation = 'multiply';
        k.fillStyle = i ? '#0ff' : '#f00';
        k.fillRect(0, 0, px, px);
        k.globalCompositeOperation = 'destination-in';
        k.drawImage(c, 0, 0);
        h.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = i ? 'lighter' : 'source-over';
        g.drawImage(this.tint, 0, 0);
      });
      g.globalCompositeOperation = 'source-over';
    }
    // Los lienzos pequeños no tienen profundidad: se copian.
    also(...list) { if (this.mirror) list.forEach(el => this.mirror.picture(el)); }

    /* ---------- Ratón ---------- */
    // Se dibuja un puntero en cada mitad, y lo que se pulsa en la mitad derecha vale como en la izquierda.
    pointer() {
      this.hands = [0, 1].map(() => {
        const h = document.createElement('div');
        h.popover = 'manual';
        h.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M3 2v18l5-5 3.2 7 3-1.4-3.2-6.8H18z" fill="#fff" stroke="#000" stroke-width="1.5"/></svg>';
        return h;
      });
      let idle = 0;
      const half = e => { const wide = this.format === 'sbs', w = innerWidth / (wide ? 2 : 1), h = innerHeight / (wide ? 1 : 2); return { wide, w, h, x: e.clientX % w, y: e.clientY % h, far: wide ? e.clientX >= w : e.clientY >= h }; };
      addEventListener('pointermove', e => {
        if (!this.split || e.pointerType === 'touch') return;
        const p = half(e);
        this.hands.forEach((el, i) => { el.style.transform = `translate(${p.x + (i && p.wide ? p.w : 0)}px, ${p.y + (i && !p.wide ? p.h : 0)}px) scale(${p.wide ? '.5, 1' : '1, .5'})`; el.style.opacity = 1; });
        clearTimeout(idle);
        idle = setTimeout(() => this.hands.forEach(el => { el.style.opacity = 0; }), 2500);
      }, { capture: true, passive: true });
      addEventListener('click', e => {
        if (!this.split || !e.isTrusted || !e.detail) return;
        const p = half(e);
        if (!p.far) return;
        const el = document.elementFromPoint(p.x, p.y)?.closest('button, a, input, select, label');
        if (!el) return;
        e.preventDefault(); e.stopImmediatePropagation();
        el.focus();
        if (el.nodeName === 'SELECT') this.next(el);
        else if (el.type === 'range') { const r = el.getBoundingClientRect(); el.value = +el.min + (el.max - el.min) * (p.x - r.left) / r.width; el.dispatchEvent(new Event('input', { bubbles: true })); }
        else el.click();
      }, true);
      // La lista de un desplegable la dibuja el sistema, sin partir en dos: aquí cada clic pasa a la opción siguiente.
      addEventListener('mousedown', e => {
        const el = this.split && !e.button && e.target.closest?.('select');
        if (el) { e.preventDefault(); el.focus(); this.next(el); }
      }, true);
      new MutationObserver(() => this.raise()).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
    }
    next(el) {
      el.selectedIndex = (el.selectedIndex + 1) % el.length;
      for (const n of ['input', 'change']) el.dispatchEvent(new Event(n, { bubbles: true }));
    }
    // El velo y el puntero tienen que quedar por encima del último menú abierto.
    raise() { this.lift(this.veil); if (this.split) this.hands.forEach(h => this.lift(h)); }
  }

  Object.assign(T, { VEIL, VEILS, Stereo, inPage: () => Page.ready, FORMATS3D: FORMATS });
})();
