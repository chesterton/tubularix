# Tubularix 1.14: instalarlo y jugar en 3D, en realidad virtual y en la Steam Deck

Novedades de la 1.14: con el navegador DisplayXR, el tablero se ve en 3D dentro de la propia página (apartado 3). De la 1.13: el menú de la realidad virtual se maneja también con un mando normal, y hay una opción contra la imagen doble de las pantallas sin gafas. De la 1.12: en una pantalla 3D con DisplayXR se puede jugar con el teclado y el ratón (apartado 3). De la 1.11: las piezas clásicas suenan enteras, con sus trinos y adornos, y hay tres nuevas: Rage Over the Lost Penny y el segundo movimiento de la sonata n.º 22, de Beethoven, y la Fantasía-Impromptu de Chopin. La música ya no lleva percusión. Las reglas no cambian: de la 1.0 a la 1.13, todas pueden jugar juntas online.

Se juega en <https://tubularix.sourceforge.net/tubularixJS/tubularix.html>.

## 1. Instalarlo en el móvil

- **Android (Chrome):** abre la página y toca "Instalar el juego" en Tipo de juego.
- **iPhone o iPad:** abre la página en Safari, toca Compartir y después "Añadir a pantalla de inicio".

Después de abrirlo una vez, funciona sin conexión. Con conexión se abre siempre la última versión.

## 2. Realidad virtual con las Pico 4

No hay que instalar nada ni usar el ordenador.

1. En las gafas, abre el navegador de PICO (PICO Browser).
2. Entra en `https://tubularix.sourceforge.net/tubularixJS/tubularix.html`. Tiene que empezar por **https**.
3. En el menú del juego, pulsa **"Entrar en realidad virtual"**. Si el navegador pide permiso, acéptalo.
4. Hay una cuenta atrás y empieza la partida, con el tubo delante de ti.

| Mando de las Pico | Qué hace |
|---|---|
| Joystick a los lados | Mover la pieza |
| Joystick hacia abajo | Bajar más deprisa |
| A o X | Girar |
| B o Y | Girar al otro lado |
| Gatillo | Soltar la pieza |
| Botón lateral | Pausa |
| Pulsar el joystick | Centrar el tubo delante de ti |
| En el menú: gatillo / B o Y | Aceptar (de entrada, continuar) / volver atrás o, en la primera página, salir de la realidad virtual |
| Al terminar: gatillo / A o X | Jugar otra vez / epílogo |

**Menú dentro de la realidad virtual:** al pulsar el botón lateral, el juego se pausa y sale el menú. Se elige apuntando con el mando o con el joystick arriba y abajo; se cambia con el gatillo, señalando la flecha izquierda o la derecha, o con el joystick a los lados. En la primera página están el aspecto, la distancia, la profundidad del tubo y la música, y el tubo cambia en el momento. "Tipo de juego" y "Jugar online" abren sus propias páginas. Al terminar una partida, el botón lateral abre el mismo menú.

**Profundidad del tubo:** de 50 a 200 %. Con más, el tubo es más largo y el fondo queda más lejos; con menos, más corto. 100 % es la de siempre. Solo cambia cómo se ve.

**Animar las formas:** viene apagado. Al encenderlo, el tubo con curvas, la caracola y la metamorfosis se mueven como en la pantalla. Si te marea, apágalo.

**Récords:** al terminar, el récord se guarda solo, con el último nombre que hayas usado. En "Mejores puntuaciones" ves la lista y puedes escribir tu nombre con el mando; el récord que acabas de hacer cambia con él.

**Epílogo:** al perder, pulsa A o X. Con el joystick a los lados se retrocede o avanza una pieza, y si lo mantienes, rebobina. Con el gatillo se juega desde ahí, y con B o Y se sale sin cambiar nada. El récord de la partida se guarda antes.

**Dos jugadores:** en Tipo de juego. Puedes jugar contra la IA, contra otra persona o en cooperativo, con las mismas opciones que fuera. Si los dos sois personas en las mismas gafas, el mando derecho es del jugador 1 y el izquierdo, del jugador 2.

**Online:** en Jugar online. "Crear partida" enseña un código de seis letras para decírselo al otro; "Unirse con un código" abre un teclado de letras para apuntarlas con el mando. El otro puede jugar con gafas, en un ordenador o en el móvil. Al terminar, el gatillo pide la revancha.

Por comodidad, en realidad virtual no hay temblor, ni inclinación, ni giro del escenario, y las formas están quietas si no las animas.

**Nitidez:** en Opciones > 3D > Nitidez en realidad virtual. Se aplica al volver a entrar.

