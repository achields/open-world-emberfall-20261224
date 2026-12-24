// Emberfall Vale world data: the map itself. One vale, 4800x3600 world
// units, crossed on foot or horseback. Landmarks, the roads that join them
// (the routes a quest sends you down), the people who live here, the beasts
// that do not, and everything worth picking up. Pure data plus the terrain
// height/biome function every other module agrees on.

export const WORLD = { width: 4800, height: 3600 };

// Named places. `kind` picks the drawing in render.js; x/y is the centre.
export const LANDMARKS = [
  { id: 'village', name: 'Emberfall Village', kind: 'village', x: 2250, y: 2350 },
  { id: 'elder', name: "Elder Mira's House", kind: 'house', x: 2180, y: 2240 },
  { id: 'inn', name: 'The Gilded Acorn Inn', kind: 'inn', x: 2380, y: 2280 },
  { id: 'stable', name: 'Vale Stables', kind: 'stable', x: 2450, y: 2520 },
  { id: 'windmill', name: 'Barley Windmill', kind: 'windmill', x: 1850, y: 2050 },
  { id: 'ruins', name: 'Ruins of Old Tharn', kind: 'ruins', x: 760, y: 820 },
  { id: 'shrine', name: 'Shrine of the First Ember', kind: 'shrine', x: 1050, y: 3050 },
  { id: 'lake', name: 'Mirror Lake', kind: 'lake', x: 3650, y: 2950 },
  { id: 'lighthouse', name: 'Lakewatch Tower', kind: 'tower', x: 3220, y: 2620 },
  { id: 'bridge', name: 'Toll Bridge', kind: 'bridge', x: 3050, y: 1980 },
  { id: 'peaks', name: 'The Pale Peaks', kind: 'peaks', x: 2400, y: 430 },
  { id: 'volcano', name: 'Mount Cindervault', kind: 'volcano', x: 4250, y: 640 },
  { id: 'oasis', name: 'Saffron Oasis', kind: 'oasis', x: 4300, y: 2050 },
  { id: 'forest', name: 'Whisperwood', kind: 'forest', x: 800, y: 1900 },
  { id: 'beaconW', name: 'West Beacon', kind: 'beacon', x: 620, y: 1500 },
  { id: 'beaconN', name: 'North Beacon', kind: 'beacon', x: 2450, y: 900 },
  { id: 'beaconE', name: 'East Beacon', kind: 'beacon', x: 4080, y: 1500 },
];

export function landmark(id) {
  return LANDMARKS.find((place) => place.id === id);
}

// Roads: polylines of waypoints. The quest route is drawn along these, and
// walking on one is faster than pushing through grass.
export const ROADS = [
  // village -> bridge -> oasis -> east beacon
  [[2250, 2350], [2600, 2250], [2900, 2100], [3050, 1980], [3450, 1950], [3900, 2000], [4300, 2050]],
  [[3900, 2000], [4000, 1750], [4080, 1500]],
  // village -> windmill -> west beacon -> ruins
  [[2250, 2350], [2050, 2200], [1850, 2050], [1500, 1850], [1050, 1650], [620, 1500]],
  [[1050, 1650], [900, 1250], [760, 820]],
  // village -> north beacon -> peaks pass
  [[2250, 2350], [2300, 1900], [2380, 1450], [2450, 900], [2400, 560]],
  // village -> shrine (south-west lane)
  [[2250, 2450], [1950, 2700], [1550, 2920], [1050, 3050]],
  // village -> lakewatch -> lake shore
  [[2380, 2450], [2750, 2580], [3220, 2620], [3500, 2850]],
  // bridge -> volcano foothills
  [[3450, 1950], [3800, 1500], [4080, 1050], [4250, 800]],
];

// The river runs north-south east of the village; the Toll Bridge crosses it.
export function riverX(y) {
  return 3050 + Math.sin(y / 620) * 130;
}

// Houses of Emberfall Village (roof colour, footprint). The elder's house,
// inn and stable are landmarks above; these fill the streets.
export const HOUSES = [
  { x: 2050, y: 2280, w: 120, h: 92, roof: '#a8502f', wall: '#e8d9b8' },
  { x: 2180, y: 2240, w: 132, h: 98, roof: '#7d4a8c', wall: '#efe3c2' },
  { x: 2380, y: 2280, w: 168, h: 112, roof: '#31597a', wall: '#e2d2ac' },
  { x: 2560, y: 2320, w: 118, h: 90, roof: '#b03a3a', wall: '#eadfc4' },
  { x: 2080, y: 2480, w: 112, h: 88, roof: '#4a7a3d', wall: '#e8d9b8' },
  { x: 2250, y: 2560, w: 126, h: 94, roof: '#c07a2a', wall: '#efe3c2' },
  { x: 2450, y: 2520, w: 150, h: 96, roof: '#6b4a2f', wall: '#d9c49a' },
  { x: 1960, y: 2380, w: 104, h: 84, roof: '#8c5a2b', wall: '#e2d2ac' },
  { x: 2620, y: 2480, w: 108, h: 86, roof: '#3d6b6b', wall: '#eadfc4' },
];

