// All drawing for Emberfall Vale: terrain, roads, landmarks, people,
// beasts, the hero and her horse, weather and daylight, the HUD with its
// quest panel and minimap, the title screen and the full map. The world is
// drawn in painter's order (ground, then everything standing on it sorted
// by depth) so houses, trees and characters overlap believably.

import {
  WORLD, LANDMARKS, ROADS, HOUSES, BIOME_COLOURS, biomeAt, noise, roadDistance, riverX,
} from './world-data.js';

const TILE = 60;

function cellHash(ix, iy) {
  let n = (ix * 2654435761 + iy * 40503) | 0;
  n = Math.imul(n ^ (n >>> 15), 2246822519);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967295;
}

// Standing scenery, scattered once: pines in Whisperwood and the north,
// oaks on the meadow, cacti in the Saffron desert, rocks in the hills.
const DECOR = [];
(function scatterDecor() {
  for (let gy = 0; gy < WORLD.height / 95; gy += 1) {
    for (let gx = 0; gx < WORLD.width / 95; gx += 1) {
      const h = cellHash(gx * 3 + 11, gy * 7 + 5);
      const x = gx * 95 + 20 + cellHash(gx, gy) * 55;
      const y = gy * 95 + 20 + cellHash(gy, gx + 40) * 55;
      const biome = biomeAt(x, y);
      if (biome === 'water' || biome === 'lavaRock') continue;
      if (roadDistance(x, y) < 78) continue;
      if (Math.hypot(x - 2300, y - 2400) < 400) continue; // village streets
      let kind = null;
      if (biome === 'forest' && h < 0.82) kind = h < 0.45 ? 'pine' : 'oak';
      else if (biome === 'meadow' && h < 0.3) kind = h < 0.2 ? 'oak' : 'bush';
      else if (biome === 'desert' && h < 0.34) kind = h < 0.18 ? 'cactus' : 'rock';
      else if (biome === 'rock' && h < 0.5) kind = h < 0.28 ? 'pine' : 'rock';
      else if (biome === 'snow' && h < 0.42) kind = 'snowPine';
      else if (biome === 'shore' && h < 0.22) kind = 'reed';
      if (kind) DECOR.push({ kind, x, y, s: 0.8 + cellHash(gx + 90, gy) * 0.55, seed: h });
    }
  }
})();

// The Pale Peaks: a wall of snow-capped triangles along the north.
const PEAKS = [];
for (let i = 0; i < 15; i += 1) {
  PEAKS.push({
    x: 150 + i * 330 + cellHash(i, 77) * 140,
    y: 300 + cellHash(i, 78) * 190,
    w: 380 + cellHash(i, 79) * 260,
    h: 300 + cellHash(i, 80) * 190,
  });
}

