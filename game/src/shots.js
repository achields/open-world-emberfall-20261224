// Screenshot scenes behind ?shot=vale|wilds|map|dusk. Each one puts the
// real game into a moment a player genuinely reaches — arriving in the
// village under a quest, fighting skeletons by the ruins, reading the map
// of the vale, riding Clover past Mirror Lake at dusk — so every frame is
// the game's own code rendering its own world.

function place(state, x, y, vx, vy) {
  state.player.x = x;
  state.player.y = y;
  state.player.vx = vx;
  state.player.vy = vy;
  state.player.facing = vx >= 0 ? 1 : -1;
  state.camera.x = Math.max(0, Math.min(4800 - 1280, x - 640));
  state.camera.y = Math.max(0, Math.min(3600 - 720, y - 360));
}

export function stageShot(name, state, helpers) {
  state.screen = 'play';
  state.elapsed = 754;
  if (name === 'wilds') {
    // Mid-quest in Whisperwood: skeletons of Old Tharn, sword mid-swing.
    helpers.setQuest(2);
    state.questProgress = 2;
    state.kills = 2;
    state.hour = 15.2;
    state.player.level = 3;
    state.player.xp = 26;
    state.player.xpNext = 96;
    state.player.coins = 65;
    state.player.shards = 5;
    state.player.hp = 5;
    state.player.maxHearts = 7;
    place(state, 905, 1045, -0.72, -0.69);
    state.toast = 'The skeletons of Old Tharn guard the west road!';
    state.toastTime = 3.4;
    state.player.sword = 0.72;
    state.player.bob = 0.6;
    for (const beast of state.beasts) {
      if (beast.kind === 'skeleton' && beast.homeX === 840) {
        beast.x = 838; beast.y = 1006; beast.hp = 4; beast.hurt = 0.2;
      }
      if (beast.kind === 'skeleton' && beast.homeX === 700) {
        beast.x = 700; beast.y = 900;
      }
      if (beast.kind === 'wolf' && beast.homeX === 1200) {
        beast.x = 1120; beast.y = 1220; beast.facing = -1;
      }
    }
    state.locationName = 'Ruins of Old Tharn';
    state.locationBanner = 3;
    state.discovered = new Set(['village', 'windmill', 'forest', 'ruins', 'beaconW']);
    helpers.updateQuestMarker();
    state.marker = [838, 1006];
    helpers.computeRoute();
    return;
  }
  if (name === 'map') {
    // The parchment map, one beacon lit, the golden route running north.
    helpers.setQuest(4);
    state.beacons.beaconW = true;
    state.questProgress = 1;
    state.hour = 11.4;
    state.player.level = 4;
    state.player.coins = 120;
    state.player.shards = 7;
    place(state, 2250, 2480, 0.2, -0.98);
    state.mapOpen = true;
    state.discovered = new Set(['village', 'windmill', 'forest', 'ruins', 'beaconW', 'shrine', 'bridge']);
    helpers.updateQuestMarker();
    return;
  }
  if (name === 'dusk') {
    // Riding Clover past Lakewatch as the sun goes down over Mirror Lake.
    helpers.setQuest(4);
    state.beacons.beaconW = true;
    state.beacons.beaconN = true;
    state.questProgress = 2;
    state.hour = 18.85;
    state.player.level = 5;
    state.player.xp = 70;
    state.player.xpNext = 148;
    state.player.coins = 165;
    state.player.shards = 9;
    state.player.hp = 7;
    state.player.maxHearts = 8;
    state.player.mounted = true;
    place(state, 3340, 2810, 0.94, 0.34);
    state.camera.y -= 150;
    state.toast = 'Two beacons lit — the East Beacon waits across the desert.';
    state.toastTime = 3.4;
    state.player.gait = 2.2;
    state.horse.x = state.player.x;
    state.horse.y = state.player.y;
    state.horse.facing = 1;
    state.locationName = 'Mirror Lake';
    state.locationBanner = 3;
    state.discovered = new Set(['village', 'windmill', 'forest', 'ruins', 'beaconW', 'beaconN', 'shrine', 'bridge', 'lighthouse', 'lake']);
    helpers.updateQuestMarker();
    return;
  }
  // Default 'vale': the cover. Arriving in Emberfall Village on the west
  // road, quest panel up, golden route running to Elder Mira, minimap live.
  helpers.setQuest(0);
  state.hour = 10.1;
  state.player.level = 2;
  state.player.xp = 18;
  state.player.xpNext = 62;
  state.player.coins = 35;
  state.player.shards = 1;
  place(state, 2190, 2655, 0.3, -0.95);
  state.camera.y -= 185;
  state.camera.x -= 70;
  state.player.bob = 0.5;
  state.discovered = new Set(['village', 'elder', 'inn', 'stable']);
  state.locationName = 'Emberfall Village';
  state.locationBanner = 3;
  state.toast = 'Elder Mira waits by the purple-roofed house.';
  state.toastTime = 3.4;
  helpers.computeRoute();
}
