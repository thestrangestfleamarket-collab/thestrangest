# WAR TABLE: credits

The game's engine is Vanilla Conquer (github.com/TheAssemblyArmada/Vanilla-Conquer, commit 9103a8e), the portable form of the Tiberian Dawn source Electronic Arts released (github.com/electronicarts/CnC_Remastered_Collection), under the GNU General Public License v3 with the additional terms in that repository's `LICENSE.md`. `data/war/tdengine.js` and `tdengine.wasm` are that engine's Remastered interface built with Emscripten as a simulation with no screen. Its source as built here is `tools/war-engine/`: the patch against that commit, the two added files, and `build.sh`, which rebuilds it.

The game's pictures, sounds and missions are Electronic Arts' and are not in this repository and are not kept on the website: the page fetches the freeware release Electronic Arts gave away in 2007 from the Internet Archive (archive.org/details/gdi-95), passed on through the website as it is asked for, and it stays in the player's browser. Electronic Arts released it free to download, not under a licence to pass on.

WAR TABLE is not made or endorsed by Electronic Arts. Command & Conquer is a trademark of Electronic Arts Inc.

What stands on the table is other games' own, copied by the build: HULL DOWN's tanks, soldier, trees, vehicles and buildings and its grass and soil (`docs/tank-credits.md`), COLD BORE's helicopter and rock (`docs/sniper-credits.md`); which model stands for which unit is `KINDS` in `src/war/bodies.js`.

## Models, CC BY 4.0 (Sketchfab, taken from Objaverse's copy)

Fetched and slimmed by `node tools/war-models.cjs` from the list in `tools/war-models.json` into `data/war/m/` (pictures made 512 px or less, nothing else changed). Each is at `https://sketchfab.com/3d-models/<id>`.

