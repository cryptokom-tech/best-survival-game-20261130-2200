// SALTBOUND main loop: the day-night cycle, gathering, crafting, eating,
// crab nights, objectives, camera and screens. Update runs on a fixed
// step so play and staged screenshots behave the same on any machine.

import { VIEW_W, VIEW_H, PHASE_SECONDS, WIN_NIGHTS, NODE_YIELDS, ITEM_LABELS, HUNGER_DRAIN, HUNGER_SPRINT_MULT, HUNGER_RAIN_MULT, STARVE_HEALTH_DRAIN, NIGHT_CHILL_DRAIN, FIRE_HEAL_RATE, SHELTER_HEAL_RATE, CRAB_SPAWN_SECONDS, SWING_COOLDOWN, SWING_DAMAGE, TORCH_SECONDS } from './config.js';
import { buildIsland, nearestNode, terrainAt } from './world.js';
import { createPlayer, updatePlayer, playerNearFire, playerInShelter, spawnCrab, updateCrabs, swingHitsCrab, hurtPlayer, CRAB_PINCH_DAMAGE } from './actors.js';
import { recipeById, canAfford, payCost, placementProblem, placeBuild } from './craft.js';
import { createInput, takePress, endInputFrame } from './input.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { ensureAudio, toggleMute, soundGather, soundPickup, soundCraft, soundHurt, soundPinch, soundEat, soundDawn, soundNight } from './audio.js';
import { makeRng, rngInt } from './rng.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 11) || 11;
const shotName = params.get('shot');

export function createGame(gameSeed) {
  const island = buildIsland(gameSeed);
  return {
    seed: gameSeed,
    rng: makeRng(gameSeed * 31 + 7),
    island,
    player: createPlayer(island.spawn),
    builds: [],
    crabs: [],
    popups: [],
    camera: { x: 0, y: 0 },
    time: 0,
    day: 1,
    phase: 'day',
    phaseTime: 0,
    phaseFrac: 0,
    darkness: 0,
    tide: 0.15,
    raining: false,
    rainTimer: 0,
    crabTimer: 0,
    objective: 'Gather wood and stone',
    buildMode: null,
    buildGhost: null,
    screen: 'title',
    nearFire: false,
    inShelter: false,
    nightsSurvived: 0,
  };
}

const state = createGame(seed);
if (shotName) {
  stageShot(state, shotName);
  state.screen = 'play';
}

const PHASE_ORDER = ['dawn', 'day', 'dusk', 'night'];
const TIDE_TARGET = { dawn: 0.3, day: 0.12, dusk: 0.55, night: 0.95 };
const DARK_TARGET = { dawn: 0.18, day: 0, dusk: 0.45, night: 0.8 };

function advancePhase(s) {
  const next = PHASE_ORDER[(PHASE_ORDER.indexOf(s.phase) + 1) % PHASE_ORDER.length];
  s.phase = next;
  s.phaseTime = 0;
  if (next === 'night') {
    s.crabTimer = 2;
    soundNight();
    addPopup(s, s.player.x, s.player.y - 40, 'The crabs are coming ashore!', '#ff9a8a');
  }
  if (next === 'dawn') {
    s.nightsSurvived++;
    for (const crab of s.crabs) crab.retreating = true;
    soundDawn();
    if (s.nightsSurvived >= WIN_NIGHTS) {
      s.screen = 'win';
      return;
    }
    s.day++;
    s.raining = s.rng() < 0.3;
    s.rainTimer = s.raining ? 24 : 0;
    addPopup(s, s.player.x, s.player.y - 40, `Dawn of day ${s.day}`, '#ffe9a8');
  }
}

function updateCycle(s, dt) {
  s.phaseTime += dt;
  const length = PHASE_SECONDS[s.phase];
  s.phaseFrac = Math.min(1, s.phaseTime / length);
  if (s.phaseTime >= length) advancePhase(s);
  s.tide += (TIDE_TARGET[s.phase] - s.tide) * Math.min(1, dt * 0.25);
  s.darkness += (DARK_TARGET[s.phase] - s.darkness) * Math.min(1, dt * 0.5);
  if (s.raining) {
    s.rainTimer -= dt;
    if (s.rainTimer <= 0) s.raining = false;
  }
}

