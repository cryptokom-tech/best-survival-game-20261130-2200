// The heads-up display: labelled health and hunger bars, a sun-and-moon
// day dial, the inventory strip, the craft panel, the current objective,
// and the title, pause, game-over and win screens. Panels use the same
// weathered-wood and parchment palette as the world so the HUD belongs
// to the flats instead of floating over them.

import { VIEW_W, VIEW_H, RECIPES, INVENTORY_ORDER, ITEM_LABELS, WIN_NIGHTS } from './config.js';
import { canAfford, costText } from './craft.js';

export function drawHud(ctx, state) {
  drawVitals(ctx, state);
  drawDayDial(ctx, state);
  drawObjective(ctx, state);
  drawInventory(ctx, state);
  drawCraftPanel(ctx, state);
  drawThreatArrows(ctx, state);
  if (state.buildMode) drawBuildHint(ctx, state);
  if (state.screen === 'title') drawTitleScreen(ctx, state);
  if (state.screen === 'paused') drawPauseScreen(ctx);
  if (state.screen === 'over') drawEndScreen(ctx, state, false);
  if (state.screen === 'win') drawEndScreen(ctx, state, true);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(24,32,26,0.78)';
  ctx.strokeStyle = 'rgba(230,207,154,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function drawVitals(ctx, state) {
  const p = state.player;
  panel(ctx, 16, 14, 296, 92);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2e3c2';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('SALTBOUND', 30, 38);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3c8';
  ctx.fillText(`Day ${state.day} of ${WIN_NIGHTS} — survive the nights`, 146, 38);
  drawBar(ctx, 30, 48, 268, 17, p.health, '#d94f4f', '#7a2b2b', 'HEALTH');
  drawBar(ctx, 30, 72, 268, 17, p.hunger, '#f0a832', '#7a5a1e', 'HUNGER');
  if (p.hunger <= 0) {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('STARVING — eat something!', 30, 102);
  } else if (state.phase === 'night' && !state.nearFire && !state.inShelter) {
    ctx.fillStyle = '#9fc4e8';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('Night chill — get to firelight', 30, 102);
  }
}

function drawBar(ctx, x, y, w, h, value, fill, empty, label) {
  ctx.fillStyle = empty;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, (w * value) / 100), h, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + 13);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(value)), x + w - 8, y + 13);
  ctx.textAlign = 'left';
}