| Used for | File | Title, author | Id |
|---|---|---|---|
| Harvester | `m/harv.glb` | "Truck Mid (no optimize)", yakovenko.v.n.0707 (yakovenko.v.n.0707) | 0031ba19d3e042c4bcf79eba40ccc812 |
| APC | `m/apc.glb` | "BTR-80A APC", kuwalol93 (kuwalol93) | 6ad051e986b24831af5eed4bcb319637 |
| Humvee | `m/jeep.glb` | "Low Poly Humvee FREE", MadTrollStudio (madtrollstudio) | c0e2ddcc4ccf4d49a9303303a6307bcf |
| Nod buggy | `m/bggy.glb` | "Dune Buggy "jump"", XP_Frost (XP_Frost) | c9838cac69904010923d5024168b0893 |
| Artillery | `m/arty.glb` | "G6 Howitzer", DesertFox (desertfox2) | 57477e790a354b07bbb319588992f06d |
| Flame tank | `m/ftnk.glb` | "Wolverine main battle tank drone", tjc997 (tjc997) | 81b3d9dc9fb64e5293cc120d1682b5df |
| Stealth tank | `m/stnk.glb` | "Sci-Fi Tank", Wawann (Wawann) | f846f2d3fbf640d9bd79be9c17bd67b6 |
| Orca | `m/orca.glb` | "Heavy VTOL gunship", Kai Xiang (kirikom9000) | 86d336e0fa6f40329de8cda4a71d8a17 |
| Apache | `m/heli.glb` | "Low Poly Apache Gunship", Duane's Mind (duanesmind) | 035ed0b967f848cfa9e0ff0ade53c3dd |
| Transport helicopter | `m/tran.glb` | "Helicopter Low Poly - Chinook CH-47", Machine Meza (maurib98) | 72b5123bda964e9aa5343384734977e2 |
| Cargo plane | `m/c17.glb` | "C130", manilov.ap (manilov.ap) | ce61f8750c9346a8b2e4e4160bd6c845 |
| A-10 | `m/a10.glb` | "A-10 Thunderbolt", sudreyskr (sudreyskr) | a949d2af3fb64b49ac68f68897acbf96 |
| Gun turret | `m/gun.glb` | "Sentry Turret - 'Darwin' Auto Cannon", seangorman (seangorman) | 17840b0ce9754d78b0610e525a7a7ef5 |
| SAM site | `m/sam.glb` | "Mk-4B Launcher "Arbiter"", Pippa (Planetrix23) | 10723ffce403434ea41a28378288ae93 |
| Guard tower | `m/gtwr.glb` | "Watch tower", _SeF_ (_SeF_) | 042f327a0f4c4fc9bf458903666bb257 |
| Advanced guard tower | `m/atwr.glb` | "AramonWatchTower", fouqad (fouqad) | 80367ada65664b68b4971dd1cd8e7535 |
| Refinery | `m/proc.glb` | "old oil tank .1", Kwon_Hyuk (Kwon_Hyuk) | 2771d6fa8d2d4582b3d8d551fd83dbcc |
| Tiberium silo | `m/silo.glb` | "Rusted Tank storage", Mkc (ixMkc1) | 57be2eaf4d6b4d2980bcee4ccb35f780 |
| Power plant | `m/nuke.glb` | "Simple Sci-fi power battery", model_R (model_R) | 4663e0ac1b0c4df48c05f6b0a2c5477e |
| Barracks | `m/pyle.glb` | "Small Barracks", creationwasteland (creationwasteland) | 6bf1d1cb834d433bb3cd169695d87bc2 |
| Hand of Nod | `m/hand.glb` | "Barracks", Oakioats (Oakioats) | eab5bdb2d4784118834e72b25404632a |
| Weapons factory, airstrip | `m/weap.glb` | "j type hanger", ElectricL (ElectricLeo) | d86713d61b4941378a6ad21569e0cbac |
| Construction yard | `m/fact.glb` | "Armory", R-LAB (rakshaan) | 207b3acf92174ff599a51c3d44eceac0 |
| Repair bay | `m/fix.glb` | "Old Garage Building", jimbogies (jimbogies) | 8283335b6f50430a9fec4bd665bc695b |
| Helipad | `m/hpad.glb` | "Helipad", srockzv (srockzv) | c76632cbfbbc4b4fa236e1a0155ed89a |
| Temple | `m/tmpl.glb` | "Sci-fi Bunker", gregwagner (gregwagner) | 2567a460d6cc475fa679e877c78f05d3 |
| Sandbag wall | `m/sbag.glb` | "Sandbag Wall 04", Pypunk (PieterSnauwaert) | a5ea125e9d534b54a3185f349da6aabd |
| Chain link fence | `m/cycl.glb` | "Chainlink Fence - Low Poly", Gamedirection (Gamedirection) | 50901b0cc91b4e04a18ecd13bc379a90 |
| Concrete wall | `m/brik.glb` | "Jersey Barrier", emran.bayati (emran.bayati) | b52246c9611a42a99a03b425535a0237 |
| Tiberium | `m/tib.glb` | "Mineral Cluster - Now Free to download!", Sylvia Atienza (sylviatienza93) | e1b2ae7ce5c8411f8d129cc06d42f4ee |
| Gunboat | `m/boat.glb` | "Space"SHIP"", amaniza2010 (amaniza2010) | c8d46e5baaf9484a82ef49b0b7cbc281 |
| Hovercraft (an amphibious carrier) | `m/lst.glb` | "Amphibious Troop Transport LVTP-7 Low Poly", Machine Meza (maurib98) | 51033edf2c764a1092cf497538df9a84 |
| Recon bike | `m/bike.glb` | "Harley styled motorcycle - Minecraft", Sprint (Sprintpt) | 3e6f9b9cbaec41dfa411696177759431 |
| Obelisk | `m/obli.glb` | "obelisk stylized", MattDonlan (MattDonlan) | 3f3ba2b746044e1ab84a272805e4688f |
| Construction vehicle (MCV) | `m/mcv.glb` | "Kamaz 5330", Brout (davidbroutian) | e86a62f4b8c84e03b2c6e32c51474bc7 |
| Rocket launcher | `m/mlrs.glb` | "BM-21 GRAD (LOW POLY)", LM3D (lm9241221) | 0a358a81e71140d7b0446c2fb25291cc |
| Missile launcher | `m/msam.glb` | "ISKANDER", dofash_76 (dofash_76) | 244b511ee2ca4f3794d118b872ee229c |

It draws with three.js (MIT), put in the page by the build.
