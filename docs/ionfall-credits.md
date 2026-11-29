# IONFALL ARENA: credits and licence

`src/ionfall/` and `data/ionfall/` are under the **GNU General Public License, version 2** (`docs/licences/gpl-2.0.txt`). The page's source is this repository.

## OpenArena 0.8.8

Everything in `data/ionfall/` comes from OpenArena 0.8.8 (http://openarena.ws, GPL v2), baked by `tools/ionfall-assets.py` from
https://download.sourceforge.net/oarena/openarena-0.8.8.zip: pictures are made smaller and saved as JPEG or PNG, sounds as MP3; maps and models are unchanged.

- Maps: Aggressive Tendencies (`aggressor`, Tyrann), `oa_shine` (Stjartmunnen), `suspended` (BaronOfHell).
- Players: `assassin`, `beret`, `kyonshi`, `tony`, with their voices (RottKing, aeri_s and others).
- Weapons, items, their pictures and sounds: the OpenArena team (FromHell, lead; the full list is OpenArena's `CREDITS` file).

No file of Quake III Arena's own data is used, and no map that copies one of its levels.

## The engine source

Movement, the box trace through a map, the weapons' numbers and the jump pads follow id Software's Quake III Arena source (GPL v2, as kept by ioquake3): `bg_pmove.c`, `bg_slidemove.c`, `cm_trace.c`, `g_weapon.c`, `g_missile.c`, `g_trigger.c`. The code here is written new in JavaScript after them.
