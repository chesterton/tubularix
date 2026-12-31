// Las músicas: se generan sin tocarlas y se mide el audio. Uso: node music.js [temas]
const only = process.argv[2]?.split(',');
require('./lib').run({}, async (p, ok) => {
  const r = await p.evaluate(async only => {
    const M = Tubularix.music, out = {}, R = 22050;
    for (const k of only ?? Object.keys(M.tracks)) {
      const a0 = performance.now(), s = M.song(k), ms = performance.now() - a0, d = new Float32Array(Math.ceil((s.length + 0.5) * R));
      // Por trozos de 15 segundos: con todas las notas a la vez, el navegador tarda muchísimo.
      for (let from = 0; from < s.length; from += 15) {
        const ctx = new OfflineAudioContext(1, 20 * R, R);
        for (const n of s.list) if (n[4] >= from - 5 && n[4] < from + 15 && n[4] + n[2] > from - 5) M.voice(ctx, ctx.destination, n, n[4] - from + 5);
        d.set((await ctx.startRendering()).getChannelData(0).subarray(5 * R, Math.min(20 * R, 5 * R + d.length - from * R)), from * R);
      }
      let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
      // Comprueba en el audio que la melodía suena a la altura escrita (Goertzel: la nota frente a sus vecinas a un semitono).
      let good = 0, all = 0; const power = (f, a, n) => { let x = 0, y = 0; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * f * i / R, h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); x += d[a + i] * h * Math.cos(w); y += d[a + i] * h * Math.sin(w); } return x * x + y * y; };
      const tones = s.list.filter(n => n[1]); let j = 0;
      tones.forEach(([v, m, len, , t], i) => { if (v !== 'lead' || len < 0.32) return; const near = tones.slice(Math.max(0, i - 40), i + 40).some(q => Math.abs(q[1] - m) < 2 && q[1] !== m && q[4] < t + 0.25 && q[4] + q[2] > t - 0.1); if (near) return; all++; const a = Math.floor((t + 0.01) * R), n = 5500, f = q => 440 * 2 ** ((q - 69) / 12); if (power(f(m), a, n) > 3 * Math.max(power(f(m - 1), a, n), power(f(m + 1), a, n))) good++; });
      let silent = 0, run = 0; for (const v of d) { run = Math.abs(v) < 0.002 ? run + 1 : 0; silent = Math.max(silent, run); }
      let most = 0; for (let i = 0; i < s.list.length; i++) { let c = i; while (s.list[c + 1]?.[4] < s.list[i][4] + 1) c++; most = Math.max(most, c - i + 1); }
      out[k] = { segundos: Math.round(s.length), sonidos: s.list.length, pico: +peak.toFixed(2), rms: +Math.sqrt(sum / d.length).toFixed(3), afinadas: `${good}/${all}`, silencioMax: +(silent / R).toFixed(2), porSegundo: most, preparar: Math.round(ms), orden: s.list.every((n, i) => !i || n[4] >= s.list[i - 1][4]) };
    }
    return out;
  }, only);
  for (const k in r) ok(k, r[k].pico < 1.6 && r[k].rms > 0.02 && eval(r[k].afinadas) > 0.9 && r[k].silencioMax < 1.5 && r[k].orden, JSON.stringify(r[k]));
  if (only) return;
  const st = () => p.evaluate(() => [Tubularix.music.name, !!Tubularix.music.playing, Tubularix.music.pos, Tubularix.music.ctx?.state]);
  ok('en el menú no suena', !(await st())[1]); await p.click('#play'); await p.waitForTimeout(700); const a = await st(); ok('suena al jugar', a[0] === 'tunnel' && a[1] && a[2] > 3, a.join());
  await p.keyboard.press('KeyP'); await p.waitForTimeout(200); const b = await st(); await p.waitForTimeout(300); ok('calla en pausa y recuerda el sitio', !b[1] && b[2] === (await st())[2]); await p.keyboard.press('KeyP'); await p.waitForTimeout(400); const c = await st(); ok('sigue donde iba', c[1] && c[2] >= b[2] && c[2] < b[2] + 40, `${b[2]} ${c[2]}`);
  await p.click('[data-do=options]'); await p.click('#tab-sound'); await p.waitForTimeout(200);
  for (const k of ['penique', 'sonata22', 'montana']) { await p.click(`label:has([value=${k}])`); await p.waitForTimeout(400); const d = await st(); ok(`se oye al elegirla: ${k}`, d[0] === k && d[1] && d[2] > 0, d.join()); } await p.screenshot({ path: '/tmp/work/o1.png' });
  const end = await p.evaluate(async () => { const M = Tubularix.music, s = M.song('montana'); M.pos = s.list.length - 2; for (let i = 0; i < 40 && M.cur === 'montana'; i++) await new Promise(r => setTimeout(r, 100)); return [M.cur, M.pos]; }); ok('al acabar la última, vuelve a la primera', end[0] === 'tunnel', end.join());
  await p.click('#tab-video'); await p.waitForTimeout(200); ok('deja de sonar al cambiar de pestaña', !(await st())[1]); ok('redondeado marcado por defecto', await p.isChecked('#f-video-round')); await p.click('#f-video-round'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/work/o2.png' });
  await p.click('#tab-sound'); await p.click('#f-sound-on'); await p.click('#close'); await p.keyboard.press('KeyP'); await p.waitForTimeout(300); ok('sin música', !(await st())[1]);
});
