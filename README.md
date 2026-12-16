<p align="center">
  <a href="https://atishmondi.github.io/Music-Planet/"><img src="docs/look-natural.jpg" width="360" alt="A green and blue planet with mountains, cities and clouds, grown from the demo song"></a>
</p>

<h1 align="center">Music Planet</h1>

<p align="center">Drop in a song and watch it grow its own planet.</p>

<p align="center">
  <a href="https://atishmondi.github.io/Music-Planet/"><b>Play in your browser →</b></a><br>
  <sub>No install, no sign-up</sub>
</p>

<br>

## What the song becomes

The planet listens to the whole track, then builds the world out of what it heard.

| In the song | On the planet |
|---|---|
| Loud parts | Mountains |
| Bass | The planet pulses with it |
| Drum hits | Cities |
| Verses, choruses and drops | Marks on the timeline you can jump to |

The demo song, for example, comes back as:

| What we heard | |
|---|--:|
| Tempo | 128 BPM |
| Drum hits | 256 |
| Energy | laid-back |
| Choruses | 2 |
| First drop | 0:26 |

## Two worlds, seven looks

Pick a world: **Blocks** (the default: the planet built from cube columns, block towers and cube trees, in softer, more realistic light) or **Classic** (the smooth toy planet). Every look works in both: Natural, Neon, Candy, Persona 3, Sekiro, WuWa and Fortnite. The pictures below show Classic.

<table>
  <tr>
    <td align="center"><img src="docs/look-natural.jpg" width="240" alt="Natural look: green land and blue sea"><br><sub>Natural</sub></td>
    <td align="center"><img src="docs/look-neon.jpg" width="240" alt="Neon look: violet land with glowing cyan coasts"><br><sub>Neon</sub></td>
    <td align="center"><img src="docs/look-candy.jpg" width="240" alt="Candy look: pink land and pale blue sea"><br><sub>Candy</sub></td>
  </tr>
</table>

## Things to try

- **Choose a song** of your own, or press **Play** to hear the demo
- **Fly** in first person: click to look around (or drag on touch), <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> move, <kbd>Space</kbd> boost, <kbd>E</kbd> up, <kbd>Q</kbd> down, <kbd>Esc</kbd> frees the mouse, <kbd>F</kbd> lands
- **Race** the song: in fly mode, once the planet has grown, press <kbd>R</kbd>
- **Share link** to send a planet anyone can spin in 3D, with your best lap so they can race your ghost
- **How to play** (top right) explains everything in one place

Your song stays on your computer. The listening happens in your browser, nothing is uploaded, and a shared link carries the planet without the song.

## Race the song

Every song builds its own one-lap track around the planet. Sections swing it side to side, drops add S-bends, and the music sets your speed.

- Fly through **24 rings** in order; the last one is white, the finish. A missed ring adds **+2 s**
- Rails on both sides keep you on the track, but you can fly over or under them
- Louder parts are faster, drops give a surge, and a ring taken **on the beat** gives a boost
- Your best lap on each song comes back as a **ghost** to race, with green or red gaps at every ring
- The finish card shows your time for each part of the song
- On a phone: tilt to steer, with restart and land buttons under the timer

## Run it locally

Only needed if you want to change the code.

```bash
npm install
npm run dev     # http://localhost:5173
npm test
```

Every push to `main` runs the tests, builds the site and publishes it to GitHub Pages. Built with [Vite](https://vitejs.dev) and [three.js](https://threejs.org).

<br>

<p align="center"><sub>Made by Atish</sub></p>