function addPopup(s, x, y, text, color = '#ffe9a8') {
  s.popups.push({ x, y, text, color, age: 0 });
  if (s.popups.length > 14) s.popups.shift();
}

function giveItem(s, item, amount, x, y) {
  s.player.inventory[item] = (s.player.inventory[item] ?? 0) + amount;
  s.player.stats.gathered += amount;
  addPopup(s, x, y - 26, `+${amount} ${ITEM_LABELS[item]}`, '#c8f0b0');
  soundPickup();
}

function harvestNode(s, node) {
  const spec = NODE_YIELDS[node.kind];
  if (node.kind === 'shells' && terrainAt(s.island, node.x, node.y, s.tide) !== 'sand') {
    addPopup(s, node.x, node.y - 26, 'Drowned until low tide', '#9fc4e8');
    return;
  }
  node.hp--;
  node.shake = 1;
  soundGather();
  if (node.hp > 0) return;
  const amount = rngInt(s.rng, spec.min, spec.max);
  giveItem(s, spec.item, amount, node.x, node.y);
  if (node.kind === 'bush' || node.kind === 'shells') node.regrow = 45;
}

function playerSwing(s) {
  const p = s.player;
  if (p.swingTimer > 0) return;
  p.swingTimer = SWING_COOLDOWN;
  p.swing = 1;
  let hitSomething = false;
  for (const crab of s.crabs) {
    if (!swingHitsCrab(p, crab)) continue;
    crab.hp -= SWING_DAMAGE;
    crab.flash = 1;
    crab.x += Math.cos(p.aim) * 12;
    crab.y += Math.sin(p.aim) * 12;
    hitSomething = true;
    soundPinch();
    if (crab.hp <= 0) {
      p.stats.crabsDefeated++;
      addPopup(s, crab.x, crab.y - 24, 'Crab defeated!', '#ffd76a');
      if (s.rng() < 0.35) giveItem(s, 'shellfish', 1, crab.x, crab.y);
    }
  }
  s.crabs = s.crabs.filter((c) => c.hp > 0);
  if (!hitSomething) {
    const node = nearestNode(s.island, p.x, p.y, 74);
    if (node) harvestNode(s, node);
  }
}

function tryCraft(s, recipe) {
  if (!canAfford(s.player.inventory, recipe)) {
    addPopup(s, s.player.x, s.player.y - 34, `Need ${Object.entries(recipe.cost).map(([i, n]) => `${n} ${i}`).join(' + ')}`, '#ff9a8a');
    return;
  }
  if (recipe.kind === 'cook' && !s.nearFire) {
    addPopup(s, s.player.x, s.player.y - 34, 'Cook at a campfire', '#ff9a8a');
    return;
  }
  if (recipe.kind === 'place') {
    s.buildMode = recipe.id;
    return;
  }
  payCost(s.player.inventory, recipe);
  soundCraft();
  if (recipe.id === 'torch') {
    s.player.torchSeconds = TORCH_SECONDS;
    addPopup(s, s.player.x, s.player.y - 34, 'Torch lit!', '#ffd76a');
  } else if (recipe.id === 'meal') {
    s.player.inventory.meal++;
    addPopup(s, s.player.x, s.player.y - 34, 'Meal cooked — press G', '#c8f0b0');
  } else if (recipe.id === 'bandage') {
    s.player.inventory.bandage++;
    addPopup(s, s.player.x, s.player.y - 34, 'Bandage ready — press Q', '#c8f0b0');
  }
}

function eatItem(s, item) {
  const p = s.player;
  if ((p.inventory[item] ?? 0) <= 0) return;
  p.inventory[item]--;
  soundEat();
  if (item === 'berries') {
    p.hunger = Math.min(100, p.hunger + 18);
    addPopup(s, p.x, p.y - 34, '+18 Hunger', '#ffb0c0');
  } else if (item === 'meal') {
    p.hunger = Math.min(100, p.hunger + 45);
    p.health = Math.min(100, p.health + 8);
    addPopup(s, p.x, p.y - 34, '+45 Hunger', '#ffd76a');
  } else if (item === 'bandage') {
    p.health = Math.min(100, p.health + 30);
    addPopup(s, p.x, p.y - 34, '+30 Health', '#c8f0b0');
  }
}

