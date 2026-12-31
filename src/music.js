/* Música sintetizada en el momento, sin grabaciones.
 *  - tunnel:  tema original para esta versión.
 *  - penique, chopin, sonata22, luna, appassionata, bach, turca, montana: obras clásicas de dominio público, completas. Las notas están en scores.js,
 *    sacadas de partituras libres (allí se dice de dónde); el sonido es de esta versión. Sin percusión, a petición de Miguel.
 *
 * Notación de tunnel: "A4:2" es la nota A4 (la) durante 2 semicorcheas; "A4+C5:2" suena a la vez; R es silencio; | separa compases.
 * Un acorde por compás. */
(() => {
  const T = Tubularix;
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const chord = n => {
    const [, r, a, q] = /^([A-G])([#b]?)(m|7|5|o)?$/.exec(n), root = midi(`${r}${a}2`);
    return { root, tones: { m: [0, 3, 7], 7: [0, 4, 10], 5: [0, 7, 12], o: [0, 3, 6] }[q] ?? [0, 4, 7] };
  };

  // Partes de cada tema: [melodía, acordes, opciones]
  const TUNNEL_A = [`D5:2 A4:2 D5:2 F5:2 E5:2 D5:2 A4:4 | D5:2 F5:2 Bb5:4 A5:2 F5:2 D5:4 | C5:2 F5:2 A5:4 G5:2 F5:2 C5:4 | E5:2 G5:2 E5:2 C5:2 D5:4 E5:4 |
    F5:2 E5:2 D5:2 A4:2 D5:4 F5:4 | G5:2 F5:2 D5:2 Bb4:2 D5:4 F5:4 | G5:4 Bb5:2 A5:2 G5:2 F5:2 E5:2 D5:2 | C#5:4 E5:4 A5:6 R:2`, 'Dm Bb F C Dm Bb Gm A'];
  const TUNNEL_B = [`F5:6 D5:2 F5:4 Bb5:4 | G5:6 E5:2 G5:4 C6:4 | A5:6 F5:2 A5:4 D6:4 | C6:2 A5:2 F5:2 A5:2 D5:8 |
    F5:6 D5:2 Bb5:4 A5:4 | G5:6 E5:2 C6:4 Bb5:4 | A5:4 F5:4 C6:4 A5:4 | G5:4 E5:4 C#5:4 A4:4`, 'Bb C Dm Dm Bb C F A'];

  // Las velocidades son las de la primera nota; suben un poco con el nivel.
  const TRACKS = { tunnel: { bpm: 144, bar: 16, parts: [[TUNNEL_A], [TUNNEL_A], [TUNNEL_B], [TUNNEL_A], [TUNNEL_B, 12]] } };
  for (const k of ['penique', 'chopin', 'sonata22', 'luna', 'appassionata', 'bach', 'turca', 'montana']) TRACKS[k] = { score: T.scores[k] };

  // Un tema es una lista de sonidos por orden, [voz, midi, duración, volumen, instante], con los tiempos en segundos.
  function compile({ score, bpm, bar, parts }) {
    const list = [], add = (at, kind, note, len, vol) => list.push([kind, note, len, vol, at]);
    if (score) { read(score, add); return finish(list, score.ms / 1000 + 0.4); }
    const step = 15 / bpm;
    let at = 0;
    for (const [[melody, chords], up = 0] of parts) melody.split('|').forEach((text, n) => {
      let p = 0;
      for (const x of text.trim().split(/\s+/)) {
        const [names, len] = x.split(':'), notes = names === 'R' ? [] : names.split('+');
        for (const name of notes) add((at + p) * step, 'lead', midi(name) + up, len * step, notes.length ** -0.6);
        p += +len;
      }
      if (p !== bar) throw new Error(`compás de ${p} en vez de ${bar}: ${text}`);
      const { root, tones } = chord(chords.split(' ')[n]);
      for (let i = 0; i < bar; i++) {
        const t = (at + i) * step;
        if (i % 2 === 0) add(t, 'bass', root + (i % 4 === 2 ? 12 : 0), 2 * step, 1);
        add(t, 'pad', root + 24 + tones[[0, 1, 2, 1][i % 4]], step, 0.5);
      }
      at += bar;
    });
    return finish(list, at * step);
  }
  const finish = (list, length) => ({ list: list.sort((a, b) => a[4] - b[4]), length });

  // Lee una partitura de scores.js: tres o cinco signos por nota.
  const SIGNS = Array.from({ length: 92 }, (_, i) => String.fromCharCode(i + 35)).filter(c => !'\\`$'.includes(c)).join('');
  const VOICES = ['lead', 'second', 'low', 'pad'];
  function read({ notes }, add) {
    const num = c => SIGNS.indexOf(c), far = SIGNS.length - 1;
    for (let i = 0, t = 0; i < notes.length;) {
      let gap = num(notes[i++]);
      if (gap === far) gap = num(notes[i++]) * 80 + num(notes[i++]);
      t += gap;
      const key = num(notes[i++]) + 21, len = 0.03 * 1.07 ** num(notes[i++]), how = num(notes[i++]);
      add(t * 0.004, VOICES[Math.floor(how / 20)], key, len, ((how % 20 + 1) / 20) * 1.2);
    }
  }

  const songs = {};
  const song = k => (songs[k] ??= compile(TRACKS[k]));

  T.music = {
    tracks: TRACKS, song, ctx: null, volume: 0.45, playing: null, pos: 0, next: 0,

    // Toca un sonido en el instante `t`. Sirve para cualquier contexto, también para generar un archivo.
    voice(ctx, out, [kind, note, len, vol], t, speed = 1) {
      const g = ctx.createGain(), dur = Math.max(0.05, (len / speed) * 0.92);
      const env = (peak, hold) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.006); g.gain.setTargetAtTime(peak * hold, t + 0.01, 0.07); g.gain.setTargetAtTime(0, t + dur, 0.025); };
      const src = ctx.createOscillator();
      src.frequency.value = 440 * 2 ** ((note - 69) / 12);
      if (kind === 'bass' || kind === 'low') src.type = 'triangle';
      else src.setPeriodicWave(this.pulse(ctx, kind === 'lead' ? 0.25 : kind === 'second' ? 0.5 : 0.125));
      env(vol * { lead: 0.15, second: 0.1, pad: 0.08, bass: 0.27, low: 0.3 }[kind], kind === 'bass' || kind === 'low' ? 0.75 : 0.5);
      src.connect(g);
      src.start(t);
      src.stop(t + dur + 0.16);
      g.connect(out);
    },
    // Onda de pulso, la de las consolas de 8 bits.
    pulse(ctx, duty) {
      const c = (ctx.__waves ??= {});
      if (!c[duty]) {
        const im = new Float32Array(24), re = new Float32Array(24);
        for (let n = 1; n < 24; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
        c[duty] = ctx.createPeriodicWave(re, im);
      }
      return c[duty];
    },

    // Se llama en cada fotograma: programa las notas de los próximos 200 ms.
    update(name, on, level, match, loop) {
      const { ctx } = this;
      if (!ctx || ctx.state !== 'running') return;
      // Al elegir una suena esa. En bucle, cada partida nueva sigue con la siguiente para que se oigan todas.
      const other = name !== this.name, again = match !== this.match;
      if (other || again || (!loop && this.cur !== name)) {
        this.cur = loop && !other && this.heard ? this.after(this.cur) : name;
        Object.assign(this, { name, match, pos: 0, heard: false });
        this.hush();
      }
      if (!on || !TRACKS[this.cur] || !this.volume) { this.hush(); return; }
      if (!this.playing) {
        this.playing = ctx.createGain();
        this.playing.gain.value = this.volume;
        this.playing.connect(ctx.destination);
        this.next = ctx.currentTime + 0.08;
      }
      this.playing.gain.value = this.volume;
      if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.03;       // la pestaña se quedó atrás
      while (this.next < ctx.currentTime + 0.2) {
        const { list, length } = song(this.cur), n = list[this.pos], speed = 1 + 0.012 * Math.min(level - 1, 20);
        this.voice(ctx, this.playing, n, this.next, speed);
        this.heard = true;
        this.pos = (this.pos + 1) % list.length;
        this.next += ((this.pos ? list[this.pos][4] : length) - n[4]) / speed;
        if (!this.pos && loop) { this.cur = this.after(this.cur); this.next += 0.7; }
      }
    },
    after(name) { const all = Object.keys(TRACKS); return all[(all.indexOf(name) + 1) % all.length]; },
    // Calla enseguida, pero recuerda por dónde iba.
    hush() {
      const g = this.playing;
      if (!g) return;
      this.playing = null;
      g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      setTimeout(() => g.disconnect(), 250);
    },
  };
})();
