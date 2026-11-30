// The drowned flats: a seeded island height field, its gather nodes and
// decoration, and the tide that eats the beach every night. Terrain is
// answered from height alone, so rendering, movement and crab spawning
// all agree on where the water is.

import { WORLD_W, WORLD_H, NODE_YIELDS } from './config.js';
import { makeRng, rngInt, rngRange } from './rng.js';

const GRID = 64; // height-field cell size in world pixels
const COLS = Math.ceil(WORLD_W / GRID) + 1;
const ROWS = Math.ceil(WORLD_H / GRID) + 1;

export function buildIsland(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  // Coarse value-noise lattice, bilinearly sampled, breaks the perfect
  // ellipse into bays and points.
  const noise = [];
  for (let i = 0; i < 40 * 28; i++) noise.push(rng());
  const sampleNoise = (x, y) => {
    const gx = (x / WORLD_W) * 39;
    const gy = (y / WORLD_H) * 27;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const at = (a, b) => noise[Math.min(27, b) * 40 + Math.min(39, a)];
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
  const heights = new Float32Array(COLS * ROWS);
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const x = col * GRID;
      const y = row * GRID;
      const dx = (x - cx) / (WORLD_W * 0.42);
      const dy = (y - cy) / (WORLD_H * 0.42);
      const radial = 1 - Math.sqrt(dx * dx + dy * dy);
      heights[row * COLS + col] = radial * 1.25 + (sampleNoise(x, y) - 0.5) * 0.55;
    }
  }
  const island = { seed, heights, nodes: [], decor: [], spawn: { x: cx, y: cy } };
  placeGatherNodes(island, rng);
  scatterDecoration(island, rng);
  return island;
}

export function heightAt(island, x, y) {
  const gx = Math.max(0, Math.min(COLS - 1.001, x / GRID));
  const gy = Math.max(0, Math.min(ROWS - 1.001, y / GRID));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const h = island.heights;
  const top = h[y0 * COLS + x0] * (1 - fx) + h[y0 * COLS + x0 + 1] * fx;
  const bottom = h[(y0 + 1) * COLS + x0] * (1 - fx) + h[(y0 + 1) * COLS + x0 + 1] * fx;
  return top * (1 - fy) + bottom * fy;
}

// Tide runs 0 (low, wide beach) to 1 (high, beach drowned). Land height
// above the tide line is dry; the sand band sits just above it.
export function terrainAt(island, x, y, tide) {
  const h = heightAt(island, x, y);
  const waterLine = 0.08 + tide * 0.22;
  if (h < waterLine - 0.06) return 'deep';
  if (h < waterLine + 0.02) return 'water';
  if (h < waterLine + 0.14) return 'sand';
  if (h < 0.62) return 'grass';
  return 'high';
}

export function isDryLand(island, x, y, tide) {
  const t = terrainAt(island, x, y, tide);
  return t === 'sand' || t === 'grass' || t === 'high';
}

function placeGatherNodes(island, rng) {
  const plan = [
    ['pine', 26, ['grass', 'high']],
    ['log', 14, ['sand', 'grass']],
    ['rock', 18, ['grass', 'high', 'sand']],
    ['reeds', 20, ['sand', 'grass']],
    ['bush', 16, ['grass', 'high']],
    ['shells', 18, ['sand']],
  ];
  let id = 0;
  for (const [kind, count, grounds] of plan) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < 4000) {
      const x = rngRange(rng, 120, WORLD_W - 120);
      const y = rngRange(rng, 120, WORLD_H - 120);
      if (!grounds.includes(terrainAt(island, x, y, 0))) continue;
      if (Math.hypot(x - island.spawn.x, y - island.spawn.y) < 90) continue;
      if (island.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 56)) continue;
      island.nodes.push({
        id: id++,
        kind,
        x,
        y,
        hp: NODE_YIELDS[kind].hits,
        shake: 0,
        regrow: 0,
        sway: rngRange(rng, 0, Math.PI * 2),
      });
      placed++;
    }
  }
}

function scatterDecoration(island, rng) {
  for (let i = 0; i < 520; i++) {
    const x = rngRange(rng, 40, WORLD_W - 40);
    const y = rngRange(rng, 40, WORLD_H - 40);
    const ground = terrainAt(island, x, y, 0);
    if (ground === 'deep' || ground === 'water') continue;
    island.decor.push({
      x,
      y,
      kind: ground === 'sand' ? 'pebble' : 'tuft',
      size: rngRange(rng, 3, 8),
      tint: rng(),
    });
  }
}

export function nearestNode(island, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const node of island.nodes) {
    if (node.hp <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestDist) {
      best = node;
      bestDist = d;
    }
  }
  return best;
}

export { rngInt };
