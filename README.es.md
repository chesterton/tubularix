<div align="center">

<img src="docs/img/tubularix.webp" width="820" alt="Una partida de Tubularix: primero en el cilindro original y después en un tubo con curvas, en una flor y en el infinito a lo Escher">

# Tubularix

**Bloques que caen, vistos desde dentro de un tubo.**

[**▶ Jugar ahora**](https://tubularix.sourceforge.net/tubularixJS/tubularix.html) · [Web](https://tubularix.sourceforge.net/) · [Read in English](README.md)

Software libre · Sin anuncios · Sin registro · 9 idiomas

</div>

Las piezas caen hacia el fondo del tubo. Completa un anillo y desaparece. Un anillo no tiene bordes, así que puedes dar la vuelta entera, y el hueco que necesitas puede estar justo detrás de ti.

Tubularix nació en 2008 como un juego de escritorio hecho en C++ y Qt. Esta es la versión para los navegadores de hoy: conserva las reglas del original y añade formas nuevas, partidas online, repeticiones, 3D y realidad virtual.

## Del tablero plano al tubo

<p align="center"><img src="docs/img/roll-es.webp" width="480" alt="Animación: un tablero plano se curva hasta juntar sus dos lados, la vista pasa a mirarlo desde arriba y se ve el interior de un tubo"></p>

1. **El tablero de toda la vida.** Las piezas caen hacia abajo. Cuando una fila se llena, desaparece.
2. **Lo enrollamos.** El lado izquierdo y el derecho se juntan, y el tablero se convierte en un tubo.
3. **Nos asomamos por arriba.** Cada fila es ahora un anillo. Las de abajo son las del fondo, por eso se ven más pequeñas.
4. **Y a jugar.** Las piezas caen hacia el fondo. Aquí no hay bordes: una pieza puede cruzar por donde estaban y completar el anillo.

## Nueve tubos, las mismas reglas

El cilindro es el Tubularix original y el mejor para empezar. Los demás se juegan igual: solo cambia cómo se ve el tubo.

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/img/shape-round.webp" alt="Forma del tubo: Cilindro"><br><b>Cilindro</b></td>
    <td width="33%" align="center"><img src="docs/img/shape-bend.webp" alt="Forma del tubo: Con curvas"><br><b>Con curvas</b></td>
    <td width="33%" align="center"><img src="docs/img/shape-flower.webp" alt="Forma del tubo: Flor"><br><b>Flor</b></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/img/shape-square.webp" alt="Forma del tubo: Cuadrado"><br><b>Cuadrado</b></td>
    <td width="33%" align="center"><img src="docs/img/shape-twist.webp" alt="Forma del tubo: Espiral"><br><b>Espiral</b></td>
    <td width="33%" align="center"><img src="docs/img/shape-vortex.webp" alt="Forma del tubo: Infinito redondo"><br><b>Infinito redondo</b></td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/img/shape-shell.webp" alt="Forma del tubo: Caracola infinita"><br><b>Caracola infinita</b></td>
    <td width="33%" align="center"><img src="docs/img/shape-escher.webp" alt="Forma del tubo: Infinito, a lo Escher"><br><b>Infinito, a lo Escher</b></td>
    <td width="33%" align="center"><img src="docs/img/shape-morph.webp" alt="Forma del tubo: Metamorfosis"><br><b>Metamorfosis</b></td>
  </tr>
</table>

Los infinitos no tienen fondo: donde acabaría el tubo hay otra copia de tu partida, y dentro de ella, otra. La metamorfosis cambia de forma según avanza hacia dentro.

### Siete juegos de colores, o los tuyos

<table>
  <tr>
    <td width="25%" align="center"><img src="docs/img/color-neon.webp" alt="El tubo con los colores: Neón"><br><b>Neón</b></td>
    <td width="25%" align="center"><img src="docs/img/color-tunnel.webp" alt="El tubo con los colores: Túnel"><br><b>Túnel</b></td>
    <td width="25%" align="center"><img src="docs/img/color-print.webp" alt="El tubo con los colores: Grabado"><br><b>Grabado</b></td>
    <td width="25%" align="center"><img src="docs/img/color-original.webp" alt="El tubo con los colores: Original"><br><b>Original</b></td>
  </tr>
  <tr>
    <td width="25%" align="center"><img src="docs/img/color-black.webp" alt="El tubo con los colores: Negro"><br><b>Negro</b></td>
    <td width="25%" align="center"><img src="docs/img/color-dark.webp" alt="El tubo con los colores: Oscuro"><br><b>Oscuro</b></td>
    <td width="25%" align="center"><img src="docs/img/color-clear.webp" alt="El tubo con los colores: Claro"><br><b>Claro</b></td>
    <td width="25%" align="center"><img src="docs/img/color-custom.webp" alt="El tubo con los colores: Los tuyos"><br><b>Los tuyos</b></td>
  </tr>
</table>

### Tres estilos de bloques

<table>
  <tr>
    <td width="33%" align="center"><img src="docs/img/blocks-modern.webp" alt="Los bloques de cerca: Relieve"><br><b>Relieve</b></td>
    <td width="33%" align="center"><img src="docs/img/blocks-gradient.webp" alt="Los bloques de cerca: Gradiente"><br><b>Gradiente</b></td>
    <td width="33%" align="center"><img src="docs/img/blocks-classic.webp" alt="Los bloques de cerca: Planos, como en el original"><br><b>Planos, como en el original</b></td>
  </tr>
</table>

Cualquier forma combina con cualquier color y cualquier estilo de bloques.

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

- **Seis modos** (tubo o pozo plano, normal o invertido, con o sin paredes), cada uno con las reglas de **completar filas** o con las de **Columns**.
- **Uno o dos jugadores**: en el mismo ordenador, contra la IA u **online** con un código de seis letras.
- **Epílogo**: cuando pierdes, rebobina la partida y sigue jugando desde donde quieras.
- **Repeticiones** que puedes guardar, compartir y continuar tú desde cualquier punto.
- **Nueve músicas** que sintetiza el propio juego: una original de 8 bits y piezas completas de Beethoven, Chopin, Bach, Mozart y Grieg, con sus adornos.

## Juega donde quieras

| Dónde | Cómo |
|---|---|
| **Ordenador** | Abre [el juego](https://tubularix.sourceforge.net/tubularixJS/tubularix.html) en el navegador |
| **Móvil o tableta** | La misma página, con botones táctiles. Se puede instalar y jugar sin conexión |
| **Mando** | Conéctalo y pulsa cualquier botón. Los menús también se manejan con él |
| **Steam Deck** | En el navegador, con sus propios controles |
| **Pantalla 3D** | Pulsa <kbd>3</kbd>: lado a lado, arriba y abajo, o gafas rojo y cian. En el [navegador DisplayXR](https://github.com/DisplayXR/displayxr-browser), dentro de la propia página |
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