// People. Quest givers carry `quest` (the stage they advance) and lines.
export const PEOPLE = [
  {
    id: 'mira', name: 'Elder Mira', x: 2180, y: 2360, cloak: '#7d4a8c', hair: '#e8e4da',
    home: [2180, 2360], wander: 70, quest: true,
    lines: [
      'The vale is dimming, traveller. Our three beacons have gone cold.',
      'Gather ember shards from the wilds — five will rekindle the first flame.',
      'Then clear the beasts from the roads, and light every beacon. Go well.',
    ],
  },
  {
    id: 'bram', name: 'Bram the Innkeep', x: 2380, y: 2400, cloak: '#31597a', hair: '#5a3a22',
    home: [2380, 2400], wander: 60,
    lines: ['Roads are safe enough by day. By night? Take the horse, friend.',
      'Mirror Lake at dusk — finest sight in the vale, and I have seen them all.'],
  },
  {
    id: 'wren', name: 'Wren the Stablehand', x: 2450, y: 2620, cloak: '#4a7a3d', hair: '#c07a2a',
    home: [2450, 2620], wander: 80,
    lines: ['That is Clover. Press F beside her and she will carry you anywhere.',
      'She loves the north road. Mind the wolves past the windmill, though.'],
  },
  {
    id: 'sella', name: 'Sella the Herbalist', x: 2080, y: 2580, cloak: '#b03a3a', hair: '#2e2e2e',
    home: [2080, 2580], wander: 90,
    lines: ['Red herbs mend wounds. I gather them by the shrine lane.',
      'Ember shards sing near old stone. Listen by the ruins of Tharn.'],
  },
  {
    id: 'odo', name: 'Odo the Ferryman', x: 3220, y: 2740, cloak: '#6b4a2f', hair: '#8a8a8a',
    home: [3220, 2740], wander: 55, quest: true,
    lines: ['Lakewatch keeps the east road honest. Or it did, till the beacon died.',
      'Light the East Beacon and my lanterns will answer it. That is a promise.'],
  },
  {
    id: 'pip', name: 'Pip', x: 2280, y: 2420, cloak: '#c9a227', hair: '#3a2a18',
    home: [2280, 2420], wander: 150,
    lines: ['I counted forty-one trees in Whisperwood. Then I got lost. Twice.',
      'If you see a slime, poke it. They hate that.'],
  },
];

// Beasts. kind picks the drawing and temperament; `home` is their patch.
export const BEAST_SPAWNS = [
  { kind: 'slime', x: 1500, y: 1850 }, { kind: 'slime', x: 1650, y: 2000 },
  { kind: 'slime', x: 2750, y: 2580 }, { kind: 'slime', x: 3500, y: 2850 },
  { kind: 'slime', x: 1950, y: 2700 }, { kind: 'slime', x: 1050, y: 2900 },
  { kind: 'wolf', x: 1200, y: 1700 }, { kind: 'wolf', x: 1350, y: 1550 },
  { kind: 'wolf', x: 2380, y: 1450 }, { kind: 'wolf', x: 2550, y: 1300 },
  { kind: 'wolf', x: 3800, y: 1500 }, { kind: 'wolf', x: 3950, y: 1750 },
  { kind: 'skeleton', x: 700, y: 760 }, { kind: 'skeleton', x: 840, y: 900 },
  { kind: 'skeleton', x: 760, y: 980 }, { kind: 'skeleton', x: 4080, y: 950 },
  { kind: 'skeleton', x: 4250, y: 900 }, { kind: 'emberImp', x: 4180, y: 820 },
  { kind: 'emberImp', x: 4350, y: 780 }, { kind: 'slime', x: 4300, y: 2180 },
  { kind: 'wolf', x: 900, y: 2400 }, { kind: 'slime', x: 800, y: 2200 },
];

export const BEAST_STATS = {
  slime: { hp: 3, speed: 62, damage: 1, xp: 8, sight: 300, name: 'Moss Slime' },
  wolf: { hp: 5, speed: 128, damage: 1, xp: 14, sight: 380, name: 'Vale Wolf' },
  skeleton: { hp: 8, speed: 84, damage: 2, xp: 24, sight: 360, name: 'Tharn Skeleton' },
  emberImp: { hp: 6, speed: 150, damage: 2, xp: 30, sight: 420, name: 'Ember Imp' },
};

// Ember shards: the quest collectible, scattered at storied places.
export const SHARDS = [
  [760, 700], [620, 1380], [1050, 2930], [1850, 1930], [2450, 780],
  [3220, 2500], [3650, 2820], [4080, 1380], [4300, 1930], [4250, 520],
  [1500, 1730], [2900, 1980],
];

