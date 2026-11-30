// EMBER BOWL's game and sounds are FOURTH & LONG's own (src/football/sim.js, plays.js, audio.js: no screen in them), handed to the page's classic script as FB
import { Game, FIELD, LEVELS } from '../football/sim.js';
import { OFFENSE, DEFENSE } from '../football/plays.js';
import { Sound } from '../football/audio.js';
window.FB = { Game, FIELD, LEVELS, OFFENSE, DEFENSE, Sound };
