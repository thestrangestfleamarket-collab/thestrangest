# WAR TABLE: credits

The game's engine is Vanilla Conquer (github.com/TheAssemblyArmada/Vanilla-Conquer, commit 9103a8e), the portable form of the Tiberian Dawn source Electronic Arts released (github.com/electronicarts/CnC_Remastered_Collection), under the GNU General Public License v3 with the additional terms in that repository's `LICENSE.md`. `data/war/tdengine.js` and `tdengine.wasm` are that engine's Remastered interface built with Emscripten as a simulation with no screen. Its source as built here is `tools/war-engine/`: the patch against that commit, the two added files, and `build.sh`, which rebuilds it.

The game's pictures, sounds and missions are Electronic Arts' and are not in this repository or on the website: each player brings their own copy, which stays in their browser.

WAR TABLE is not made or endorsed by Electronic Arts. Command & Conquer is a trademark of Electronic Arts Inc.

What stands on the table is other games' own, copied by the build: HULL DOWN's tanks, soldier, trees, vehicles and buildings and its grass and soil (`docs/tank-credits.md`), COLD BORE's helicopter and rock (`docs/sniper-credits.md`); which model stands for which unit is `KINDS` in `src/war/bodies.js`.

It draws with three.js (MIT), put in the page by the build.
