// Emberfall Vale — the game itself. You are a lantern-bearer newly come to
// a vale whose three beacons have gone cold. Walk or ride its roads from
// Whisperwood to Mirror Lake, talk to its people, gather ember shards,
// clear the beasts off the roads and light every beacon. Keyboard and
// mouse, one static page, no network: everything is drawn and sounded by
// the code in this folder.

import {
  WORLD, LANDMARKS, ROADS, PEOPLE, BEAST_SPAWNS, BEAST_STATS, SHARDS,
  PICKUPS, QUESTS, biomeAt, buildColliders, roadDistance, landmark,
} from './world-data.js';
import { drawScene, drawHud, drawTitle, drawMapOverlay, drawEndOverlay, drawPause, buildMapCanvas } from './render.js';
import { ensureAudio, toggleMute, sfx, ambience } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const colliders = buildColliders();
const keys = new Set();
const mouse = { x: 0, y: 0 };

function freshState() {
  return {
    screen: 'title',
    time: 0,
    elapsed: 0,
    hour: 9.5,
    night: 0,
    dusk: 0,
    weather: 'clear',
    weatherTimer: 90,
    camera: { x: 1650, y: 1950 },
    mouse,
    titleButton: null,
    paused: false,
    mapOpen: false,
    player: {
      x: 2250, y: 2480, vx: 0, vy: 1, facing: 1, bob: 0, gait: 0,
      hp: 6, maxHearts: 6, stamina: 100, level: 1, xp: 0, xpNext: 40,
      coins: 0, shards: 0, sword: 0, swordCooldown: 0, hurt: 0,
      mounted: false, speedNow: 0,
    },
    horse: { x: 2400, y: 2660, facing: -1, gait: 0 },
    nearHorse: false,
    people: PEOPLE.map((p) => ({
      ...p, facing: 1, bob: 0, tx: p.x, ty: p.y, wait: Math.random() * 3, isQuestTarget: false,
    })),
    beasts: BEAST_SPAWNS.map((b, i) => ({
      ...b, homeX: b.x, homeY: b.y, hp: BEAST_STATS[b.kind].hp, maxHp: BEAST_STATS[b.kind].hp,
      facing: 1, gait: Math.random() * 6, seed: i * 0.37, hurt: 0, attackCd: 0,
      tx: b.x, ty: b.y, wait: Math.random() * 4, kx: 0, ky: 0,
    })),
    pickups: [
      ...SHARDS.map(([x, y]) => ({ kind: 'shard', x, y, taken: false })),
      ...PICKUPS.map((p) => ({ ...p, taken: false })),
    ],
    beacons: { beaconW: false, beaconN: false, beaconE: false },
    questIndex: 0,
    quest: QUESTS[0],
    questProgress: 0,
    kills: 0,
    killsAtQuestStart: 0,
    marker: QUESTS[0].marker,
    route: [],
    routeTimer: 0,
    dialogue: null,
    toast: '',
    toastTime: 0,
    locationName: '',
    locationBanner: 0,
    discovered: new Set(['village']),
    particles: [],
    floaters: [],
  };
}

const state = freshState();
window.__emberfall = state;

// ---- the road graph, for the golden quest route ---------------------------
const roadNodes = [];
const roadEdges = new Map();
function nodeIndex(x, y) {
  let found = roadNodes.findIndex((n) => n[0] === x && n[1] === y);
  if (found === -1) {
    roadNodes.push([x, y]);
    found = roadNodes.length - 1;
    roadEdges.set(found, []);
  }
  return found;
}
for (const road of ROADS) {
  for (let i = 0; i + 1 < road.length; i += 1) {
    const a = nodeIndex(road[i][0], road[i][1]);
    const b = nodeIndex(road[i + 1][0], road[i + 1][1]);
    const d = Math.hypot(road[i][0] - road[i + 1][0], road[i][1] - road[i + 1][1]);
    roadEdges.get(a).push([b, d]);
    roadEdges.get(b).push([a, d]);
  }
}

