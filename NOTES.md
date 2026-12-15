# Music Planet: notes

Plan: ~/.claude/plans/music-planet-it-is-sleepy-volcano-of-7d97d45d-fa88-45d7-84ae-8c2a47f17969.md (4 days, Dec 15-18, no recording)

## Status
- Day 1 (Dec 15) built: demo song (src/demo.js), analyzer + 7 tests (src/analyze.js, `npm test`),
  blocky planet (src/planet.js), page (index.html, src/main.js). Run: `npm run dev` -> http://localhost:5173
- Waiting on owner: matching test with 3 own songs, sound off.

## Decisions
- Style (owner, Dec 15, final): Astro Bot-like toy world. Glossy, bright, rounded, bumpy textured terrain, toy cities with lit windows, soft clouds. Not blocky, not flat.
- No recording (owner). No Spotify/Apple Music or mic mode (owner, Dec 15): song files only. Effort goes to 3 looks + keyboard flying.
- Songs up to 10 min. Decoded at 22 kHz mono. Nothing uploaded.
- Heights texture: analyze stores c*BANDS+b; planet.setData transposes.
- Orchestration (owner): use parallel agents for independent pieces from Day 2.

## Day 2 next
Opening screen polish, timeline slider, seam/city polish, mouse orbit tuning, bad-file checks, independent review.

## Gotchas
- GLSL atan(z, -x) with x == 0 gives -0.0 and a wrong quadrant on some GPUs; dirToUv guards it (planet.js). Symptom was a thin wall/crack along one meridian.
- Poles: ground is an icosphere with uv computed in the shader (a UV sphere pinched into a starburst at the top).

## Tuning on real songs (Dec 15)
- Calibrated on the owner's 50 K-pop files (Downloads/downloaded music for music planet), checked against published Tunebat energy for 36 of them.
- density/brightness rescaled (they saturated at 1.0 on all pop songs).
- New `energy` = loudness relative to the song's own peaks + small volume swing, gated by drum activity. Ranks songs like published energy, rho 0.66. Gain-independent so screen recordings work.
- rough = 0.55 energy + 0.3 density + 0.15 brightness.

## Vocal separation trial (Dec 15) — not shipped
- Tried centre-minus-sides energy (200 Hz-4 kHz) as a "vocals now" signal on 48 of the owner's songs.
- It is independent of loudness (avg corr 0.02) but failed the sanity check: it was lower in the instrumental intro than in the rest of the song for only 22/48 songs (coin-flip). K-pop centres synth leads, snares and bass too.
- Owner's rule: ship only if it clearly improves quality. It didn't. Real ML separation (Demucs-style, 100-300 MB model) is the after-Friday option.

## Song structure (Dec 15)
- src/structure.js: tempo (comb over 1-4 beats of the onset autocorrelation; strict match 33/37 published BPM, 0 half-time errors; was 22/37 with 8 half-time before the comb), sections (novelty on a self-similarity matrix of chroma+timbre+loudness, then label repeats; loudest repeated = chorus, one bridge max), drops (bass returns hard, snapped to a section start).
- Checked on the owner's 50 songs: mostly 9-13 sections, 2-3 choruses. Drops land within 4 s of a chorus start only 25% of the time (chance 13%), so chorus naming vs drops is unverified without timestamped references.
- Planet: drops = landmark peak; chorus ground blooms (flower fields), bridge icy, dance break tropical. UI: section strip under the timeline, "What we heard" card.

## Chorus and drop check against synced lyrics (Dec 15)
- Reference: LRCLIB synced lyrics. Blocks of 3+ consecutive repeated lyric lines = chorus/pre-chorus. 26 of the owner's songs had lyrics whose length matched the file (within 3 s); edits and screen recordings were skipped. Scripts: local/bench/lrc.mjs, chorus.mjs (local only, lyrics are not committed).
- Repeated blocks cover 48% of a song, so that is chance level.
- Chorus marks: 81% fall inside a repeated block (50/62); 49% of blocks get a chorus mark. Plausible, kept as is.
- Drops were barely above chance: 57% (34/60). Rule now: a drop is the chorus landing, so a bass return is kept only within 8 s of a chorus start and snapped to it: 85% (11/13). Fewer drops (about half the songs get none) but almost no wrong ones.
- Tried and dropped: keeping the drop at its own time when 4-8 s from the chorus start (69%).
- Caveat: the first repeated line is often the pre-chorus, so this checks "in the repeated part", not the exact chorus start.
- Tried and dropped (Dec 15): labelling repeats by moment-by-moment similarity along the best-aligned diagonal of the self-similarity matrix (time-lag repetition, as in Goto's RefraiD) instead of each part's average sound. Recall 49% -> 51-52%, but chorus precision fell from 81% to 70-73% at cutoffs 0.4-0.6 (81% only at 0.7, with no recall gain). Not shipped.
- The recall ceiling is low with this reference: songs have 3-6 repeated lyric blocks (pre-chorus, hook, post-chorus), and one chorus label can't hit them all. Typical miss: the last chorus gets labelled "break" (KISS N TELL 117-149 s).

## Quiet stretches no longer turn a whole song into mountains (Dec 15)
- Owner's UNFORGIVEN MV rip grew pole-to-pole snowy walls. Cause: heights are scaled per band from the 10th percentile up. In MV rips (and files with extra non-music, like Lemon Tang, 38 s longer than the release) the quietest 10% is near-silence, so all the music mapped high.
- Fix: the low anchor ignores anything more than 15 dB below the band's median (like broadcast loudness gating). Median height after smoothing: UNFORGIVEN 0.45 -> 0.34, Lemon Tang 0.41 -> 0.34; normal songs move only 0.01-0.04 (0.27-0.36 before). Tempo and chorus checks unchanged.
- Tried and dropped: pinning every song's median to one height (made all songs' middles the same, losing a real difference between dynamic and constantly loud songs); a 10 dB gate (lowered normal songs about 0.07).