function updateObjective(s) {
  const hasFire = s.builds.some((b) => b.kind === 'fire' && b.hp > 0);
  const hasShelter = s.builds.some((b) => b.kind === 'shelter' && b.hp > 0);
  if (s.phase === 'night') s.objective = `Night ${s.day} — hold the firelight!`;
  else if (s.phase === 'dusk') s.objective = 'Dusk falls — get to your campfire';
  else if (s.phase === 'dawn') s.objective = 'Dawn — gather, eat, and repair';
  else if (!hasFire) s.objective = 'Gather 3 wood + 2 stone, then craft a campfire (1)';
  else if (!hasShelter) s.objective = 'Build walls (2) and a stilt shelter (3) before dusk';
  else s.objective = 'Stock food and bandages for the night';
}

function updateGame(s, dt) {
  s.time += dt;
  input.mouse.worldX = input.mouse.x + s.camera.x;
  input.mouse.worldY = input.mouse.y + s.camera.y;

  if (s.screen === 'title') {
    if (input.mouse.clicked || takePress(input, 'enter')) {
      ensureAudio();
      s.screen = 'play';
    }
    updateCamera(s);
    return;
  }
  if (s.screen === 'over' || s.screen === 'win') {
    if (takePress(input, 'r')) Object.assign(s, createGame(s.seed), { screen: 'play' });
    return;
  }
  if (takePress(input, 'p') || takePress(input, 'escape')) {
    if (s.buildMode) s.buildMode = null;
    else s.screen = s.screen === 'paused' ? 'play' : 'paused';
  }
  if (s.screen === 'paused') return;
  if (takePress(input, 'm')) toggleMute();

  updateCycle(s, dt);
  const move = updatePlayer(s.player, s.island, s.tide, input, dt);
  s.nearFire = playerNearFire(s.player, s.builds);
  s.inShelter = playerInShelter(s.player, s.builds);

  // Hunger, starvation, night chill and firelight healing.
  let drain = HUNGER_DRAIN * (move.sprinting ? HUNGER_SPRINT_MULT : 1) * (s.raining ? HUNGER_RAIN_MULT : 1);
  s.player.hunger = Math.max(0, s.player.hunger - drain * dt);
  if (s.player.hunger <= 0) hurtPlayer(s.player, STARVE_HEALTH_DRAIN * dt);
  if (s.phase === 'night' && !s.nearFire && !s.inShelter) hurtPlayer(s.player, NIGHT_CHILL_DRAIN * dt);
  if (s.nearFire && s.player.hunger > 25) s.player.health = Math.min(100, s.player.health + FIRE_HEAL_RATE * dt);
  if (s.inShelter) s.player.health = Math.min(100, s.player.health + SHELTER_HEAL_RATE * dt);
  if (s.player.health <= 0) {
    s.screen = 'over';
    return;
  }

  // Craft keys and panel clicks.
  for (const key of ['1', '2', '3', '4', '5', '6']) {
    if (takePress(input, key)) {
      const recipe = ['fire', 'wall', 'shelter', 'torch', 'meal', 'bandage'][Number(key) - 1];
      tryCraft(s, recipeById(recipe));
    }
  }
  if (takePress(input, 'f')) eatItem(s, 'berries');
  if (takePress(input, 'g')) eatItem(s, 'meal');
  if (takePress(input, 'q')) eatItem(s, 'bandage');

  // Building placement follows the mouse on a soft grid. Screenshot
  // staging freezes its ghost so the staged placement survives the steps.
  if (s.buildMode) {
    if (!s.freezeGhost) {
      const gx = Math.round(input.mouse.worldX / 16) * 16;
      const gy = Math.round(input.mouse.worldY / 16) * 16;
      const problem = placementProblem(s, gx, gy);
      s.buildGhost = { kind: s.buildMode, x: gx, y: gy, ok: problem === null, problem };
    }
    if (input.mouse.clicked && s.buildGhost && s.buildGhost.ok) {
      const gx = s.buildGhost.x;
      const gy = s.buildGhost.y;
      const recipe = recipeById(s.buildMode);
      payCost(s.player.inventory, recipe);
      placeBuild(s, s.buildMode, gx, gy);
      soundCraft();
      addPopup(s, gx, gy - 30, `${recipe.name} built!`, '#c8f0b0');
      if (!canAfford(s.player.inventory, recipe)) s.buildMode = null;
    }
  } else {
    s.buildGhost = null;
    if (input.mouse.clicked || takePress(input, 'e')) {
      ensureAudio();
      // A click on the craft panel selects that recipe instead of swinging.
      const panelRecipe = craftPanelHit(input.mouse.x, input.mouse.y);
      if (panelRecipe) tryCraft(s, panelRecipe);
      else playerSwing(s);
    }
  }

  // Night crabs.
  if (s.phase === 'night') {
    s.crabTimer -= dt;
    const cap = 3 + s.day * 2;
    if (s.crabTimer <= 0 && s.crabs.length < cap) {
      s.crabTimer = CRAB_SPAWN_SECONDS;
      const crab = spawnCrab(s.island, s.tide, s.rng);
      if (crab) s.crabs.push(crab);
    }
  }
  updateCrabs(
    s.crabs,
    s.player,
    s.builds,
    dt,
    (crab) => {
      hurtPlayer(s.player, CRAB_PINCH_DAMAGE);
      soundHurt();
      addPopup(s, s.player.x, s.player.y - 34, `Pinched! -${CRAB_PINCH_DAMAGE}`, '#ff9a8a');
      void crab;
    },
    (build) => {
      build.hp -= 4;
      soundPinch();
      if (build.hp <= 0) addPopup(s, build.x, build.y - 30, 'A build was chewed through!', '#ff9a8a');
    },
  );
  s.crabs = s.crabs.filter((c) => !(c.retreating && c.x < 60));
  s.builds = s.builds.filter((b) => b.hp > 0 || b.kind === 'fire');

  for (const node of s.island.nodes) {
    node.shake = Math.max(0, node.shake - dt * 3);
    if (node.regrow > 0) {
      node.regrow -= dt;
      if (node.regrow <= 0) node.hp = NODE_YIELDS[node.kind].hits;
    }
  }
  for (const pop of s.popups) pop.age += dt;
  s.popups = s.popups.filter((p) => p.age < 1.4);
  updateObjective(s);
  updateCamera(s);
}