// Lane ends that meet in the village connect to one another.
for (let i = 0; i < roadNodes.length; i += 1) {
  for (let j = i + 1; j < roadNodes.length; j += 1) {
    const d = Math.hypot(roadNodes[i][0] - roadNodes[j][0], roadNodes[i][1] - roadNodes[j][1]);
    if (d < 280) {
      roadEdges.get(i).push([j, d]);
      roadEdges.get(j).push([i, d]);
    }
  }
}

function nearestNode(x, y) {
  let best = 0;
  let bestD = Infinity;
  roadNodes.forEach(([nx, ny], i) => {
    const d = Math.hypot(nx - x, ny - y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

function computeRoute() {
  if (!state.marker) { state.route = []; return; }
  const start = nearestNode(state.player.x, state.player.y);
  const goal = nearestNode(state.marker[0], state.marker[1]);
  const dist = new Array(roadNodes.length).fill(Infinity);
  const prev = new Array(roadNodes.length).fill(-1);
  dist[start] = 0;
  const open = [start];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i += 1) if (dist[open[i]] < dist[open[bi]]) bi = i;
    const node = open.splice(bi, 1)[0];
    if (node === goal) break;
    for (const [next, w] of roadEdges.get(node)) {
      if (dist[node] + w < dist[next]) {
        dist[next] = dist[node] + w;
        prev[next] = node;
        open.push(next);
      }
    }
  }
  const path = [];
  let node = goal;
  while (node !== -1) {
    path.unshift(roadNodes[node]);
    if (node === start) break;
    node = prev[node];
  }
  state.route = [[state.player.x, state.player.y], ...path, state.marker];
}

// ---- helpers ---------------------------------------------------------------
function toast(text) {
  state.toast = text;
  state.toastTime = 3.6;
  statusEl.textContent = text;
}

function burst(x, y, colour, count = 14, speed = 130) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.8);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.55 + Math.random() * 0.5, maxLife: 1, size: 2.4 + Math.random() * 3.4, colour,
    });
  }
}

function floater(x, y, text, colour = '#ffe9b0', size = 17) {
  state.floaters.push({ x, y, text, colour, size, life: 1.4 });
}

function setQuest(index) {
  state.questIndex = index;
  state.quest = QUESTS[index] || null;
  state.questProgress = 0;
  state.killsAtQuestStart = state.kills;
  state.marker = state.quest ? state.quest.marker : null;
  for (const person of state.people) {
    person.isQuestTarget = Boolean(state.quest && state.quest.target === person.id);
  }
  computeRoute();
  if (state.quest) {
    toast(`New quest: ${state.quest.title}`);
    sfx.quest();
  }
}

function advanceQuest() {
  setQuest(state.questIndex + 1);
  if (!state.quest) {
    state.screen = 'won';
    sfx.victory();
    burst(state.player.x, state.player.y - 60, '#f2c53d', 60, 260);
  }
}

function gainXp(amount) {
  const player = state.player;
  player.xp += amount;
  while (player.xp >= player.xpNext) {
    player.xp -= player.xpNext;
    player.level += 1;
    player.xpNext = Math.round(player.xpNext * 1.55);
    player.hp = Math.min(player.maxHearts, player.hp + 2);
    if (player.level % 2 === 0 && player.maxHearts < 10) {
      player.maxHearts += 1;
      player.hp += 1;
    }
    floater(player.x, player.y - 84, `Level ${player.level}!`, '#d9b8f2', 22);
    burst(player.x, player.y - 40, '#b98ce0', 26, 170);
    sfx.levelUp();
  }
}

function hurtPlayer(damage, fromX, fromY) {
  const player = state.player;
  if (player.hurt > 0 || state.screen !== 'play') return;
  player.hp -= damage;
  player.hurt = 0.9;
  const a = Math.atan2(player.y - fromY, player.x - fromX);
  player.x += Math.cos(a) * 42;
  player.y += Math.sin(a) * 42;
  burst(player.x, player.y - 34, '#e0443e', 12, 120);
  sfx.hurt();
  if (player.hp <= 0) {
    player.hp = 0;
    state.screen = 'lost';
    state.dialogue = null;
  }
}

