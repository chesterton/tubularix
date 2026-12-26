require('./lib').run({}, async (p, ok) => {
  const r = await p.evaluate(async () => {
    const M = Tubularix.music, out = {};
    await Promise.all(Object.keys(M.tracks).map(async k => {
      const s = M.song(k), T = M.tracks[k]; let t = 0.05; const times = s.speeds.map(v => { const a = t; t += 15 / (T.bpm * v); return a; });
      const ctx = new OfflineAudioContext(1, Math.ceil((t + 0.3) * 22050), 22050); let notes = 0;
      s.steps.forEach((list, i) => (list || []).forEach(n => { M.voice(ctx, ctx.destination, n, times[i], 15 / (T.bpm * s.speeds[i])); notes++; }));
      const d = (await ctx.startRendering()).getChannelData(0); let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      // Comprueba en el audio que la melodía suena a la altura escrita (Goertzel: la nota frente a sus vecinas a un semitono).
      let good = 0, all = 0; const power = (f, a, n) => { let x = 0, y = 0; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * f * i / 22050, h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); x += d[a + i] * h * Math.cos(w); y += d[a + i] * h * Math.sin(w); } return x * x + y * y; };
      s.steps.forEach((list, i) => (list || []).forEach(([v, m, len]) => { if (v !== 'lead' || len < 4) return; all++; const a = Math.floor(times[i] * 22050), n = 5000, f = q => 440 * 2 ** ((q - 69) / 12); if (power(f(m), a, n) > 3 * Math.max(power(f(m - 1), a, n), power(f(m + 1), a, n))) good++; }));
      let silent = 0, run = 0; for (const v of d) { run = Math.abs(v) < 0.002 ? run + 1 : 0; silent = Math.max(silent, run); }
      out[k] = { segundos: Math.round(t), notas: notes, pico: +peak.toFixed(2), rms: +Math.sqrt(sum / d.length).toFixed(3), afinadas: `${good}/${all}`, silencioMax: +(silent / 22050).toFixed(2) };
    }));
    return out;
  });
  for (const k in r) ok(k, r[k].pico < 1 && r[k].rms > 0.03 && eval(r[k].afinadas) > 0.9 && r[k].silencioMax < 1, JSON.stringify(r[k]));
  const st = () => p.evaluate(() => [Tubularix.music.name, !!Tubularix.music.playing, Tubularix.music.pos, Tubularix.music.ctx?.state]);
  ok('en el menú no suena', !(await st())[1]); await p.click('#play'); await p.waitForTimeout(700); const a = await st(); ok('suena al jugar', a[0] === 'tunnel' && a[1] && a[2] > 3, a.join());
  await p.keyboard.press('KeyP'); await p.waitForTimeout(200); const b = await st(); await p.waitForTimeout(300); ok('calla en pausa y recuerda el sitio', !b[1] && b[2] === (await st())[2]); await p.keyboard.press('KeyP'); await p.waitForTimeout(400); const c = await st(); ok('sigue donde iba', c[1] && c[2] >= b[2] && c[2] < b[2] + 12, `${b[2]} ${c[2]}`);
  await p.click('[data-do=options]'); await p.click('#tab-sound'); await p.waitForTimeout(200); await p.click('label:has([value=montana])'); await p.waitForTimeout(400); const d = await st(); ok('se oye al elegirla', d[0] === 'montana' && d[1], d.join()); await p.screenshot({ path: '/tmp/work/o1.png' });
  await p.click('#tab-video'); await p.waitForTimeout(200); ok('deja de sonar al cambiar de pestaña', !(await st())[1]); ok('redondeado marcado por defecto', await p.isChecked('#f-video-round')); await p.click('#f-video-round'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/work/o2.png' });
  await p.click('#tab-sound'); await p.click('#f-sound-on'); await p.click('#close'); await p.keyboard.press('KeyP'); await p.waitForTimeout(300); ok('sin música', !(await st())[1]);
});
