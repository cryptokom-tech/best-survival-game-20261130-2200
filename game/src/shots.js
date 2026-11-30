// Screenshot staging: ?shot=cover|gather|night|build arranges a real,
// playable moment of the game — same update, same drawing — so each
// dossier screenshot shows the survival loop honestly: the castaway on
// the flats, health and hunger, a stocked inventory, gathered goods,
// finished builds and crabs on screen.

export function stageShot(state, name) {
  if (name === 'cover') stageCover(state);
  else if (name === 'gather') stageGather(state);
  else if (name === 'night') stageNight(state);
  else if (name === 'build') stageBuild(state);
  state.screen = 'play';
}

function stockInventory(state, items) {
  Object.assign(state.player.inventory, items);
}

function addBuild(state, kind, x, y) {
  const hp = { fire: 40, wall: 70, shelter: 140 }[kind];
  state.builds.push({ kind, x, y, hp, born: 0 });
}

function addCrab(state, x, y) {
  state.crabs.push({
    x,
    y,
    hp: 26,
    pinchTimer: 0.4,
    scuttle: x * 0.01,
    flash: 0,
    retreating: false,
    wobble: y * 0.01,
  });
}

function addPopup(state, x, y, text, color) {
  state.popups.push({ x, y, text, color, age: -0.4 });
}

function stageCover(state) {
  const p = state.player;
  state.phase = 'dusk';
  state.phaseTime = 9;
  state.darkness = 0.45;
  state.tide = 0.55;
  state.day = 1;
  p.health = 84;
  p.hunger = 63;
  p.swing = 0.85;
  stockInventory(state, { wood: 5, stone: 3, fiber: 4, berries: 3, shellfish: 2, meal: 1, bandage: 1 });
  addBuild(state, 'fire', p.x + 54, p.y + 26);
  addBuild(state, 'shelter', p.x - 104, p.y - 44);
  addBuild(state, 'wall', p.x + 150, p.y - 30);
  addBuild(state, 'wall', p.x + 150, p.y + 34);
  addCrab(state, p.x + 330, p.y + 70);
  addCrab(state, p.x + 270, p.y - 150);
  p.aim = Math.atan2(70, 330);
  addPopup(state, p.x + 40, p.y - 30, '+2 Wood', '#c8f0b0');
  state.objective = 'Dusk falls — get to your campfire';
}

function stageGather(state) {
  const p = state.player;
  state.phase = 'day';
  state.phaseTime = 18;
  state.darkness = 0;
  state.tide = 0.12;
  p.health = 96;
  p.hunger = 78;
  stockInventory(state, { wood: 2, stone: 1, fiber: 2, berries: 1, shellfish: 0, meal: 0, bandage: 0 });
  // Stand beside the pine nearest a berry bush so both read in frame.
  const pines = state.island.nodes.filter((n) => n.kind === 'pine');
  const bushes = state.island.nodes.filter((n) => n.kind === 'bush');
  let best = pines[0];
  let bestScore = Infinity;
  for (const pine of pines) {
    for (const bush of bushes) {
      const d = Math.hypot(pine.x - bush.x, pine.y - bush.y);
      if (d < bestScore) {
        bestScore = d;
        best = pine;
      }
    }
  }
  p.x = best.x - 44;
  p.y = best.y + 26;
  best.hp = 2;
  best.shake = 0.9;
  p.swing = 0.8;
  p.aim = Math.atan2(best.y - p.y, best.x - p.x);
  addPopup(state, best.x, best.y - 40, '+2 Wood', '#c8f0b0');
  state.objective = 'Gather 3 wood + 2 stone, then craft a campfire (1)';
}

function stageNight(state) {
  const p = state.player;
  state.phase = 'night';
  state.phaseTime = 12;
  state.darkness = 0.8;
  state.tide = 0.95;
  state.day = 2;
  p.health = 57;
  p.hunger = 37;
  p.torchSeconds = 30;
  stockInventory(state, { wood: 3, stone: 1, fiber: 2, berries: 0, shellfish: 1, meal: 1, bandage: 2 });
  addBuild(state, 'fire', p.x + 40, p.y + 20);
  addBuild(state, 'shelter', p.x - 96, p.y - 36);
  addBuild(state, 'wall', p.x + 128, p.y - 6);
  addBuild(state, 'wall', p.x + 128, p.y + 58);
  const wall = state.builds[2];
  wall.hp = 44;
  addCrab(state, wall.x + 40, wall.y + 4);
  addCrab(state, p.x + 250, p.y - 120);
  addCrab(state, p.x - 210, p.y + 150);
  p.swing = 0.7;
  p.aim = Math.atan2(-120, 250);
  addPopup(state, p.x, p.y - 36, 'Pinched! -7', '#ff9a8a');
  state.objective = 'Night 2 — hold the firelight!';
}

function stageBuild(state) {
  const p = state.player;
  state.phase = 'day';
  state.phaseTime = 30;
  state.darkness = 0;
  state.tide = 0.12;
  state.day = 2;
  p.health = 88;
  p.hunger = 91;
  stockInventory(state, { wood: 6, stone: 2, fiber: 3, berries: 2, shellfish: 2, meal: 0, bandage: 1 });
  addBuild(state, 'fire', p.x - 80, p.y + 36);
  addBuild(state, 'shelter', p.x - 140, p.y - 46);
  addBuild(state, 'wall', p.x + 130, p.y + 70);
  state.buildMode = 'wall';
  state.freezeGhost = true;
  state.buildGhost = { kind: 'wall', x: p.x + 130, y: p.y + 6, ok: true, problem: null };
  p.aim = Math.atan2(6, 130);
  addPopup(state, p.x, p.y - 36, '+45 Hunger', '#ffd76a');
  state.objective = 'Build walls (2) and a stilt shelter (3) before dusk';
}