function collide(entity, radius) {
  entity.x = Math.max(40, Math.min(WORLD.width - 40, entity.x));
  entity.y = Math.max(60, Math.min(WORLD.height - 40, entity.y));
  for (const c of colliders) {
    const dx = entity.x - c.x;
    const dy = entity.y - c.y;
    const d = Math.hypot(dx, dy);
    const min = c.r + radius;
    if (d > 0.01 && d < min) {
      entity.x = c.x + (dx / d) * min;
      entity.y = c.y + (dy / d) * min;
    }
  }
}

// ---- actions ----------------------------------------------------------------
function swingSword() {
  const player = state.player;
  if (player.swordCooldown > 0 || state.dialogue) return;
  player.sword = 1;
  player.swordCooldown = 0.42;
  sfx.swing();
  const reach = player.mounted ? 104 : 86;
  for (const beast of state.beasts) {
    if (beast.hp <= 0) continue;
    const dx = beast.x - player.x;
    const dy = beast.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > reach) continue;
    const facingDot = (dx * player.vx + dy * player.vy) / (d || 1);
    if (d > 44 && facingDot < -0.25) continue;
    beast.hp -= 2;
    beast.hurt = 0.28;
    beast.kx += (dx / (d || 1)) * 260;
    beast.ky += (dy / (d || 1)) * 260;
    floater(beast.x, beast.y - 66, '-2', '#ffffff', 16);
    burst(beast.x, beast.y - 30, beast.kind === 'emberImp' ? '#ff9a3c' : '#cfe8c0', 10, 110);
    sfx.hit();
    if (beast.hp <= 0) {
      state.kills += 1;
      const stats = BEAST_STATS[beast.kind];
      floater(beast.x, beast.y - 88, `${stats.name} defeated  +${stats.xp} XP`, '#ffe9b0', 16);
      burst(beast.x, beast.y - 26, '#f2c53d', 24, 180);
      sfx.beastDown();
      gainXp(stats.xp);
      if (Math.random() < 0.55) {
        state.pickups.push({ kind: Math.random() < 0.7 ? 'coin' : 'heart', x: beast.x, y: beast.y, taken: false });
      }
      if (state.questIndex === 2) {
        state.questProgress = state.kills - state.killsAtQuestStart;
        if (state.questProgress >= QUESTS[2].goal) advanceQuest();
      }
    }
  }
}

function nearestPerson() {
  let best = null;
  let bestD = 92;
  for (const person of state.people) {
    const d = Math.hypot(person.x - state.player.x, person.y - state.player.y);
    if (d < bestD) { bestD = d; best = person; }
  }
  return best;
}

function nearestBeacon() {
  let best = null;
  let bestD = 150;
  for (const id of ['beaconW', 'beaconN', 'beaconE']) {
    const place = landmark(id);
    const d = Math.hypot(place.x - state.player.x, place.y - state.player.y);
    if (d < bestD) { bestD = d; best = place; }
  }
  return best;
}

function interact() {
  if (state.dialogue) {
    advanceDialogue();
    return;
  }
  const beacon = nearestBeacon();
  if (beacon && !state.beacons[beacon.id]) {
    state.beacons[beacon.id] = true;
    burst(beacon.x, beacon.y - 110, '#ffb347', 46, 220);
    floater(beacon.x, beacon.y - 170, `${beacon.name} lit!`, '#ffd873', 24);
    sfx.beacon();
    gainXp(30);
    const lit = Object.values(state.beacons).filter(Boolean).length;
    toast(`${beacon.name} burns again (${lit}/3)`);
    if (state.questIndex === 4) {
      state.questProgress = lit;
      if (lit >= 3) advanceQuest();
      else updateQuestMarker();
    }
    return;
  }
  const person = nearestPerson();
  if (person) {
    state.dialogue = { person, name: person.name, lines: person.lines, index: 0, text: person.lines[0] };
    person.facing = state.player.x >= person.x ? 1 : -1;
    sfx.talk();
  }
}

