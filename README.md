<p align="center">
  <a href="https://atishmondi.github.io/Music-Planet/"><img src="docs/look-natural.jpg" width="360" alt="A green and blue planet with mountains, cities and clouds, grown from the demo song"></a>
</p>

<h1 align="center">Music Planet</h1>

<p align="center">Drop in a song and watch it grow its own planet. Then fly it and race it.</p>

<p align="center">
  <a href="https://atishmondi.github.io/Music-Planet/"><b>Play in your browser →</b></a><br>
  <sub>No install, no sign-up</sub>
</p>

<br>

## At a glance

| Listen | Fly | Race |
|---|---|---|
| Drop a song (MP3, M4A or WAV, up to 10 minutes) and the planet grows as it plays. | Fly around it in first person, with mouse and keys or touch. | Press <kbd>R</kbd> for a one-lap, 24-ring track built from your song. Beat your own ghost. |

Your song stays on your device. The listening happens in your browser and nothing is uploaded.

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

**Blocks** (the default) builds the planet from cube columns, block towers and cube trees in softer, more realistic light. **Classic** is the smooth toy planet. Every look works in both: Natural, Neon, Candy, Persona 3, Sekiro, WuWa and Fortnite. Drag to spin, scroll to zoom. The pictures show Classic.

<table>
  <tr>
    <td align="center"><img src="docs/look-natural.jpg" width="240" alt="Natural look: green land and blue sea"><br><sub>Natural</sub></td>
    <td align="center"><img src="docs/look-neon.jpg" width="240" alt="Neon look: violet land with glowing cyan coasts"><br><sub>Neon</sub></td>
    <td align="center"><img src="docs/look-candy.jpg" width="240" alt="Candy look: pink land and pale blue sea"><br><sub>Candy</sub></td>
  </tr>
</table>

## Fly

Press <kbd>F</kbd> or the Fly button, then click to grab the mouse.

| Key | Does |
|---|---|
| Mouse (or drag on touch) | Look around |
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Move |
| <kbd>Space</kbd> | Boost |
| <kbd>E</kbd> / <kbd>Q</kbd> | Up / down |
| <kbd>←</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>→</kbd> | Move and turn |
| <kbd>Esc</kbd> | Frees the mouse; press again to land |
| <kbd>F</kbd> | Land |

## Race the song

Once the planet has grown, press <kbd>R</kbd> (or Race) while flying. A 3-2-1 countdown starts the song and the timer.

- **One lap**, built from your song: sections swing the track side to side and drops add S-bends.
- **24 rings** in order. The last one is white and is the finish. Miss a ring and you get **+2 s**.
- **Rails** on both sides stop you crossing sideways, but you can fly over or under them.
- **Speed follows the music.** Louder parts are faster, drops surge, and a ring taken on the beat gives a boost.
- **An arrow** at the screen edge points to the next ring when it is out of view.
- **Your ghost.** Your best lap on each song is saved in your browser and flies with you next time, with green or red gaps at each ring.
- **The finish card** shows your time and your time for each section. <kbd>R</kbd> races again, <kbd>F</kbd> lands.

## Share and race friends

The share link copies your planet, not the song, and carries your best lap too. A friend who opens it can spin the planet in 3D and race your ghost.

## On a phone

On-screen pads move you (left) and climb or dive (right), and you drag to look around. In a race, tap **Tilt** to steer by tilting the phone. Restart and Land buttons sit under the timer.

## Not sure where to start?

The gold **How to play** button (top right) walks through all of this in the app: basics, flying, racing, sharing and phone controls.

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
