// Pantalla de inicio: doble clic e Intro, a pantalla completa. Los controles conservan su Intro y su doble clic.
require('./lib').run({}, async (p, ok) => {
  const full = () => p.evaluate(() => !!document.fullscreenElement), home = () => p.evaluate(() => document.querySelector('#home').open), demo = () => p.evaluate(() => Tubularix.debug.match.paused), wait = (ms = 350) => p.waitForTimeout(ms);
  const leave = async () => { await p.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await wait(); };
  await wait(); ok('empieza en la pantalla de inicio', await home() && !await full());
  await p.dblclick('#home h1'); await wait(); ok('doble clic: pantalla completa', await full() && await home()); await p.dblclick('#home h1'); await wait(); ok('otra vez: sale', !await full());
  await p.mouse.dblclick(1200, 60); await wait(); ok('doble clic fuera del menú', await full(), String(await home())); await leave();
  await p.dblclick('#home label:has([data-f="game.rules"])'); await wait(); ok('doble clic en una opción no hace nada', !await full());
  await p.click('#home [data-do=help]'); await wait(); await p.keyboard.press('Enter'); await wait(); ok('en otra ventana, Intro no empieza', !await full()); if (!await home()) await p.evaluate(() => Tubularix.debug.home?.()); await wait();
  await p.reload(); await wait(700); await p.keyboard.press('Enter'); await wait(); ok('Intro nada más abrir: juega a pantalla completa', await full() && !await home() && !await demo());
  await p.reload(); await wait(700); await leave(); await p.focus('#home [data-f="game.startLevel"]'); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type('7'); await p.keyboard.press('Enter'); await wait(); ok('Intro al escribir el nivel: lo respeta', await full() && await p.evaluate(() => Tubularix.debug.match.boards[0].s.level) === 7, String(await p.evaluate(() => Tubularix.debug.match.boards[0].s.level)));
  await p.reload(); await wait(700); await leave(); await p.focus('#home [data-do=scores]'); await p.keyboard.press('Enter'); await wait(); ok('Intro en otro botón: ese botón', !await full() && await p.evaluate(() => document.querySelector('#scores').open));
  await p.reload(); await wait(700); await p.click('#play'); await wait(); ok('con el ratón, "Jugar" no cambia la pantalla', !await full() && !await home());
});