function advanceDialogue() {
  const dialogue = state.dialogue;
  if (!dialogue) return;
  dialogue.index += 1;
  if (dialogue.index < dialogue.lines.length) {
    dialogue.text = dialogue.lines[dialogue.index];
    sfx.talk();
    return;
  }
  const person = dialogue.person;
  state.dialogue = null;
  if (state.quest && state.quest.target === person.id) {
    if (state.questIndex === 0) {
      advanceQuest();
      if (state.player.shards >= QUESTS[1].goal) advanceQuest();
    } else if (state.questIndex === 3) {
      advanceQuest();
      const lit = Object.values(state.beacons).filter(Boolean).length;
      state.questProgress = lit;
      if (lit >= 3) advanceQuest();
      else updateQuestMarker();
    }
  }
}

function toggleHorse() {
  const player = state.player;
  if (player.mounted) {
    player.mounted = false;
    state.horse.x = player.x + 30;
    state.horse.y = player.y + 18;
    state.horse.facing = player.facing;
    toast('You leave Clover to graze.');
    sfx.mount();
  } else if (state.nearHorse) {
    player.mounted = true;
    player.x = state.horse.x;
    player.y = state.horse.y;
    toast('Clover is swift on the roads — hold Shift to gallop.');
    sfx.mount();
  }
}

function updateQuestMarker() {
  if (state.questIndex === 1) {
    let best = null;
    let bestD = Infinity;
    for (const pickup of state.pickups) {
      if (pickup.kind !== 'shard' || pickup.taken) continue;
      const d = Math.hypot(pickup.x - state.player.x, pickup.y - state.player.y);
      if (d < bestD) { bestD = d; best = pickup; }
    }
    if (best) state.marker = [best.x, best.y];
  } else if (state.questIndex === 2) {
    let best = null;
    let bestD = Infinity;
    for (const beast of state.beasts) {
      if (beast.hp <= 0) continue;
      const d = Math.hypot(beast.x - state.player.x, beast.y - state.player.y);
      if (d < bestD) { bestD = d; best = beast; }
    }
    if (best) state.marker = [best.x, best.y];
  } else if (state.questIndex === 4) {
    let best = null;
    let bestD = Infinity;
    for (const id of ['beaconW', 'beaconN', 'beaconE']) {
      if (state.beacons[id]) continue;
      const place = landmark(id);
      const d = Math.hypot(place.x - state.player.x, place.y - state.player.y);
      if (d < bestD) { bestD = d; best = place; }
    }
    if (best) state.marker = [best.x, best.y];
  }
  computeRoute();
}

// ---- simulation --------------------------------------------------------------
function updatePlayer(dt) {
  const player = state.player;
  let ix = 0;
  let iy = 0;
  if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
  if (keys.has('d') || keys.has('arrowright')) ix += 1;
  if (keys.has('w') || keys.has('arrowup')) iy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) iy += 1;
  const moving = ix !== 0 || iy !== 0;
  const sprinting = (keys.has('shift')) && moving && player.stamina > 1;
  if (moving && !state.dialogue) {
    const len = Math.hypot(ix, iy);
    ix /= len;
    iy /= len;
    player.vx = ix;
    player.vy = iy;
    if (ix !== 0) player.facing = ix > 0 ? 1 : -1;
    let speed = player.mounted ? 400 : 248;
    if (sprinting) speed *= player.mounted ? 1.45 : 1.55;
    const biome = biomeAt(player.x, player.y);
    if (roadDistance(player.x, player.y) < 34) speed *= 1.18;
    else if (biome === 'water') speed *= player.mounted ? 0.4 : 0.52;
    else if (biome === 'forest') speed *= 0.88;
    else if (biome === 'desert' || biome === 'snow') speed *= 0.9;
    player.speedNow = speed;
    player.x += ix * speed * dt;
    player.y += iy * speed * dt;
    player.bob = Math.sin(state.time * (sprinting ? 13 : 9.5));
    player.gait += dt * (player.mounted ? speed / 34 : speed / 26);
    if (sprinting) player.stamina = Math.max(0, player.stamina - dt * 26);
    else player.stamina = Math.min(100, player.stamina + dt * 9);
    if (biome === 'water' && Math.random() < dt * 7) {
      burst(player.x, player.y, '#bfe2f2', 3, 55);
      sfx.splash();
    }
    if (biome === 'lavaRock' && Math.hypot(player.x - 4250, player.y - 640) < 250) {
      hurtPlayer(1, 4250, 640);
      toast('The Cindervault burns — keep back from the lava!');
    }
  } else {
    player.speedNow = 0;
    player.bob *= 0.8;
    player.stamina = Math.min(100, player.stamina + dt * 15);
  }
  collide(player, player.mounted ? 30 : 18);
  if (player.mounted) {
    state.horse.x = player.x;
    state.horse.y = player.y;
    state.horse.facing = player.facing;
    state.horse.gait = player.gait;
  }
  state.nearHorse = !player.mounted
    && Math.hypot(state.horse.x - player.x, state.horse.y - player.y) < 96;
  player.sword = Math.max(0, player.sword - dt * 3.4);
  player.swordCooldown = Math.max(0, player.swordCooldown - dt);
  player.hurt = Math.max(0, player.hurt - dt);
}

