// Ember Isle — canvas rendering: the island, its creatures, the night
// lighting, and every HUD element. No assets: everything is drawn.
import { WORLD, VIEW, PLAYER, COLORS, COST } from './config.js';
import { darkness, dayClock, isNight, onIsland } from './world.js';

let lightCanvas = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function tree(ctx, t, time) {
  const sway = Math.sin(time * 0.9 + t.sway) * 1.5;
  ctx.fillStyle = COLORS.trunk;
  ctx.fillRect(t.x - 3 * t.s, t.y - 6 * t.s, 6 * t.s, 14 * t.s);
  if (t.kind === 'pine') {
    ctx.fillStyle = COLORS.pineDark;
    ctx.beginPath();
    ctx.moveTo(t.x - 20 * t.s + sway, t.y - 4 * t.s);
    ctx.lineTo(t.x + sway * 0.5, t.y - 46 * t.s);
    ctx.lineTo(t.x + 20 * t.s + sway, t.y - 4 * t.s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.pine;
    ctx.beginPath();
    ctx.moveTo(t.x - 15 * t.s + sway, t.y - 16 * t.s);
    ctx.lineTo(t.x + sway * 0.5, t.y - 52 * t.s);
    ctx.lineTo(t.x + 15 * t.s + sway, t.y - 16 * t.s);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = COLORS.oak;
    circle(ctx, t.x - 10 * t.s + sway, t.y - 18 * t.s, 13 * t.s);
    circle(ctx, t.x + 10 * t.s + sway, t.y - 18 * t.s, 13 * t.s);
    circle(ctx, t.x + sway, t.y - 30 * t.s, 15 * t.s);
    ctx.fillStyle = COLORS.leaf;
    circle(ctx, t.x - 6 * t.s + sway, t.y - 22 * t.s, 8 * t.s);
    circle(ctx, t.x + 7 * t.s + sway, t.y - 26 * t.s, 7 * t.s);
  }
  // Chop marks when damaged.
  if (t.hp < t.maxHp) {
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(t.x - 2, t.y - 4, 4, 3);
  }
}

function rock(ctx, r) {
  ctx.fillStyle = COLORS.rockDark;
  ctx.beginPath();
  ctx.moveTo(r.x - 18 * r.s, r.y + 8 * r.s);
  ctx.lineTo(r.x - 12 * r.s, r.y - 12 * r.s);
  ctx.lineTo(r.x + 4 * r.s, r.y - 16 * r.s);
  ctx.lineTo(r.x + 18 * r.s, r.y - 4 * r.s);
  ctx.lineTo(r.x + 14 * r.s, r.y + 10 * r.s);
  ctx.lineTo(r.x - 6 * r.s, r.y + 12 * r.s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.rock;
  ctx.beginPath();
  ctx.moveTo(r.x - 12 * r.s, r.y + 4 * r.s);
  ctx.lineTo(r.x - 8 * r.s, r.y - 10 * r.s);
  ctx.lineTo(r.x + 6 * r.s, r.y - 12 * r.s);
  ctx.lineTo(r.x + 12 * r.s, r.y - 2 * r.s);
  ctx.lineTo(r.x + 6 * r.s, r.y + 6 * r.s);
  ctx.lineTo(r.x - 6 * r.s, r.y + 8 * r.s);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.strokeStyle = '#4a4a52';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r.x - 4, r.y - 8);
    ctx.lineTo(r.x + 2, r.y + 2);
    ctx.lineTo(r.x - 2, r.y + 8);
    ctx.stroke();
  }
}

function bush(ctx, b) {
  ctx.fillStyle = COLORS.leaf;
  circle(ctx, b.x - 9 * b.s, b.y - 4 * b.s, 10 * b.s);
  circle(ctx, b.x + 9 * b.s, b.y - 4 * b.s, 10 * b.s);
  circle(ctx, b.x, b.y - 10 * b.s, 12 * b.s);
  ctx.fillStyle = COLORS.berry;
  const spots = [[-9, -6], [8, -8], [0, -14], [10, -2], [-4, -12]];
  for (let i = 0; i < Math.min(b.berries, spots.length); i++) {
    circle(ctx, b.x + spots[i][0] * b.s, b.y + spots[i][1] * b.s, 3 * b.s);
  }
}

