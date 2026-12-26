/* Una partida entre dos navegadores. Cada uno simula los dos tableros y solo se envían las órdenes.
 *
 * Lo propio se ve al instante. Cuando llega una orden del rival con unas décimas de retraso, se vuelve a la última
 * copia anterior a ella y se repite lo jugado desde entonces, ya con esa orden en su sitio. Como el motor es
 * determinista, los dos navegadores acaban siempre en el mismo estado.
 *
 * Este archivo no sabe nada de la red ni de la pantalla: recibe mensajes y devuelve mensajes con `send`.
 * Lo que llega del rival no es de fiar, así que se comprueba todo antes de usarlo.
 */
(() => {
  const T = Tubularix;
  const EVERY = 10;          // una copia cada 10 pasos (50 ms)
  const AHEAD = 300;         // si el rival se queda atrás más de 1,5 s, se le espera
  const CHECK = 400;         // cada 2 s se comprueba que las dos partidas son la misma
  const FUTURE = 4000;       // órdenes más adelantadas que esto no pueden ser de verdad
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

  const hash = text => { let h = 5381; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) | 0; return h; };

  class Session {
    // me: 0 (quien crea la partida) o 1. fail(motivo): la partida no puede seguir.
    constructor(match, me, { send, fail }) {
      Object.assign(this, { match, me, send, fail, head: 0, heard: 0, dirty: Infinity, debt: 0, told: -1, lag: 0, sent: [], got: 0, log: [] });
      this.orders = new Map();               // paso → órdenes de ese paso
      this.shown = new Map();                // lo que ya se ha visto, para no repetirlo al recalcular
      this.fresh = match.boards.map(() => []);
      this.checks = new Map();
      this.snaps = [];
      this.save();
      match.order = (i, op, arg = 0) => (i === me ? this.issue(op, arg) : false);
      this.collect();
    }

    /* Órdenes */
    issue(op, arg) {
      const { match, me } = this;
      if (match.s.over) return false;
      const done = match.apply(me, op, arg);
      this.collect();
      if (done === false) return false;
      const o = { t: match.s.tick, p: me, n: this.sent.length, op, a: arg };
      this.sent.push([o.t, op, arg]);
      this.keep(o).done = true;
      this.send({ k: 'o', n: o.n, t: o.t, op, a: arg });
      return done;
    }
    keep(o) {
      if (!this.orders.has(o.t)) this.orders.set(o.t, []);
      const list = this.orders.get(o.t);
      list.push(o);
      list.sort((a, b) => a.p - b.p || a.n - b.n);        // el mismo orden en los dos lados
      return o;
    }

    receive(m) {
      if (m.k === 't') { if (!int(m.t, 0, 1e9)) return this.fail('bad'); this.heard = Math.max(this.heard, m.t); return; }
      if (m.k === 'h') { if (int(m.t, 0, 1e9) && int(m.h, -(2 ** 31), 2 ** 31)) this.compare(m.t, m.h, 'theirs'); return; }
      if (m.k !== 'o' || m.n < this.got) return;           // repetida tras reconectar
      const lim = Object.hasOwn(T.ORDERS, m.op) && T.ORDERS[m.op];
      if (!lim || m.n !== this.got || !int(m.a, ...lim) || !int(m.t, this.heard, this.head + FUTURE)) return this.fail('bad');
      this.got++;
      this.heard = m.t;
      this.keep({ t: m.t, p: 1 - this.me, n: m.n, op: m.op, a: m.a });
      if (m.t < this.match.s.tick) this.dirty = Math.min(this.dirty, m.t);
    }
    // Lo que el rival no llegó a recibir antes de un corte.
    resend(from) {
      if (!int(from, 0, this.sent.length)) return this.fail('bad');
      this.sent.slice(from).forEach(([t, op, a], i) => this.send({ k: 'o', n: from + i, t, op, a }));
      this.told = -1;
    }

    /* Tiempo */
    get waiting() { return !this.match.s.over && this.head - this.heard >= AHEAD; }
    get settled() { return this.match.s.over && this.heard >= this.match.s.tick && this.dirty === Infinity; }

    advance(ms) {
      const { match } = this;
      if (this.dirty < Infinity) this.redo(this.dirty);
      // Los dos relojes se acercan: el que va por delante frena un poco y el otro corre.
      const lead = this.head - this.heard - this.lag / T.TICK;
      this.debt = Math.min(this.debt + ms * (lead > 6 ? 0.92 : lead < -6 ? Math.min(3, 1 - lead / 100) : 1), 1000);
      while (this.debt >= T.TICK) {
        this.debt -= T.TICK;
        if (match.s.over || this.waiting) { this.debt = 0; break; }
        this.tick();
      }
      this.prune();
      if (this.told < 0 || this.head - this.told >= 6 || (match.s.over && this.told !== this.head)) this.send({ k: 't', t: (this.told = this.head) });
      match.boards.forEach((b, i) => { b.events = this.fresh[i].splice(0); });
    }

    tick() {
      const now = this.match.s.tick, list = this.orders.get(now);
      if (list?.some(o => !o.done)) { if (list.some(o => o.done)) this.redo(now); else this.play(now); }
      if (this.match.s.over) return;
      this.step();
      this.head = Math.max(this.head, this.match.s.tick);
    }
    step() {
      this.match.step();
      this.collect();
      if (this.match.s.tick % EVERY === 0) this.save();
    }
    play(tick) {
      for (const o of this.orders.get(tick) ?? []) { if (!this.match.s.over) this.match.apply(o.p, o.op, o.a); o.done = true; }
      this.collect();
    }
    redo(from) {
      const { match, snaps } = this;
      this.dirty = Infinity;
      while (snaps.length > 1 && snaps.at(-1).s.tick > from) snaps.pop();
      const { s, boards } = snaps.at(-1);
      match.s = { ...s };
      match.boards.forEach((b, i) => { b.s = T.copyState(boards[i]); b.events = []; });
      while (match.s.tick < this.head && !match.s.over) { this.play(match.s.tick); if (!match.s.over) this.step(); }
      if (!match.s.over) this.play(match.s.tick);
    }

    save() {
      const { match } = this, last = this.snaps.at(-1);
      this.snaps.push({ s: { ...match.s }, boards: match.boards.map((b, i) => T.copyState(b.s, last?.boards[i])) });
    }
    // Lo anterior a lo último que sabemos del rival ya no puede cambiar.
    prune() {
      const { snaps } = this, sure = Math.min(this.heard, this.match.s.tick);
      while (snaps.length > 1 && snaps[1].s.tick <= sure) {
        snaps.shift();
        const { s, boards } = snaps[0];
        if (s.tick % CHECK === 0) { const h = hash(JSON.stringify([s.tick, boards])); this.send({ k: 'h', t: s.tick, h }); this.compare(s.tick, h, 'mine'); }
      }
      const { tick } = snaps[0].s;
      for (const [t, list] of this.orders) if (t < tick) { this.log.push(...list.map(o => [o.t, o.p, o.op, o.a])); this.orders.delete(t); }
      for (const [key, t] of this.shown) if (t < tick) this.shown.delete(key);
    }
    // Todas las órdenes de la partida, en el orden en que valen, para la repetición.
    record() { return [...this.log, ...[...this.orders.values()].flat().map(o => [o.t, o.p, o.op, o.a])].filter(o => o[0] < this.match.s.tick).sort((a, b) => a[0] - b[0]); }

    compare(t, h, side) {
      const c = this.checks.get(t) ?? {};
      c[side] = h;
      this.checks.set(t, c);
      if (this.checks.size > 50) this.checks.delete(this.checks.keys().next().value);
      if (c.mine !== undefined && c.theirs !== undefined) { this.checks.delete(t); if (c.mine !== c.theirs) this.fail('desync'); }
    }

    // Guarda los sucesos nuevos para enseñarlos una sola vez, aunque se recalcule.
    collect() {
      this.match.boards.forEach((b, i) => {
        for (const e of b.events.splice(0)) {
          const key = `${this.match.s.tick} ${i} ${e.p ?? ''} ${e.type}`;
          if (this.shown.has(key)) continue;
          this.shown.set(key, this.match.s.tick);
          this.fresh[i].push(e);
        }
      });
    }
  }

  T.Session = Session;
})();
