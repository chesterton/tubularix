# Tubularix por dentro

`tubularix.html` es el juego completo en un solo archivo: se abre con doble clic, sin servidor ni conexión.

Versión en JavaScript de tubularix 0.5.1.7 (C++/Qt), de Miguel Escudero Gestal.
Licencia GNU GPL v3 o posterior, como el código original (ver `LICENSE`). Tipografías Monoton y Saira: SIL Open Font License.

## Código (`src/`)

- `pieces.js`: tablas de piezas y rotaciones, copiadas de `piece.h`.
- `engine.js`: reglas, puntuación, tiempo y árbitro. No usa pantalla, entrada ni reloj. Con la misma semilla y las
  mismas órdenes da siempre el mismo resultado, y `Match.snapshot()` / `Match.restore()` guardan y recuperan la partida.
  Es la base para el modo online. Las reglas (`tetris`, `columns`) son independientes de los 6 modos.
- `ai.js`: el jugador automático, a ritmo normal o rápido. La IA original queda solo en `test/classic.js`, para comparar el motor con el C++.
- `replay.js`: la cinta de la partida para el epílogo (rebobinar y seguir desde un punto). `main.js` la maneja.
- `movie.js`: repeticiones: configuración, semilla y órdenes en un texto corto. Al abrirlas se revisan y se vuelven a simular.
- Cooperativo (`cfg.coop`): un solo tablero; `s.mate` guarda la pieza del jugador 2 y `board.as(jugador, …)` da el turno a cada uno.
- `session.js`: partida entre dos navegadores. Cada uno simula los dos tableros, solo viajan las órdenes, y lo que llega
  tarde se recoloca repitiendo la partida desde la última copia. `link.js`: la conexión directa (WebRTC) con PeerJS
  (`vendor/peerjs.min.js`, licencia MIT) y su servicio gratuito, que solo presenta a los dos navegadores.
- `render.js`: dibujo, con las formas del tubo (`SHAPES`). `input.js`: teclado, mandos y DualSense por WebHID. `audio.js`: efectos. `music.js`: las nueve músicas, sintetizadas (sin grabaciones). `i18n.js`, `main.js`: textos y menús.

- `i18n.js` e `i18n2.js`: textos, nueve idiomas. Una clave nueva va en los dos.
- `stereo.js`: 3D en pantalla. `View.stereo()` (en `render.js`) dibuja los dos ojos y aquí se copia la página para el otro ojo; sin 3D, el dibujo es idéntico píxel a píxel. `Page` es el 3D dentro de la página del navegador DisplayXR (`inline-3d`); la sesión no da fotogramas hasta tener una capa.
- `vr.js`: realidad virtual con WebXR y WebGL 2, sin bibliotecas. Necesita https. Lee el estado del motor; no cambia reglas ni récords. El aspecto sale de las mismas opciones que en 2D; las páginas de su menú las da `vrMenu()` en `main.js`, y `host` es lo único que `vr.js` conoce de la partida. Con dos personas en las mismas gafas, `host.pair` reparte un mando a cada una. Las formas animadas las mueve el sombreador (`flex`): la malla es siempre la de la forma quieta, así que no cuestan CPU.
- `web/`: lo que solo lleva la versión web (cabecera, manifiesto, iconos y `sw.js`, que la hace funcionar sin conexión).

El número de versión es `RELEASE`, en `build.py`.

`python3 build.py` vuelve a generar `tubularix.html` y la carpeta `web/`, que es lo que se sube a la web.

## Pruebas (`test/`)

- `session.js` y `tape.js` (sin navegador): online con red simulada y rebobinado. `online.js`: dos Chromium con un servidor PeerJS local (`npm i peer`).
- `movie.js`, `coop.js` (sin navegador): repeticiones y cooperativo. `replays.js`, `coopui.js`, `coopmore.js`, `touch.js`: lo mismo en pantalla, con mandos y en el móvil.
- `fps.js`: límite de fotogramas y dibujo reutilizado. `cost.js`: CPU que gasta el navegador. `vpn.js`: aviso cuando la conexión directa no se abre.
- `langs.js`: idiomas completos y textos que caben. `deck.js`: todo con el mando a 1280x800. `web.js`: versión instalable, sin conexión y con aviso de versión nueva.
- `sharp.js <modo>`: la imagen nítida de la VR (capa propia de WebXR, clase `Sharp` en `vr.js`), con un visor simulado que imita las capas, sus fallos y un navegador sin ellas.
- `stereo.js same|use|looks`: 3D en pantalla. `inpage.js [fake-env.js]`: 3D dentro de la página, con un navegador DisplayXR simulado. `vr.js`: visor simulado (`npm i iwer`). `start.js`: Intro y doble clic en la pantalla de inicio. `shapes.js [formas]`: las formas del tubo. `vrmenu.js`: el menú de la VR. `vrplay.js solo|menu|online`: profundidad, epílogo, dos jugadores y online con las gafas (el online, con `PEERSRV`). `vrlooks.js`: capturas de formas, estilos y colores en VR. `pico.js`: menús en Chromium 105, el motor del navegador de PICO, que no tiene `color-mix()` (lo suple `oldColors()` en `main.js`). `upgrade.js`: de la 1.0 publicada a la nueva, y online entre versiones. `shimmer.js`: parpadeo del centro del tubo con el visor a 1440 x 1584 (`granos` son los píxeles sueltos).
- `music.js [temas]`: genera las músicas, mide el audio y prueba el reproductor. Las partituras de `scores.js` las hace `tools/partituras.py` (y `tools/kern.py`, la de la sonata 22).
- `mkref.py <carpeta src del original>` extrae la lógica del C++ original; se compila con `g++ -O1 -w -o ref ref.cpp`.
  `node compare.js 0 150` juega partidas al azar en ambos motores y exige el mismo resultado paso a paso.
- `two.js`, `columns.js`, `pad.js`, `ui.js`, `phone.js`: pruebas en Chromium con Playwright (las rutas de `lib.js` son las del equipo donde se hicieron).