- **Automática** (de fábrica): empieza por la máxima. Si no llega a 36 imágenes por segundo, baja a la alta y, si hace falta, a la normal. En los navegadores sin imagen alta, como Wolvic, pasa de la máxima a la normal.
- **Máxima**: la mejor imagen. La dibuja más grande, en las Pico 4 a 2160 × 2376, y la reduce.
- **Alta**: más nítida que la normal y cuesta menos que la máxima, si el navegador la ofrece. PICO Browser la ofrece. Wolvic no, y ahí se ve la normal.
- **Normal**: la que da el navegador.

La que se elige a mano se mantiene. Solo baja si el juego casi se para, con menos de 5 imágenes por segundo durante 5 segundos.

En Opciones > 3D se ve cuál se ha usado de verdad la última vez con cada nitidez y a cuántas imágenes por segundo, hasta que se cierre la página.

**Si no entra:** mira qué dice Opciones > 3D > Realidad virtual, cierra las demás ventanas del navegador, recarga la página y actualiza el navegador y el sistema de las gafas. También funciona con el navegador Wolvic, de la tienda de PICO.

## 3. 3D en la pantalla Acer SpatialLabs

1. Abre el juego en el ordenador y pulsa **3**. Se pone a pantalla completa, con una imagen para cada ojo.
2. Activa el 3D de la pantalla con SpatialLabs Go.
3. **Si SpatialLabs Go no arranca:** usa ShaderGlass con ReShade y su complemento para SpatialLabs. Probado: funciona. Guía (en inglés): <https://oneup03.github.io/3DVision4All/docs/SRDisplay>
4. En Opciones > 3D se ajustan la profundidad y el intercambio de ojos. Con otro 3 se quita.
5. **Si se ve doble:** Opciones > 3D > Menos imagen doble. Lo que mejor funciona es Suave con los colores "Grabado" (Opciones > Colores). En realidad virtual está también en su menú.

**Con el navegador DisplayXR (probado en Linux):** no hace falta SpatialLabs Go ni partir la pantalla.

1. Instala [DisplayXR](https://displayxr.org/download) y su [navegador](https://github.com/DisplayXR/displayxr-browser/releases/latest).
2. Abre el juego en ese navegador y pulsa **3**. El tablero se ve plano algo más de un segundo y luego pasa a 3D. Los menús siguen planos y el teclado funciona como siempre.
3. Si prefieres los otros formatos, quita "3D dentro de la página" en Opciones > 3D.

**Realidad virtual en la pantalla, con DisplayXR en Linux:** entra en Opciones > 3D > "Entrar en realidad virtual". DisplayXR se queda con el teclado, así que las teclas son otras. Con un mando se juega como siempre. En el menú, cruceta o joystick para moverse, ✕ (o A) para elegir y ○ (o B) para volver.

| Tecla | Qué hace |
|---|---|
| F / H | Mover a los lados; en el menú, cambiar |
| G | Bajar |
| T | Girar; en el menú, subir |
| Clic izquierdo | Soltar; en el menú, elegir |
| Clic central | Pausa y menú |
| Flechas | Mover la cámara |
| Espacio | Devolver la cámara a su sitio |

## 4. Steam Deck

El modo escritorio se usa solo esta vez.

1. Botón STEAM > Encendido > Cambiar al escritorio.
2. Abre Discover e instala **Google Chrome**.
3. Abre Konsole y ejecuta esta orden, que deja a Chrome ver el mando:

   ```
   flatpak --user override --filesystem=/run/udev:ro com.google.Chrome
   ```

4. En el menú de aplicaciones, Internet, clic derecho en Google Chrome > "Añadir a Steam".
5. En Steam, clic derecho en Google Chrome > Propiedades. Ponle de nombre `Tubularix` y, en los parámetros de lanzamiento, **añade al final** de lo que ya hay:

   ```
   --kiosk --no-first-run --autoplay-policy=no-user-gesture-required --window-size=1024,640 --force-device-scale-factor=1.25 --device-scale-factor=1.25 "https://tubularix.sourceforge.net/tubularixJS/tubularix.html"
   ```

6. Vuelve al modo juego. Tubularix está en la biblioteca, en la pestaña de juegos que no son de Steam.
7. Antes de abrirlo, en los ajustes del mando elige la plantilla "Mando con panel táctil como ratón" (Gamepad with Mouse Trackpad).

Para salir: botón STEAM > Salir del juego.

Los botones: A y B giran, X e Y sueltan la pieza, Menu pausa, y en pausa B abre el menú. En Opciones, L1 y R1 cambian de pestaña.

Estos pasos se basan en los que Microsoft publica para Xbox Cloud Gaming con Edge: <https://support.microsoft.com/en-us/edge/xbox-cloud-gaming-in-microsoft-edge-with-steam-deck>