// Pre-rendered parchment map of the whole vale, shared by the minimap and
// the full map screen so the map always matches the world.
let mapCanvas = null;
export function buildMapCanvas() {
  if (mapCanvas) return mapCanvas;
  const scale = 0.12;
  const c = document.createElement('canvas');
  c.width = Math.ceil(WORLD.width * scale);
  c.height = Math.ceil(WORLD.height * scale);
  const g = c.getContext('2d');
  for (let y = 0; y < WORLD.height; y += 25) {
    for (let x = 0; x < WORLD.width; x += 25) {
      const colours = BIOME_COLOURS[biomeAt(x, y)];
      g.fillStyle = colours[Math.floor(noise(x, y, 300) * 3) % 3];
      g.fillRect(x * scale, y * scale, 25 * scale + 1, 25 * scale + 1);
    }
  }
  // Peaks and the volcano, drawn on the parchment.
  for (const peak of PEAKS) {
    g.fillStyle = '#93a2b2';
    g.beginPath();
    g.moveTo((peak.x - peak.w / 2) * scale, (peak.y + 190) * scale);
    g.lineTo(peak.x * scale, (peak.y + 190 - peak.h) * scale);
    g.lineTo((peak.x + peak.w / 2) * scale, (peak.y + 190) * scale);
    g.closePath(); g.fill();
    g.fillStyle = '#f4f8fb';
    g.beginPath();
    g.moveTo((peak.x - peak.w * 0.14) * scale, (peak.y + 190 - peak.h * 0.72) * scale);
    g.lineTo(peak.x * scale, (peak.y + 190 - peak.h) * scale);
    g.lineTo((peak.x + peak.w * 0.14) * scale, (peak.y + 190 - peak.h * 0.72) * scale);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#5a463e';
  g.beginPath();
  g.moveTo((4250 - 330) * scale, (640 + 190) * scale);
  g.lineTo((4250 - 70) * scale, (640 - 190) * scale);
  g.lineTo((4250 + 70) * scale, (640 - 190) * scale);
  g.lineTo((4250 + 330) * scale, (640 + 190) * scale);
  g.closePath(); g.fill();
  g.fillStyle = '#ff6a26';
  g.beginPath(); g.ellipse(4250 * scale, (640 - 190) * scale, 52 * scale, 13 * scale, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9a86a';
  g.lineWidth = 3;
  g.lineCap = 'round';
  for (const road of ROADS) {
    g.beginPath();
    road.forEach(([x, y], i) => (i === 0 ? g.moveTo(x * scale, y * scale) : g.lineTo(x * scale, y * scale)));
    g.stroke();
  }
  mapCanvas = c;
  return c;
}

// ---- small drawing helpers ----------------------------------------------
function shadow(g, x, y, rx, ry) {
  g.fillStyle = 'rgba(20,30,18,0.28)';
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function heart(g, x, y, s, filled) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(0, 5);
  g.bezierCurveTo(-9, -3, -5, -11, 0, -6);
  g.bezierCurveTo(5, -11, 9, -3, 0, 5);
  g.fillStyle = filled ? '#e0443e' : 'rgba(60,40,40,0.55)';
  g.fill();
  g.strokeStyle = 'rgba(90,20,20,0.8)';
  g.lineWidth = 1.2;
  g.stroke();
  if (filled) {
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath();
    g.ellipse(-3.4, -5.4, 2, 1.3, -0.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function parchment(g, x, y, w, h, alpha = 0.92) {
  g.save();
  g.globalAlpha = alpha;
  roundRect(g, x, y, w, h, 10);
  g.fillStyle = '#f3e5c3';
  g.fill();
  g.strokeStyle = '#8a6a3b';
  g.lineWidth = 2;
  g.stroke();
  roundRect(g, x + 4, y + 4, w - 8, h - 8, 7);
  g.strokeStyle = 'rgba(138,106,59,0.45)';
  g.lineWidth = 1;
  g.stroke();
  g.restore();
}

// ---- terrain --------------------------------------------------------------
function drawTerrain(g, cam, viewW, viewH, time) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE) * TILE);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) * TILE);
  const x1 = Math.min(WORLD.width, cam.x + viewW + TILE);
  const y1 = Math.min(WORLD.height, cam.y + viewH + TILE);
  for (let y = y0; y < y1; y += TILE) {
    for (let x = x0; x < x1; x += TILE) {
      const biome = biomeAt(x + TILE / 2, y + TILE / 2);
      const colours = BIOME_COLOURS[biome];
      g.fillStyle = colours[Math.floor(noise(x, y, 260) * 3) % 3];
      g.fillRect(x - cam.x, y - cam.y, TILE + 1, TILE + 1);
      // Ground detail: grass tufts, flowers, dune ripples, snow sparkle.
      const h = cellHash(x / TILE, y / TILE);
      const gx = x - cam.x + 8 + h * 44;
      const gy = y - cam.y + 10 + cellHash(y / TILE, x / TILE) * 40;
      if (biome === 'meadow' || biome === 'forest') {
        g.strokeStyle = biome === 'forest' ? 'rgba(30,70,32,0.7)' : 'rgba(46,104,40,0.65)';
        g.lineWidth = 1.6;
        for (let i = -1; i <= 1; i += 1) {
          g.beginPath();
          g.moveTo(gx + i * 4, gy);
          g.lineTo(gx + i * 5, gy - 7 - h * 4);
          g.stroke();
        }
        if (h > 0.78 && biome === 'meadow') {
          const petal = ['#f2d16b', '#e88bb0', '#ffffff'][Math.floor(h * 30) % 3];
          g.fillStyle = petal;
          for (let i = 0; i < 5; i += 1) {
            const a = (i / 5) * Math.PI * 2;
            g.beginPath();
            g.arc(gx + Math.cos(a) * 3.4, gy - 8 + Math.sin(a) * 3.4, 2.4, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = '#d9942a';
          g.beginPath(); g.arc(gx, gy - 8, 2, 0, Math.PI * 2); g.fill();
        }
      } else if (biome === 'desert') {
        g.strokeStyle = 'rgba(180,140,80,0.55)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(gx, gy, 16 + h * 12, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      } else if (biome === 'snow') {
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.fillRect(gx, gy, 2.4, 2.4);
        g.fillRect(gx + 14, gy + 9, 1.8, 1.8);
      } else if (biome === 'water') {
        g.strokeStyle = 'rgba(190,230,250,0.5)';
        g.lineWidth = 2;
        const wob = Math.sin(time * 1.6 + (x + y) / 90) * 5;
        g.beginPath();
        g.arc(gx + wob, gy, 11, 0.1 * Math.PI, 0.9 * Math.PI);
        g.stroke();
      } else if (biome === 'lavaRock' && h > 0.72) {
        g.strokeStyle = `rgba(255,${90 + Math.floor(h * 80)},30,0.85)`;
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(gx - 14, gy);
        g.lineTo(gx - 3, gy + 5);
        g.lineTo(gx + 9, gy - 3);
        g.lineTo(gx + 18, gy + 4);
        g.stroke();
      }
    }
  }
  // Roads: a wide worn band, a paler centre, wheel ruts.
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const [width, colour] of [[46, '#b08d57'], [36, '#c9a86a'], [26, '#d8bc82']]) {
    g.strokeStyle = colour;
    g.lineWidth = width;
    for (const road of ROADS) {
      g.beginPath();
      road.forEach(([x, y], i) => (i === 0 ? g.moveTo(x - cam.x, y - cam.y) : g.lineTo(x - cam.x, y - cam.y)));
      g.stroke();
    }
  }
  // The river's bright thread over its banks.
  g.strokeStyle = 'rgba(120,200,240,0.35)';
  g.lineWidth = 30;
  g.beginPath();
  for (let y = 520; y <= WORLD.height; y += 90) {
    const x = riverX(y) - cam.x;
    if (y === 520) g.moveTo(x, y - cam.y); else g.lineTo(x, y - cam.y);
  }
  g.stroke();
}

// ---- standing things ------------------------------------------------------
function drawTree(g, d, sx, sy) {
  const s = d.s;
  shadow(g, sx + 6 * s, sy + 4, 26 * s, 9 * s);
  if (d.kind === 'pine' || d.kind === 'snowPine') {
    g.fillStyle = '#5a3d24';
    g.fillRect(sx - 4 * s, sy - 26 * s, 8 * s, 28 * s);
    const greens = d.kind === 'snowPine' ? ['#2c5a44', '#356b50', '#40785c'] : ['#24513a', '#2c6247', '#357354'];
    for (let i = 0; i < 3; i += 1) {
      const w = (44 - i * 11) * s;
      const top = sy - (58 + i * 30) * s;
      g.fillStyle = greens[i];
      g.beginPath();
      g.moveTo(sx - w, top + 44 * s);
      g.lineTo(sx, top);
      g.lineTo(sx + w, top + 44 * s);
      g.closePath();
      g.fill();
      if (d.kind === 'snowPine') {
        g.fillStyle = 'rgba(240,247,250,0.85)';
        g.beginPath();
        g.moveTo(sx - w * 0.42, top + 19 * s);
        g.lineTo(sx, top);
        g.lineTo(sx + w * 0.42, top + 19 * s);
        g.lineTo(sx, top + 13 * s);
        g.closePath();
        g.fill();
      }
    }
  } else if (d.kind === 'oak') {
    g.fillStyle = '#6b4a2a';
    g.beginPath();
    g.moveTo(sx - 6 * s, sy);
    g.lineTo(sx - 3 * s, sy - 34 * s);
    g.lineTo(sx + 4 * s, sy - 34 * s);
    g.lineTo(sx + 7 * s, sy);
    g.closePath();
    g.fill();
    const blobs = [[0, -62, 34], [-26, -46, 24], [26, -48, 25], [-12, -80, 24], [14, -82, 22]];
    const greens = ['#3d7a35', '#4a8c3e', '#579c47', '#65ac52'];
    blobs.forEach(([bx, by, r], i) => {
      g.fillStyle = greens[(i + Math.floor(d.seed * 7)) % greens.length];
      g.beginPath();
      g.arc(sx + bx * s, sy + by * s, r * s, 0, Math.PI * 2);
      g.fill();
    });
    g.fillStyle = 'rgba(255,240,180,0.35)';
    g.beginPath();
    g.arc(sx - 12 * s, sy - 76 * s, 13 * s, 0, Math.PI * 2);
    g.fill();
  } else if (d.kind === 'bush') {
    g.fillStyle = '#477f3c';
    g.beginPath(); g.arc(sx, sy - 12 * s, 17 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#579c47';
    g.beginPath(); g.arc(sx - 10 * s, sy - 8 * s, 12 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c94f6d';
    for (let i = 0; i < 5; i += 1) {
      g.beginPath();
      g.arc(sx + (cellHash(i, d.x | 0) - 0.5) * 26 * s, sy - (6 + cellHash(i, d.y | 0) * 14) * s, 2.2 * s, 0, Math.PI * 2);
      g.fill();
    }
  } else if (d.kind === 'cactus') {
    g.strokeStyle = '#3f7a4a';
    g.lineWidth = 13 * s;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - 52 * s); g.stroke();
    g.lineWidth = 9 * s;
    g.beginPath(); g.moveTo(sx, sy - 30 * s); g.lineTo(sx - 17 * s, sy - 30 * s); g.lineTo(sx - 17 * s, sy - 44 * s); g.stroke();
    g.beginPath(); g.moveTo(sx, sy - 38 * s); g.lineTo(sx + 16 * s, sy - 38 * s); g.lineTo(sx + 16 * s, sy - 50 * s); g.stroke();
    g.fillStyle = '#e88bb0';
    g.beginPath(); g.arc(sx, sy - 56 * s, 4.4 * s, 0, Math.PI * 2); g.fill();
  } else if (d.kind === 'rock') {
    g.fillStyle = '#8d887c';
    g.beginPath();
    g.moveTo(sx - 22 * s, sy);
    g.lineTo(sx - 12 * s, sy - 20 * s);
    g.lineTo(sx + 6 * s, sy - 27 * s);
    g.lineTo(sx + 22 * s, sy - 8 * s);
    g.lineTo(sx + 18 * s, sy);
    g.closePath();
    g.fill();
    g.fillStyle = '#a39d8f';
    g.beginPath();
    g.moveTo(sx - 12 * s, sy - 20 * s);
    g.lineTo(sx + 6 * s, sy - 27 * s);
    g.lineTo(sx + 8 * s, sy - 10 * s);
    g.lineTo(sx - 4 * s, sy - 8 * s);
    g.closePath();
    g.fill();
  } else if (d.kind === 'reed') {
    g.strokeStyle = '#4a7a3d';
    g.lineWidth = 2.4;
    for (let i = -2; i <= 2; i += 1) {
      g.beginPath();
      g.moveTo(sx + i * 5 * s, sy);
      g.quadraticCurveTo(sx + i * 6 * s, sy - 22 * s, sx + i * 8 * s, sy - 34 * s);
      g.stroke();
    }
    g.fillStyle = '#7a5a34';
    g.fillRect(sx - 2.4 * s, sy - 40 * s, 4.8 * s, 11 * s);
  }
}

function drawHouse(g, house, sx, sy, night, time) {
  const { w, h } = house;
  shadow(g, sx + 8, sy + h * 0.42, w * 0.56, 14);
  g.fillStyle = house.wall;
  g.fillRect(sx - w / 2, sy - h * 0.1, w, h * 0.55);
  g.strokeStyle = 'rgba(90,64,40,0.5)';
  g.lineWidth = 2;
  g.strokeRect(sx - w / 2, sy - h * 0.1, w, h * 0.55);
  // Timber frame
  g.strokeStyle = 'rgba(107,74,42,0.75)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(sx - w / 2, sy - h * 0.1); g.lineTo(sx - w / 2, sy + h * 0.45);
  g.moveTo(sx + w / 2, sy - h * 0.1); g.lineTo(sx + w / 2, sy + h * 0.45);
  g.moveTo(sx - w / 2, sy + h * 0.18); g.lineTo(sx + w / 2, sy + h * 0.18);
  g.stroke();
  // Roof
  g.fillStyle = house.roof;
  g.beginPath();
  g.moveTo(sx - w * 0.62, sy - h * 0.08);
  g.lineTo(sx, sy - h * 0.78);
  g.lineTo(sx + w * 0.62, sy - h * 0.08);
  g.lineTo(sx + w * 0.44, sy - h * 0.08);
  g.lineTo(sx, sy - h * 0.6);
  g.lineTo(sx - w * 0.44, sy - h * 0.08);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(60,35,25,0.55)';
  g.lineWidth = 2;
  for (let i = 1; i <= 3; i += 1) {
    const t = i / 4;
    g.beginPath();
    g.moveTo(sx - w * (0.62 - 0.62 * t), sy - h * (0.08 + 0.7 * t));
    g.lineTo(sx + w * (0.62 - 0.62 * t), sy - h * (0.08 + 0.7 * t));
    g.stroke();
  }
  // Door and glowing windows
  g.fillStyle = '#5a3d24';
  roundRect(g, sx - 11, sy + h * 0.08, 22, h * 0.37, 8);
  g.fill();
  g.fillStyle = '#e8c96a';
  g.beginPath(); g.arc(sx + 6, sy + h * 0.27, 2.6, 0, Math.PI * 2); g.fill();
  for (const wx of [sx - w * 0.32, sx + w * 0.32]) {
    g.fillStyle = night > 0.35 ? '#ffd873' : '#9fc6d8';
    g.fillRect(wx - 10, sy + h * 0.02, 20, 18);
    g.strokeStyle = '#6b4a2a';
    g.lineWidth = 2.4;
    g.strokeRect(wx - 10, sy + h * 0.02, 20, 18);
    g.beginPath();
    g.moveTo(wx, sy + h * 0.02); g.lineTo(wx, sy + h * 0.02 + 18);
    g.stroke();
    if (night > 0.35) {
      const glow = g.createRadialGradient(wx, sy + h * 0.02 + 9, 2, wx, sy + h * 0.02 + 9, 42);
      glow.addColorStop(0, 'rgba(255,205,100,0.4)');
      glow.addColorStop(1, 'rgba(255,205,100,0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(wx, sy + h * 0.02 + 9, 42, 0, Math.PI * 2); g.fill();
    }
  }
  // Chimney smoke
  g.fillStyle = '#8d887c';
  g.fillRect(sx + w * 0.24, sy - h * 0.72, 14, 26);
  g.fillStyle = 'rgba(240,240,240,0.5)';
  for (let i = 0; i < 3; i += 1) {
    const p = (time * 0.14 + i / 3 + (house.x % 7) / 7) % 1;
    g.beginPath();
    g.arc(sx + w * 0.24 + 7 + p * 22, sy - h * 0.72 - p * 44, 5 + p * 9, 0, Math.PI * 2);
    g.fill();
  }
}

function drawLandmark(g, place, sx, sy, state) {
  const { time, night } = state;
  if (place.kind === 'windmill') {
    shadow(g, sx + 10, sy + 8, 58, 15);
    g.fillStyle = '#e2d2ac';
    g.beginPath();
    g.moveTo(sx - 34, sy + 30); g.lineTo(sx - 20, sy - 96); g.lineTo(sx + 20, sy - 96); g.lineTo(sx + 34, sy + 30);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(107,74,42,0.6)'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#8c5a2b';
    g.beginPath(); g.moveTo(sx - 30, sy - 94); g.lineTo(sx, sy - 132); g.lineTo(sx + 30, sy - 94); g.closePath(); g.fill();
    g.fillStyle = '#5a3d24';
    roundRect(g, sx - 10, sy - 6, 20, 36, 8); g.fill();
    // Turning sails
    g.save();
    g.translate(sx, sy - 104);
    g.rotate(time * 0.55);
    for (let i = 0; i < 4; i += 1) {
      g.rotate(Math.PI / 2);
      g.strokeStyle = '#6b4a2a'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -92); g.stroke();
      g.fillStyle = 'rgba(246,238,214,0.92)';
      g.beginPath();
      g.moveTo(2, -30); g.lineTo(26, -38); g.lineTo(26, -88); g.lineTo(2, -88);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(107,74,42,0.5)'; g.lineWidth = 1.6; g.stroke();
    }
    g.fillStyle = '#4a3520';
    g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (place.kind === 'tower') {
    shadow(g, sx + 10, sy + 10, 52, 14);
    g.fillStyle = '#b8b0a0';
    g.beginPath();
    g.moveTo(sx - 30, sy + 34); g.lineTo(sx - 21, sy - 128); g.lineTo(sx + 21, sy - 128); g.lineTo(sx + 30, sy + 34);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,84,70,0.65)'; g.lineWidth = 2.4;
    for (let i = 0; i < 5; i += 1) {
      const y = sy + 8 - i * 30;
      g.beginPath(); g.moveTo(sx - 28 + i * 1.6, y); g.lineTo(sx + 28 - i * 1.6, y); g.stroke();
    }
    g.fillStyle = '#31597a';
    g.beginPath(); g.moveTo(sx - 34, sy - 126); g.lineTo(sx, sy - 172); g.lineTo(sx + 34, sy - 126); g.closePath(); g.fill();
    const lampY = sy - 112;
    g.fillStyle = night > 0.3 ? '#ffe08a' : '#cfe4ee';
    g.fillRect(sx - 11, lampY - 12, 22, 24);
    g.strokeStyle = '#4a3520'; g.lineWidth = 3; g.strokeRect(sx - 11, lampY - 12, 22, 24);
    if (night > 0.25) {
      const sweep = Math.sin(time * 0.7) * 0.9;
      const grad = g.createRadialGradient(sx, lampY, 4, sx, lampY, 240);
      grad.addColorStop(0, 'rgba(255,224,138,0.5)');
      grad.addColorStop(1, 'rgba(255,224,138,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(sx, lampY);
      g.arc(sx, lampY, 240, sweep - 0.32, sweep + 0.32);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#5a3d24';
    roundRect(g, sx - 10, sy - 2, 20, 36, 8); g.fill();
  } else if (place.kind === 'beacon') {
    const lit = state.beacons[place.id];
    shadow(g, sx + 8, sy + 10, 48, 13);
    g.fillStyle = '#9a9284';
    g.beginPath();
    g.moveTo(sx - 30, sy + 30); g.lineTo(sx - 17, sy - 74); g.lineTo(sx + 17, sy - 74); g.lineTo(sx + 30, sy + 30);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(80,74,62,0.7)'; g.lineWidth = 2.4; g.stroke();
    g.beginPath(); g.moveTo(sx - 24, sy - 6); g.lineTo(sx + 24, sy - 6); g.stroke();
    g.beginPath(); g.moveTo(sx - 20, sy - 40); g.lineTo(sx + 20, sy - 40); g.stroke();
    // Brazier bowl
    g.fillStyle = '#4a3520';
    g.beginPath();
    g.moveTo(sx - 30, sy - 78); g.lineTo(sx + 30, sy - 78); g.lineTo(sx + 16, sy - 58); g.lineTo(sx - 16, sy - 58);
    g.closePath(); g.fill();
    g.fillStyle = '#6b4a2a';
    g.fillRect(sx - 20, sy - 84, 40, 7);
    if (lit) {
      const flick = Math.sin(time * 11 + sx) * 4;
      const flame = g.createRadialGradient(sx, sy - 104, 4, sx, sy - 104, 78);
      flame.addColorStop(0, 'rgba(255,220,130,0.95)');
      flame.addColorStop(0.45, 'rgba(255,140,50,0.75)');
      flame.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = flame;
      g.beginPath(); g.arc(sx, sy - 104, 78, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff9a3c';
      g.beginPath();
      g.moveTo(sx - 17, sy - 82);
      g.quadraticCurveTo(sx - 12, sy - 118, sx + flick, sy - 142);
      g.quadraticCurveTo(sx + 14, sy - 116, sx + 17, sy - 82);
      g.closePath(); g.fill();
      g.fillStyle = '#ffe08a';
      g.beginPath();
      g.moveTo(sx - 8, sy - 82);
      g.quadraticCurveTo(sx - 4, sy - 104, sx + flick * 0.6, sy - 120);
      g.quadraticCurveTo(sx + 7, sy - 102, sx + 8, sy - 82);
      g.closePath(); g.fill();
    } else {
      g.fillStyle = 'rgba(70,64,58,0.9)';
      g.beginPath(); g.ellipse(sx, sy - 84, 19, 5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ff7a30';
      const pulse = 0.5 + Math.sin(time * 3 + sx) * 0.5;
      g.globalAlpha = 0.35 + pulse * 0.5;
      g.beginPath(); g.arc(sx, sy - 86, 3.4, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
  } else if (place.kind === 'ruins') {
    const cols = [[-120, 30, 92], [-58, 46, 128], [8, 34, 70], [74, 48, 116], [132, 26, 56]];
    for (const [dx, dy, h] of cols) {
      shadow(g, sx + dx + 6, sy + dy + 4, 24, 8);
      g.fillStyle = '#b8b0a0';
      g.fillRect(sx + dx - 13, sy + dy - h, 26, h);
      g.fillStyle = '#c9c2b2';
      g.fillRect(sx + dx - 17, sy + dy - h - 9, 34, 10);
      g.fillRect(sx + dx - 17, sy + dy - 8, 34, 9);
      g.strokeStyle = 'rgba(90,84,70,0.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(sx + dx - 5, sy + dy - h); g.lineTo(sx + dx - 5, sy + dy); g.stroke();
      g.beginPath(); g.moveTo(sx + dx + 6, sy + dy - h); g.lineTo(sx + dx + 6, sy + dy); g.stroke();
      g.strokeStyle = 'rgba(63,122,61,0.8)'; g.lineWidth = 3;
      g.beginPath();
      g.moveTo(sx + dx - 13, sy + dy - h * 0.3);
      g.quadraticCurveTo(sx + dx + 4, sy + dy - h * 0.55, sx + dx - 8, sy + dy - h * 0.8);
      g.stroke();
    }
    g.fillStyle = '#a39d8f';
    g.save();
    g.translate(sx - 20, sy + 78); g.rotate(0.16);
    g.fillRect(-52, -11, 104, 22);
    g.restore();
    g.save();
    g.translate(sx + 96, sy + 86); g.rotate(-0.3);
    g.fillRect(-34, -10, 68, 20);
    g.restore();
  } else if (place.kind === 'shrine') {
    shadow(g, sx, sy + 34, 92, 16);
    g.fillStyle = '#c9c2b2';
    g.beginPath(); g.ellipse(sx, sy + 26, 96, 22, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b8b0a0';
    g.beginPath(); g.ellipse(sx, sy + 18, 74, 17, 0, 0, Math.PI * 2); g.fill();
    for (const dx of [-62, 62]) {
      g.fillStyle = '#c9c2b2';
      g.fillRect(sx + dx - 10, sy - 74, 20, 92);
      g.fillRect(sx + dx - 15, sy - 84, 30, 11);
    }
    g.fillStyle = '#a89f8e';
    g.fillRect(sx - 80, sy - 96, 160, 14);
    // The First Ember itself, floating and glowing
    const bob = Math.sin(time * 2.2) * 5;
    const glow = g.createRadialGradient(sx, sy - 34 + bob, 3, sx, sy - 34 + bob, 66);
    glow.addColorStop(0, 'rgba(255,214,120,0.95)');
    glow.addColorStop(0.4, 'rgba(255,140,50,0.55)');
    glow.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(sx, sy - 34 + bob, 66, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffb347';
    g.save();
    g.translate(sx, sy - 34 + bob);
    g.rotate(Math.PI / 4);
    g.fillRect(-11, -11, 22, 22);
    g.fillStyle = '#ffe9b0';
    g.fillRect(-5, -5, 10, 10);
    g.restore();
  } else if (place.kind === 'volcano') {
    // Drawn big and early (see drawScene): cone, lava cap, smoke.
    g.fillStyle = '#5a463e';
    g.beginPath();
    g.moveTo(sx - 330, sy + 190); g.lineTo(sx - 70, sy - 190); g.lineTo(sx + 70, sy - 190); g.lineTo(sx + 330, sy + 190);
    g.closePath(); g.fill();
    g.fillStyle = '#6b544a';
    g.beginPath();
    g.moveTo(sx - 70, sy - 190); g.lineTo(sx + 70, sy - 190); g.lineTo(sx + 330, sy + 190); g.lineTo(sx + 40, sy + 190);
    g.closePath(); g.fill();
    g.fillStyle = '#3e302c';
    g.beginPath(); g.ellipse(sx, sy - 190, 72, 20, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff6a26';
    g.beginPath(); g.ellipse(sx, sy - 192, 52, 13, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffb347';
    g.beginPath(); g.ellipse(sx - 8, sy - 194, 28, 7, 0, 0, Math.PI * 2); g.fill();
    // Lava rivulets
    g.strokeStyle = '#ff7a30';
    g.lineWidth = 7; g.lineCap = 'round';
    for (const dx of [-46, 12, 54]) {
      g.beginPath();
      g.moveTo(sx + dx, sy - 182);
      g.quadraticCurveTo(sx + dx * 1.9, sy - 60, sx + dx * 2.6, sy + 90);
      g.stroke();
    }
    g.fillStyle = 'rgba(90,84,80,0.45)';
    for (let i = 0; i < 4; i += 1) {
      const p = (time * 0.07 + i / 4) % 1;
      g.beginPath();
      g.arc(sx + p * 90, sy - 214 - p * 120, 20 + p * 42, 0, Math.PI * 2);
      g.fill();
    }
  } else if (place.kind === 'bridge') {
    // Planks across the river, rails either side.
    g.save();
    g.translate(sx, sy);
    g.rotate(0.06);
    shadow(g, 0, 26, 120, 16);
    g.fillStyle = '#8c6a42';
    g.fillRect(-118, -30, 236, 60);
    g.strokeStyle = 'rgba(74,53,32,0.7)'; g.lineWidth = 2.4;
    for (let x = -112; x <= 112; x += 16) {
      g.beginPath(); g.moveTo(x, -30); g.lineTo(x, 30); g.stroke();
    }
    g.fillStyle = '#6b4a2a';
    g.fillRect(-118, -38, 236, 9);
    g.fillRect(-118, 29, 236, 9);
    for (let x = -112; x <= 112; x += 32) {
      g.fillRect(x - 3, -46, 7, 18);
      g.fillRect(x - 3, 28, 7, 18);
    }
    g.restore();
  } else if (place.kind === 'oasis') {
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      const px = sx + Math.cos(a) * 205;
      const py = sy + Math.sin(a) * 150;
      shadow(g, px + 8, py + 4, 30, 9);
      g.strokeStyle = '#8a6a44'; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath();
      g.moveTo(px, py);
      g.quadraticCurveTo(px + Math.cos(a) * 16, py - 62, px + Math.cos(a) * 34, py - 104);
      g.stroke();
      const tx = px + Math.cos(a) * 34;
      const ty = py - 104;
      g.strokeStyle = '#3f8c4a'; g.lineWidth = 5;
      for (let f = 0; f < 7; f += 1) {
        const fa = (f / 7) * Math.PI * 2;
        g.beginPath();
        g.moveTo(tx, ty);
        g.quadraticCurveTo(tx + Math.cos(fa) * 34, ty + Math.sin(fa) * 16 - 14, tx + Math.cos(fa) * 52, ty + Math.sin(fa) * 26 + 8);
        g.stroke();
      }
      g.fillStyle = '#c07a2a';
      g.beginPath(); g.arc(tx - 5, ty + 7, 5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(tx + 6, ty + 8, 5, 0, Math.PI * 2); g.fill();
    }
  } else if (place.kind === 'village') {
    // Market square: well, stalls, lamp posts, bunting.
    shadow(g, sx, sy + 26, 40, 11);
    g.fillStyle = '#9a9284';
    g.beginPath(); g.ellipse(sx, sy + 12, 36, 15, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2e7fb8';
    g.beginPath(); g.ellipse(sx, sy + 9, 27, 10, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6b4a2a'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(sx - 30, sy + 10); g.lineTo(sx - 30, sy - 52); g.stroke();
    g.beginPath(); g.moveTo(sx + 30, sy + 10); g.lineTo(sx + 30, sy - 52); g.stroke();
    g.fillStyle = '#a8502f';
    g.beginPath(); g.moveTo(sx - 46, sy - 50); g.lineTo(sx, sy - 82); g.lineTo(sx + 46, sy - 50); g.closePath(); g.fill();
    const stalls = [[-170, 60, '#b03a3a'], [150, 70, '#31597a'], [-60, 130, '#4a7a3d']];
    for (const [dx, dy, colour] of stalls) {
      shadow(g, sx + dx, sy + dy + 26, 52, 12);
      g.fillStyle = '#a87f52';
      g.fillRect(sx + dx - 46, sy + dy, 92, 26);
      g.fillStyle = colour;
      for (let i = 0; i < 6; i += 1) {
        g.fillStyle = i % 2 ? '#f3e5c3' : colour;
        g.beginPath();
        g.moveTo(sx + dx - 54 + i * 18, sy + dy - 2);
        g.lineTo(sx + dx - 45 + i * 18, sy + dy - 34);
        g.lineTo(sx + dx - 36 + i * 18, sy + dy - 2);
        g.closePath(); g.fill();
      }
      const goods = ['#e0443e', '#f2a541', '#7ab648', '#8c5aa8'];
      for (let i = 0; i < 8; i += 1) {
        g.fillStyle = goods[i % 4];
        g.beginPath();
        g.arc(sx + dx - 36 + i * 10, sy + dy + 8 + (i % 2) * 7, 5.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (const [dx, dy] of [[-110, -60], [120, -50], [-140, 130], [170, 140]]) {
      g.strokeStyle = '#3a3a3a'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx + dx, sy + dy); g.lineTo(sx + dx, sy + dy - 58); g.stroke();
      g.fillStyle = night > 0.3 ? '#ffd873' : '#d8e4ea';
      g.fillRect(sx + dx - 7, sy + dy - 74, 14, 17);
      g.strokeStyle = '#3a3a3a'; g.lineWidth = 2.4;
      g.strokeRect(sx + dx - 7, sy + dy - 74, 14, 17);
      if (night > 0.3) {
        const glow = g.createRadialGradient(sx + dx, sy + dy - 66, 3, sx + dx, sy + dy - 66, 58);
        glow.addColorStop(0, 'rgba(255,205,100,0.45)');
        glow.addColorStop(1, 'rgba(255,205,100,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(sx + dx, sy + dy - 66, 58, 0, Math.PI * 2); g.fill();
      }
    }
  }
}

// A person, seen three-quarter from above: cloak, head, swinging arms.
export function drawPerson(g, sx, sy, opts) {
  const { cloak, hair, facing, bob, scale = 1, sword = 0, hurt = 0 } = opts;
  const s = scale;
  shadow(g, sx, sy + 4 * s, 15 * s, 6 * s);
  const lift = Math.abs(bob) * 3 * s;
  // Legs
  g.strokeStyle = '#4a3a30';
  g.lineWidth = 6.4 * s;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(sx - 5 * s, sy - 12 * s - lift); g.lineTo(sx - 6 * s + bob * 7 * s, sy); g.stroke();
  g.beginPath(); g.moveTo(sx + 5 * s, sy - 12 * s - lift); g.lineTo(sx + 6 * s - bob * 7 * s, sy); g.stroke();
  // Cloak body
  g.fillStyle = hurt > 0 ? '#e8e0d8' : cloak;
  g.beginPath();
  g.moveTo(sx - 13 * s, sy - 6 * s - lift);
  g.quadraticCurveTo(sx - 15 * s, sy - 34 * s - lift, sx, sy - 38 * s - lift);
  g.quadraticCurveTo(sx + 15 * s, sy - 34 * s - lift, sx + 13 * s, sy - 6 * s - lift);
  g.quadraticCurveTo(sx, sy - 1 * s - lift, sx - 13 * s, sy - 6 * s - lift);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath();
  g.moveTo(sx, sy - 38 * s - lift);
  g.quadraticCurveTo(sx + 15 * s, sy - 34 * s - lift, sx + 13 * s, sy - 6 * s - lift);
  g.quadraticCurveTo(sx + 6 * s, sy - 3 * s - lift, sx, sy - 5 * s - lift);
  g.closePath(); g.fill();
  // Belt and satchel
  g.fillStyle = '#5a3d24';
  g.fillRect(sx - 11 * s, sy - 17 * s - lift, 22 * s, 4.4 * s);
  g.fillStyle = '#e8c96a';
  g.fillRect(sx - 3 * s, sy - 17 * s - lift, 6 * s, 4.4 * s);
  // Arms
  g.strokeStyle = hurt > 0 ? '#e8e0d8' : cloak;
  g.lineWidth = 6.8 * s;
  g.beginPath();
  g.moveTo(sx - 11 * s, sy - 30 * s - lift);
  g.lineTo(sx - 16 * s - bob * 5 * s, sy - 14 * s - lift);
  g.stroke();
  const swordArm = sword > 0 ? -1 : 1;
  g.beginPath();
  g.moveTo(sx + 11 * s, sy - 30 * s - lift);
  g.lineTo(sx + (16 + (sword > 0 ? 8 : 0)) * s + bob * 5 * s * swordArm, sy - (14 + (sword > 0 ? 16 : 0)) * s - lift);
  g.stroke();
  // Sword, mid-swing arc
  if (sword > 0) {
    const a = -2.2 + (1 - sword) * 2.6;
    const hx = sx + 24 * s;
    const hy = sy - 30 * s - lift;
    g.strokeStyle = 'rgba(220,235,250,0.4)';
    g.lineWidth = 9 * s;
    g.beginPath(); g.arc(sx, sy - 24 * s - lift, 40 * s, a - 0.7, a + 0.25); g.stroke();
    g.strokeStyle = '#dfe8ee';
    g.lineWidth = 4.4 * s;
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + Math.cos(a) * 34 * s, hy + Math.sin(a) * 34 * s);
    g.stroke();
    g.strokeStyle = '#8a6a3b';
    g.lineWidth = 3.4 * s;
    g.beginPath();
    g.moveTo(hx - Math.cos(a) * 6 * s, hy - Math.sin(a) * 6 * s);
    g.lineTo(hx + Math.cos(a) * 4 * s, hy + Math.sin(a) * 4 * s);
    g.stroke();
  }
  // Head and hair
  g.fillStyle = '#eec39a';
  g.beginPath(); g.arc(sx, sy - 45 * s - lift, 10.4 * s, 0, Math.PI * 2); g.fill();
  g.fillStyle = hair;
  g.beginPath();
  g.arc(sx, sy - 48 * s - lift, 10.6 * s, Math.PI * 0.95, Math.PI * 2.05);
  g.quadraticCurveTo(sx, sy - 40 * s - lift, sx - 10.6 * s, sy - 47 * s - lift);
  g.fill();
  if (facing > 0.2 || facing < -0.2) {
    g.fillStyle = '#33302c';
    g.beginPath(); g.arc(sx + facing * 4.6 * s - 3.4 * s, sy - 44 * s - lift, 1.5 * s, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(sx + facing * 4.6 * s + 3.4 * s, sy - 44 * s - lift, 1.5 * s, 0, Math.PI * 2); g.fill();
  }
}

function drawHorse(g, sx, sy, facing, gallop, rider) {
  const f = facing >= 0 ? 1 : -1;
  const bounce = Math.abs(Math.sin(gallop)) * (rider ? 5 : 1.5);
  shadow(g, sx, sy + 6, 44, 12);
  g.save();
  g.translate(sx, sy - bounce);
  g.scale(f, 1);
  // Legs
  g.strokeStyle = '#6e4a30';
  g.lineWidth = 7;
  g.lineCap = 'round';
  const legSwing = rider ? Math.sin(gallop) * 16 : 0;
  for (const [lx, phase] of [[-26, 0], [-18, Math.PI], [24, Math.PI], [32, 0]]) {
    g.beginPath();
    g.moveTo(lx, -18);
    g.lineTo(lx + Math.sin(gallop + phase) * (rider ? 13 : 0) + legSwing * 0.2, 2);
    g.stroke();
  }
  // Tail
  g.strokeStyle = '#3a2a1c';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(-42, -38);
  g.quadraticCurveTo(-58, -22 + Math.sin(gallop * 1.3) * 5, -52, 2);
  g.stroke();
  // Body
  g.fillStyle = '#8a5c38';
  g.beginPath();
  g.ellipse(0, -32, 46, 21, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#9c6c42';
  g.beginPath();
  g.ellipse(-4, -38, 38, 15, 0, 0, Math.PI * 2);
  g.fill();
  // Neck and head
  g.strokeStyle = '#8a5c38';
  g.lineWidth = 19;
  g.beginPath(); g.moveTo(34, -40); g.lineTo(56, -62); g.stroke();
  g.fillStyle = '#8a5c38';
  g.save();
  g.translate(62, -64);
  g.rotate(0.5);
  g.beginPath(); g.ellipse(8, 0, 19, 9.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#6e4a30';
  g.beginPath(); g.ellipse(22, 2, 8, 6.4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2e2118';
  g.beginPath(); g.arc(2, -4, 2.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8a5c38';
  g.beginPath(); g.moveTo(-6, -8); g.lineTo(-3, -19); g.lineTo(3, -8); g.closePath(); g.fill();
  g.restore();
  // Mane
  g.strokeStyle = '#3a2a1c';
  g.lineWidth = 8;
  g.beginPath(); g.moveTo(52, -74); g.quadraticCurveTo(38, -56, 30, -38); g.stroke();
  // Saddle and blanket
  g.fillStyle = '#b03a3a';
  roundRect(g, -20, -52, 40, 20, 5); g.fill();
  g.fillStyle = '#e8c96a';
  g.fillRect(-20, -36, 40, 4);
  g.fillStyle = '#5a3d24';
  g.beginPath(); g.ellipse(0, -52, 17, 8, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  if (rider) {
    drawPerson(g, sx, sy - 46 - bounce, {
      cloak: '#2e6b6b', hair: '#a8502f', facing: f, bob: Math.sin(gallop) * 0.3, scale: 1,
      sword: rider.sword, hurt: rider.hurt,
    });
  }
}

function drawBeast(g, beast, sx, sy, time) {
  const { kind } = beast;
  const wob = Math.sin(time * 6 + beast.seed * 9);
  const flash = beast.hurt > 0;
  shadow(g, sx, sy + 4, kind === 'wolf' ? 30 : 20, 8);
  if (kind === 'slime') {
    const squash = 1 + wob * 0.1;
    g.fillStyle = flash ? '#eef6e8' : 'rgba(96,186,92,0.92)';
    g.beginPath();
    g.ellipse(sx, sy - 16 * squash, 24, 19 * squash, 0, Math.PI, 0);
    g.quadraticCurveTo(sx + 24, sy, sx, sy);
    g.quadraticCurveTo(sx - 24, sy, sx - 24, sy - 16 * squash);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath(); g.ellipse(sx - 8, sy - 28 * squash, 7, 4.4, -0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1e4020';
    g.beginPath(); g.arc(sx - 7, sy - 17, 2.8, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(sx + 7, sy - 17, 2.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1e4020'; g.lineWidth = 2;
    g.beginPath(); g.arc(sx, sy - 10, 5, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    g.fillStyle = '#3f7a3d';
    g.beginPath(); g.ellipse(sx + 4, sy - 36 * squash, 6, 3.4, 0.6, 0, Math.PI * 2); g.fill();
  } else if (kind === 'wolf') {
    const f = beast.facing >= 0 ? 1 : -1;
    g.save();
    g.translate(sx, sy);
    g.scale(f, 1);
    g.strokeStyle = flash ? '#e8e8e8' : '#5c5c66';
    g.lineWidth = 6; g.lineCap = 'round';
    for (const [lx, ph] of [[-20, 0], [-13, Math.PI], [17, Math.PI], [24, 0]]) {
      g.beginPath(); g.moveTo(lx, -16); g.lineTo(lx + Math.sin(beast.gait + ph) * 8, 1); g.stroke();
    }
    g.strokeStyle = flash ? '#ddd' : '#4a4a54';
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(-30, -30); g.quadraticCurveTo(-46, -24 + wob * 3, -44, -10); g.stroke();
    g.fillStyle = flash ? '#f0f0f0' : '#6b6b76';
    g.beginPath(); g.ellipse(0, -28, 34, 16, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = flash ? '#e2e2e2' : '#7d7d88';
    g.beginPath(); g.ellipse(-2, -33, 27, 11, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = flash ? '#f0f0f0' : '#6b6b76';
    g.beginPath(); g.ellipse(36, -38, 15, 10.5, 0.25, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(28, -46); g.lineTo(31, -58); g.lineTo(38, -47); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(38, -47); g.lineTo(43, -57); g.lineTo(47, -45); g.closePath(); g.fill();
    g.fillStyle = '#2e2e34';
    g.beginPath(); g.arc(48, -34, 3.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8b23a';
    g.beginPath(); g.arc(38, -41, 2.6, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (kind === 'skeleton') {
    const bone = flash ? '#ffffff' : '#e6e0d0';
    g.strokeStyle = bone; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx - 5, sy - 14); g.lineTo(sx - 7 + wob * 4, sy); g.stroke();
    g.beginPath(); g.moveTo(sx + 5, sy - 14); g.lineTo(sx + 7 - wob * 4, sy); g.stroke();
    g.beginPath(); g.moveTo(sx, sy - 40); g.lineTo(sx, sy - 14); g.stroke();
    for (let i = 0; i < 3; i += 1) {
      g.beginPath();
      g.arc(sx, sy - 36 + i * 7, 10 - i, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
    }
    g.beginPath(); g.moveTo(sx - 8, sy - 36); g.lineTo(sx - 17, sy - 20 + wob * 3); g.stroke();
    g.beginPath(); g.moveTo(sx + 8, sy - 36); g.lineTo(sx + 18, sy - 46); g.stroke();
    g.strokeStyle = '#b9c4cc'; g.lineWidth = 3.6;
    g.beginPath(); g.moveTo(sx + 18, sy - 46); g.lineTo(sx + 34, sy - 66); g.stroke();
    g.fillStyle = bone;
    g.beginPath(); g.arc(sx, sy - 50, 10.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#26221c';
    g.beginPath(); g.arc(sx - 4, sy - 50, 2.9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(sx + 4, sy - 50, 2.9, 0, Math.PI * 2); g.fill();
    g.fillRect(sx - 4.5, sy - 43, 9, 3.4);
    g.fillStyle = '#ff5a3c';
    g.beginPath(); g.arc(sx - 4, sy - 50, 1.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(sx + 4, sy - 50, 1.2, 0, Math.PI * 2); g.fill();
  } else if (kind === 'emberImp') {
    const hover = Math.sin(time * 5 + beast.seed * 7) * 6;
    const cy = sy - 30 + hover;
    const glow = g.createRadialGradient(sx, cy, 3, sx, cy, 44);
    glow.addColorStop(0, 'rgba(255,170,80,0.8)');
    glow.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(sx, cy, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = flash ? '#fff2e0' : '#c94f2e';
    g.beginPath(); g.ellipse(sx, cy, 15, 17, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = flash ? '#fff' : '#e07a3c';
    g.beginPath(); g.ellipse(sx, cy + 6, 9, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8c3520';
    for (const dir of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx + dir * 8, cy - 14);
      g.quadraticCurveTo(sx + dir * 20, cy - 30, sx + dir * 13, cy - 34);
      g.quadraticCurveTo(sx + dir * 13, cy - 22, sx + dir * 14, cy - 12);
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(90,40,40,0.75)';
      g.beginPath();
      g.moveTo(sx + dir * 12, cy - 6);
      g.quadraticCurveTo(sx + dir * 34, cy - 22 + wob * 6, sx + dir * 30, cy + 4);
      g.quadraticCurveTo(sx + dir * 20, cy, sx + dir * 12, cy + 4);
      g.closePath(); g.fill();
      g.fillStyle = '#8c3520';
    }
    g.fillStyle = '#ffe08a';
    g.beginPath(); g.arc(sx - 5.5, cy - 5, 3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(sx + 5.5, cy - 5, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#5a2010'; g.lineWidth = 2.2;
    g.beginPath(); g.arc(sx, cy + 3, 6, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  }
  if (beast.hp < beast.maxHp) {
    g.fillStyle = 'rgba(30,25,20,0.65)';
    roundRect(g, sx - 22, sy - 78, 44, 7, 3.5); g.fill();
    g.fillStyle = '#e0443e';
    roundRect(g, sx - 20.5, sy - 76.5, 41 * Math.max(0, beast.hp / beast.maxHp), 4, 2); g.fill();
  }
}

function drawPickup(g, pickup, sx, sy, time) {
  const bob = Math.sin(time * 3 + pickup.x * 0.01) * 4;
  shadow(g, sx, sy + 8, 12, 4.5);
  if (pickup.kind === 'coin') {
    const squish = Math.abs(Math.cos(time * 4 + pickup.x));
    g.fillStyle = '#f2c53d';
    g.beginPath(); g.ellipse(sx, sy - 12 + bob, 4 + squish * 6, 10, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c9941e'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#ffe08a';
    g.beginPath(); g.ellipse(sx, sy - 12 + bob, 2 + squish * 3, 5.6, 0, 0, Math.PI * 2); g.fill();
  } else if (pickup.kind === 'shard') {
    const glow = g.createRadialGradient(sx, sy - 20 + bob, 2, sx, sy - 20 + bob, 40);
    glow.addColorStop(0, 'rgba(255,205,110,0.9)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(sx, sy - 20 + bob, 40, 0, Math.PI * 2); g.fill();
    g.save();
    g.translate(sx, sy - 20 + bob);
    g.rotate(Math.sin(time * 2 + pickup.x) * 0.25);
    g.fillStyle = '#ff9a3c';
    g.beginPath();
    g.moveTo(0, -17); g.lineTo(10, 0); g.lineTo(0, 17); g.lineTo(-10, 0);
    g.closePath(); g.fill();
    g.fillStyle = '#ffe9b0';
    g.beginPath();
    g.moveTo(0, -17); g.lineTo(10, 0); g.lineTo(0, 4); g.lineTo(-10, 0);
    g.closePath(); g.fill();
    g.restore();
  } else if (pickup.kind === 'heart') {
    heart(g, sx, sy - 14 + bob, 1.5, true);
  } else if (pickup.kind === 'herb') {
    g.strokeStyle = '#3f7a3d'; g.lineWidth = 2.6; g.lineCap = 'round';
    for (let i = -2; i <= 2; i += 1) {
      g.beginPath();
      g.moveTo(sx, sy + 4);
      g.quadraticCurveTo(sx + i * 6, sy - 10, sx + i * 9, sy - 18 + Math.abs(i) * 3);
      g.stroke();
    }
    g.fillStyle = '#e0443e';
    for (const [dx, dy] of [[-9, -16], [0, -21], [9, -16]]) {
      g.beginPath(); g.arc(sx + dx, sy + dy + bob * 0.4, 4.4, 0, Math.PI * 2); g.fill();
    }
  }
}

// ---- the scene -------------------------------------------------------------
export function drawScene(g, viewW, viewH, state) {
  const cam = state.camera;
  const { time } = state;
  drawTerrain(g, cam, viewW, viewH, time);

  // Quest route: golden dotted line along the roads to the objective.
  if (state.route && state.route.length > 1 && state.screen === 'play') {
    g.save();
    g.strokeStyle = 'rgba(255,205,90,0.9)';
    g.lineWidth = 4.4;
    g.lineCap = 'round';
    g.setLineDash([2, 15]);
    g.lineDashOffset = -time * 46;
    g.beginPath();
    state.route.forEach(([x, y], i) => (i === 0 ? g.moveTo(x - cam.x, y - cam.y) : g.lineTo(x - cam.x, y - cam.y)));
    g.stroke();
    g.restore();
  }

  // Drifting cloud shadows.
  g.fillStyle = 'rgba(30,50,40,0.13)';
  for (let i = 0; i < 6; i += 1) {
    const cx = ((i * 1730 + time * 26) % (WORLD.width + 900)) - 450 - cam.x;
    const cy = ((i * 991) % WORLD.height) - cam.y;
    if (cx < -420 || cx > viewW + 420 || cy < -200 || cy > viewH + 200) continue;
    g.beginPath(); g.ellipse(cx, cy, 300, 95, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 170, cy + 34, 200, 70, 0.2, 0, Math.PI * 2); g.fill();
  }

  const inView = (x, y, pad = 260) => x > cam.x - pad && x < cam.x + viewW + pad && y > cam.y - pad && y < cam.y + viewH + pad;
  const drawables = [];

  // Peaks and volcano sit behind everything standing near them.
  for (const peak of PEAKS) {
    if (!inView(peak.x, peak.y, 520)) continue;
    drawables.push({
      y: peak.y - 400,
      draw: () => {
        const sx = peak.x - cam.x;
        const sy = peak.y - cam.y;
        g.fillStyle = '#7e8a99';
        g.beginPath();
        g.moveTo(sx - peak.w / 2, sy + 190);
        g.lineTo(sx, sy + 190 - peak.h);
        g.lineTo(sx + peak.w / 2, sy + 190);
        g.closePath(); g.fill();
        g.fillStyle = '#93a2b2';
        g.beginPath();
        g.moveTo(sx, sy + 190 - peak.h);
        g.lineTo(sx + peak.w / 2, sy + 190);
        g.lineTo(sx + peak.w * 0.08, sy + 190);
        g.closePath(); g.fill();
        g.fillStyle = '#f4f8fb';
        g.beginPath();
        const capY = sy + 190 - peak.h;
        g.moveTo(sx - peak.w * 0.17, capY + peak.h * 0.34);
        g.lineTo(sx, capY);
        g.lineTo(sx + peak.w * 0.17, capY + peak.h * 0.34);
        g.lineTo(sx + peak.w * 0.07, capY + peak.h * 0.26);
        g.lineTo(sx, capY + peak.h * 0.38);
        g.lineTo(sx - peak.w * 0.08, capY + peak.h * 0.27);
        g.closePath(); g.fill();
      },
    });
  }
  for (const place of LANDMARKS) {
    if (place.kind === 'volcano' && inView(place.x, place.y, 700)) {
      drawables.push({ y: place.y - 500, draw: () => drawLandmark(g, place, place.x - cam.x, place.y - cam.y, state) });
    }
  }
  for (const d of DECOR) {
    if (inView(d.x, d.y, 140)) {
      drawables.push({ y: d.y, draw: () => drawTree(g, d, d.x - cam.x, d.y - cam.y) });
    }
  }
  for (const house of HOUSES) {
    if (inView(house.x, house.y, 260)) {
      drawables.push({ y: house.y + 40, draw: () => drawHouse(g, house, house.x - cam.x, house.y - cam.y, state.night, time) });
    }
  }
  for (const place of LANDMARKS) {
    if (['village', 'windmill', 'tower', 'beacon', 'ruins', 'shrine', 'bridge', 'oasis'].includes(place.kind) && inView(place.x, place.y, 420)) {
      drawables.push({ y: place.y + 46, draw: () => drawLandmark(g, place, place.x - cam.x, place.y - cam.y, state) });
    }
  }
  // Stable fence and hay.
  if (inView(2450, 2620, 320)) {
    drawables.push({
      y: 2690,
      draw: () => {
        const sx = 2450 - cam.x;
        const sy = 2620 - cam.y;
        g.strokeStyle = '#8a6a44'; g.lineWidth = 5; g.lineCap = 'round';
        for (const [x1, y1, x2, y2] of [[-130, 20, 130, 20], [-130, 20, -130, 84], [130, 20, 130, 84], [-130, 84, -34, 84], [34, 84, 130, 84]]) {
          g.beginPath(); g.moveTo(sx + x1, sy + y1); g.lineTo(sx + x2, sy + y2); g.stroke();
          g.beginPath(); g.moveTo(sx + x1, sy + y1 + 16); g.lineTo(sx + x2, sy + y2 + 16); g.stroke();
        }
        g.fillStyle = '#e0bd7d';
        g.beginPath(); g.ellipse(sx - 86, sy + 58, 30, 17, 0, Math.PI, 0); g.fill();
        g.strokeStyle = 'rgba(180,140,80,0.7)'; g.lineWidth = 2;
        g.beginPath(); g.arc(sx - 86, sy + 58, 20, Math.PI, 0); g.stroke();
      },
    });
  }
  for (const pickup of state.pickups) {
    if (!pickup.taken && inView(pickup.x, pickup.y, 90)) {
      drawables.push({ y: pickup.y, draw: () => drawPickup(g, pickup, pickup.x - cam.x, pickup.y - cam.y, time) });
    }
  }
  for (const person of state.people) {
    if (!inView(person.x, person.y, 120)) continue;
    drawables.push({
      y: person.y,
      draw: () => {
        drawPerson(g, person.x - cam.x, person.y - cam.y, {
          cloak: person.cloak, hair: person.hair, facing: person.facing, bob: person.bob,
        });
        const sx = person.x - cam.x;
        const sy = person.y - cam.y;
        g.font = '600 13px Georgia, serif';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(24,32,24,0.55)';
        const w = g.measureText(person.name).width + 14;
        roundRect(g, sx - w / 2, sy - 82, w, 19, 9); g.fill();
        g.fillStyle = '#f6ecd2';
        g.fillText(person.name, sx, sy - 68);
        if (person.isQuestTarget) {
          const bounce = Math.sin(time * 4.4) * 5;
          g.fillStyle = '#f2c53d';
          g.strokeStyle = '#8a6a1e'; g.lineWidth = 2;
          g.beginPath(); g.arc(sx, sy - 104 + bounce, 13, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#5a4410';
          g.font = 'bold 17px Georgia, serif';
          g.fillText('!', sx, sy - 98 + bounce);
        }
      },
    });
  }
  for (const beast of state.beasts) {
    if (beast.hp > 0 && inView(beast.x, beast.y, 140)) {
      drawables.push({ y: beast.y, draw: () => drawBeast(g, beast, beast.x - cam.x, beast.y - cam.y, time) });
    }
  }
  const player = state.player;
  if (!player.mounted) {
    drawables.push({
      y: state.horse.y,
      draw: () => {
        drawHorse(g, state.horse.x - cam.x, state.horse.y - cam.y, state.horse.facing, state.horse.gait, null);
        if (state.nearHorse) {
          g.font = '600 14px Georgia, serif';
          g.textAlign = 'center';
          g.fillStyle = 'rgba(24,32,24,0.7)';
          roundRect(g, state.horse.x - cam.x - 92, state.horse.y - cam.y - 118, 184, 24, 10); g.fill();
          g.fillStyle = '#f6ecd2';
          g.fillText('F — ride Clover', state.horse.x - cam.x, state.horse.y - cam.y - 101);
        }
      },
    });
  }
  drawables.push({
    y: player.y + 2,
    draw: () => {
      if (player.mounted) {
        drawHorse(g, player.x - cam.x, player.y - cam.y, player.facing, player.gait, player);
      } else if (player.hurt <= 0 || Math.floor(time * 14) % 2 === 0) {
        drawPerson(g, player.x - cam.x, player.y - cam.y, {
          cloak: '#2e6b6b', hair: '#a8502f', facing: player.facing, bob: player.bob,
          sword: player.sword, hurt: player.hurt > 0.18 ? 1 : 0,
        });
        // The hero's ember lantern
        const lx = player.x - cam.x - 19;
        const ly = player.y - cam.y - 16 + Math.sin(time * 3.2) * 2;
        const glow = g.createRadialGradient(lx, ly, 2, lx, ly, state.night > 0.4 ? 92 : 34);
        glow.addColorStop(0, 'rgba(255,205,110,0.75)');
        glow.addColorStop(1, 'rgba(255,160,60,0)');
        g.fillStyle = glow;
        g.beginPath(); g.arc(lx, ly, state.night > 0.4 ? 92 : 34, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#4a3520';
        g.fillRect(lx - 5, ly - 8, 10, 14);
        g.fillStyle = '#ffd873';
        g.fillRect(lx - 3, ly - 5, 6, 8);
      }
    },
  });

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  // Quest marker beacon of light over the objective.
  if (state.marker && state.screen === 'play') {
    const mx = state.marker[0] - cam.x;
    const my = state.marker[1] - cam.y;
    if (mx > -80 && mx < viewW + 80 && my > -160 && my < viewH + 80) {
      const pulse = 0.6 + Math.sin(time * 3.4) * 0.25;
      const beam = g.createLinearGradient(0, my - 190, 0, my);
      beam.addColorStop(0, 'rgba(255,215,110,0)');
      beam.addColorStop(1, `rgba(255,205,90,${0.4 * pulse})`);
      g.fillStyle = beam;
      g.fillRect(mx - 13, my - 190, 26, 190);
      g.save();
      g.translate(mx, my - 96 + Math.sin(time * 3.4) * 7);
      g.rotate(Math.PI / 4);
      g.fillStyle = '#f2c53d';
      g.strokeStyle = '#8a6a1e'; g.lineWidth = 2.4;
      g.fillRect(-11, -11, 22, 22);
      g.strokeRect(-11, -11, 22, 22);
      g.fillStyle = '#fff3cf';
      g.fillRect(-4.5, -4.5, 9, 9);
      g.restore();
    } else {
      // Edge arrow pointing the way.
      const cx = viewW / 2;
      const cy = viewH / 2;
      const angle = Math.atan2(my - cy, mx - cx);
      const ex = cx + Math.cos(angle) * (viewW / 2 - 64);
      const ey = cy + Math.sin(angle) * (viewH / 2 - 64);
      g.save();
      g.translate(ex, ey);
      g.rotate(angle);
      g.fillStyle = 'rgba(242,197,61,0.92)';
      g.strokeStyle = '#8a6a1e'; g.lineWidth = 2;
      g.beginPath();
      g.moveTo(20, 0); g.lineTo(-12, -13); g.lineTo(-5, 0); g.lineTo(-12, 13);
      g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
  }

  // Particles and floating text.
  for (const p of state.particles) {
    g.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    g.fillStyle = p.colour;
    g.beginPath();
    g.arc(p.x - cam.x, p.y - cam.y, p.size, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  g.textAlign = 'center';
  for (const f of state.floaters) {
    g.globalAlpha = Math.max(0, Math.min(1, f.life));
    g.font = `bold ${f.size || 17}px Georgia, serif`;
    g.strokeStyle = 'rgba(30,24,16,0.85)';
    g.lineWidth = 3.4;
    const fy = f.y - cam.y - (1.4 - f.life) * 42;
    g.strokeText(f.text, f.x - cam.x, fy);
    g.fillStyle = f.colour || '#ffe9b0';
    g.fillText(f.text, f.x - cam.x, fy);
  }
  g.globalAlpha = 1;

  drawDaylight(g, viewW, viewH, state);
  if (state.weather === 'rain') drawRain(g, viewW, viewH, time);
}

function drawDaylight(g, viewW, viewH, state) {
  const { night, dusk } = state;
  if (dusk > 0.02) {
    g.fillStyle = `rgba(255,130,60,${dusk * 0.16})`;
    g.fillRect(0, 0, viewW, viewH);
  }
  if (night > 0.02) {
    g.fillStyle = `rgba(16,24,58,${night * 0.46})`;
    g.fillRect(0, 0, viewW, viewH);
    g.fillStyle = `rgba(255,255,255,${night * 0.8})`;
    for (let i = 0; i < 90; i += 1) {
      const sx = cellHash(i, 31) * viewW;
      const sy = cellHash(i, 47) * viewH * 0.6;
      const tw = 0.6 + Math.abs(Math.sin(state.time * 1.4 + i)) * 1.3;
      g.fillRect(sx, sy, tw, tw);
    }
    // Moon
    const mx = viewW - 150;
    const my = 86;
    g.fillStyle = `rgba(240,244,230,${night})`;
    g.beginPath(); g.arc(mx, my, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = `rgba(16,24,58,${night * 0.92})`;
    g.beginPath(); g.arc(mx - 9, my - 5, 18, 0, Math.PI * 2); g.fill();
  }
  // Vignette
  const vig = g.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,16,12,0.34)');
  g.fillStyle = vig;
  g.fillRect(0, 0, viewW, viewH);
}

function drawRain(g, viewW, viewH, time) {
  g.strokeStyle = 'rgba(180,210,235,0.5)';
  g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 0; i < 130; i += 1) {
    const x = (cellHash(i, 61) * (viewW + 200) + time * 260) % (viewW + 200) - 100;
    const y = (cellHash(i, 67) * viewH + time * 720) % viewH;
    g.moveTo(x, y);
    g.lineTo(x - 5, y + 17);
  }
  g.stroke();
  g.fillStyle = 'rgba(90,110,130,0.14)';
  g.fillRect(0, 0, viewW, viewH);
}

// ---- HUD --------------------------------------------------------------------
function drawMinimap(g, x, y, w, h, state, labels) {
  const map = buildMapCanvas();
  g.save();
  roundRect(g, x - 5, y - 5, w + 10, h + 10, 12);
  g.fillStyle = '#5a4028';
  g.fill();
  roundRect(g, x, y, w, h, 8);
  g.clip();
  g.drawImage(map, x, y, w, h);
  const px = (wx) => x + (wx / WORLD.width) * w;
  const py = (wy) => y + (wy / WORLD.height) * h;
  if (state.route && state.route.length > 1) {
    g.strokeStyle = 'rgba(255,215,110,0.95)';
    g.lineWidth = labels ? 3 : 2.2;
    g.setLineDash([5, 5]);
    g.beginPath();
    state.route.forEach(([wx, wy], i) => (i === 0 ? g.moveTo(px(wx), py(wy)) : g.lineTo(px(wx), py(wy))));
    g.stroke();
    g.setLineDash([]);
  }
  for (const place of LANDMARKS) {
    if (['elder', 'inn', 'stable', 'forest', 'lake', 'peaks'].includes(place.id)) continue;
    const lit = place.kind === 'beacon' && state.beacons[place.id];
    g.fillStyle = place.kind === 'beacon' ? (lit ? '#ffb347' : '#8a8578') : '#fff3cf';
    g.strokeStyle = 'rgba(60,44,24,0.9)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(px(place.x), py(place.y), labels ? 6 : 3.6, 0, Math.PI * 2);
    g.fill(); g.stroke();
    if (labels) {
      g.font = '600 15px Georgia, serif';
      g.textAlign = 'center';
      g.strokeStyle = 'rgba(243,229,195,0.9)';
      g.lineWidth = 3.4;
      g.strokeText(place.name, px(place.x), py(place.y) - 11);
      g.fillStyle = '#43331c';
      g.fillText(place.name, px(place.x), py(place.y) - 11);
    }
  }
  if (state.marker) {
    const mx = px(state.marker[0]);
    const my = py(state.marker[1]);
    const pulse = 1 + Math.sin(state.time * 4) * 0.22;
    g.save();
    g.translate(mx, my);
    g.rotate(Math.PI / 4);
    g.scale(pulse, pulse);
    g.fillStyle = '#f2c53d';
    g.strokeStyle = '#8a6a1e';
    g.lineWidth = 1.8;
    const s = labels ? 9 : 6.4;
    g.fillRect(-s / 2, -s / 2, s, s);
    g.strokeRect(-s / 2, -s / 2, s, s);
    g.restore();
  }
  // Player arrow
  const plx = px(state.player.x);
  const ply = py(state.player.y);
  g.save();
  g.translate(plx, ply);
  g.rotate(Math.atan2(state.player.vy, state.player.vx) || -Math.PI / 2);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#2e6b6b';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(labels ? 13 : 9, 0);
  g.lineTo(labels ? -9 : -6.5, labels ? -8 : -5.5);
  g.lineTo(labels ? -4 : -3, 0);
  g.lineTo(labels ? -9 : -6.5, labels ? 8 : 5.5);
  g.closePath(); g.fill(); g.stroke();
  g.restore();
  g.restore();
  g.strokeStyle = '#8a6a3b';
  g.lineWidth = 2;
  roundRect(g, x - 5, y - 5, w + 10, h + 10, 12);
  g.stroke();
}

export function drawHud(g, viewW, viewH, state) {
  const player = state.player;
  // Hearts, stamina, level
  parchment(g, 16, 14, 304, 86, 0.88);
  for (let i = 0; i < player.maxHearts; i += 1) {
    heart(g, 40 + i * 25, 42, 1.45, i < Math.ceil(player.hp));
  }
  g.fillStyle = 'rgba(70,55,35,0.35)';
  roundRect(g, 30, 60, 150, 11, 5.5); g.fill();
  g.fillStyle = player.stamina < 25 ? '#e08a3c' : '#7ab648';
  roundRect(g, 30, 60, 150 * (player.stamina / 100), 11, 5.5); g.fill();
  g.font = '600 13px Georgia, serif';
  g.textAlign = 'left';
  g.fillStyle = '#43331c';
  g.fillText(`Lv ${player.level}`, 250, 44);
  g.fillStyle = 'rgba(70,55,35,0.35)';
  roundRect(g, 250, 52, 52, 8, 4); g.fill();
  g.fillStyle = '#8c5aa8';
  roundRect(g, 250, 52, 52 * Math.min(1, player.xp / player.xpNext), 8, 4); g.fill();
  g.fillText('stamina', 30, 88);
  // Purse: coins and shards
  parchment(g, 16, 110, 304, 40, 0.88);
  g.fillStyle = '#f2c53d';
  g.beginPath(); g.ellipse(40, 130, 8, 10, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9941e'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#43331c';
  g.font = 'bold 17px Georgia, serif';
  g.fillText(String(player.coins), 56, 137);
  g.save();
  g.translate(128, 130);
  g.rotate(Math.PI / 4);
  g.fillStyle = '#ff9a3c';
  g.fillRect(-8, -8, 16, 16);
  g.fillStyle = '#ffe9b0';
  g.fillRect(-3.4, -3.4, 6.8, 6.8);
  g.restore();
  g.fillStyle = '#43331c';
  g.fillText(`${player.shards} shards`, 146, 137);
  const litCount = Object.values(state.beacons).filter(Boolean).length;
  g.fillText(`🔥 ${litCount}/3`, 252, 137);

  // Quest panel
  const quest = state.quest;
  if (quest) {
    const qw = 430;
    const qx = viewW / 2 - qw / 2;
    parchment(g, qx, 14, qw, 78, 0.92);
    g.textAlign = 'center';
    g.fillStyle = '#8a5a1e';
    g.font = 'bold 13px Georgia, serif';
    g.fillText('— QUEST —', viewW / 2, 36);
    g.fillStyle = '#43331c';
    g.font = 'bold 20px Georgia, serif';
    g.fillText(quest.title, viewW / 2, 60);
    g.font = '15.5px Georgia, serif';
    g.fillStyle = '#5c4a2c';
    const progress = quest.goal ? `  (${Math.min(state.questProgress, quest.goal)}/${quest.goal})` : '';
    const dist = state.marker ? `  ·  ${Math.round(Math.hypot(state.marker[0] - player.x, state.marker[1] - player.y) / 10)}m` : '';
    g.fillText(quest.text + progress + dist, viewW / 2, 82);
  }

  // Minimap and clock
  const mw = 216;
  const mh = 162;
  drawMinimap(g, viewW - mw - 20, 20, mw, mh, state, false);
  const clockY = 20 + mh + 16;
  parchment(g, viewW - mw - 20, clockY, mw, 42, 0.88);
  const hour = state.hour;
  const hh = Math.floor(hour);
  const mm = Math.floor((hour - hh) * 60);
  g.textAlign = 'left';
  g.fillStyle = '#43331c';
  g.font = 'bold 16px Georgia, serif';
  const phase = hour < 5 || hour >= 20 ? 'Night' : hour < 8 ? 'Dawn' : hour < 17 ? 'Day' : 'Dusk';
  g.fillText(`${phase} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, viewW - mw - 2, clockY + 27);
  g.font = '14px Georgia, serif';
  g.fillText(state.weather === 'rain' ? '🌧 rain' : '☀ clear', viewW - 96, clockY + 27);
  // Sun arc
  const arcX = viewW - mw + 118;
  const arcY = clockY + 32;
  g.strokeStyle = 'rgba(138,106,59,0.6)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(arcX, arcY, 26, Math.PI, 0); g.stroke();
  const sunA = Math.PI - ((hour - 6) / 12) * Math.PI;
  if (hour >= 6 && hour <= 18) {
    g.fillStyle = '#f2c53d';
    g.beginPath();
    g.arc(arcX + Math.cos(sunA) * 26, arcY - Math.sin(sunA) * 26, 6, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = '#c9d4e8';
    g.beginPath(); g.arc(arcX, arcY - 24, 5.4, 0, Math.PI * 2); g.fill();
  }

  // Compass
  const compY = viewH - 30;
  g.fillStyle = 'rgba(24,32,24,0.55)';
  roundRect(g, viewW / 2 - 150, compY - 16, 300, 26, 13); g.fill();
  g.font = 'bold 14px Georgia, serif';
  g.textAlign = 'center';
  const heading = Math.atan2(player.vx, -player.vy);
  const dirs = [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]];
  for (const [label, a] of dirs) {
    let rel = a - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.35) continue;
    g.fillStyle = label === 'N' ? '#f2c53d' : '#f6ecd2';
    g.fillText(label, viewW / 2 + rel * 105, compY + 2);
  }
  g.fillStyle = '#f2c53d';
  g.beginPath();
  g.moveTo(viewW / 2, compY - 20);
  g.lineTo(viewW / 2 - 5, compY - 12);
  g.lineTo(viewW / 2 + 5, compY - 12);
  g.closePath(); g.fill();

  // Controls hint
  g.fillStyle = 'rgba(24,32,24,0.55)';
  roundRect(g, 16, viewH - 46, 468, 32, 10); g.fill();
  g.fillStyle = '#f6ecd2';
  g.font = '13.5px Georgia, serif';
  g.textAlign = 'left';
  g.fillText('WASD move · Shift sprint · Space/click sword · E talk · F horse · M map · P pause', 28, viewH - 25);

  // Location banner when entering a named place
  if (state.locationBanner > 0 && state.locationName) {
    const a = Math.min(1, state.locationBanner);
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.font = 'italic 600 15px Georgia, serif';
    g.fillStyle = '#ffe9b0';
    g.strokeStyle = 'rgba(30,24,16,0.8)';
    g.lineWidth = 3.4;
    g.strokeText('— you have come to —', viewW / 2, 138);
    g.fillText('— you have come to —', viewW / 2, 138);
    g.font = 'bold 34px Georgia, serif';
    g.strokeText(state.locationName, viewW / 2, 174);
    g.fillStyle = '#fff6dd';
    g.fillText(state.locationName, viewW / 2, 174);
    g.globalAlpha = 1;
  }

  // Toast
  if (state.toast && state.toastTime > 0) {
    g.globalAlpha = Math.min(1, state.toastTime);
    g.font = '600 17px Georgia, serif';
    const tw = g.measureText(state.toast).width + 44;
    parchment(g, viewW / 2 - tw / 2, viewH - 118, tw, 42, 0.94);
    g.textAlign = 'center';
    g.fillStyle = '#43331c';
    g.fillText(state.toast, viewW / 2, viewH - 91);
    g.globalAlpha = 1;
  }

  // Dialogue
  if (state.dialogue) {
    const dw = Math.min(720, viewW - 80);
    const dx = viewW / 2 - dw / 2;
    const dy = viewH - 196;
    parchment(g, dx, dy, dw, 104, 0.96);
    g.textAlign = 'left';
    g.fillStyle = '#8a5a1e';
    g.font = 'bold 17px Georgia, serif';
    g.fillText(state.dialogue.name, dx + 24, dy + 32);
    g.fillStyle = '#43331c';
    g.font = '17.5px Georgia, serif';
    wrapText(g, state.dialogue.text, dx + 24, dy + 60, dw - 48, 23);
    g.textAlign = 'right';
    g.font = 'italic 13.5px Georgia, serif';
    g.fillStyle = '#8a6a3b';
    g.fillText('E / click — continue', dx + dw - 20, dy + 92);
  }
}

function wrapText(g, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxWidth && line) {
      g.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) g.fillText(line, x, cy);
}

// ---- title, map, endings -----------------------------------------------------
export function drawTitle(g, viewW, viewH, state) {
  const grad = g.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, 'rgba(18,30,26,0.18)');
  grad.addColorStop(0.55, 'rgba(18,30,26,0.05)');
  grad.addColorStop(1, 'rgba(14,22,18,0.62)');
  g.fillStyle = grad;
  g.fillRect(0, 0, viewW, viewH);
  g.textAlign = 'center';
  g.font = 'italic 600 19px Georgia, serif';
  g.fillStyle = '#ffe9b0';
  g.strokeStyle = 'rgba(30,24,16,0.85)';
  g.lineWidth = 4;
  g.strokeText('an open-world adventure', viewW / 2, 92);
  g.fillText('an open-world adventure', viewW / 2, 92);
  g.font = 'bold 84px Georgia, serif';
  g.strokeStyle = 'rgba(40,26,12,0.9)';
  g.lineWidth = 9;
  g.strokeText('EMBERFALL VALE', viewW / 2, 168);
  const titleGrad = g.createLinearGradient(0, 100, 0, 175);
  titleGrad.addColorStop(0, '#fff3cf');
  titleGrad.addColorStop(0.6, '#f2c53d');
  titleGrad.addColorStop(1, '#d97a2a');
  g.fillStyle = titleGrad;
  g.fillText('EMBERFALL VALE', viewW / 2, 168);
  g.font = 'italic 19px Georgia, serif';
  g.fillStyle = '#fff6dd';
  g.strokeStyle = 'rgba(30,24,16,0.85)';
  g.lineWidth = 3.6;
  const sub = 'Cross the vale on foot or horseback — gather the ember shards, clear the roads, light the three beacons.';
  g.strokeText(sub, viewW / 2, 206);
  g.fillText(sub, viewW / 2, 206);

  // Start button
  const bw = 300;
  const bh = 58;
  const bx = viewW / 2 - bw / 2;
  const by = viewH - 208;
  state.titleButton = { x: bx, y: by, w: bw, h: bh };
  const hover = state.mouse.x > bx && state.mouse.x < bx + bw && state.mouse.y > by && state.mouse.y < by + bh;
  g.save();
  g.shadowColor = 'rgba(255,170,60,0.65)';
  g.shadowBlur = hover ? 30 : 16;
  roundRect(g, bx, by, bw, bh, 16);
  const btnGrad = g.createLinearGradient(0, by, 0, by + bh);
  btnGrad.addColorStop(0, hover ? '#f7cf5e' : '#eeb83e');
  btnGrad.addColorStop(1, '#cf7d26');
  g.fillStyle = btnGrad;
  g.fill();
  g.restore();
  g.strokeStyle = '#7a4d14';
  g.lineWidth = 2.6;
  roundRect(g, bx, by, bw, bh, 16);
  g.stroke();
  g.fillStyle = '#4a2e0c';
  g.font = 'bold 25px Georgia, serif';
  g.fillText('▶  Begin the Journey', viewW / 2, by + 38);

  parchment(g, viewW / 2 - 400, viewH - 128, 800, 92, 0.9);
  g.fillStyle = '#43331c';
  g.font = '16px Georgia, serif';
  g.fillText('WASD / arrows — walk the vale        Shift — sprint        Space or click — sword', viewW / 2, viewH - 94);
  g.fillText('E — talk & kindle beacons        F — ride Clover the horse        M — map of the vale', viewW / 2, viewH - 66);
  g.font = 'italic 14.5px Georgia, serif';
  g.fillStyle = '#7a5c30';
  g.fillText('Follow the golden route. Day turns to night; the beacons are waiting.', viewW / 2, viewH - 42);
}

export function drawMapOverlay(g, viewW, viewH, state) {
  g.fillStyle = 'rgba(14,20,16,0.72)';
  g.fillRect(0, 0, viewW, viewH);
  const mw = Math.min(viewW - 90, (viewH - 130) * (WORLD.width / WORLD.height));
  const mh = mw * (WORLD.height / WORLD.width);
  const mx = viewW / 2 - mw / 2;
  const my = 66;
  parchment(g, mx - 26, my - 48, mw + 52, mh + 96, 0.97);
  g.textAlign = 'center';
  g.fillStyle = '#43331c';
  g.font = 'bold 27px Georgia, serif';
  g.fillText('Map of Emberfall Vale', viewW / 2, my - 14);
  drawMinimap(g, mx, my, mw, mh, state, true);
  g.font = 'italic 15.5px Georgia, serif';
  g.fillStyle = '#7a5c30';
  const lit = Object.values(state.beacons).filter(Boolean).length;
  g.fillText(`Golden route — your quest · beacons lit ${lit}/3 · M or Esc to close`, viewW / 2, my + mh + 34);
}

export function drawEndOverlay(g, viewW, viewH, state) {
  g.fillStyle = state.screen === 'won' ? 'rgba(30,24,10,0.55)' : 'rgba(20,14,18,0.66)';
  g.fillRect(0, 0, viewW, viewH);
  g.textAlign = 'center';
  if (state.screen === 'won') {
    g.font = 'bold 62px Georgia, serif';
    g.strokeStyle = 'rgba(40,26,12,0.9)';
    g.lineWidth = 8;
    g.strokeText('THE VALE BURNS BRIGHT', viewW / 2, viewH / 2 - 92);
    const grad = g.createLinearGradient(0, viewH / 2 - 150, 0, viewH / 2 - 80);
    grad.addColorStop(0, '#fff3cf');
    grad.addColorStop(1, '#f09a2e');
    g.fillStyle = grad;
    g.fillText('THE VALE BURNS BRIGHT', viewW / 2, viewH / 2 - 92);
    g.font = 'italic 20px Georgia, serif';
    g.fillStyle = '#fff6dd';
    g.fillText('West, North and East beacons answer one another across the night.', viewW / 2, viewH / 2 - 48);
    g.fillText('Emberfall Village is safe, and the roads are yours to wander.', viewW / 2, viewH / 2 - 18);
  } else {
    g.font = 'bold 56px Georgia, serif';
    g.fillStyle = '#e8dcc8';
    g.fillText('THE VALE CLAIMS YOU…', viewW / 2, viewH / 2 - 70);
    g.font = 'italic 19px Georgia, serif';
    g.fillStyle = '#cbbfa8';
    g.fillText('…but Elder Mira drags you home by lantern-light. The quest goes on.', viewW / 2, viewH / 2 - 28);
  }
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  parchment(g, viewW / 2 - 260, viewH / 2 + 8, 520, 118, 0.94);
  g.fillStyle = '#43331c';
  g.font = '17.5px Georgia, serif';
  g.fillText(`Level ${state.player.level} · ${state.kills} beasts defeated · ${state.player.shards} ember shards`, viewW / 2, viewH / 2 + 44);
  g.fillText(`${state.player.coins} coins · ${state.discovered.size} places discovered · ${mins}:${String(secs).padStart(2, '0')}`, viewW / 2, viewH / 2 + 72);
  g.font = 'bold 17px Georgia, serif';
  g.fillStyle = '#8a5a1e';
  g.fillText(state.screen === 'won' ? 'Enter — keep exploring the vale' : 'Enter — wake in Emberfall Village', viewW / 2, viewH / 2 + 104);
}

export function drawPause(g, viewW, viewH) {
  g.fillStyle = 'rgba(14,20,16,0.55)';
  g.fillRect(0, 0, viewW, viewH);
  g.textAlign = 'center';
  g.fillStyle = '#fff6dd';
  g.font = 'bold 44px Georgia, serif';
  g.fillText('Paused', viewW / 2, viewH / 2 - 12);
  g.font = 'italic 17px Georgia, serif';
  g.fillText('P or Esc — back to the vale', viewW / 2, viewH / 2 + 26);
}
