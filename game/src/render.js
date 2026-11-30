// Drawing the flats: water, sand and grass, gather nodes, builds, the
// castaway and the crabs, then dusk, night darkness with firelight holes,
// and rain. Everything is canvas shapes in one painter's order, sorted by
// depth, so the world reads at a glance even shrunk into a thumbnail.

import { VIEW_W, VIEW_H, FIRE_LIGHT_RADIUS, TORCH_LIGHT_RADIUS } from './config.js';
import { terrainAt } from './world.js';

const CELL = 32;

export function drawScene(ctx, state) {
  const cam = state.camera;
  drawWater(ctx, state);
  drawTerrain(ctx, state);
  drawDecoration(ctx, state);
  const drawables = [];
  for (const node of state.island.nodes) drawables.push({ y: node.y, draw: () => drawNode(ctx, state, node) });
  for (const build of state.builds) if (build.hp > 0) drawables.push({ y: build.y, draw: () => drawBuild(ctx, state, build) });
  for (const crab of state.crabs) drawables.push({ y: crab.y, draw: () => drawCrab(ctx, state, crab) });
  drawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();
  if (state.buildMode) drawBuildGhost(ctx, state);
  drawPopups(ctx, state);
  drawSkyLight(ctx, state);
  if (state.raining) drawRain(ctx, state);
  void cam;
}

function worldToScreen(state, x, y) {
  return { x: x - state.camera.x, y: y - state.camera.y };
}

function drawWater(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1d5f7a');
  grad.addColorStop(1, '#123c55');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(180,225,240,0.25)';
  ctx.lineWidth = 2;
  const t = state.time;
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 173 + t * 22) % (VIEW_W + 120)) - 60;
    const wy = (i * 97) % VIEW_H;
    ctx.beginPath();
    ctx.arc(wx, wy, 16 + (i % 4) * 5, Math.PI * 1.08, Math.PI * 1.55);
    ctx.stroke();
  }
}

function cellShade(x, y, base) {
  const hash = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
  return hash;
}

function drawTerrain(ctx, state) {
  const cam = state.camera;
  const startX = Math.floor(cam.x / CELL) * CELL;
  const startY = Math.floor(cam.y / CELL) * CELL;
  for (let wy = startY; wy < cam.y + VIEW_H + CELL; wy += CELL) {
    for (let wx = startX; wx < cam.x + VIEW_W + CELL; wx += CELL) {
      const ground = terrainAt(state.island, wx + CELL / 2, wy + CELL / 2, state.tide);
      if (ground === 'deep' || ground === 'water') continue;
      const shade = cellShade(wx, wy);
      const sx = wx - cam.x;
      const sy = wy - cam.y;
      if (ground === 'sand') ctx.fillStyle = shade > 0.5 ? '#e6cf9a' : '#dec48c';
      else if (ground === 'grass') ctx.fillStyle = shade > 0.5 ? '#6fae5e' : '#65a356';
      else ctx.fillStyle = shade > 0.5 ? '#7fb96b' : '#74ad60';
      ctx.fillRect(sx, sy, CELL + 1, CELL + 1);
      // Foam lip where sand meets the sea.
      if (ground === 'sand') {
        const below = terrainAt(state.island, wx + CELL / 2, wy + CELL + 6, state.tide);
        if (below === 'water' || below === 'deep') {
          ctx.fillStyle = 'rgba(240,250,252,0.85)';
          ctx.fillRect(sx, sy + CELL - 5, CELL + 1, 4);
        }
      }
    }
  }
}