function updatePeople(dt) {
  for (const person of state.people) {
    if (state.dialogue && state.dialogue.person === person) {
      person.bob = 0;
      continue;
    }
    person.wait -= dt;
    const dx = person.tx - person.x;
    const dy = person.ty - person.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) {
      person.bob = 0;
      if (person.wait <= 0) {
        person.wait = 2 + Math.random() * 4;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * person.wander;
        person.tx = person.home[0] + Math.cos(a) * r;
        person.ty = person.home[1] + Math.sin(a) * r * 0.7;
      }
    } else {
      const speed = 52;
      person.x += (dx / d) * speed * dt;
      person.y += (dy / d) * speed * dt;
      person.facing = dx >= 0 ? 1 : -1;
      person.bob = Math.sin(state.time * 8 + person.x * 0.02);
    }
  }
}

function updateBeasts(dt) {
  const player = state.player;
  for (const beast of state.beasts) {
    if (beast.hp <= 0) continue;
    const stats = BEAST_STATS[beast.kind];
    beast.hurt = Math.max(0, beast.hurt - dt);
    beast.attackCd = Math.max(0, beast.attackCd - dt);
    beast.x += beast.kx * dt;
    beast.y += beast.ky * dt;
    beast.kx *= Math.pow(0.0018, dt);
    beast.ky *= Math.pow(0.0018, dt);
    const dx = player.x - beast.x;
    const dy = player.y - beast.y;
    const distPlayer = Math.hypot(dx, dy);
    const aggro = distPlayer < stats.sight && state.screen === 'play' && !state.dialogue;
    if (aggro && distPlayer > 46) {
      beast.x += (dx / distPlayer) * stats.speed * dt;
      beast.y += (dy / distPlayer) * stats.speed * dt;
      beast.facing = dx >= 0 ? 1 : -1;
      beast.gait += dt * stats.speed / 16;
    } else if (aggro && distPlayer <= 58 && beast.attackCd <= 0) {
      beast.attackCd = 1.05;
      beast.kx += (dx / (distPlayer || 1)) * 190;
      beast.ky += (dy / (distPlayer || 1)) * 190;
      hurtPlayer(stats.damage, beast.x, beast.y);
    } else {
      beast.wait -= dt;
      const wx = beast.tx - beast.x;
      const wy = beast.ty - beast.y;
      const wd = Math.hypot(wx, wy);
      if (wd < 10) {
        if (beast.wait <= 0) {
          beast.wait = 2.5 + Math.random() * 4;
          beast.tx = beast.homeX + (Math.random() - 0.5) * 260;
          beast.ty = beast.homeY + (Math.random() - 0.5) * 200;
        }
      } else {
        beast.x += (wx / wd) * stats.speed * 0.36 * dt;
        beast.y += (wy / wd) * stats.speed * 0.36 * dt;
        beast.facing = wx >= 0 ? 1 : -1;
        beast.gait += dt * 3.4;
      }
    }
    collide(beast, 20);
  }
}

