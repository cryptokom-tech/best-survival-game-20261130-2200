// The living things: the castaway the player steers and the tide crabs
// that come ashore at night. Movement, pinching and wall-chewing live
// here; drawing them is render.js's job.

import {
  PLAYER_SPEED,
  PLAYER_SPRINT,
  PLAYER_RADIUS,
  SWING_RANGE,
  CRAB_HEALTH,
  CRAB_SPEED,
  CRAB_PINCH_DAMAGE,
  CRAB_PINCH_COOLDOWN,
  WORLD_W,
  WORLD_H,
} from './config.js';
import { isDryLand } from './world.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    face: 1,
    aim: 0,
    health: 100,
    hunger: 100,
    swing: 0,
    swingTimer: 0,
    hurtFlash: 0,
    walkPhase: 0,
    torchSeconds: 0,
    inventory: { wood: 0, stone: 0, fiber: 0, berries: 0, shellfish: 0, meal: 0, bandage: 0 },
    stats: { gathered: 0, built: 0, crabsDefeated: 0 },
  };
}

export function updatePlayer(player, island, tide, input, dt) {
  let mx = 0;
  let my = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) mx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) mx += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) my -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) my += 1;
  const len = Math.hypot(mx, my) || 1;
  const sprinting = input.keys.has('shift') && (mx !== 0 || my !== 0);
  const inWater = !isDryLand(island, player.x, player.y, tide);
  const speed = (sprinting ? PLAYER_SPRINT : PLAYER_SPEED) * (inWater ? 0.55 : 1);
  player.vx = (mx / len) * speed;
  player.vy = (my / len) * speed;
  player.x = clamp(player.x + player.vx * dt, PLAYER_RADIUS, WORLD_W - PLAYER_RADIUS);
  player.y = clamp(player.y + player.vy * dt, PLAYER_RADIUS, WORLD_H - PLAYER_RADIUS);
  if (mx !== 0) player.face = mx > 0 ? 1 : -1;
  if (mx !== 0 || my !== 0) player.walkPhase += dt * (sprinting ? 13 : 9);
  player.aim = Math.atan2(input.mouse.worldY - player.y, input.mouse.worldX - player.x);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
  player.swing = Math.max(0, player.swing - dt * 4.5);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt * 2.4);
  player.torchSeconds = Math.max(0, player.torchSeconds - dt);
  return { sprinting, inWater };
}

export function playerNearFire(player, builds) {
  return builds.some(
    (b) => b.kind === 'fire' && b.hp > 0 && Math.hypot(b.x - player.x, b.y - player.y) < 150,
  );
}

export function playerInShelter(player, builds) {
  return builds.some(
    (b) => b.kind === 'shelter' && b.hp > 0 && Math.hypot(b.x - player.x, b.y - player.y) < 58,
  );
}

export function spawnCrab(island, tide, rng) {
  // Crabs haul out of the water: pick a shoreline point and walk in.
  for (let tries = 0; tries < 60; tries++) {
    const angle = rng() * Math.PI * 2;
    const dist = 700 + rng() * 500;
    const x = clamp(island.spawn.x + Math.cos(angle) * dist, 30, WORLD_W - 30);
    const y = clamp(island.spawn.y + Math.sin(angle) * dist * 0.7, 30, WORLD_H - 30);
    if (!isDryLand(island, x, y, tide)) {
      return {
        x,
        y,
        hp: CRAB_HEALTH,
        pinchTimer: 0,
        scuttle: rng() * Math.PI * 2,
        flash: 0,
        retreating: false,
        wobble: rng() * Math.PI * 2,
      };
    }
  }
  return null;
}

export function updateCrabs(crabs, player, builds, dt, onPinch, onChew) {
  for (const crab of crabs) {
    crab.flash = Math.max(0, crab.flash - dt * 3);
    crab.pinchTimer = Math.max(0, crab.pinchTimer - dt);
    crab.scuttle += dt * 11;
    const target = crab.retreating ? null : player;
    const tx = target ? target.x : crab.x + Math.cos(crab.wobble) * 200;
    const ty = target ? target.y : crab.y + Math.sin(crab.wobble) * 200;
    const dx = tx - crab.x;
    const dy = ty - crab.y;
    const dist = Math.hypot(dx, dy) || 1;
    // A wall or shelter in the way gets chewed instead of walked through.
    const blocker = builds.find(
      (b) => b.hp > 0 && b.kind !== 'fire' && Math.hypot(b.x - crab.x, b.y - crab.y) < 44,
    );
    if (blocker && !crab.retreating) {
      if (crab.pinchTimer === 0) {
        crab.pinchTimer = CRAB_PINCH_COOLDOWN;
        onChew(blocker, crab);
      }
      continue;
    }
    if (dist > 30 || crab.retreating) {
      const step = CRAB_SPEED * dt;
      crab.x += (dx / dist) * step;
      crab.y += (dy / dist) * step;
    } else if (crab.pinchTimer === 0) {
      crab.pinchTimer = CRAB_PINCH_COOLDOWN;
      onPinch(crab);
    }
  }
}

export function swingHitsCrab(player, crab) {
  const dist = Math.hypot(crab.x - player.x, crab.y - player.y);
  if (dist > SWING_RANGE + 16) return false;
  const angle = Math.atan2(crab.y - player.y, crab.x - player.x);
  let diff = Math.abs(angle - player.aim);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  return diff < 1.15;
}

export function hurtPlayer(player, amount) {
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 1;
}

export { CRAB_PINCH_DAMAGE };

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
