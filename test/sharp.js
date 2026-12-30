// Imagen nítida (capa propia de WebXR) en un visor simulado que la imita. Uso: [SHARP=auto] node sharp.js <modo> [chromium o -] ; deja sharp-<modo>.png en /tmp/work.
// Modos: alta (como las Pico 4: los dos ojos en una textura), altasrgb, altalista, altaaparte, altarara (con SHARP=auto, la automática) | falla, cierra, cuelga, muere, tarde | wolvic (sin capas) | coste
const { chromium } = require('/opt/node-tools/node_modules/playwright'), fs = require('fs'), [,, mode = 'alta', exe = '-'] = process.argv;
(async () => {
  const b = await chromium.launch({ executablePath: exe !== '-' ? exe : undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-gl=angle'] }), p = await b.newPage({ viewport: { width: 700, height: 440 }, locale: 'es-ES' }), errs = [];
  const ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FALLO', n, x), wait = ms => p.waitForTimeout(ms), K = (f, a) => p.evaluate(f, a);
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => ['error', 'warning'].includes(m.type()) && errs.push(m.text().slice(0, 300)));
  await p.addInitScript({ path: '/tmp/work/npm/node_modules/iwer/build/iwer.min.js' });
  await p.addInitScript(mode => {
    const d = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: true }); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0); window.dev = d; window.mode = mode; window.calls = 0; window.asked = [];
    const V = () => Tubularix.debug.vr, plain = XRSession.prototype.updateRenderState, space = XRSession.prototype.requestReferenceSpace, ask = navigator.xr.requestSession;
    navigator.xr.requestSession = function (m, o) { asked.push(!!o?.optionalFeatures?.includes('layers')); return ask.call(this, m, o); };
    XRSession.prototype.updateRenderState = function (o) {
      const { layers, ...rest } = o;
      if (layers && mode === 'cuelga' && !window.once) { window.once = 1; XRSession.prototype.requestReferenceSpace = function (...a) { return this === hung ? new Promise(() => {}) : space.apply(this, a); }; window.hung = this; }
      if (layers) rest.baseLayer = new XRWebGLLayer(this, V().gl); return plain.call(this, rest);
    };
    if (mode === 'wolvic') { delete window.XRWebGLBinding; return; }
    window.XRWebGLBinding = class {
      constructor(session, gl) { this.gl = gl; }
      createProjectionLayer(o) {
        if (mode === 'falla') throw new Error('prueba');
        if (Object.keys(o).length) throw new Error('sin opciones');
        const { gl } = this, w = 420, h = 460, list = /lista/.test(mode), apart = /aparte/.test(mode), W = list || apart ? w : 2 * w, format = /srgb/.test(mode) ? gl.SRGB8_ALPHA8 : /rara/.test(mode) ? gl.RGB10_A2 : gl.RGBA8;
        return (window.fake = { w, h, W, list, apart, fixedFoveation: 0, tex: (apart ? [0, 1] : [0]).map(() => { const t = gl.createTexture(), at = list ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D; gl.bindTexture(at, t); list ? gl.texStorage3D(at, 1, format, W, h, 2) : gl.texStorage2D(at, 1, format, W, h); return t; }) });
      }
      getViewSubImage(l, view) {
        calls++;
        if (mode === 'tarde' && calls > 9) throw new Error('prueba tardía');
        if (mode === 'cierra' && calls === 5) V().session.end();
        if (mode === 'muere') { location.reload(); throw new Error('recarga'); }
        const r = view.eye === 'right' ? 1 : 0; return { colorTexture: l.tex[l.apart ? r : 0], imageIndex: l.list ? r : 0, viewport: { x: l.list || l.apart ? 0 : r * l.w, y: 0, width: l.w, height: l.h } };
      }
    };
  }, mode);
  const load = async () => { await p.waitForFunction('window.Tubularix?.debug?.vr?.state === "yes"'); await wait(300); };
  // Un clic de verdad, porque el navegador lo exige para entrar.
  const enter = async () => { await K(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelector('[data-do=options]').click(); document.querySelector('[data-tab="3d"]').click(); document.querySelector('#govr').scrollIntoView(); }); await p.click('#govr'); };
  const st = () => K(() => { const v = Tubularix.debug.vr; return { on: v.on, own: !!v.sharp, frames: v.sharp?.frames, tries: v.tries, burnt: v.burnt, failed: v.failed, size: v.size, kind: v.sharp?.kind, err: v.on ? v.gl.getError() : 0, asked: asked.join(), text: document.querySelector('dialog[open] .bad')?.textContent }; });
  const look = async name => { const u = await K(() => new Promise(done => { const V = Tubularix.debug.vr; V.session.requestAnimationFrame(() => setTimeout(() => {
    const { gl } = V, { w, h, W, list, apart, tex } = fake, c = document.createElement('canvas'); c.width = 2 * w; c.height = h; const g = c.getContext('2d'), out = [];
    for (const e of [0, 1]) { const f = gl.createFramebuffer(), d = new Uint8Array(w * h * 4), im = new ImageData(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      list ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex[0], 0, e) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[apart ? e : 0], 0);
      if (mode === 'altarara') { const q = new Uint32Array(w * h); gl.readPixels(list || apart ? 0 : e * w, 0, w, h, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, q); q.forEach((v, i) => { d[i * 4] = (v & 1023) >> 2; d[i * 4 + 1] = (v >> 10 & 1023) >> 2; d[i * 4 + 2] = (v >> 20 & 1023) >> 2; }); } else gl.readPixels(list || apart ? 0 : e * w, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d);
      let sum = 0; const tones = new Set(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4; im.data[j] = d[i]; im.data[j + 1] = d[i + 1]; im.data[j + 2] = d[i + 2]; im.data[j + 3] = 255; sum += d[i] + d[i + 1] + d[i + 2]; tones.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); }
      g.putImageData(im, e * w, 0); out.push([Math.round(sum / w / h), tones.size]); gl.deleteFramebuffer(f); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); done([out, c.toDataURL('image/png')]); }, 0)); })); fs.writeFileSync(`/tmp/work/sharp-${name}.png`, Buffer.from(u[1].split(',')[1], 'base64')); return u[0]; };
  const said = () => K(() => { const shut = () => document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (document.querySelector('.msg .seen') || /por segundo/.test(document.querySelector('.msg').textContent)) return 'sale en la pausa'; shut(); document.querySelector('[data-do=options]').click(); document.querySelector('[data-tab="3d"]').click(); const x = [...document.querySelectorAll('dialog[open] .note')].map(e => e.textContent).filter(x => /^En las gafas/.test(x)).join(' | '); shut(); return x; });
  await p.goto('file:///tmp/work/tubularix.html'); await load(); const auto = process.env.SHARP === 'auto', factory = await K(() => Tubularix.debug.cfg.vr.sharp); ok('automática de fábrica', factory === 'auto');
  const choose = v => K(v => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelector('[data-do=options]').click(); document.querySelector('[data-tab="3d"]').click(); const s = document.querySelector('#f-vr-sharp'); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); }, v); await choose(auto ? 'auto' : 'high'); await K(() => { Tubularix.debug.vr.lag = () => {}; });      // el visor simulado va siempre lento: aquí la medida la pone la prueba
  // Hace creer al juego que en los últimos segundos ha ido a esos fotogramas por segundo.
  const pretend = async fps => { await K(fps => new Promise(done => { const V = Tubularix.debug.vr, lag = Object.getPrototypeOf(V).lag; V.pace = { n: 0, last: 0, at: 0 }; let t = 0; while (t < 9000 && V.pace.last !== undefined) { t += 1000 / fps; lag.call(V, t); } V.pace = { n: 0 }; setTimeout(done, 400); }), fps); return K(() => { const V = Tubularix.debug.vr; return { stage: V.stage, big: V.from, samples: V.sharp?.samples, on: V.on, err: V.gl.getError(), drops: V.meter.drops.join(' ') }; }); };
  if (/^alta|coste/.test(mode)) {
    await enter(); await p.waitForFunction('Tubularix.debug.vr.sharp?.frames > 75', null, { timeout: 60000 }); let s = await st();
    ok('entra con la capa propia', s.on && s.own && s.asked === 'true' && s.size[0] === 420, JSON.stringify(s)); ok('sin errores gráficos', !s.err); ok('la cuenta vuelve a cero', s.tries === 0);
    await K(() => { const q = Tubularix.debug.match.boards[0].s, { rows, cols } = q; for (let r = rows - 6; r < rows; r++) for (let c = 0; c < cols; c++) q.grid[r * cols + c] = (c * 7 + r * 3) % 5 ? 1 + (c + r) % 7 : 0; });
    await wait(500); const eyes = await look(mode); ok('los dos ojos', eyes.every(e => e[0] > 15 && e[1] > 25) && Math.abs(eyes[0][0] - eyes[1][0]) < 15, JSON.stringify(eyes));
    if (mode === 'coste') for (const [shape, animate] of [['round', false], ['escher', false], ['vortex', true], ['shell', true], ['morph', true]]) {
      const r = await K(async ([shape, animate]) => { const D = Tubularix.debug, V = D.vr; D.cfg.video.shape = shape; D.cfg.vr.animate = animate; for (const q of D.seats) q.view.opts.shape = shape; await new Promise(r => setTimeout(r, 900));
        const { gl } = V, f = V.frame, t = [], calls = []; let n = 0, tri = 0; const de = gl.drawArrays, dl = gl.drawElements; gl.drawArrays = function (m, a, c) { n++; tri += c / 3; return de.call(gl, m, a, c); }; gl.drawElements = function (m, c, ...r) { n++; tri += c / 3; return dl.call(gl, m, c, ...r); };
        V.frame = function (x) { n = tri = 0; const a = performance.now(); f.call(V, x); t.push(performance.now() - a); calls.push([n, tri]); }; await new Promise(r => setTimeout(r, 2500)); delete V.frame; delete gl.drawArrays; delete gl.drawElements; t.sort((a, b) => a - b); return { ms: +t[t.length >> 1].toFixed(2), llamadas: calls.at(-1)?.[0], triangulos: Math.round(calls.at(-1)?.[1]), err: gl.getError() }; }, [shape, animate]);
      await look('coste-' + shape); ok(`${shape}${animate ? ' animada' : ''}`, !r.err, JSON.stringify(r));
    }
    const J = JSON.stringify; let e;
    if (auto) {
      e = await pretend(40); ok('a 40 sigue la máxima', e.stage === 'max' && e.big?.[0] === 630 && !e.err, J(e));
      e = await pretend(30); ok('a 30 baja a la alta', e.stage === 'high' && !e.big && e.on && !e.err, J(e)); let y = await look(mode + '-auto-alta'); ok('y se sigue viendo', y.every(e => e[0] > 15), J(y));
      e = await pretend(30); ok('y luego a la normal', e.stage === 'normal' && e.samples === 0 && e.on && !e.err, J(e)); y = await look(mode + '-auto-normal'); ok('y se sigue viendo', y.every(e => e[0] > 15), J(y));
      e = await pretend(30); ok('y ahí se queda', e.stage === 'normal' && e.on, J(e));
    } else if (mode !== 'coste') {
      e = await pretend(12); ok('elegida a mano, a 12 no baja', e.stage === 'high' && !e.drops, J(e)); e = await pretend(3); ok('a 3, sí', e.stage === 'normal' && !e.err && e.on, J(e)); const y = await look(mode + '-ligera'); ok('y se sigue viendo', y.every(e => e[0] > 15), J(y));
    }
    await K(() => Tubularix.debug.vr.session.end()); await wait(400); s = await st(); ok('sale sin quejarse', !s.on && !s.failed && !s.burnt, JSON.stringify(s)); { const q = await said(); ok('cuenta lo que se ha visto', (auto ? /“Automática”: imagen normal.*“Máxima” iba a 30.*“Alta” iba a 30/ : mode === 'coste' ? /“Alta”: imagen nítida, 420 × 460/ : /“Alta”: imagen normal.*“Alta” iba a 3 /).test(q), q); await p.screenshot({ path: '/tmp/work/sharp-aviso.png' }); }
    await choose('max'); await K(() => { asked.length = 0; }); await enter(); await wait(800); s = await st(); ok('máxima: el método de antes', s.on && !s.own && s.asked === 'false', JSON.stringify(s));
    await K(() => { const V = Tubularix.debug.vr, real = XRWebGLLayer.prototype.getViewport; V.session.renderState.baseLayer.getViewport = function (e) { const v = real.call(this, e); return { x: v.x, y: v.y, width: Math.min(v.width, 300), height: Math.min(v.height, 330) }; }; });
    await wait(500); e = await pretend(12); ok('la máxima, a 12, se mantiene', e.stage === 'max' && e.big && !e.err, J(e)); await p.waitForFunction('Tubularix.debug.vr.meter.n > 35'); e = await pretend(3); ok('a 3 pasa a la normal', e.stage === 'normal' && !e.big && !e.err, J(e));
    await K(() => Tubularix.debug.vr.session.end()); await wait(300); ok('y lo dice', /“Máxima”: imagen normal.*“Máxima” iba a 3 /.test(await said()), await said());
    await K(() => { document.querySelector('[data-do=options]').click(); document.querySelector('[data-tab="3d"]').click(); }); ok('las opciones enseñan las dos', await K(() => { const x = document.querySelector('dialog[open]').textContent; return /“(Alta|Automática)”: /.test(x) && /“Máxima”: /.test(x); })); await K(() => document.querySelector('#f-vr-sharp').scrollIntoView()); await p.screenshot({ path: '/tmp/work/sharp-opciones.png' });
  } else if (mode === 'wolvic') {
    await enter(); await wait(2500); let s = await st(); ok('entra con la normal, sin pedir capas', s.on && !s.own && s.asked === 'false', JSON.stringify(s)); await K(() => Tubularix.debug.vr.session.end()); await wait(300); const q = await said(); ok('y lo dice', /“Alta”: imagen normal.*no ofrece/.test(q), q);
  } else if (mode === 'falla' || mode === 'cuelga') {
    await enter(); await p.waitForFunction('Tubularix.debug.vr.on || Tubularix.debug.vr.failed', null, { timeout: 25000 }); await wait(500); let s = await st();
    ok('pasa a la normal', s.asked === 'true,false' && (s.on ? !s.own : /normal/.test(s.text)), JSON.stringify(s));
    if (!s.on) { await enter(); await wait(800); s = await st(); ok('al volver a entrar, la normal', s.on && !s.own, JSON.stringify(s)); }
    await K(() => Tubularix.debug.vr.session.end()); await wait(300); await enter(); await wait(700); s = await st(); ok('no lo repite en esta visita', s.on && s.asked.endsWith('false,false'), s.asked);
    await p.reload(); await load(); await enter(); await p.waitForFunction('Tubularix.debug.vr.on || Tubularix.debug.vr.failed', null, { timeout: 25000 }); await p.reload(); await load(); await enter(); await wait(800); s = await st(); ok('tras dos fallos, siempre la normal', s.on && s.asked === 'false', JSON.stringify(s));
    await K(() => Tubularix.debug.vr.session.end()); await wait(300); await K(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelector('[data-do=options]').click(); document.querySelector('[data-tab="3d"]').click(); }); ok('las opciones lo cuentan', await K(() => /ha fallado/.test(document.querySelector('dialog[open]').textContent)));
    await K(() => { const s = document.querySelector('#f-vr-sharp'); for (const v of ['max', 'high']) { s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); } }); await wait(300); ok('y se puede volver a probar', await K(() => Tubularix.debug.vr.tries === 0 && !/ha fallado/.test(document.querySelector('dialog[open]').textContent)));
  } else if (mode === 'tarde' || mode === 'cierra') {
    await enter(); await p.waitForFunction('Tubularix.debug.vr.failed', null, { timeout: 15000 }); await wait(500); let s = await st(); ok('sale y lo dice', !s.on && /normal/.test(s.text), JSON.stringify(s)); await p.screenshot({ path: `/tmp/work/sharp-${mode}.png` });
    await p.click('#govr'); await wait(900); s = await st(); ok('al volver a entrar, la normal', s.on && !s.own && !s.err, JSON.stringify(s));
  } else {      // muere: la página se cae al primer dibujo
    for (let i = 1; i < 3; i++) { await enter().catch(() => {}); await wait(2500); await load(); }
    await enter(); await wait(900); const s = await st(); ok('tras caerse dos veces, la normal', s.on && !s.own && s.asked === 'false', JSON.stringify(s));
  }
  console.log([...new Set(errs)].filter(e => !/ReadPixels|fallback|prueba|no responde|cerró la sesión|nested|Software/i.test(e)).join('\n') || 'sin errores'); await b.close();
})().catch(e => { console.log('FALLO', e.message.slice(0, 500)); process.exit(1); });
