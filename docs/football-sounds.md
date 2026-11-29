# FOURTH & LONG: where its sounds come from

Every file in `data/football/snd/` is a cut of a recording, made by `python3 tools/football-sounds.py` (mono, faded, levelled; nothing synthesised, nothing generated). All are CC0. The cuts were chosen by measuring each recording (loudness over time, pitch, attack: `python3 tools/football-sounds.py look field`), not by ear: listen and move a cut's start in the tool's table if one is wrong.

| file | what | from | licence | cut |
|---|---|---|---|---|
| bed.mp3 | the crowd between plays, loop, 13.5 s | USC Optical Sound Effects Library, "Football crowd" — https://archive.org/details/SSE_Library_CROWDS (SPORT/) | CC0 | 44-59 s (its quietest steady murmur), 1.5 s cross-fade loop |
| roar.mp3 | the crowd up, loop, 9.5 s; the page swells it and lets it go | USC, "Football cheers; huge excited crowd responds" — same item | CC0 | 100-111 s (a held roar), 1.5 s cross-fade loop |
| cheer.mp3 | the crowd rising, 9.5 s (a touchdown, a field goal) | USC, "Football cheers; huge excited crowd responds" | CC0 | 4.3-13.8 s |
| groan.mp3 | an unhappy crowd, 3.8 s (an interception thrown, an incompletion, a missed kick) | USC, "Unhappy baseball crowd" — same item | CC0 | 0.2-4 s |
| whistle.mp3 | a referee's whistle, one blast, 1.5 s | SpliceSound, "referee whistle blow gymnasium" — https://freesound.org/people/SpliceSound/sounds/218318/ (fetched from Wikimedia Commons' copy) | CC0 | 0.06-1.56 s |
| call.mp3 | shouts on the field before the snap, 1.3 s | USC, "Football grunts and hits on field; bits &" — https://archive.org/details/SSE_Library_SPORTS (FIELD/) | CC0 | 8.52-9.82 s (three short voiced shouts) |
| hit0.mp3 … hit4.mp3 | pads and helmets, lightest to heaviest, 0.36-0.68 s | USC, "Football grunts and hits on field; bits &" | CC0 | from 16.74, 44.98, 30.66, 21.92, 66.94 s |
| down.mp3 | a body brought to the ground, 1.0 s | USC, "Football grunts and hits on field; bits &" | CC0 | 85.94-86.94 s |
| kick.mp3 | the foot on the ball | Kenney, Impact Sounds, `impactPunch_heavy_002` — https://kenney.nl/assets/impact-sounds | CC0 | whole |
| catch.mp3 | the ball into hands | Kenney, Impact Sounds, `impactSoft_medium_001` | CC0 | whole |
| snap.mp3 | the ball snapped | Kenney, Impact Sounds, `impactSoft_heavy_003` | CC0 | whole |
| rain.mp3 | steady rain, loop | COLD BORE's `data/sniper/snd/rain.mp3` (Joseph Sardin, bigsoundbank.com; `docs/sniper-sounds.md`) | CC0 | copied |
| wind.mp3 | strong wind, loop | COLD BORE's `data/sniper/snd/wind.mp3` (Joseph Sardin; `docs/sniper-sounds.md`) | CC0 | copied |
| thunder.mp3 | one distant thunderclap | DEAD END's `data/hide/snd/thunder.mp3` (Joseph Sardin; `docs/hide-sounds.md`) | CC0 | copied |

The throw's whoosh and a grunt are SKIRMISH TABLE's (`/chess-assets/sfx/woosh0.mp3`, `grunt.mp3`; `docs/chess-sounds.md`). Kenney's pack is fetched from an unchanged copy (series-ai/jam-ready-assets), as SKIRMISH TABLE's tool does.

Stand-ins: the kick, the catch and the snap are impacts, not recordings of a football; `call` is whatever was shouted on that field, not a clean "hut".
