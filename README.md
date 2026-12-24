# Emberfall Vale

An open-world beacon-lighting adventure: explore a hand-built vale, follow the golden quest road, and relight the three beacons. Verified in headless Chromium: title, movement, dialogue, map, combat, horse, and beacon flow all run with zero console errors.

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/achields/open-world-emberfall-20261224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/achields/open-world-emberfall-20261224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

Entry for the Make.fun bounty "Make the best open world game":
https://make.fun/bounty/best-open-world-game-20261224-0000

An open-world adventure in one static page. You are a lantern-bearer newly
come to Emberfall Vale, a 4800×3600 world of meadow, Whisperwood forest,
Mirror Lake, the Saffron desert, the snow-capped Pale Peaks and smoking
Mount Cindervault — all joined by roads you can walk or ride. The vale's
three beacons have gone cold; a five-quest chain carries you across the
whole map to light them again.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and
visit the printed address). No network, no build step, no assets: every
pixel is canvas, every sound is synthesised WebAudio.

- **WASD / arrows** walk the vale, **Shift** sprints (stamina permitting)
- **Space or click** swings your sword, **E** talks and kindles beacons
- **F** mounts Clover the horse at the Vale Stables — she gallops the roads
- **M** opens the parchment map of the vale, **P** pauses, **Q** mutes

## The world

- **Landmarks**: Emberfall Village (market, inn, stables, well), Barley
  Windmill with turning sails, the Ruins of Old Tharn, the Shrine of the
  First Ember, Lakewatch Tower sweeping its lamp over Mirror Lake, the
  Toll Bridge, Saffron Oasis, and the West, North and East beacons
- **A route**: the golden dotted line follows the road network (Dijkstra
  over the road graph) to your quest objective, on the ground and on the
  minimap, with a beacon of light over the target and an edge arrow when
  it is off-screen
- **People**: Elder Mira, Bram the Innkeep, Wren the Stablehand, Sella
  the Herbalist, Odo the Ferryman and Pip — they wander their patches and
  talk; quest givers carry a golden !
- **Beasts**: moss slimes, vale wolves, Tharn skeletons and ember imps
  that chase, lunge and drop coins and hearts; XP and levels, growing
  hearts, knockback and damage numbers
- **Systems**: a full day/night cycle (dawn and dusk light, stars, moon,
  lit windows and lamps, your own lantern), passing rain, cloud shadows,
  sprint stamina, road speed bonus, wading, lava that burns, discovery
  banners for every named place, a compass, and a win screen when the
  third beacon catches — plus a soft landing back in the village if the
  vale claims you first

## Layout

- `game/` the playable game: `index.html`, `style.css`, and
  `src/world-data.js` (the map, landmarks, roads, people, quests),
  `src/render.js` (terrain, characters, HUD, minimap, map, title),
  `src/main.js` (simulation, combat, quest chain, road routing),
  `src/audio.js` (synth sound), `src/shots.js` (screenshot scenes)
- `main.ts` copies `game/` and `screenshots/` to the output directory
  and writes `dossier.json` via the kit library in
  `vendor/makefun-game.ts`, copied unchanged
- `screenshots/` four real renders of the game at 1280×720
- `serve.ts` a tiny localhost server for play-testing

## License

MIT — see `LICENSE`.