function updatePickups() {
  const player = state.player;
  for (const pickup of state.pickups) {
    if (pickup.taken) continue;
    const d = Math.hypot(pickup.x - player.x, pickup.y - player.y);
    if (d > 52) continue;
    pickup.taken = true;
    if (pickup.kind === 'coin') {
      player.coins += 5;
      floater(pickup.x, pickup.y - 34, '+5 coins', '#f2c53d', 15);
      sfx.coin();
    } else if (pickup.kind === 'shard') {
      player.shards += 1;
      floater(pickup.x, pickup.y - 44, `Ember shard (${player.shards})`, '#ffb347', 18);
      burst(pickup.x, pickup.y - 20, '#ffb347', 22, 150);
      sfx.shard();
      gainXp(12);
      if (state.questIndex === 1) {
        state.questProgress = Math.min(player.shards, QUESTS[1].goal);
        if (player.shards >= QUESTS[1].goal) advanceQuest();
        else updateQuestMarker();
      }
    } else if (pickup.kind === 'heart') {
      player.hp = Math.min(player.maxHearts, player.hp + 2);
      floater(pickup.x, pickup.y - 36, '+2 hearts', '#ff8a8a', 16);
      sfx.heal();
    } else if (pickup.kind === 'herb') {
      player.hp = Math.min(player.maxHearts, player.hp + 1);
      player.stamina = 100;
      floater(pickup.x, pickup.y - 36, 'Herb: healed, stamina full', '#9ad67e', 15);
      sfx.heal();
    }
  }
}

function updateDiscovery() {
  for (const place of LANDMARKS) {
    if (state.discovered.has(place.id)) continue;
    if (Math.hypot(place.x - state.player.x, place.y - state.player.y) < 300) {
      state.discovered.add(place.id);
      state.locationName = place.name;
      state.locationBanner = 3.2;
      gainXp(6);
    }
  }
}

function update(dt) {
  state.time += dt;
  // Daylight: a full vale day every six minutes.
  if (state.screen === 'play') {
    state.elapsed += dt;
    state.hour = (state.hour + dt * (24 / 360)) % 24;
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weather = state.weather === 'rain' ? 'clear' : (Math.random() < 0.4 ? 'rain' : 'clear');
      state.weatherTimer = state.weather === 'rain' ? 26 : 70 + Math.random() * 60;
      if (state.weather === 'rain') toast('Rain sweeps over the vale…');
    }
  }
  const elevation = Math.sin(((state.hour - 6) / 12) * Math.PI);
  state.night = Math.max(0, Math.min(1, -elevation * 2.4 + 0.12));
  state.dusk = Math.max(0, 1 - Math.abs(elevation) * 3.2) * (state.hour > 4 && state.hour < 21 ? 1 : 0);
  ambience(dt, state.night > 0.55);

  if (state.screen === 'title') {
    // A slow establishing pan: village, windmill, the north road.
    const t = state.time * 0.045;
    state.camera.x = 1500 + Math.sin(t) * 520;
    state.camera.y = 1750 + Math.cos(t * 0.8) * 330;
    updatePeople(dt);
    return;
  }
  if (state.paused || state.mapOpen) return;
  if (state.screen === 'play') {
    updatePlayer(dt);
    updatePeople(dt);
    updateBeasts(dt);
    updatePickups();
    updateDiscovery();
    state.routeTimer -= dt;
    if (state.routeTimer <= 0) {
      state.routeTimer = 0.6;
      if (state.questIndex === 1 || state.questIndex === 2) updateQuestMarker();
      else computeRoute();
    }
  }
  state.toastTime = Math.max(0, state.toastTime - dt);
  state.locationBanner = Math.max(0, state.locationBanner - dt);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 240 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) f.life -= dt;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  // Camera follows with a gentle lag, clamped to the vale.
  const viewW = canvas.clientWidth;
  const viewH = canvas.clientHeight;
  const targetX = Math.max(0, Math.min(WORLD.width - viewW, state.player.x - viewW / 2));
  const targetY = Math.max(0, Math.min(WORLD.height - viewH, state.player.y - viewH / 2));
  const ease = Math.min(1, dt * 5.5);
  state.camera.x += (targetX - state.camera.x) * ease;
  state.camera.y += (targetY - state.camera.y) * ease;
}