function campfire(ctx, s, time) {
  // Stone ring.
  ctx.fillStyle = COLORS.rockDark;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    circle(ctx, s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 10, 4.5);
  }
  // Logs.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y + 2);
  ctx.lineTo(s.x + 10, s.y - 4);
  ctx.moveTo(s.x + 10, s.y + 2);
  ctx.lineTo(s.x - 10, s.y - 4);
  ctx.stroke();
  // Flame, flickering with time.
  const f = 1 + Math.sin(time * 11 + s.x) * 0.14 + Math.sin(time * 23) * 0.08;
  ctx.fillStyle = COLORS.fire;
  ctx.beginPath();
  ctx.moveTo(s.x - 9 * f, s.y);
  ctx.quadraticCurveTo(s.x - 5 * f, s.y - 22 * f, s.x, s.y - 28 * f);
  ctx.quadraticCurveTo(s.x + 5 * f, s.y - 22 * f, s.x + 9 * f, s.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.fireCore;
  ctx.beginPath();
  ctx.moveTo(s.x - 5 * f, s.y);
  ctx.quadraticCurveTo(s.x - 3 * f, s.y - 12 * f, s.x, s.y - 16 * f);
  ctx.quadraticCurveTo(s.x + 3 * f, s.y - 12 * f, s.x + 5 * f, s.y);
  ctx.closePath();
  ctx.fill();
}

