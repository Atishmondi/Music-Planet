# Music Planet

<a href="https://atishmondi.github.io/Music-Planet/"><img src="docs/look-natural.jpg" width="320" align="right" alt="A green and blue planet with mountains, cities and clouds, grown from the demo song"></a>

I wanted to see what a song looks like if it were a place. So I made a toy: you give it a track, it listens, and a small planet grows out of the music. Then I wanted to fly around it, and then, obviously, race it.

It's a hobby project and it's still the most fun when you try it with a song you know well.

**[Play it here](https://atishmondi.github.io/Music-Planet/)**, or drop in your own MP3, M4A or WAV (up to 10 minutes). Your song never leaves your device. It's analysed in your browser and nothing is uploaded.

<br clear="right">

## How a song turns into land

The loud parts rise as mountains. The bass makes the whole planet pulse. Every drum hit becomes a city. The verses, choruses and drops show up as marks on the timeline, so you can jump straight to the drop.

The demo song, for the record, is 128 BPM with 256 drum hits, two choruses and a first drop at 0:26.

While it grows, the planet turns to face you with whichever part is playing right now, so you never have to hunt for it.

## Looks

There are two worlds. **Blocks** is the default, built from cube columns, block towers and cube trees under softer light. **Classic** is the smooth toy planet in the pictures. Seven looks work in both: Natural, Neon, Candy, Persona 3, Sekiro, WuWa and Fortnite.

<table>
  <tr>
    <td align="center"><img src="docs/look-natural.jpg" width="220" alt="Natural look: green land and blue sea"><br><sub>Natural</sub></td>
    <td align="center"><img src="docs/look-neon.jpg" width="220" alt="Neon look: violet land with glowing cyan coasts"><br><sub>Neon</sub></td>
    <td align="center"><img src="docs/look-candy.jpg" width="220" alt="Candy look: pink land and pale blue sea"><br><sub>Candy</sub></td>
  </tr>
</table>

## Flying

Hit the Fly button (or <kbd>F</kbd>) and click to grab the mouse. Look with the mouse, move with <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd>, hold <kbd>Space</kbd> to boost, <kbd>E</kbd> goes up and <kbd>Q</kbd> goes down. The arrow keys move and turn if that's more your style.

<kbd>Esc</kbd> lets go of the mouse, and a second <kbd>Esc</kbd> (or <kbd>F</kbd>) lands you.

## Racing

This is the part I keep going back to. Once the planet has finished growing, press <kbd>R</kbd> while you're flying. After a 3-2-1 the song starts and so does the clock.

The track is one lap built from the song itself: sections swing it from side to side and drops throw in S-bends. There are 24 rings, 23 gold and a white one at the end. Miss one and you pay 2 seconds. Rails run along both sides so you can't just cut across, though you're free to go over or under them.

Your speed follows the music. Loud parts are quick, drops surge you forward, and a ring you hit right on the beat gives you a boost. If the next ring is off screen, an arrow at the edge points to it.

The game saves your best lap for each song and races you against it next time, as a ghost, with green or red gaps at every ring. At the finish you get your time and your time for each section. <kbd>R</kbd> goes again, <kbd>F</kbd> lands.

## Sending it to a friend

The share link carries the planet, not the song, plus your best lap. Whoever opens it can spin the planet in 3D and try to beat your ghost.

## On a phone

Two on-screen pads, one to move and one to climb or dive. Drag the screen to look. In a race you can tap Tilt and steer by tilting the phone. Restart and Land sit under the timer.

If you get lost, the gold How to play button in the top right has a short guide for all of this.

## Running it yourself

```bash
npm install
npm run dev     # http://localhost:5173
npm test
```

Every push to `main` runs the tests, builds the site and publishes it to GitHub Pages. It's built with [Vite](https://vitejs.dev) and [three.js](https://threejs.org).

Made by Atish.