## Final chorus no longer called a "break" (Dec 15)
- Rule: K-pop dance breaks lead into a final chorus, so a chorus-loud one-off part after the last detected chorus, with no break after it, is the final chorus.
- Lyric check (26 songs): repeat blocks with a chorus mark 49% -> 55%, chorus marks inside a repeat block 81% -> 81% (57/70), drops inside 85% -> 87%.
- Tried and dropped: key-shift-invariant chord matching (RefraiD style): recall 52% but precision fell to 71%.

## Energy on MV rips: tried, nothing shipped (Dec 15)
- UNFORGIVEN MV rip scores energy 0.00; published (Tunebat/Spotify) is 88. The file is 4:19, the release 3:02. Its loud parts are as loud as normal songs (p90 -3.7 dBFS), but half the file is 10-14 dB quieter (whistle intro, breakdowns, MV extras).
- Variants tested on 30 refs (rho vs published energy) plus UNFORGIVEN: current 0.72 / 0.00; 15 dB gate 0.66 / 0.12; loudest 70% 0.66 / 0.31; drum-active 10 s parts only 0.72 / 0.00; rough blend 0.83 / 0.22; upper half 0.57 / 0.00; share near peak 0.67 / 0.20. In every case UNFORGIVEN stays below all 30 refs. None shipped.
- The reference set can't judge calm vs intense: only 1 of 30 songs is below 60 energy. Needs calm K-pop (ballads, R&B) with published energy before energy maths can be improved honestly.

## Energy now includes onset rate and brightness (Dec 15)
- Calm reference set: 20 calm K-pop songs with Tunebat energy 12-53 (local/bench/calm_ref.csv); the owner added 14 of them (file to title map: calm_files.tsv; 5 have 6-30 s of MV extras).
- On 44 songs (14 calm, 30 intense): old energy rank corr 0.83, calm scored below intense 90%. Blend 0.55 loudness-steadiness + 0.3 onset density + 0.15 brightness (the existing terrain "rough" score, defined before the calm songs were added): 0.93 and 97%. This matches how published energy is defined (loudness, dynamics, timbre, onset rate).
- UI words: intense songs called "laid-back" 4/29 -> 0/29; calm songs called "laid-back" 9/15 -> 12/15.
- energy is now that blend; rough = energy, so terrain is unchanged. Tempo (32 exact, 0 half/double) and chorus checks unchanged.
- Still wrong: UNFORGIVEN MV rip 0.22 ("laid-back", published 88). Its file has 77 s of MV extras and very dynamic audio. Next: detect MV extras.

## MV-extras trimming: tried, not shipped (Dec 15)
- Test: 44 files with known release length (lyrics database); 9 have 5-88 s extra. Trim leading/trailing seconds more than N dB below the median (3 s hold). Script: local/bench/trim.mjs.
- N = 6/8/10/12/15 dB: extras missed by 25-29 s on average; clean files wrongly lose 4-11 s (real fade-ins/outs). UNFORGIVEN: 0-38 s cut of 77.
- MV extras are often loud (dialogue, effects, other music) and can sit mid-song (UNFORGIVEN interlude about 80-100 s), so edge trimming can't fix them. Practical answer: use release audio, not MV rips.

## Beat-snapped section edges: tried, not shipped (Dec 16)
- New measure in local/bench/chorus.mjs: chorus marks within 4 s of a repeated lyric block start, how far off. Baseline: median 1.15 s, 10 of 23 within 1 s.
- Beat grid from the tempo (phase where flux lines up best), edges moved to the nearest beat / 2 beats / bar (bar phase = least total movement): median 1.23 / 1.16 / 1.16 s, within 1 s 9 / 10 / 11. No real gain; choruses caught and accuracy unchanged.
- Why: signed errors run from -3.2 to +4.0 s with no consistent lag, so edges are off by beats to a bar, not by sub-beat rounding. Lyric times mark the vocal entry, not always the downbeat. Better edges need better change detection (finer novelty, or a bar-level kernel), not snapping.
