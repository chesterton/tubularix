// Busca casillas blanquecinas fuera de la animación de línea: mide el color real pintado en cada casilla de la pieza y del tablero.
require('./lib').run({}, async (p, ok) => {
  await p.evaluate(() => {
    const T = Tubularix, draw = T.View.prototype.draw, cell = T.View.prototype.cell; window.W = {}; let cur;
    T.View.prototype.cell = function (c, k, v, o = {}) { if (cur) cur.push([c, k, v, o]); return cell.call(this, c, k, v, o); };
    T.View.prototype.draw = function (dt, hidden) {
      cur = []; draw.call(this, dt, hidden); const list = cur; cur = null;
      const s = this.board.s;
      for (const [c, k, v, o] of list) if (!o.ghost && !this.clear && (o.white > 0.05 || o.glow > 1)) { const key = `${window.phase} ${o.white > 1 ? 'BLANCO TOTAL' : 'velo ' + Math.ceil(o.white * 10) / 10} ${s.timer.on ? 'cayendo' : 'animando'}`; W[key] = (W[key] || 0) + 1; }
      if (this.clear) { const e = this.time - this.clear.at; if (e > 800) W[`${window.phase} línea atascada en blanco`] = (W[`${window.phase} línea atascada en blanco`] || 0) + 1; }
    };
    window.phase = 'demo';
  });
  const key = async (k, w = 60) => { await p.keyboard.press(k); await p.waitForTimeout(w); };
  await p.waitForTimeout(5000); await p.evaluate(() => { phase = 'partida1 sin girar'; }); await p.click('#play'); await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/work/w1.png' });
  await p.evaluate(() => { phase = 'partida1'; }); for (let i = 0; i < 12; i++) { await key('ArrowUp'); await key('ArrowLeft'); await key('KeyB', 250); }
  await p.evaluate(() => { phase = 'tras R sin girar'; }); await key('KeyR', 1500); await p.evaluate(() => { phase = 'tras R'; }); for (let i = 0; i < 6; i++) await key('KeyB', 300);
  await p.evaluate(() => { phase = 'pausa durante una línea'; const s = Tubularix.debug.match.boards[0].s; for (let q = 0; q < 12; q++) s.grid[17 * 12 + q] = 3; });
  await key('KeyB', 100); await key('KeyP', 1500); await key('KeyP', 200); await p.screenshot({ path: '/tmp/work/w2.png' }); await p.waitForTimeout(900);
  const w = await p.evaluate(() => W); console.log(JSON.stringify(w, null, 1)); ok('ninguna casilla en blanco', !Object.keys(w).some(k => /TOTAL|atascada|velo/.test(k)));
});
