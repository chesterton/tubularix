// Parpadeo en VR: la cabeza se mueve milímetros y se mide cuánto cambia cada píxel. `granos`: píxeles sueltos distintos de sus vecinos. Uso: node shimmer.js <html> <captura> [nitidez]
const { chromium } = require('/opt/node-tools/node_modules/playwright'), [,, file, out, sharp = 'high'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1440, height: 1584 } });
  await p.addInitScript({ path: '/tmp/work/npm/node_modules/iwer/build/iwer.min.js' });
  await p.addInitScript(() => { const d = new IWER.XRDevice(IWER.metaQuest3, { stereoEnabled: false }); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.5, 0); window.dev = d; });
  await p.goto('file://' + file); await p.waitForTimeout(500);
  for (const [name, blocks] of [['vacío', 0], ['con bloques', 1]]) {
    const r = await p.evaluate(async ([blocks, sharp]) => {
      const D = Tubularix.debug, V = D.vr, wait = ms => new Promise(r => setTimeout(r, ms));
      D.cfg.vr.sharp = sharp; if (!V.on) { await V.enter(); await wait(2300); }
      const s = D.match.boards[0].s; for (let k = s.grid.length - s.cols * 6; k < s.grid.length; k++) s.grid[k] = blocks && k % 4 ? 1 + k % 7 : 0;
      await wait(500);
      const gl = V.gl, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, n = 360, frames = [], old = V.frame.bind(V); s.state = 'started'; let on = false;
      V.buttons = () => {};
      const base = V.base; let shot = null;
      V.frame = f => { V.base = base; const u = Tubularix.debug.match; if (on) { u.boards[0].s.cur.y = -9; } old(f); if (on) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); const a = new Uint8Array(n * n * 4); gl.readPixels((W - n) >> 1, (H - n) >> 1, n, n, gl.RGBA, gl.UNSIGNED_BYTE, a); frames.push(a); } };
      on = true;
      for (let i = 0; i < 16; i++) { dev.position.set(Math.sin(i * 1.7) * 0.002, 1.5 + Math.cos(i * 2.3) * 0.002, Math.sin(i) * 0.002); { const u = Math.sin(i * 1.3) * 0.003, w = Math.cos(i * 0.9) * 0.003; dev.quaternion.set(u, w, 0, Math.sqrt(1 - u * u - w * w)); } const k = frames.length; while (frames.length < k + 2) await wait(5); }
      V.frame = old;
      // Salto medio entre fotogramas en los píxeles que más cambian, y cuántos pegan saltos fuertes.
      let sum = 0, hard = 0, count = 0; for (let i = 2; i < frames.length; i++) for (let q = 0; q < n * n * 4; q += 4) { const d = Math.abs(frames[i][q + 1] - frames[i - 1][q + 1]); sum += d; if (d > 24) hard++; count++; }
      let grains = 0; for (const f of frames.slice(2)) for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const q = (y * n + x) * 4 + 1, near = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) near.push(f[q + (a * n + b) * 4]); near.sort((a, b) => a - b); if (Math.abs(f[q] - near[4]) > 20) grains++; }
      const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n); im.data.set(frames.at(-1)); g.putImageData(im, 0, 0);
      return { size: [W, H], desde: V.from, error: gl.getError(), granos: +(grains / (frames.length - 2)).toFixed(1), medio: +(sum / count).toFixed(3), saltos: +(hard / count * 1e4).toFixed(1), png: c.toDataURL().split(',')[1] };
    }, [blocks, sharp]);
    require('fs').writeFileSync(`${out}${blocks}.png`, Buffer.from(r.png, 'base64')); delete r.png; console.log(name, JSON.stringify(r));
  }
  await b.close();
})();
