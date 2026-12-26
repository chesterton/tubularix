const zlib = require('zlib');
require('./lib').run({ init: () => {   // mandos simulados
  window.R = []; const mk = i => ({ id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: i, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })), vibrationActuator: { playEffect: async (t, o) => { R.push([i, t, o.duration, o.strongMagnitude]); return 'complete'; } } });
  window.G = [mk(0), mk(1)]; navigator.getGamepads = () => G;
} }, async (p, ok) => {
  const tap = async (g, b) => { await p.evaluate(([g, b]) => { G[g].buttons[b].pressed = true; }, [g, b]); await p.waitForTimeout(60); await p.evaluate(([g, b]) => { G[g].buttons[b].pressed = false; }, [g, b]); await p.waitForTimeout(60); };
  await p.waitForTimeout(300); await tap(0, 15); await tap(0, 0); ok('menú con el mando: dos jugadores', await p.evaluate(() => Tubularix.debug.cfg.game.players == 2));
  await p.selectOption('#f-game-who-1', 'human'); await tap(1, 9); await p.waitForTimeout(500); ok('Options empieza la partida', !await p.$('dialog[open]'));
  const xs = () => p.evaluate(() => Tubularix.debug.match.boards.map(b => b.s.cur.x)), a = await xs(); await tap(0, 15); const b = await xs(); await tap(1, 14); const c = await xs();
  ok('cada mando mueve a su jugador', b[0] !== a[0] && b[1] === a[1] && c[1] !== b[1] && c[0] === b[0], JSON.stringify([a, b, c]));
  await p.evaluate(() => { G[1].axes[0] = 1; }); await p.waitForTimeout(400); const d = await xs(); await p.evaluate(() => { G[1].axes[0] = 0; }); ok('joystick con repetición', d[1] !== c[1], JSON.stringify(d));
  await p.evaluate(() => { const s = Tubularix.debug.match.boards[1].s; for (let q = 1; q < 12; q++) s.grid[17 * 12 + q] = 3; s.cur.kind = 1; s.cur.m = Tubularix.RULES.tetris.matrix(s.cur, 0, s); s.cur.rot = 0; s.cur.x = 11; s.cur.y = 2; }); await tap(1, 2); await p.waitForTimeout(100);
  const r = await p.evaluate(() => R); ok('vibra solo el mando de quien hace la línea', r.length === 1 && r[0][0] === 1, JSON.stringify(r));
  await tap(0, 9); ok('Options pausa', await p.evaluate(() => Tubularix.debug.match.paused)); await tap(0, 0); ok('✕ continúa', !await p.evaluate(() => Tubularix.debug.match.paused));
  await p.evaluate(() => { window.G = [G[0]]; navigator.getGamepads = () => G; dispatchEvent(new Event('gamepaddisconnected')); }); await p.waitForTimeout(150); ok('desconectar pausa', await p.evaluate(() => Tubularix.debug.match.paused)); await p.keyboard.press('KeyP');
  await p.waitForTimeout(1000); const e = await xs(); await p.keyboard.press('ArrowRight'); const f = await xs(); ok('mando + teclado: las flechas llevan al jugador 2', f[1] !== e[1] && f[0] === e[0], JSON.stringify([e, f]));
  await p.click('[data-do=options]'); await p.click('#tab-pad'); await p.waitForTimeout(400); await p.click('#pad-drop'); await p.waitForTimeout(80); await tap(0, 7); await p.waitForTimeout(100); ok('reasignar botón', (await p.textContent('#pad-drop')) === 'R2'); await p.screenshot({ path: '/tmp/work/p1.png' });
  const h = await p.evaluate(() => { const d = Tubularix.dualsense, x = d.rumbleReport(true, 200, 100, 3), u = d.rumbleReport(false, 200, 100); const v = new DataView(new Uint8Array(63).buffer); [128, 128, 128, 128, 0, 0, 0, 0x28, 0, 0].forEach((b, i) => v.setUint8(i, b)); return { id: x.id, d: [...x.data], ul: u.data.length, us: [u.id, ...u.data.slice(0, 4)], st: d.parseReport(1, v).buttons.map(Number).join('') }; });
  const crc = zlib.crc32(Buffer.from([0xa2, 0x31, ...h.d.slice(0, 73)])); ok('CRC del informe Bluetooth', h.d.length === 77 && Buffer.from(h.d.slice(73)).readUInt32LE() === crc); ok('informe USB', h.ul === 47 && h.us.join() === '2,3,0,100,200', h.us.join()); ok('lectura: ✕ pulsado, cruceta suelta', h.st === '100000000000000000', h.st);
});
