# 🌍 Music Planet

**Drop in a song and watch it grow its own 3D planet.**

### ▶️ [Play it now: atishmondi.github.io/Music-Planet](https://atishmondi.github.io/Music-Planet/)

No install and no sign-up. It works in any modern browser.

[![Music Planet screenshot](docs/screenshot.jpg)](https://atishmondi.github.io/Music-Planet/)

## How it works

Every song makes a different world:

| In the song | On the planet |
|---|---|
| Loud parts | Mountains |
| Bass | The planet pulses |
| Drum hits | Cities |
| Choruses and drops | Marked on the timeline, so you can jump to them |

## What you can do

- **Play** the demo song, or **Choose a song** of your own (MP3, WAV and so on)
- Switch the look: **Natural**, **Neon** or **Candy**
- **Fly** low over the planet: W/S for speed, A/D to turn, Space/E to go up, Shift/Q to go down, F or Esc to land
- **Save picture** of your planet
- **Share link**: anyone can open it and spin your planet in 3D

🔒 **Your song stays on your computer.** Everything runs in your browser. Nothing is uploaded, and shared links hold only the planet, not the song.

## For developers

You only need this to change the code. Playing needs none of it.

```bash
npm install
npm run dev     # http://localhost:5173
npm test
```

Every push to `main` runs the tests, builds the game and publishes it to GitHub Pages.

Built with [Vite](https://vitejs.dev) and [three.js](https://threejs.org).

---

Made by Atish
