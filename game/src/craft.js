// Crafting and building: what recipes cost, whether the castaway can
// afford them, and where placed builds may stand. A build is a small
// record {kind, x, y, hp}; render.js draws it and actors.js chews it.

import { RECIPES, BUILD_HEALTH } from './config.js';
import { isDryLand } from './world.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

export function canAfford(inventory, recipe) {
  return Object.entries(recipe.cost).every(([item, amount]) => (inventory[item] ?? 0) >= amount);
}

export function payCost(inventory, recipe) {
  for (const [item, amount] of Object.entries(recipe.cost)) {
    inventory[item] = (inventory[item] ?? 0) - amount;
  }
}

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([item, amount]) => `${amount} ${item}`)
    .join(' + ');
}

// A build needs dry ground, clear of other builds and gather nodes, and
// within reach of the castaway who is placing it.
export function placementProblem(state, x, y) {
  if (!isDryLand(state.island, x, y, state.tide)) return 'Needs dry ground';
  if (Math.hypot(x - state.player.x, y - state.player.y) > 170) return 'Too far away';
  if (state.builds.some((b) => b.hp > 0 && Math.hypot(b.x - x, b.y - y) < 46)) return 'Blocked';
  if (state.island.nodes.some((n) => n.hp > 0 && Math.hypot(n.x - x, n.y - y) < 40)) return 'Blocked';
  return null;
}

export function placeBuild(state, kind, x, y) {
  const build = { kind, x, y, hp: BUILD_HEALTH[kind], born: state.time };
  state.builds.push(build);
  state.player.stats.built++;
  return build;
}

export function litFires(builds) {
  return builds.filter((b) => b.kind === 'fire' && b.hp > 0);
}