function craftPanelHit(mx, my) {
  const x = VIEW_W - 252;
  const y = 126;
  if (mx < x + 8 || mx > x + 228) return null;
  for (let i = 0; i < 6; i++) {
    const ry = y + 34 + i * 44;
    if (my >= ry && my <= ry + 40) return recipeById(['fire', 'wall', 'shelter', 'torch', 'meal', 'bandage'][i]);
  }
  return null;
}

function updateCamera(s) {
  s.camera.x = Math.max(0, Math.min(2560 - VIEW_W, s.player.x - VIEW_W / 2));
  s.camera.y = Math.max(0, Math.min(1700 - VIEW_H, s.player.y - VIEW_H / 2));
}

function draw() {
  drawScene(ctx, state);
  drawHud(ctx, state);
  const status = document.getElementById('status');
  if (status) {
    status.textContent = `${state.phase}, day ${state.day}. Health ${Math.round(state.player.health)}, hunger ${Math.round(state.player.hunger)}. ${state.objective}`;
  }
}

// Fixed-step loop; shot staging runs the same steps, then freezes.
let shotFrames = 0;
let lastStamp = performance.now();
let accumulator = 0;
const STEP = 1 / 30;
function frame(stamp) {
  const elapsed = Math.min(0.25, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (shotName) {
    // A handful of steps settles the camera while the staged pose (tool
    // swing, node shake, popup) is still on screen.
    if (shotFrames < 4) {
      updateGame(state, STEP);
      shotFrames++;
      if (shotFrames >= 4) window.__shotReady = true;
    }
  } else {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateGame(state, STEP);
      accumulator -= STEP;
    }
  }
  draw();
  endInputFrame(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for headless playtests: drive the same update the loop uses.
window.__game = {
  state,
  start() {
    state.screen = 'play';
  },
  step(dt = STEP) {
    updateGame(state, dt);
    draw();
  },
  press(key) {
    input.pressed.add(key);
    input.keys.add(key);
  },
  release(key) {
    input.keys.delete(key);
  },
  clickAt(x, y) {
    input.mouse.x = x;
    input.mouse.y = y;
    input.mouse.clicked = true;
    input.mouse.worldX = x + state.camera.x;
    input.mouse.worldY = y + state.camera.y;
  },
};
