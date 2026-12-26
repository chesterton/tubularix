<div align="center">

<img src="docs/img/tubularix.webp" width="820" alt="Una partida de Tubularix vista en cuatro tubos distintos: infinito a lo Escher, flor, con curvas y espiral de grabado">

# Tubularix

**Bloques que caen, vistos desde dentro de un tubo.**

[**▶ Jugar ahora**](https://tubularix.sourceforge.net/tubularixJS/tubularix.html) · [Web](https://tubularix.sourceforge.net/) · [Read in English](README.md)

Software libre · Sin anuncios · Sin registro · 9 idiomas

</div>

Las piezas caen hacia el fondo del tubo. Completa un anillo y desaparece. Un anillo no tiene bordes, así que puedes dar la vuelta entera, y el hueco que necesitas puede estar justo detrás de ti.

Tubularix nació en 2008 como un juego de escritorio hecho en C++ y Qt. Esta es la versión para los navegadores de hoy: conserva las reglas del original y añade formas nuevas, partidas online, repeticiones, 3D y realidad virtual.

## Elige tu tubo

<table>
  <tr>
    <td width="50%"><img src="docs/img/escher-neon.webp" alt="Tubo cuadrado que se retuerce sin fin hacia una copia de sí mismo, en colores neón"><br><b>Infinito, a lo Escher.</b> En el fondo del tubo hay otro tubo, con tu propia partida dentro. También en redondo, en caracola y en una metamorfosis de círculo a cuadrado y a flor.</td>
    <td width="50%"><img src="docs/img/flower.webp" alt="Tubo con forma de flor de seis pétalos y bloques con gradiente"><br><b>Flor.</b> Seis pétalos, aquí con los bloques en gradiente.</td>
  </tr>
  <tr>
    <td><img src="docs/img/bend.webp" alt="Tubo con curvas en colores neón"><br><b>Con curvas.</b> El tubo se dobla despacio mientras juegas.</td>
    <td><img src="docs/img/print.webp" alt="Tubo en espiral con los colores de un grabado antiguo"><br><b>Espiral.</b> Con los colores Grabado, como una lámina antigua.</td>
  </tr>
</table>

También están el cilindro de siempre y un tubo cuadrado. Cualquier forma combina con cualquier conjunto de colores, o con los que elijas tú.

## Muchas maneras de jugar

<table>
  <tr>
    <td width="50%"><img src="docs/img/inverted.webp" alt="Tubularix invertido: los bloques se apilan en el borde exterior"><br><b>Invertido.</b> Las piezas salen del centro y se apilan en el borde.</td>
    <td width="50%"><img src="docs/img/columns.webp" alt="Reglas de Columns en un pozo clásico"><br><b>Columns.</b> Junta tres o más joyas del mismo color.</td>
  </tr>
  <tr>
    <td><img src="docs/img/versus.webp" alt="Dos jugadores, cada uno con su tubo"><br><b>Uno contra otro.</b> Las líneas que eliminas le llegan a tu rival.</td>
    <td><img src="docs/img/coop.webp" alt="Dos piezas numeradas cayendo en el mismo tubo"><br><b>Cooperativo.</b> Dos piezas en el mismo tubo y una puntuación común.</td>
  </tr>
</table>

- **Seis modos** (tubo o pozo plano, normal o invertido, con o sin paredes), cada uno con reglas de **Tetris o de Columns**.
- **Uno o dos jugadores**: en el mismo ordenador, contra la IA u **online** con un código de seis letras.
- **Epílogo**: cuando pierdes, rebobina la partida y sigue jugando desde donde quieras.
- **Repeticiones** que puedes guardar, compartir y continuar tú desde cualquier punto.
- **Seis músicas** que sintetiza el propio juego: una original de 8 bits, Bach, Mozart, Beethoven y Grieg.

## Juega donde quieras

| Dónde | Cómo |
|---|---|
| **Ordenador** | Abre [el juego](https://tubularix.sourceforge.net/tubularixJS/tubularix.html) en el navegador |
| **Móvil o tableta** | La misma página, con botones táctiles. Se puede instalar y jugar sin conexión |
| **Mando** | Conéctalo y pulsa cualquier botón. Los menús también se manejan con él |
| **Steam Deck** | En el navegador, con sus propios controles |
| **Pantalla 3D** | Pulsa <kbd>3</kbd>: lado a lado, arriba y abajo, o gafas rojo y cian |
| **Gafas de realidad virtual** | Abre la página en el navegador de las gafas y elige «Entrar en realidad virtual». Dos jugadores, cooperativo, online, epílogo, formas, colores y música: todo está en un menú, sin quitárselas. Probado en unas Pico 4 |

<p align="center"><img src="docs/img/phone.webp" width="260" alt="Tubularix en un móvil, con botones táctiles"></p>

Guía paso a paso para la realidad virtual, las pantallas 3D y la Steam Deck: [docs/PASOS.md](docs/PASOS.md).

## Controles

| Acción | Jugador 1 | Jugador 2 | Mando de PlayStation | Mando de Xbox |
|---|:---:|:---:|:---:|:---:|
| Mover | <kbd>←</kbd> <kbd>→</kbd> | <kbd>A</kbd> <kbd>D</kbd> | ← → | ← → |
| Bajar rápido | <kbd>↓</kbd> | <kbd>S</kbd> | ↓ | ↓ |
| Girar en sentido antihorario | <kbd>↑</kbd> | <kbd>W</kbd> | ○ | B |
| Girar en sentido horario | <kbd>Espacio</kbd> | <kbd>Q</kbd> | ✕ | A |
| Soltar | <kbd>B</kbd> | <kbd>X</kbd> | □ △ | X Y |

<kbd>P</kbd> pausa · <kbd>R</kbd> reiniciar · <kbd>M</kbd> música · <kbd>E</kbd> epílogo · <kbd>F</kbd> pantalla completa · <kbd>3</kbd> 3D

Las teclas y los botones se cambian en Opciones, donde también se activa el control con el ratón.

## Generar el juego

Solo hace falta Python 3. No hay que instalar nada más.

```sh
python3 build.py
```

Crea `tubularix.html`, el juego completo en un solo archivo que se abre con doble clic, y `web/`, la versión instalable para subir a una página.

El código es JavaScript sin bibliotecas de interfaz. Las reglas están en un motor que no sabe nada de la pantalla ni del reloj, comprobado paso a paso contra el C++ original. [docs/desarrollo.md](docs/desarrollo.md) explica cada archivo y las pruebas.

## Idiomas

Español, inglés, gallego, checo, italiano, francés, alemán, catalán y euskera. Las traducciones más nuevas (italiano, francés, alemán, catalán y euskera) todavía no las ha revisado ningún hablante. Si ves un error, escríbenos.

## Créditos

- **Versión original en Qt**: Miguel Escudero Gestal (2008-2011).
- **Versión actual en JavaScript**: Miguel Escudero Gestal y Claude (2026).
- **Traducción original al checo**: Pavel Fric.
- **Conexión online**: [PeerJS](https://peerjs.com) (MIT). **Tipografías**: Monoton y Saira ([SIL OFL](licenses/)).

Contacto: [tubularix@gmail.com](mailto:tubularix@gmail.com) · Proyecto original: [SourceForge](https://sourceforge.net/projects/tubularix/)

## Licencia

[GNU GPL v3](LICENSE) o posterior, como el original.
