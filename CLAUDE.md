# thestrangest

three.js games, live at thestrangestfleamarket.com (`main` deploys). Each game is its own page: `src/<game>/`, bundled by `tools/<game>.cjs`, checked by `tests/<game>.cjs`. THE MARKET is `src/NNN-*.js`, built by `python3 build.py` (`SKIP=g` for a quick one).

No standing rules: build what is asked. Keep replies and commits short.

- `docs/GUIDE.md` says what each folder, tool and test is. Grep it for the game in hand; never read it whole.
- In `src/NNN-*.js` the import and export lines are written by `node tools/imports.cjs`, not by hand.