function drawDecoration(ctx, state) {
  const cam = state.camera;
  for (const d of state.island.decor) {
    const sx = d.x - cam.x;
    const sy = d.y - cam.y;
    if (sx < -20 || sy < -20 || sx > VIEW_W + 20 || sy > VIEW_H + 20) continue;
    if (d.kind === 'pebble') {
      ctx.fillStyle = d.tint > 0.5 ? '#cbb37f' : '#bfa672';
      ctx.beginPath();
      ctx.ellipse(sx, sy, d.size, d.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = d.tint > 0.5 ? '#4e8a42' : '#578f47';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 3, sy - d.size);
      ctx.moveTo(sx + 2, sy);
      ctx.lineTo(sx + 4, sy - d.size - 2);
      ctx.stroke();
    }
  }
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(20,35,25,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawNode(ctx, state, node) {
  const { x: sx, y: sy } = worldToScreen(state, node.x, node.y);
  if (sx < -70 || sy < -90 || sx > VIEW_W + 70 || sy > VIEW_H + 70) return;
  const shakeX = node.shake > 0 ? Math.sin(state.time * 60) * 3 * node.shake : 0;
  const sway = Math.sin(state.time * 1.4 + node.sway) * 1.6;
  ctx.save();
  ctx.translate(sx + shakeX, sy);
  if (node.hp <= 0 && node.kind !== 'bush' && node.kind !== 'shells') drawRemnant(ctx, node.kind);
  else if (node.kind === 'pine') drawPine(ctx, sway, node.hp);
  else if (node.kind === 'log') drawLog(ctx, node.hp);
  else if (node.kind === 'rock') drawRock(ctx, node.hp);
  else if (node.kind === 'reeds') drawReeds(ctx, sway, node.hp);
  else if (node.kind === 'bush') drawBush(ctx, node.hp);
  else if (node.kind === 'shells') drawShells(ctx, state, node);
  ctx.restore();
  if (node.hp > 0 && node.hp < 3 && node.kind !== 'bush' && node.kind !== 'shells') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(sx - 14, sy - 52, 28, 5);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(sx - 14, sy - 52, 28 * (node.hp / 3), 5);
  }
}

function drawPine(ctx, sway, hp) {
  shadow(ctx, 4, 10, 26, 9);
  ctx.fillStyle = '#6d4a2f';
  ctx.fillRect(-4, -16, 8, 24);
  const layers = [
    [-30, '#2e6b3e'],
    [-46, '#35784a'],
    [-60, '#3f8a55'],
  ];
  for (const [top, color] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-24 + sway, top + 22);
    ctx.lineTo(0 + sway, top - 8);
    ctx.lineTo(24 + sway, top + 22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,220,0.18)';
  ctx.beginPath();
  ctx.ellipse(-7 + sway, -52, 8, 14, 0.3, 0, Math.PI * 2);
  ctx.fill();
  if (hp <= 1) {
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, -14);
    ctx.lineTo(2, -4);
    ctx.stroke();
  }
}

