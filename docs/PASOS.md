# Tubularix 1.4: instalarlo y jugar en 3D, en realidad virtual y en la Steam Deck

Novedades de la 1.4: la realidad virtual tiene ya todo el aspecto del juego normal (estilos de bloque, tubo infinito de Escher, chispas y luces) y un menú propio para cambiarlo sin quitarse las gafas. Las reglas no cambian: de la 1.0 a la 1.4, todas pueden jugar juntas online.

Se juega en <https://tubularix.sourceforge.net/tubularixJS/tubularix.html>.

## 1. Instalarlo en el móvil

- **Android (Chrome):** abre la página y toca "Instalar el juego" en Tipo de juego.
- **iPhone o iPad:** abre la página en Safari, toca Compartir y después "Añadir a pantalla de inicio".

Después de abrirlo una vez, funciona sin conexión. Con conexión se abre siempre la última versión.

## 2. Realidad virtual con las Pico 4

No hay que instalar nada ni usar el ordenador.

1. En las gafas, abre el navegador de PICO (PICO Browser).
2. Entra en `https://tubularix.sourceforge.net/tubularixJS/tubularix.html`. Tiene que empezar por **https**.
3. En el menú del juego, elige el modo y pulsa **"Entrar en realidad virtual"**. Si el navegador pide permiso, acéptalo.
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
| En pausa: gatillo / B o Y | Aceptar (de entrada, continuar) / salir de la realidad virtual |

**Menú dentro de la realidad virtual:** al pulsar el botón lateral, el juego se pausa y sale un menú a la izquierda. Se elige apuntando con el mando o con el joystick arriba y abajo; se cambia con el gatillo o con el joystick a los lados. Ahí están la forma del tubo, los colores, el estilo de los bloques, las luces, el mapa, la pieza fantasma, la distancia, la música, las reglas y el modo de juego. El tubo cambia en el momento. Al terminar una partida, el botón lateral abre el mismo menú.

Por comodidad, en realidad virtual no hay temblor, ni inclinación, ni giro del escenario, y el tubo con curvas está quieto.

**Nitidez:** en Opciones > 3D > Nitidez en realidad virtual. Las Pico 4 fijan ellas la resolución (1440 × 1584 píxeles por ojo), así que ahí "Normal" y "Alta" se ven igual. "Máxima" dibuja la imagen más grande, a 2160 × 2376, y la reduce: no da más resolución, pero los bordes quedan más limpios. Si las gafas no dan abasto, el juego deja de hacerlo solo, a los pocos segundos. Se aplica al volver a entrar.

**Si no entra:** mira qué dice Opciones > 3D > Realidad virtual, cierra las demás ventanas del navegador, recarga la página y actualiza el navegador y el sistema de las gafas. También funciona con el navegador Wolvic, de la tienda de PICO.

## 3. 3D en la pantalla Acer SpatialLabs

1. Abre el juego en el ordenador y pulsa **3**. Se pone a pantalla completa, con una imagen para cada ojo.
2. Activa el 3D de la pantalla con SpatialLabs Go.
3. **Si SpatialLabs Go no arranca:** usa ShaderGlass con ReShade y su complemento para SpatialLabs. Probado: funciona. Guía (en inglés): <https://oneup03.github.io/3DVision4All/docs/SRDisplay>
4. En Opciones > 3D se ajustan la profundidad y el intercambio de ojos. Con otro 3 se quita.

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