// ---- input ---------------------------------------------------------------------
function startGame() {
  ensureAudio();
  if (state.screen === 'title') {
    state.screen = 'play';
    state.camera.x = Math.max(0, state.player.x - canvas.clientWidth / 2);
    state.camera.y = Math.max(0, state.player.y - canvas.clientHeight / 2);
    setQuest(0);
    toast('Elder Mira waits by the purple-roofed house — follow the golden route.');
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  ensureAudio();
  if (key === 'shift') keys.add('shift');
  else keys.add(key);
  if (event.repeat) return;
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) { startGame(); return; }
  if ((state.screen === 'won' || state.screen === 'lost') && key === 'enter') {
    if (state.screen === 'lost') {
      state.player.hp = state.player.maxHearts;
      state.player.x = 2250;
      state.player.y = 2480;
      state.player.mounted = false;
      state.horse.x = 2400;
      state.horse.y = 2660;
    }
    state.screen = 'play';
    return;
  }
  if (key === 'm' && state.screen === 'play') state.mapOpen = !state.mapOpen;
  if (key === 'escape') { state.mapOpen = false; state.paused = false; }
  if (key === 'p' && state.screen === 'play') state.paused = !state.paused;
  if (state.screen !== 'play' || state.paused || state.mapOpen) return;
  if (key === ' ' || key === 'j') swingSword();
  if (key === 'e') interact();
  if (key === 'f') toggleHorse();
  if (key === 'q') toggleMute();
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key === 'shift' ? 'shift' : key);
});

canvas.addEventListener('mousemove', (event) => {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
});

canvas.addEventListener('mousedown', (event) => {
  ensureAudio();
  mouse.x = event.clientX;
  mouse.y = event.clientY;
  if (state.screen === 'title') {
    const b = state.titleButton;
    if (b && mouse.x > b.x && mouse.x < b.x + b.w && mouse.y > b.y && mouse.y < b.y + b.h) startGame();
    return;
  }
  if (state.screen !== 'play' || state.paused || state.mapOpen) return;
  // Face the click, then swing (or continue a conversation).
  const worldX = state.camera.x + mouse.x;
  const worldY = state.camera.y + mouse.y;
  const dx = worldX - state.player.x;
  const dy = worldY - state.player.y;
  const d = Math.hypot(dx, dy) || 1;
  state.player.vx = dx / d;
  state.player.vy = dy / d;
  if (dx !== 0) state.player.facing = dx > 0 ? 1 : -1;
  if (state.dialogue) advanceDialogue();
  else swingSword();
});

// ---- frame loop ------------------------------------------------------------------
function resize() {
  const dpr = shotName ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.dataset.dpr = String(dpr);
}
window.addEventListener('resize', resize);
resize();
buildMapCanvas();

if (shotName) {
  stageShot(shotName, state, { setQuest, computeRoute, updateQuestMarker, toast });
}

let last = performance.now();
function frame(now) {
  // Screenshot scenes hold their staged moment still for the camera.
  const dt = shotName ? 0.0001 : Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  const dpr = Number(canvas.dataset.dpr || 1);
  const viewW = canvas.width / dpr;
  const viewH = canvas.height / dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawScene(g, viewW, viewH, state);
  if (state.screen === 'title') {
    drawTitle(g, viewW, viewH, state);
  } else {
    drawHud(g, viewW, viewH, state);
    if (state.mapOpen) drawMapOverlay(g, viewW, viewH, state);
    if (state.paused) drawPause(g, viewW, viewH);
    if (state.screen === 'won' || state.screen === 'lost') drawEndOverlay(g, viewW, viewH, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