function drawRemnant(ctx, kind) {
  // What a harvested node leaves behind: a stump, splinters, rubble.
  shadow(ctx, 0, 8, 16, 6);
  if (kind === 'pine') {
    ctx.fillStyle = '#6d4a2f';
    ctx.fillRect(-6, -8, 12, 14);
    ctx.fillStyle = '#c8a878';
    ctx.beginPath();
    ctx.ellipse(0, -8, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'log') {
    ctx.fillStyle = '#a8845a';
    ctx.beginPath();
    ctx.ellipse(-6, 2, 10, 4, 0.3, 0, Math.PI * 2);
    ctx.ellipse(8, 4, 7, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'rock') {
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath();
    ctx.ellipse(-5, 4, 7, 4, 0, 0, Math.PI * 2);
    ctx.ellipse(6, 5, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#7a9a5f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.lineTo(-8, -4);
    ctx.moveTo(4, 6);
    ctx.lineTo(6, -3);
    ctx.stroke();
  }
}

function drawLog(ctx, hp) {
  shadow(ctx, 0, 8, 26, 8);
  ctx.fillStyle = '#8a6a45';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 10, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8a878';
  ctx.beginPath();
  ctx.ellipse(-22, -2, 6, 8, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6d4a2f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-22, -2, 3, 4, -0.12, 0, Math.PI * 2);
  ctx.stroke();
  if (hp <= 1) {
    ctx.strokeStyle = '#5d3f27';
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(0, 4);
    ctx.stroke();
  }
}

function drawRock(ctx, hp) {
  shadow(ctx, 0, 10, 24, 8);
  ctx.fillStyle = '#8d97a3';
  ctx.beginPath();
  ctx.moveTo(-22, 8);
  ctx.lineTo(-14, -12);
  ctx.lineTo(2, -20);
  ctx.lineTo(18, -8);
  ctx.lineTo(22, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9b4c0';
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(2, -20);
  ctx.lineTo(8, -4);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
  if (hp <= 1) {
    ctx.strokeStyle = '#5d6773';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(4, -2);
    ctx.lineTo(0, 6);
    ctx.stroke();
  }
}

function drawReeds(ctx, sway, hp) {
  shadow(ctx, 0, 8, 18, 6);
  ctx.strokeStyle = '#4e9a5f';
  ctx.lineWidth = 3;
  const blades = hp > 0 ? 7 : 3;
  for (let i = 0; i < blades; i++) {
    const bx = -12 + i * 4;
    ctx.beginPath();
    ctx.moveTo(bx, 6);
    ctx.quadraticCurveTo(bx + sway, -14, bx + sway * 2 + (i % 3) - 1, -26 - (i % 3) * 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a5a36';
  ctx.beginPath();
  ctx.ellipse(2 + sway, -24, 3, 7, 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, hp) {
  shadow(ctx, 0, 8, 22, 7);
  ctx.fillStyle = '#3c7a44';
  for (const [bx, by, r] of [[-12, -6, 13], [10, -8, 14], [0, -16, 15]]) {
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#4c8f52';
  ctx.beginPath();
  ctx.arc(-4, -14, 9, 0, Math.PI * 2);
  ctx.fill();
  if (hp > 0) {
    ctx.fillStyle = '#d94f5c';
    for (const [bx, by] of [[-12, -10], [4, -20], [12, -6], [-2, -8], [8, -14]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawShells(ctx, state, node) {
  const ground = terrainAt(state.island, node.x, node.y, state.tide);
  if (ground === 'water' || ground === 'deep') return; // drowned at high tide
  shadow(ctx, 0, 6, 18, 6);
  ctx.fillStyle = '#d9c08a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (node.hp > 0) {
    ctx.fillStyle = '#f2e3c2';
    for (const [bx, by] of [[-9, -2], [0, -4], [9, -1]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}

function drawBuild(ctx, state, build) {
  const { x: sx, y: sy } = worldToScreen(state, build.x, build.y);
  if (sx < -90 || sy < -110 || sx > VIEW_W + 90 || sy > VIEW_H + 90) return;
  ctx.save();
  ctx.translate(sx, sy);
  if (build.kind === 'fire') drawCampfire(ctx, state);
  else if (build.kind === 'wall') drawWall(ctx, build);
  else if (build.kind === 'shelter') drawShelter(ctx, state, build);
  ctx.restore();
  const maxHp = { fire: 40, wall: 70, shelter: 140 }[build.kind];
  if (build.hp < maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(sx - 20, sy - 66, 40, 5);
    ctx.fillStyle = '#8fd07a';
    ctx.fillRect(sx - 20, sy - 66, 40 * (build.hp / maxHp), 5);
  }
}

function drawCampfire(ctx, state) {
  shadow(ctx, 0, 8, 22, 7);
  ctx.fillStyle = '#7d8794';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 16, Math.sin(a) * 7 + 2, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6d4a2f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, 4);
  ctx.lineTo(10, -2);
  ctx.moveTo(12, 4);
  ctx.lineTo(-10, -2);
  ctx.stroke();
  const flick = Math.sin(state.time * 11) * 2 + Math.sin(state.time * 23) * 1.4;
  const flame = (w, h, color, lean) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w, 2);
    ctx.quadraticCurveTo(-w * 0.4 + lean, -h * 0.6, lean, -h + flick);
    ctx.quadraticCurveTo(w * 0.4 + lean, -h * 0.6, w, 2);
    ctx.quadraticCurveTo(0, 6, -w, 2);
    ctx.fill();
  };
  flame(13, 30, '#e8641e', 1);
  flame(9, 23, '#f59a23', -1);
  flame(5, 15, '#ffd76a', 0);
  ctx.fillStyle = 'rgba(255,180,60,0.85)';
  for (let i = 0; i < 4; i++) {
    const rise = (state.time * 26 + i * 17) % 34;
    ctx.beginPath();
    ctx.arc(Math.sin(state.time * 3 + i * 2.1) * 6, -8 - rise, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWall(ctx, build) {
  shadow(ctx, 0, 10, 26, 7);
  ctx.fillStyle = '#8a6a45';
  ctx.fillRect(-26, -26, 52, 34);
  ctx.fillStyle = '#75572f';
  ctx.fillRect(-26, -26, 52, 6);
  ctx.fillRect(-26, -10, 52, 5);
  ctx.fillStyle = '#5d3f27';
  ctx.fillRect(-26, -30, 7, 38);
  ctx.fillRect(19, -30, 7, 38);
  ctx.fillStyle = '#a8845a';
  ctx.fillRect(-26, -30, 7, 4);
  ctx.fillRect(19, -30, 7, 4);
  if (build.hp < 35) {
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -24);
    ctx.lineTo(-2, -8);
    ctx.lineTo(-10, 4);
    ctx.stroke();
  }
}

function drawShelter(ctx, state, build) {
  shadow(ctx, 0, 16, 44, 11);
  ctx.strokeStyle = '#6d4a2f';
  ctx.lineWidth = 5;
  for (const lx of [-30, 30]) {
    ctx.beginPath();
    ctx.moveTo(lx, 14);
    ctx.lineTo(lx, -18);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a6a45';
  ctx.fillRect(-36, -22, 72, 8);
  const inside = Math.hypot(state.player.x - build.x, state.player.y - build.y) < 58;
  ctx.save();
  if (inside) ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.moveTo(-46, -20);
  ctx.lineTo(0, -58);
  ctx.lineTo(46, -20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a8843f';
  ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 12, -22);
    ctx.lineTo(i * 4, -54);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(24, -30, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const { x: sx, y: sy } = worldToScreen(state, p.x, p.y);
  shadow(ctx, sx, sy + 14, 15, 6);
  const step = Math.sin(p.walkPhase) * 4;
  const bob = Math.abs(Math.sin(p.walkPhase)) * 1.6;
  ctx.save();
  ctx.translate(sx, sy - bob);
  ctx.fillStyle = '#3b4a5a';
  ctx.fillRect(-8 + step * 0.4, 4, 6, 11);
  ctx.fillRect(2 - step * 0.4, 4, 6, 11);
  ctx.fillStyle = '#1f7a8c';
  ctx.beginPath();
  ctx.ellipse(0, -4, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(0, -20, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6cf9a';
  ctx.beginPath();
  ctx.ellipse(0, -25, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-6, -31, 12, 6);
  // Tool arm swings toward the mouse aim.
  const swingAngle = p.aim + (p.swing > 0 ? Math.sin((1 - p.swing) * Math.PI) * 1.5 - 0.7 : 0.25);
  const hx = Math.cos(swingAngle) * 16;
  const hy = Math.sin(swingAngle) * 16 - 6;
  ctx.strokeStyle = '#f2c79b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a45';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(swingAngle) * 12, hy + Math.sin(swingAngle) * 12);
  ctx.stroke();
  ctx.fillStyle = '#a9b4c0';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(swingAngle) * 14, hy + Math.sin(swingAngle) * 14, 4, 0, Math.PI * 2);
  ctx.fill();
  if (p.torchSeconds > 0) {
    ctx.fillStyle = '#f59a23';
    ctx.beginPath();
    ctx.arc(-12, -16, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(-12, -17, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(230,50,50,${0.45 * p.hurtFlash})`;
    ctx.beginPath();
    ctx.ellipse(0, -8, 14, 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCrab(ctx, state, crab) {
  const { x: sx, y: sy } = worldToScreen(state, crab.x, crab.y);
  if (sx < -60 || sy < -60 || sx > VIEW_W + 60 || sy > VIEW_H + 60) return;
  shadow(ctx, sx, sy + 10, 20, 7);
  ctx.save();
  ctx.translate(sx, sy);
  const toward = Math.atan2(state.player.y - crab.y, state.player.x - crab.x);
  ctx.rotate(Math.max(-0.5, Math.min(0.5, Math.sin(toward) * 0.3)));
  ctx.strokeStyle = '#a03d2a';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const wig = Math.sin(crab.scuttle + i * 1.7) * 3;
    ctx.beginPath();
    ctx.moveTo(-14, -2 + i * 5);
    ctx.lineTo(-24, 2 + i * 5 + wig);
    ctx.moveTo(14, -2 + i * 5);
    ctx.lineTo(24, 2 + i * 5 - wig);
    ctx.stroke();
  }
  ctx.fillStyle = crab.flash > 0 ? '#ffd9c9' : '#c0502f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = crab.flash > 0 ? '#fff0e4' : '#d96a42';
  ctx.beginPath();
  ctx.ellipse(0, -3, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    const clawY = -12 + Math.sin(crab.scuttle * 0.7 + side) * 2;
    ctx.fillStyle = '#b54427';
    ctx.beginPath();
    ctx.ellipse(side * 17, clawY, 8, 6, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8f3018';
    ctx.beginPath();
    ctx.ellipse(side * 21, clawY - 3, 4, 3, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.arc(-5, -11, 2.2, 0, Math.PI * 2);
  ctx.arc(5, -11, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (crab.hp < 26) {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(sx - 15, sy - 30, 30, 4);
    ctx.fillStyle = '#e8641e';
    ctx.fillRect(sx - 15, sy - 30, 30 * (crab.hp / 26), 4);
  }
}

function drawBuildGhost(ctx, state) {
  const ghost = state.buildGhost;
  if (!ghost) return;
  const { x: sx, y: sy } = worldToScreen(state, ghost.x, ghost.y);
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.translate(sx, sy);
  if (ghost.kind === 'fire') drawCampfire(ctx, state);
  else if (ghost.kind === 'wall') drawWall(ctx, { hp: 70 });
  else if (ghost.kind === 'shelter') drawShelter(ctx, state, { x: ghost.x, y: ghost.y });
  ctx.restore();
  ctx.strokeStyle = ghost.ok ? '#8fd07a' : '#e6503c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8, 30, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPopups(ctx, state) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif';
  for (const pop of state.popups) {
    const { x: sx, y: sy } = worldToScreen(state, pop.x, pop.y - pop.age * 34);
    ctx.globalAlpha = Math.max(0, 1 - pop.age / 1.4);
    ctx.fillStyle = 'rgba(10,20,15,0.55)';
    ctx.fillText(pop.text, sx + 1.5, sy + 1.5);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, sx, sy);
  }
  ctx.globalAlpha = 1;
}

// Dusk warms the scene; night lays a dark sheet with firelight punched
// through it, so safety is literally the lit ground.
function drawSkyLight(ctx, state) {
  const darkness = state.darkness;
  if (state.phase === 'dusk') {
    ctx.fillStyle = 'rgba(240,120,40,0.14)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (darkness <= 0.02) return;
  const overlay = drawSkyLight.canvas ?? (drawSkyLight.canvas = document.createElement('canvas'));
  overlay.width = VIEW_W;
  overlay.height = VIEW_H;
  const octx = overlay.getContext('2d');
  octx.clearRect(0, 0, VIEW_W, VIEW_H);
  octx.fillStyle = `rgba(5,10,26,${darkness})`;
  octx.fillRect(0, 0, VIEW_W, VIEW_H);
  octx.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, radius, strength) => {
    const { x: sx, y: sy } = worldToScreen(state, wx, wy);
    const grad = octx.createRadialGradient(sx, sy, 10, sx, sy, radius);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(sx, sy, radius, 0, Math.PI * 2);
    octx.fill();
  };
  for (const build of state.builds) {
    if (build.hp <= 0) continue;
    if (build.kind === 'fire') punch(build.x, build.y, FIRE_LIGHT_RADIUS + Math.sin(state.time * 9) * 8, 0.96);
    if (build.kind === 'shelter') punch(build.x + 24, build.y - 30, 95, 0.7);
  }
  if (state.player.torchSeconds > 0) punch(state.player.x, state.player.y, TORCH_LIGHT_RADIUS, 0.9);
  punch(state.player.x, state.player.y, 95, 0.35);
  octx.globalCompositeOperation = 'source-over';
  ctx.drawImage(overlay, 0, 0);
}

function drawRain(ctx, state) {
  ctx.strokeStyle = 'rgba(190,220,240,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const rx = (i * 149 + state.time * 260) % VIEW_W;
    const ry = (i * 211 + state.time * 640) % VIEW_H;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 5, ry + 15);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(60,90,120,0.12)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