// Coins, hearts and healing herbs sprinkled along the roads and wilds.
export const PICKUPS = [
  { kind: 'coin', x: 2050, y: 2200 }, { kind: 'coin', x: 2600, y: 2250 },
  { kind: 'coin', x: 2900, y: 2100 }, { kind: 'coin', x: 3450, y: 1950 },
  { kind: 'coin', x: 2300, y: 1900 }, { kind: 'coin', x: 1500, y: 1850 },
  { kind: 'coin', x: 1950, y: 2700 }, { kind: 'coin', x: 2750, y: 2580 },
  { kind: 'heart', x: 1850, y: 2170 }, { kind: 'heart', x: 3220, y: 2740 },
  { kind: 'heart', x: 620, y: 1620 }, { kind: 'herb', x: 1550, y: 2920 },
  { kind: 'herb', x: 1050, y: 3170 }, { kind: 'herb', x: 800, y: 2050 },
  { kind: 'herb', x: 3650, y: 3080 }, { kind: 'coin', x: 3900, y: 2000 },
  { kind: 'coin', x: 1050, y: 1650 }, { kind: 'coin', x: 2380, y: 1450 },
];

// The quest chain: five tasks that carry you across the whole vale.
export const QUESTS = [
  {
    title: 'A Dimming Vale',
    text: 'Speak with Elder Mira in Emberfall Village',
    target: 'mira', marker: [2180, 2360],
  },
  {
    title: 'Shards of the First Ember',
    text: 'Gather ember shards from the wilds',
    goal: 5, marker: [1850, 1930],
  },
  {
    title: 'Clear the Roads',
    text: 'Defeat beasts troubling the vale roads',
    goal: 4, marker: [1500, 1850],
  },
  {
    title: 'Word for Lakewatch',
    text: "Carry Mira's word to Odo at Lakewatch Tower",
    target: 'odo', marker: [3220, 2740],
  },
  {
    title: 'Light the Three Beacons',
    text: 'Kindle the West, North and East beacons',
    goal: 3, marker: [620, 1500],
  },
];

// ---- terrain ------------------------------------------------------------
// A cheap value-noise field, fixed by seed, so the vale is the same vale
// every visit and the minimap always matches the ground under your feet.
function hash2(ix, iy) {
  let n = (ix * 374761393 + iy * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function noise(x, y, scale) {
  const gx = x / scale;
  const gy = y / scale;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function distTo(x, y, px, py) {
  return Math.hypot(x - px, y - py);
}

// Biome at a point: snow, rock, desert, forest, meadow, shore, water, lava.
export function biomeAt(x, y) {
  if (distTo(x, y, 4250, 640) < 300) return 'lavaRock';
  const lakeD = Math.hypot((x - 3650) / 620, (y - 2950) / 430);
  if (lakeD < 1) return 'water';
  if (lakeD < 1.14) return 'shore';
  const oasisD = distTo(x, y, 4300, 2050);
  if (oasisD < 150) return 'water';
  if (oasisD < 230) return 'shore';
  if (Math.abs(x - riverX(y)) < 62 && y > 500) return 'water';
  if (Math.abs(x - riverX(y)) < 92 && y > 500) return 'shore';
  const north = y + noise(x, y, 700) * 260;
  if (north < 560) return 'snow';
  if (north < 860) return 'rock';
  if (x > 3750 + noise(x, y, 600) * 200 && y > 1150) return 'desert';
  if (x < 1450 + noise(x, y, 650) * 260) return 'forest';
  return 'meadow';
}

export const BIOME_COLOURS = {
  meadow: ['#69a84f', '#5d9c46', '#76b45a'],
  forest: ['#3f7a3d', '#356b35', '#4a8647'],
  desert: ['#e0bd7d', '#d6af6b', '#eacb93'],
  snow: ['#eef2f5', '#e2eaf0', '#f7fafc'],
  rock: ['#8a8578', '#7b7668', '#999384'],
  shore: ['#e6d29a', '#dcc488', '#efe0ae'],
  water: ['#2e7fb8', '#2a74aa', '#3790c6'],
  lavaRock: ['#4a3a36', '#3e302c', '#57443e'],
};

// Solid things the player and beasts cannot walk through (circles).
export function buildColliders() {
  const list = [];
  for (const house of HOUSES) list.push({ x: house.x, y: house.y, r: house.w * 0.42 });
  list.push({ x: 1850, y: 2050, r: 62 }); // windmill
  list.push({ x: 3220, y: 2620, r: 58 }); // Lakewatch tower
  for (const id of ['beaconW', 'beaconN', 'beaconE']) {
    const place = landmark(id);
    list.push({ x: place.x, y: place.y, r: 46 });
  }
  list.push({ x: 4250, y: 640, r: 190 }); // the volcano cone
  return list;
}

// Is this point on a road? (distance to the nearest road segment)
export function roadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i += 1) {
      const [ax, ay] = road[i];
      const [bx, by] = road[i + 1];
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
      if (d < best) best = d;
    }
  }
  return best;
}
