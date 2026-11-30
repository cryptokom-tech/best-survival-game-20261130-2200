// SALTBOUND tuning: view size, the day-night cycle, resource yields and
// craft recipes. Every number the game balances on lives here so the rest
// of the code reads as rules, not magic constants.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2560;
export const WORLD_H = 1700;

// One full turn of the flats: a long working day, a short warning dusk,
// a dangerous night, then dawn. Survive WIN_NIGHTS nights to win.
export const PHASE_SECONDS = { day: 80, dusk: 16, night: 64, dawn: 10 };
export const WIN_NIGHTS = 3;

export const PLAYER_SPEED = 178;
export const PLAYER_SPRINT = 262;
export const PLAYER_RADIUS = 15;
export const SWING_RANGE = 56;
export const SWING_DAMAGE = 13;
export const SWING_COOLDOWN = 0.34;

export const HUNGER_DRAIN = 0.62; // per second at rest
export const HUNGER_SPRINT_MULT = 1.8;
export const HUNGER_RAIN_MULT = 1.4;
export const STARVE_HEALTH_DRAIN = 1.5;
export const NIGHT_CHILL_DRAIN = 0.55; // away from firelight at night
export const FIRE_HEAL_RATE = 1.6; // near a lit fire while fed

export const CRAB_HEALTH = 26;
export const CRAB_SPEED = 96;
export const CRAB_PINCH_DAMAGE = 7;
export const CRAB_PINCH_COOLDOWN = 0.9;
export const CRAB_SPAWN_SECONDS = 6.5;

// What each gather node gives per finished harvest.
export const NODE_YIELDS = {
  pine: { item: 'wood', min: 2, max: 3, hits: 3, label: 'Salt pine' },
  log: { item: 'wood', min: 2, max: 2, hits: 2, label: 'Driftwood' },
  rock: { item: 'stone', min: 2, max: 3, hits: 3, label: 'Flint rock' },
  reeds: { item: 'fiber', min: 2, max: 3, hits: 2, label: 'Reed clump' },
  bush: { item: 'berries', min: 2, max: 2, hits: 1, label: 'Berry bush' },
  shells: { item: 'shellfish', min: 1, max: 2, hits: 1, label: 'Shell bed' },
};

// Craft recipes. `place` recipes enter build mode and are set down with the
// mouse; `carry` recipes go straight into the inventory; `cook` needs a lit
// campfire nearby.
export const RECIPES = [
  { id: 'fire', name: 'Campfire', key: '1', cost: { wood: 3, stone: 2 }, kind: 'place', blurb: 'Light + cooking' },
  { id: 'wall', name: 'Wooden wall', key: '2', cost: { wood: 2 }, kind: 'place', blurb: 'Blocks crabs' },
  { id: 'shelter', name: 'Stilt shelter', key: '3', cost: { wood: 6, fiber: 3 }, kind: 'place', blurb: 'Safe rest + heal' },
  { id: 'torch', name: 'Torch', key: '4', cost: { wood: 1, fiber: 1 }, kind: 'carry', blurb: 'Carried light 45s' },
  { id: 'meal', name: 'Cooked meal', key: '5', cost: { shellfish: 1 }, kind: 'cook', blurb: 'At fire: +45 hunger' },
  { id: 'bandage', name: 'Bandage', key: '6', cost: { fiber: 2 }, kind: 'carry', blurb: 'Q: +30 health' },
];

export const ITEM_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  fiber: 'Fiber',
  berries: 'Berries',
  shellfish: 'Shellfish',
  meal: 'Meal',
  bandage: 'Bandage',
  torch: 'Torch',
};

export const INVENTORY_ORDER = ['wood', 'stone', 'fiber', 'berries', 'shellfish', 'meal', 'bandage'];

export const BUILD_HEALTH = { fire: 40, wall: 70, shelter: 140 };
export const FIRE_LIGHT_RADIUS = 210;
export const TORCH_LIGHT_RADIUS = 150;
export const TORCH_SECONDS = 45;
export const SHELTER_HEAL_RATE = 2.2;
