/* Conexión directa entre dos navegadores (WebRTC), con PeerJS.
 *
 * El servicio gratuito de PeerJS solo los presenta: recibe el código de la partida y los datos que necesitan para
 * encontrarse. Después las órdenes van de un navegador al otro; si sus redes no lo permiten, PeerJS las hace pasar,
 * cifradas, por un servidor intermedio suyo. No se envía el nombre del jugador ni ningún otro dato.
 */
(() => {
  const T = Tubularix;
  const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';       // sin las que se confunden: I, L, O, 0, 1
  const PREFIX = 'tubularix-', LENGTH = 6;
  const TRY = 20000, STUCK = 12000, SILENCE = 8000, GIVE_UP = 60000;
  const random = n => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => LETTERS[v % LETTERS.length]).join('');
  const cleanCode = text => String(text).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LENGTH);

  class Link {
    // on: { ready(código), stuck(), open(), message(m), lost(), dead(motivo) }
    constructor(on) { Object.assign(this, { on, state: 'new', code: '', conn: null, lag: 0, since: 0, last: 0 }); }

    host() {
      this.hosting = true;
      this.code = random(LENGTH);
      this.meet(PREFIX + this.code, () => { this.state = 'ready'; this.on.ready(this.code); });
      this.peer?.on('connection', conn => this.knock(conn));
    }
    join(code) {
      this.code = cleanCode(code);
      if (this.code.length < LENGTH) return this.die('noGame');
      this.meet(PREFIX + 'x' + random(16), () => this.dial());
    }

    meet(id, ready) {
      this.state = 'opening';
      this.since = performance.now();
      if (!window.RTCPeerConnection || !window.Peer) return this.die('blocked');
      try { this.peer = new window.Peer(id, { debug: 0, ...T.netOptions }); } catch { return this.die('blocked'); }
      let first = true;
      this.peer.on('open', () => { if (first) { first = false; ready(); } });
      this.peer.on('error', e => {
        if (this.state === 'dead') return;
        if (e.type === 'peer-unavailable') { if (this.state !== 'lost') this.die('noGame'); }
        else if (e.type === 'unavailable-id') { this.peer.destroy(); this.host(); }
        else if (e.type === 'browser-incompatible') this.die('blocked');
        else if (first) this.die('noServer');
      });
    }
    dial() {
      if (this.state !== 'lost') this.state = 'joining';
      this.since = this.state === 'lost' ? this.since : performance.now();
      if (this.peer.disconnected) { if (!this.peer.destroyed) this.peer.reconnect(); return; }
      this.trying?.close();
      const conn = (this.trying = this.peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' }));
      conn?.on('open', () => { if (conn === this.trying) { this.trying = null; this.take(conn); this.on.open(); } });
    }
    // Quien crea la partida: alguien llama. Si ya hay rival, solo vale si demuestra ser el mismo (lo decide on.guest).
    knock(conn) {
      // Alguien ha llegado con el código, pero la conexión directa no se abre: hay que avisar también aquí.
      const stuck = setTimeout(() => { if (this.state === 'ready') this.on.stuck?.(); }, STUCK);
      conn.on('open', () => {
        clearTimeout(stuck);
        const hello = m => {
          conn.off('data', hello);
          if (this.state === 'dead' || !m || m.k !== 'hi') return conn.close();
          const no = this.on.guest(m);
          if (no) { conn.send({ k: 'no', why: no }); setTimeout(() => conn.close(), 500); return; }
          this.take(conn);
          this.on.welcome(m);
        };
        conn.on('data', hello);
      });
    }
    take(conn) {
      const old = this.conn;
      this.conn = conn;
      if (old) old.close();
      this.state = 'open';
      this.last = performance.now();
      conn.on('data', m => {
        if (conn !== this.conn || this.state === 'dead') return;
        this.last = performance.now();
        if (!m || typeof m !== 'object' || typeof m.k !== 'string') return this.die('bad');
        if (m.k === 'p') conn.send({ k: 'q', at: m.at });
        else if (m.k === 'q') { const rtt = performance.now() - m.at; if (rtt >= 0 && rtt < 5000) this.lag = this.lag ? this.lag * 0.7 + rtt * 0.15 : rtt / 2; }
        else this.on.message(m);
      });
      conn.on('close', () => { if (conn === this.conn) this.drop(); });
      conn.on('error', () => { if (conn === this.conn) this.drop(); });
    }
    drop() {
      if (this.state !== 'open') return;
      this.state = 'lost';
      this.since = performance.now();
      const old = this.conn;
      this.conn = null;
      old?.close();
      this.on.lost();
    }
    send(m) { if (this.state === 'open' && this.conn?.open) this.conn.send(m); }

    // Una vez por segundo: comprobar que el otro sigue ahí y, si no, volver a buscarlo.
    beat() {
      const now = performance.now(), waited = now - this.since;
      if (this.state === 'open') {
        this.send({ k: 'p', at: now });
        if (now - this.last > SILENCE) this.drop();
      } else if (this.state === 'opening' || this.state === 'joining') { if (waited > TRY) this.die(this.state === 'joining' ? 'noDirect' : 'noServer'); }
      else if (this.state === 'lost') {
        if (waited > GIVE_UP) this.die('cut');
        else if (this.hosting) { if (this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect(); }
        else if (Math.floor(waited / 1000) % 4 === 1) this.dial();
      } else if (this.state === 'ready' && this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect();
    }
    die(why) {
      if (this.state === 'dead') return;
      this.state = 'dead';
      setTimeout(() => this.peer?.destroy(), 300);          // da tiempo a que salga el último mensaje
      this.on.dead(why);
    }
    close() { this.send({ k: 'bye' }); this.on = { ...this.on, dead() {} }; this.die('closed'); }
  }

  Object.assign(T, { Link, cleanCode, randomKey: () => random(24) });
})();
