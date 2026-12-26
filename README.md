<div align="center">

<img src="docs/img/tubularix.webp" width="820" alt="One game of Tubularix seen through four different tubes: infinite Escher style, flower, winding and engraved spiral">

# Tubularix

**Falling blocks, seen from inside a tube.**

[**▶ Play now**](https://tubularix.sourceforge.net/tubularixJS/tubularix.html) · [Website](https://tubularix.sourceforge.net/) · [Leer en español](README.es.md)

Free software · No ads · No sign-up · 9 languages

</div>

The pieces fall towards the bottom of the tube. Complete a ring and it disappears. A ring has no edges, so you can go all the way round, and the gap you need may be right behind you.

Tubularix was born in 2008 as a desktop game written in C++ and Qt. This is the version for today's browsers: it keeps the rules of the original and adds new shapes, online play, replays, 3D and virtual reality.

## Choose your tube

<table>
  <tr>
    <td width="50%"><img src="docs/img/escher-neon.webp" alt="Square tube twisting endlessly into a copy of itself, in neon colours"><br><b>Infinite, Escher style.</b> At the bottom of the tube there is another tube, with your own game inside. It also comes round, as an endless seashell, and morphing from circle to square to flower.</td>
    <td width="50%"><img src="docs/img/flower.webp" alt="Tube shaped like a six-petal flower, with gradient blocks"><br><b>Flower.</b> Six petals, here with gradient blocks.</td>
  </tr>
  <tr>
    <td><img src="docs/img/bend.webp" alt="Winding tube in neon colours"><br><b>Winding.</b> The tube slowly bends while you play.</td>
    <td><img src="docs/img/print.webp" alt="Spiral tube in the colours of an old engraving"><br><b>Spiral.</b> With the Engraving colours, like an old print.</td>
  </tr>
</table>

There is also the classic cylinder and a square tube. Any shape goes with any of the colour presets, or with your own colours.

## Many ways to play

<table>
  <tr>
    <td width="50%"><img src="docs/img/inverted.webp" alt="Inverted Tubularix: the blocks pile up on the outer edge"><br><b>Inverted.</b> The pieces come out of the centre and pile up on the rim.</td>
    <td width="50%"><img src="docs/img/columns.webp" alt="Columns rules in a classic well"><br><b>Columns.</b> Line up three or more jewels of the same colour.</td>
  </tr>
  <tr>
    <td><img src="docs/img/versus.webp" alt="Two players, each with their own tube"><br><b>Against each other.</b> The lines you clear go to your rival.</td>
    <td><img src="docs/img/coop.webp" alt="Two numbered pieces falling in the same tube"><br><b>Cooperative.</b> Two pieces in the same tube, one shared score.</td>
  </tr>
</table>

- **Six modes** (tube or flat well, normal or inverted, with or without walls), each with **Tetris or Columns** rules.
- **One or two players**: on the same computer, against the AI or **online** with a six-letter code.
- **Epilogue**: when you lose, rewind the game and play on from any point.
- **Replays** you can save, share and take over halfway through.
- **Six tunes** synthesised by the game itself: an 8-bit original, plus Bach, Mozart, Beethoven and Grieg.

## Play it anywhere

| Where | How |
|---|---|
| **Computer** | Open [the game](https://tubularix.sourceforge.net/tubularixJS/tubularix.html) in your browser |
| **Phone or tablet** | The same page, with touch buttons. You can install it and play offline |
| **Gamepad** | Plug it in and press any button. The menus work with it too |
| **Steam Deck** | In the browser, with its own controls |
| **3D display** | Press <kbd>3</kbd>: side by side, top and bottom, or red and cyan glasses |
| **VR headset** | Open the page in the headset's browser and choose "Enter virtual reality". Two-player, co-op and online games, the epilogue, shapes, colours and music are all in a menu inside the headset. Tested on a Pico 4 |

<p align="center"><img src="docs/img/phone.webp" width="260" alt="Tubularix on a phone, with touch buttons"></p>

Step-by-step guide for VR, 3D displays and Steam Deck: [docs/PASOS.md](docs/PASOS.md) (in Spanish).

## Controls

| Action | Player 1 | Player 2 | PlayStation pad | Xbox pad |
|---|:---:|:---:|:---:|:---:|
| Move | <kbd>←</kbd> <kbd>→</kbd> | <kbd>A</kbd> <kbd>D</kbd> | ← → | ← → |
| Move down faster | <kbd>↓</kbd> | <kbd>S</kbd> | ↓ | ↓ |
| Rotate counter-clockwise | <kbd>↑</kbd> | <kbd>W</kbd> | ○ | B |
| Rotate clockwise | <kbd>Space</kbd> | <kbd>Q</kbd> | ✕ | A |
| Drop | <kbd>B</kbd> | <kbd>X</kbd> | □ △ | X Y |

<kbd>P</kbd> pause · <kbd>R</kbd> restart · <kbd>M</kbd> music · <kbd>E</kbd> epilogue · <kbd>F</kbd> full screen · <kbd>3</kbd> 3D

Keys and buttons can be changed in Options, where you can also turn on mouse control.

## Build it

You only need Python 3. There is nothing to install.

```sh
python3 build.py
```

This creates `tubularix.html`, the whole game in a single file that opens with a double click, and `web/`, the installable version for a website.

The code is plain JavaScript, with no framework. The rules live in an engine that knows nothing about the screen or the clock, checked move by move against the original C++. [docs/desarrollo.md](docs/desarrollo.md) (in Spanish) explains each file and the tests.

## Languages

Spanish, English, Galician, Czech, Italian, French, German, Catalan and Basque. The newer translations (Italian, French, German, Catalan and Basque) have not been reviewed by native speakers yet. If you spot a mistake, please write to us.

## Credits

- **Original Qt version**: Miguel Escudero Gestal (2008-2011).
- **Current JavaScript version**: Miguel Escudero Gestal and Claude (2026).
- **Original Czech translation**: Pavel Fric.
- **Online connection**: [PeerJS](https://peerjs.com) (MIT). **Typefaces**: Monoton and Saira ([SIL OFL](licenses/)).

Contact: [tubularix@gmail.com](mailto:tubularix@gmail.com) · Original project: [SourceForge](https://sourceforge.net/projects/tubularix/)

## License

[GNU GPL v3](LICENSE) or later, like the original.
