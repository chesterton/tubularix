/* Efectos de sonido sintetizados: no hay archivos de audio. */
(() => {
  const T = Tubularix;
  let ctx, out;
  T.sound = {
    volume: 0.4,
    // El navegador solo deja sonar tras un clic o una tecla.
    unlock() {
      try {
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        out ??= Object.assign(ctx.createGain(), {});
        out.connect(ctx.destination);
        if (ctx.state === 'suspended') ctx.resume();
        T.music.ctx = ctx;
      } catch { ctx = null; }
    },
    note(freq, at, ms, type = 'triangle', vol = 1, to = freq) {
      if (!ctx || ctx.state !== 'running' || !this.volume) return;
      const t = ctx.currentTime + at / 1000, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(to, 20), t + ms / 1000);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * this.volume * 0.35, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + ms / 1000 + 0.02);
    },
    play(name, n = 1) {
      // La IA rápida haría sonar lo mismo decenas de veces por segundo.
      const now = performance.now();
      if (now - (this.last?.[name] ?? -100) < 60) return;
      (this.last ??= {})[name] = now;
      const scale = [262, 330, 392, 523, 659, 784, 1047];
      if (name === 'rotate') this.note(520, 0, 45, 'triangle', 0.35);
      if (name === 'tape') this.note(880, 0, 30, 'triangle', 0.3, 660);
      if (name === 'lock') this.note(150, 0, 90, 'sine', 0.9, 60);
      if (name === 'drop') this.note(240, 0, 130, 'sine', 1.1, 45);
      if (name === 'clear') for (let i = 0; i < 3 + Math.min(n, 4); i++) this.note(scale[Math.min(i + Math.min(n, 4) - 1, 6)], i * 70, 240, 'triangle', 0.8);
      if (name === 'level') [523, 659, 784, 1047].forEach((f, i) => this.note(f, 300 + i * 90, 200, 'square', 0.25));
      if (name === 'garbage') this.note(90, 0, 160, 'sawtooth', 0.4, 60);
      if (name === 'over') [392, 330, 262, 196].forEach((f, i) => this.note(f, i * 160, 320, 'triangle', 0.8));
    },
  };
})();