function shelter(ctx, s) {
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath();
  ctx.moveTo(s.x - 26, s.y + 12);
  ctx.lineTo(s.x, s.y - 26);
  ctx.lineTo(s.x + 26, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6b4f30';
  ctx.beginPath();
  ctx.moveTo(s.x - 26, s.y + 12);
  ctx.lineTo(s.x, s.y - 26);
  ctx.lineTo(s.x, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2f2118';
  ctx.beginPath();
  ctx.moveTo(s.x - 8, s.y + 12);
  ctx.lineTo(s.x, s.y - 6);
  ctx.lineTo(s.x + 8, s.y + 12);
  ctx.closePath();
  ctx.fill();
  // Bedroll beside it.
  ctx.fillStyle = '#3f6d8e';
  roundRect(ctx, s.x + 30, s.y + 4, 22, 10, 4);
  ctx.fill();
}

function wolf(ctx, w, time) {
  const bob = Math.sin(time * 6 + w.x * 0.05) * 1.5;
  ctx.fillStyle = '#83838f';
  // Tail.
  ctx.beginPath();
  ctx.moveTo(w.x - 14, w.y - 2 + bob);
  ctx.lineTo(w.x - 24, w.y - 8 + bob);
  ctx.lineTo(w.x - 22, w.y + 2 + bob);
  ctx.closePath();
  ctx.fill();
  // Body, with a dark outline so it reads against night grass.
  ctx.strokeStyle = '#2e2e36';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + bob, 18, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Head.
  const hx = w.x + 16;
  const hy = w.y - 6 + bob;
  circle(ctx, hx, hy, 9);
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 6);
  ctx.lineTo(hx - 4, hy - 14);
  ctx.lineTo(hx, hy - 7);
  ctx.moveTo(hx + 4, hy - 7);
  ctx.lineTo(hx + 7, hy - 14);
  ctx.lineTo(hx + 9, hy - 6);
  ctx.closePath();
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#5a5a64';
  ctx.beginPath();
  ctx.ellipse(hx + 8, hy + 2, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: red glints at night.
  ctx.fillStyle = '#ff5a3c';
  circle(ctx, hx + 3, hy - 2, 2.6);
  circle(ctx, hx + 8, hy - 2, 2.6);
  if (w.hurtT > 0) {
    ctx.fillStyle = 'rgba(231, 76, 60, 0.5)';
    circle(ctx, w.x, w.y + bob, 20);
  }
}

function player(ctx, p, time) {
  const bob = Math.sin(time * 9) * 1.2;
  const hurt = p.hurtT > 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body (green tunic).
  ctx.fillStyle = hurt ? '#c0392b' : '#3e7d3a';
  circle(ctx, p.x, p.y + 2 + bob * 0.4, 13);
  // Head.
  ctx.fillStyle = '#e8b98a';
  circle(ctx, p.x, p.y - 12 + bob * 0.4, 9);
  // Hat.
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 16 + bob * 0.4, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(p.x - 6, p.y - 24 + bob * 0.4, 12, 8);
  // Axe while swinging.
  if (p.swingAnim > 0) {
    const a = p.face + (1 - p.swingAnim) * 2.2 - 0.6;
    const hx = p.x + Math.cos(a) * 24;
    const hy = p.y + Math.sin(a) * 24;
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#b9bec9';
    ctx.beginPath();
    ctx.arc(hx, hy, 6, a - 1.1, a + 1.1);
    ctx.lineTo(hx, hy);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawWorld(ctx, world, cam, time) {
  const w = VIEW.width;
  const h = VIEW.height;
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Water, then the island: sand rim, grass body.
  ctx.fillStyle = COLORS.waterDeep;
  ctx.fillRect(cam.x - 20, cam.y - 20, w + 40, h + 40);
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  ctx.fillStyle = COLORS.water;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 760, 560, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.sand;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 724, 524, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.grassA;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 700, 500, 0, 0, Math.PI * 2);
  ctx.fill();

  // Grass patches.
  ctx.fillStyle = COLORS.grassB;
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996;
    const r = 120 + ((i * 137) % 480);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.7;
    ctx.beginPath();
    ctx.ellipse(x, y, 60 + (i % 5) * 14, 34 + (i % 3) * 10, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.grassC;
  for (let i = 0; i < 18; i++) {
    const a = i * 1.7 + 0.8;
    const r = 90 + ((i * 211) % 520);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r * 0.7;
    ctx.beginPath();
    ctx.ellipse(x, y, 46 + (i % 4) * 12, 26 + (i % 3) * 8, a, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tufts, flowers, pebbles.
  for (const t of world.tufts) {
    if (t.x < cam.x - 30 || t.x > cam.x + w + 30 || t.y < cam.y - 30 || t.y > cam.y + h + 30) continue;
    if (t.kind === 'grass') {
      ctx.strokeStyle = '#4a7038';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(t.x - 4 * t.s, t.y);
      ctx.lineTo(t.x - 5 * t.s, t.y - 7 * t.s);
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x, t.y - 9 * t.s);
      ctx.moveTo(t.x + 4 * t.s, t.y);
      ctx.lineTo(t.x + 5 * t.s, t.y - 7 * t.s);
      ctx.stroke();
    } else if (t.kind === 'flower') {
      ctx.fillStyle = '#e8e06a';
      circle(ctx, t.x, t.y - 3, 3 * t.s);
      ctx.fillStyle = '#ffffff';
      circle(ctx, t.x - 3 * t.s, t.y - 5 * t.s, 2);
      circle(ctx, t.x + 3 * t.s, t.y - 5 * t.s, 2);
    } else {
      ctx.fillStyle = '#b9b9b0';
      circle(ctx, t.x, t.y, 2.5 * t.s);
    }
  }

  // Sort drawables by y so nearer things overlap farther ones.
  const draws = [];
  for (const b of world.bushes) draws.push({ y: b.y, f: () => bush(ctx, b) });
  for (const r of world.rocks) draws.push({ y: r.y, f: () => rock(ctx, r) });
  for (const t of world.trees) draws.push({ y: t.y, f: () => tree(ctx, t, time) });
  for (const s of world.structures) {
    draws.push({ y: s.y, f: () => (s.kind === 'campfire' ? campfire(ctx, s, time) : shelter(ctx, s)) });
  }
  for (const wolfEnt of world.wolves) draws.push({ y: wolfEnt.y, f: () => wolf(ctx, wolfEnt, time) });
  draws.push({ y: world.player.y, f: () => player(ctx, world.player, time) });
  draws.sort((a, b) => a.y - b.y);
  for (const d of draws) d.f();

  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x, pt.y, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Day/night lighting, drawn in screen space.
  const dark = darkness(world);
  if (dark > 0.02) {
    if (!lightCanvas) {
      lightCanvas = document.createElement('canvas');
      lightCanvas.width = w;
      lightCanvas.height = h;
    }
    const lc = lightCanvas.getContext('2d');
    lc.clearRect(0, 0, w, h);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = `rgba(6, 12, 40, ${0.78 * dark})`;
    lc.fillRect(0, 0, w, h);
    lc.globalCompositeOperation = 'destination-out';
    const lights = [];
    lights.push({ x: world.player.x - cam.x, y: world.player.y - cam.y, r: 130 });
    for (const s of world.structures) {
      if (s.kind === 'campfire') {
        lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 210 + Math.sin(time * 9) * 8 });
      }
    }
    for (const L of lights) {
      const g = lc.createRadialGradient(L.x, L.y, 10, L.x, L.y, L.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(L.x, L.y, L.r, 0, Math.PI * 2);
      lc.fill();
    }
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm fire glow on top of the dark.
    for (const s of world.structures) {
      if (s.kind !== 'campfire') continue;
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, 150);
      g.addColorStop(0, 'rgba(255, 154, 42, 0.20)');
      g.addColorStop(1, 'rgba(255, 154, 42, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, 150, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.time > 60 && world.time < 72) {
    // Dusk tint.
    ctx.fillStyle = 'rgba(96, 48, 96, 0.10)';
    ctx.fillRect(0, 0, w, h);
  }
}

// --- HUD ----------------------------------------------------------------------

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#222';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(6, w * frac), h, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function drawHUD(ctx, world, ui) {
  const w = VIEW.width;
  const p = world.player;
  // Top-left: health + hunger.
  ctx.textBaseline = 'middle';
  bar(ctx, 16, 14, 210, 20, p.health / PLAYER.maxHealth, '#d94f3d', `♥ ${Math.ceil(p.health)}`);
  bar(ctx, 16, 40, 210, 20, p.hunger / PLAYER.maxHunger, '#e8912d', `🍗 ${Math.ceil(p.hunger)}`);

  // Top-center: day + sun/moon dial.
  const dialX = w / 2;
  const dialY = 34;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  circle(ctx, dialX, dialY, 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 24, 0, Math.PI * 2);
  ctx.stroke();
  const a = dayClock(world) * Math.PI * 2 - Math.PI / 2;
  const dotX = dialX + Math.cos(a) * 24;
  const dotY = dialY + Math.sin(a) * 24;
  if (isNight(world)) {
    ctx.fillStyle = '#e8e8f0';
    circle(ctx, dotX, dotY, 7);
    ctx.fillStyle = '#9a9ab0';
    circle(ctx, dotX - 2, dotY - 1, 2);
  } else {
    ctx.fillStyle = '#ffd23e';
    circle(ctx, dotX, dotY, 8);
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const ra = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(dotX + Math.cos(ra) * 11, dotY + Math.sin(ra) * 11);
      ctx.lineTo(dotX + Math.cos(ra) * 14, dotY + Math.sin(ra) * 14);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText(`Day ${world.day}${isNight(world) ? ' — Night' : ''}`, dialX, 72);
  ctx.shadowBlur = 0;

  // Top-right: stats.
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 4;
  ctx.fillText(`🌲 ${world.stats.gathered} gathered    🐺 ${world.stats.wolvesSlain} wolves    🔨 ${world.stats.built} built`, w - 16, 24);
  ctx.shadowBlur = 0;

  // Bottom: inventory.
  const inv = p.inv;
  const slots = [
    { key: 'wood', label: '🪵', n: inv.wood },
    { key: 'stone', label: '🪨', n: inv.stone },
    { key: 'berry', label: '🫐', n: inv.berry },
    { key: 'meat', label: '🍖', n: inv.meat },
    { key: 'cooked', label: '🍗', n: inv.cooked },
  ];
  const slotW = 86;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  let sx = (w - totalW) / 2;
  const sy = VIEW.height - 64;
  ctx.textAlign = 'center';
  for (const s of slots) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, sx, sy, slotW, 48, 8);
    ctx.fill();
    ctx.font = '20px sans-serif';
    ctx.fillText(s.label, sx + slotW / 2, sy + 20);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(s.n), sx + slotW / 2, sy + 40);
    sx += slotW + 8;
  }

  // Build menu.
  if (ui.buildOpen) {
    const bw = 420;
    const bh = 92;
    const bx = (w - bw) / 2;
    const by = VIEW.height - 176;
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Build  (B to close)', bx + bw / 2, by + 20);
    ctx.fillStyle = '#fff';
    ctx.font = '14px sans-serif';
    const fireOk = p.inv.wood >= COST.campfire.wood && p.inv.stone >= COST.campfire.stone;
    const shelOk = p.inv.wood >= COST.shelter.wood;
    ctx.fillStyle = fireOk ? '#b8f0a0' : '#f0a0a0';
    ctx.fillText(`[1] Campfire — ${COST.campfire.wood} wood + ${COST.campfire.stone} stone  ${fireOk ? '✓' : '✗'}`, bx + bw / 2, by + 44);
    ctx.fillStyle = shelOk ? '#b8f0a0' : '#f0a0a0';
    ctx.fillText(`[2] Shelter — ${COST.shelter.wood} wood  ${shelOk ? '✓' : '✗'}`, bx + bw / 2, by + 68);
  }

  // Toasts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px sans-serif';
  let my = VIEW.height - 190;
  for (const m of world.messages) {
    const alpha = m.t > 3.5 ? Math.max(0, 1 - (m.t - 3.5)) : 1;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(m.text, w / 2, my);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    my -= 20;
  }

  // Controls hint, first seconds only.
  if (ui.showHints) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, w / 2 - 260, 84, 520, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText('WASD move · Click / E gather · Space swing · B build · Q eat berry · F cook · P pause', w / 2, 100);
  }
}

export function drawTitle(ctx, world, time) {
  ctx.fillStyle = 'rgba(6, 14, 32, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px sans-serif';
  ctx.shadowColor = 'rgba(255, 154, 42, 0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('EMBER ISLE', VIEW.width / 2, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = '21px sans-serif';
  ctx.fillText('A tiny survival game — gather by day, survive the night', VIEW.width / 2, 344);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#d8e8d0';
  const lines = [
    'Chop trees and mine rocks · pick berries · build a campfire and a shelter',
    'Wolves hunt after dark — firelight keeps them back, your axe drives them off',
    'Eat to keep hunger up · rest by the shelter to heal · how many days can you last?',
  ];
  lines.forEach((L, i) => ctx.fillText(L, VIEW.width / 2, 400 + i * 26));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px sans-serif';
  const pulse = 0.65 + Math.sin(time * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillText('Click or press Enter to begin', VIEW.width / 2, 520);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#9fb8a0';
  ctx.font = '14px sans-serif';
  ctx.fillText('WASD move · Click / E gather · Space swing · B build · Q eat · F cook · P pause', VIEW.width / 2, 560);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 14, 32, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '17px sans-serif';
  ctx.fillText('Press P to keep playing', VIEW.width / 2, VIEW.height / 2 + 28);
}

export function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 6, 6, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff7a5c';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('The isle claims you', VIEW.width / 2, 330);
  ctx.fillStyle = '#fff';
  ctx.font = '21px sans-serif';
  ctx.fillText(`You survived ${world.day - 1} day${world.day - 1 === 1 ? '' : 's'} — ${world.stats.gathered} things gathered, ${world.stats.wolvesSlain} wolves driven off`, VIEW.width / 2, 386);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to try again', VIEW.width / 2, 440);
}