function drawDayDial(ctx, state) {
  const cx = VIEW_W - 78;
  const cy = 62;
  panel(ctx, cx - 52, 14, 104, 96);
  ctx.strokeStyle = 'rgba(242,227,194,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, 0, Math.PI * 2);
  ctx.stroke();
  const frac = state.phaseFrac;
  const phaseBase = { dawn: 0, day: 0.08, dusk: 0.55, night: 0.66 }[state.phase];
  const angle = Math.PI * (phaseBase + frac * 0.24) + Math.PI;
  const isNight = state.phase === 'night';
  const ox = cx + Math.cos(angle) * 30;
  const oy = cy + Math.sin(angle) * 30;
  if (isNight) {
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(ox, oy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(24,32,26,1)';
    ctx.beginPath();
    ctx.arc(ox + 4, oy - 2, 6.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(ox, oy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0a832';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * 12, oy + Math.sin(a) * 12);
      ctx.lineTo(ox + Math.cos(a) * 16, oy + Math.sin(a) * 16);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#f2e3c2';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = { day: 'DAY', dusk: 'DUSK', night: `NIGHT ${state.day}`, dawn: 'DAWN' }[state.phase];
  ctx.fillText(label, cx, 102);
  ctx.textAlign = 'left';
}

function drawObjective(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  const text = state.objective;
  const w = ctx.measureText(text).width + 34;
  panel(ctx, (VIEW_W - w) / 2, 14, w, 34);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(text, VIEW_W / 2, 37);
  ctx.textAlign = 'left';
}

function drawInventory(ctx, state) {
  const inv = state.player.inventory;
  const slot = 62;
  const totalW = INVENTORY_ORDER.length * slot + 16;
  const x0 = (VIEW_W - totalW) / 2;
  const y0 = VIEW_H - 86;
  panel(ctx, x0, y0, totalW, 74);
  INVENTORY_ORDER.forEach((item, i) => {
    const x = x0 + 8 + i * slot;
    const y = y0 + 8;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(x, y, slot - 6, 58, 7);
    ctx.fill();
    drawItemIcon(ctx, item, x + (slot - 6) / 2, y + 22);
    ctx.fillStyle = '#f2e3c2';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(inv[item] ?? 0), x + (slot - 6) / 2, y + 50);
    ctx.font = '9px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3c8';
    ctx.fillText(ITEM_LABELS[item].toUpperCase(), x + (slot - 6) / 2, y + 60 - 0);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(242,227,194,0.85)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('F eat berries · G eat meal · Q bandage', x0 + 10, y0 - 8);
}

export function drawItemIcon(ctx, item, cx, cy) {
  ctx.save();
  ctx.translate(cx, cy);
  if (item === 'wood') {
    ctx.fillStyle = '#8a6a45';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 5.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8a878';
    ctx.beginPath();
    ctx.ellipse(-10, 0, 3.4, 4.6, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath();
    ctx.moveTo(-11, 7);
    ctx.lineTo(-6, -7);
    ctx.lineTo(4, -10);
    ctx.lineTo(11, -2);
    ctx.lineTo(12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c3ccd6';
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.lineTo(4, -10);
    ctx.lineTo(6, -1);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'fiber') {
    ctx.strokeStyle = '#5da862';
    ctx.lineWidth = 2.6;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 9);
      ctx.quadraticCurveTo(i * 6, -2, i * 7 + 2, -11);
      ctx.stroke();
    }
  } else if (item === 'berries') {
    ctx.fillStyle = '#3c7a44';
    ctx.beginPath();
    ctx.arc(0, 2, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0506a';
    for (const [bx, by] of [[-5, 0], [3, -4], [5, 4], [-2, 5]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item === 'shellfish') {
    ctx.fillStyle = '#f2e3c2';
    ctx.beginPath();
    ctx.arc(0, 4, 10, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -5);
    ctx.moveTo(-5, 4);
    ctx.lineTo(-7, -2);
    ctx.moveTo(5, 4);
    ctx.lineTo(7, -2);
    ctx.stroke();
  } else if (item === 'meal') {
    ctx.fillStyle = '#7d8794';
    ctx.beginPath();
    ctx.ellipse(0, 5, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a24a';
    ctx.beginPath();
    ctx.ellipse(0, 1, 9, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-3, -4);
    ctx.quadraticCurveTo(-5, -8, -3, -11);
    ctx.moveTo(3, -4);
    ctx.quadraticCurveTo(1, -8, 3, -11);
    ctx.stroke();
  } else if (item === 'bandage') {
    ctx.fillStyle = '#f5efe2';
    ctx.beginPath();
    ctx.roundRect(-11, -5, 22, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#e8dcc4';
    ctx.fillRect(-3, -5, 6, 10);
    ctx.fillStyle = '#d94f4f';
    ctx.fillRect(-1.2, -3, 2.4, 6);
    ctx.fillRect(-3, -1.2, 6, 2.4);
  }
  ctx.restore();
}

function drawCraftPanel(ctx, state) {
  const x = VIEW_W - 252;
  const y = 126;
  panel(ctx, x, y, 236, RECIPES.length * 44 + 38);
  ctx.fillStyle = '#f2e3c2';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('CRAFT & BUILD', x + 14, y + 24);
  RECIPES.forEach((recipe, i) => {
    const ry = y + 34 + i * 44;
    const afford = canAfford(state.player.inventory, recipe);
    const active = state.buildMode === recipe.id;
    ctx.fillStyle = active ? 'rgba(255,215,106,0.22)' : afford ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.roundRect(x + 8, ry, 220, 40, 7);
    ctx.fill();
    ctx.fillStyle = afford ? '#ffffff' : '#9aa5a0';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`${recipe.key}  ${recipe.name}`, x + 16, ry + 17);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = afford ? '#cfe3c8' : '#7d8a84';
    ctx.fillText(`${costText(recipe)} — ${recipe.blurb}`, x + 16, ry + 32);
  });
}

function drawThreatArrows(ctx, state) {
  if (state.phase !== 'night') return;
  for (const crab of state.crabs) {
    const sx = crab.x - state.camera.x;
    const sy = crab.y - state.camera.y;
    if (sx > 30 && sx < VIEW_W - 30 && sy > 30 && sy < VIEW_H - 30) continue;
    const ex = Math.max(26, Math.min(VIEW_W - 26, sx));
    const ey = Math.max(26, Math.min(VIEW_H - 26, sy));
    const angle = Math.atan2(sy - ey, sx - ex);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(217,79,60,0.9)';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawBuildHint(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  const text = state.buildGhost && !state.buildGhost.ok
    ? state.buildGhost.problem
    : 'Click to place · Esc to cancel';
  const w = ctx.measureText(text).width + 30;
  panel(ctx, (VIEW_W - w) / 2, VIEW_H - 140, w, 32);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(text, VIEW_W / 2, VIEW_H - 119);
  ctx.textAlign = 'left';
}

function drawTitleScreen(ctx, state) {
  ctx.fillStyle = 'rgba(6,16,22,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 76px Georgia, serif';
  ctx.fillText('SALTBOUND', VIEW_W / 2, 190);
  ctx.fillStyle = '#f2e3c2';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Three tides on the drowned flats', VIEW_W / 2, 228);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#e8f0e2';
  const lines = [
    'Gather driftwood, stone, reeds, berries and shellfish by day.',
    'Craft a campfire, walls and a stilt shelter before dusk.',
    'At night the tide rises and the crabs come ashore — hold the firelight.',
    '',
    'Move WASD · Gather / fight: mouse click · Craft: 1–6 · Eat: F / G · Bandage: Q',
    'Survive 3 nights to win.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 290 + i * 28));
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to wash ashore', VIEW_W / 2, 510);
  void state;
  ctx.textAlign = 'left';
}

function drawPauseScreen(ctx) {
  ctx.fillStyle = 'rgba(6,16,22,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e3c2';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('Paused', VIEW_W / 2, VIEW_H / 2);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press P to keep surviving', VIEW_W / 2, VIEW_H / 2 + 38);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(20,40,24,0.6)' : 'rgba(30,10,10,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ff9a8a';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(won ? 'Three tides endured' : 'The flats take you', VIEW_W / 2, 240);
  ctx.fillStyle = '#f2e3c2';
  ctx.font = '19px system-ui, sans-serif';
  const s = state.player.stats;
  ctx.fillText(
    `Nights survived: ${won ? WIN_NIGHTS : state.day - 1} · Gathered: ${s.gathered} · Built: ${s.built} · Crabs defeated: ${s.crabsDefeated}`,
    VIEW_W / 2,
    292,
  );
  ctx.fillText(won ? 'A sail on the horizon. You are saved.' : 'Press R to wash ashore again.', VIEW_W / 2, 332);
  ctx.textAlign = 'left';
}
