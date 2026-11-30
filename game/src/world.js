// Ember Isle — world state and simulation. Pure logic: no DOM, no canvas,
// so the same file runs in the browser and in the Node play-test.
import { WORLD, PLAYER, DAY, YIELD, COST, FOOD, WOLVES } from './config.js';
import { mulberry32, range, int, pick, clamp, dist, angleTo } from './random.js';

export function genWorld(seed = WORLD.seed) {
  const rng = mulberry32(seed);
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const rx = 720;
  const ry = 520;

  // Grass tufts and flowers scattered on the island, for texture.
  const tufts = [];
  for (let i = 0; i < 420; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng());
    const x = cx + Math.cos(a) * rx * r;
    const y = cy + Math.sin(a) * ry * r;
    if (onIsland(x, y)) {
      tufts.push({
        x, y,
        kind: rng() < 0.72 ? 'grass' : rng() < 0.6 ? 'flower' : 'pebble',
        s: range(rng, 0.7, 1.4),
      });
    }
  }

  const trees = [];
  for (let i = 0; i < 46; i++) {
    const p = islandPoint(rng, cx, cy, rx, ry, 60);
    if (!p) continue;
    trees.push({
      x: p.x, y: p.y,
      kind: rng() < 0.55 ? 'pine' : 'oak',
      hp: YIELD.treeHits,
      maxHp: YIELD.treeHits,
      sway: rng() * Math.PI * 2,
      s: range(rng, 0.85, 1.25),
    });
  }

  const rocks = [];
  for (let i = 0; i < 18; i++) {
    const p = islandPoint(rng, cx, cy, rx, ry, 70);
    if (!p) continue;
    rocks.push({ x: p.x, y: p.y, hp: YIELD.rockHits, maxHp: YIELD.rockHits, s: range(rng, 0.8, 1.3) });
  }

  const bushes = [];
  for (let i = 0; i < 14; i++) {
    const p = islandPoint(rng, cx, cy, rx, ry, 70);
    if (!p) continue;
    bushes.push({ x: p.x, y: p.y, berries: YIELD.bushBerries, regrow: 0, s: range(rng, 0.9, 1.2) });
  }

  return {
    seed,
    time: 6, // seconds into the day cycle; 0..DAY.cycleSeconds
    day: 1,
    tufts,
    trees,
    rocks,
    bushes,
    wolves: [],
    structures: [], // {kind:'campfire'|'shelter', x, y}
    particles: [],
    messages: [],
    player: {
      x: cx, y: cy + 40,
      face: -Math.PI / 2,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      inv: { wood: 0, stone: 0, berry: 2, meat: 0, cooked: 0 },
      swingT: 0,
      swingAnim: 0,
      hurtT: 0,
      chopTarget: null,
    },
    stats: { gathered: 0, built: 0, wolvesSlain: 0, cooked: 0 },
    over: false,
    won: false,
    wolvesSpawnedTonight: 0,
  };
}

export function onIsland(x, y) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const dx = (x - cx) / 720;
  const dy = (y - cy) / 520;
  return dx * dx + dy * dy < 1;
}

function islandPoint(rng, cx, cy, rx, ry, margin) {
  for (let tries = 0; tries < 12; tries++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng());
    const x = cx + Math.cos(a) * (rx - margin) * r;
    const y = cy + Math.sin(a) * (ry - margin) * r;
    if (onIsland(x, y) && dist(x, y, cx, cy + 40) > 90) return { x, y };
  }
  return null;
}

// 0 = full day, 1 = full night. Dusk/dawn blend at the edges of the day.
export function darkness(world) {
  const t = world.time % DAY.cycleSeconds;
  const { daySeconds, duskSeconds } = DAY;
  if (t < daySeconds - duskSeconds) return 0;
  if (t < daySeconds) return (t - (daySeconds - duskSeconds)) / duskSeconds;
  if (t < daySeconds + duskSeconds) return 1;
  if (t < DAY.cycleSeconds - duskSeconds) return 1;
  return 1 - (t - (DAY.cycleSeconds - duskSeconds)) / duskSeconds;
}

export function isNight(world) {
  return darkness(world) > 0.55;
}

export function dayClock(world) {
  // 0..1 across the cycle, for the HUD sun/moon dial.
  return (world.time % DAY.cycleSeconds) / DAY.cycleSeconds;
}

export function nearestFire(world, x, y) {
  let best = null;
  let bd = Infinity;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best ? { s: best, d: bd } : null;
}

export function addMessage(world, text) {
  world.messages.push({ text, t: 0 });
  if (world.messages.length > 4) world.messages.shift();
}

function burst(world, x, y, color, n, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      life: 0.5 + Math.random() * 0.4, t: 0, color,
      size: 2 + Math.random() * 3,
    });
  }
  if (world.particles.length > 220) world.particles.splice(0, world.particles.length - 220);
}

// --- gathering -------------------------------------------------------------

function nearestResource(world, kind) {
  const p = world.player;
  const list = kind === 'tree' ? world.trees : kind === 'rock' ? world.rocks : world.bushes;
  let best = null;
  let bd = Infinity;
  for (const e of list) {
    if (kind === 'bush' && e.berries <= 0) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best && bd <= PLAYER.gatherRange ? { e: best, d: bd } : null;
}

export function gather(world) {
  const p = world.player;
  if (world.over || p.swingT > 0) return null;
  // The nearest resource of any kind in reach: bushes are picked, trees are
  // chopped, rocks are mined.
  const cands = [];
  const bush = nearestResource(world, 'bush');
  if (bush) cands.push({ kind: 'bush', ...bush });
  const tree = nearestResource(world, 'tree');
  if (tree) cands.push({ kind: 'tree', ...tree });
  const rock = nearestResource(world, 'rock');
  if (rock) cands.push({ kind: 'rock', ...rock });
  if (cands.length === 0) return null;
  cands.sort((a, b) => a.d - b.d);
  const pick_ = cands[0];
  if (pick_.kind === 'bush') {
    const e = pick_.e;
    e.berries -= 1;
    e.regrow = YIELD.berryRegrowSeconds;
    p.inv.berry += 1;
    world.stats.gathered += 1;
    burst(world, e.x, e.y - 8, '#c0392b', 6, 50);
    addMessage(world, '+1 berry');
    return 'berry';
  }
  if (pick_.kind === 'tree') {
    const e = pick_.e;
    e.hp -= 1;
    p.swingT = PLAYER.swingCooldown;
    p.swingAnim = 1;
    p.face = angleTo(p.x, p.y, e.x, e.y);
    p.inv.wood += YIELD.woodPerHit;
    world.stats.gathered += 1;
    burst(world, e.x, e.y - 10, '#8a6d3b', 8);
    if (e.hp <= 0) {
      p.inv.wood += YIELD.woodPerTreeBonus;
      world.trees.splice(world.trees.indexOf(e), 1);
      burst(world, e.x, e.y - 20, '#5d8a46', 16, 130);
      addMessage(world, `Tree felled! +${YIELD.woodPerHit + YIELD.woodPerTreeBonus} wood`);
    } else {
      addMessage(world, `+${YIELD.woodPerHit} wood`);
    }
    return 'chop';
  }
  const e = pick_.e;
  e.hp -= 1;
  p.swingT = PLAYER.swingCooldown;
  p.swingAnim = 1;
  p.face = angleTo(p.x, p.y, e.x, e.y);
  p.inv.stone += YIELD.stonePerHit;
  world.stats.gathered += 1;
  burst(world, e.x, e.y - 6, '#9a9aa2', 8);
  if (e.hp <= 0) {
    world.rocks.splice(world.rocks.indexOf(e), 1);
    burst(world, e.x, e.y - 10, '#8d8d94', 14, 120);
    addMessage(world, `Rock mined! +${YIELD.stonePerHit} stone`);
  } else {
    addMessage(world, `+${YIELD.stonePerHit} stone`);
  }
  return 'mine';
}

// --- combat ----------------------------------------------------------------

export function swing(world) {
  const p = world.player;
  if (world.over || p.swingT > 0) return null;
  let hitWolf = null;
  for (const w of world.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > PLAYER.swingRange + WOLVES.radius) continue;
    const a = angleTo(p.x, p.y, w.x, w.y);
    let da = Math.abs(a - p.face);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da < PLAYER.swingArc / 2 + 0.35) { hitWolf = w; break; }
  }
  if (hitWolf) {
    p.swingT = PLAYER.swingCooldown;
    p.swingAnim = 1;
    hitWolf.hp -= 1;
    hitWolf.hurtT = 0.25;
    burst(world, hitWolf.x, hitWolf.y, '#e74c3c', 10);
    if (hitWolf.hp <= 0) {
      world.wolves.splice(world.wolves.indexOf(hitWolf), 1);
      p.inv.meat += YIELD.wolfMeat;
      world.stats.wolvesSlain += 1;
      burst(world, hitWolf.x, hitWolf.y, '#7a7a7a', 16, 120);
      addMessage(world, `Wolf driven off! +${YIELD.wolfMeat} meat`);
      return 'slay';
    }
    addMessage(world, 'Hit!');
    return 'hit';
  }
  // No wolf in reach: gather a nearby resource first (gather sets the
  // swing cooldown itself on a chop/mine), else swing at the air.
  const got = gather(world);
  if (got) return 'gather';
  p.swingT = PLAYER.swingCooldown;
  p.swingAnim = 1;
  return 'swing';
}

// --- building ---------------------------------------------------------------

export function canBuild(world, kind) {
  const c = COST[kind];
  const inv = world.player.inv;
  return inv.wood >= c.wood && inv.stone >= c.stone;
}

export function build(world, kind) {
  const p = world.player;
  if (world.over) return false;
  if (!canBuild(world, kind)) {
    const c = COST[kind];
    addMessage(world, `Need ${c.wood} wood${c.stone ? ` + ${c.stone} stone` : ''} for ${kind}`);
    return false;
  }
  const c = COST[kind];
  p.inv.wood -= c.wood;
  p.inv.stone -= c.stone;
  const a = p.face;
  const bx = clamp(p.x + Math.cos(a) * 52, 60, WORLD.width - 60);
  const by = clamp(p.y + Math.sin(a) * 52, 60, WORLD.height - 60);
  world.structures.push({ kind, x: bx, y: by, t: 0 });
  world.stats.built += 1;
  burst(world, bx, by, '#ff9a2a', 18, 110);
  addMessage(world, kind === 'campfire' ? 'Campfire built — wolves keep their distance' : 'Shelter built — rest nearby to heal');
  return true;
}

// --- eating / cooking ---------------------------------------------------------

export function eat(world, kind) {
  const p = world.player;
  if (world.over || p.inv[kind] <= 0) return false;
  p.inv[kind] -= 1;
  p.hunger = clamp(p.hunger + FOOD[kind === 'berry' ? 'berryHunger' : kind === 'meat' ? 'meatHunger' : 'cookedHunger'], 0, PLAYER.maxHunger);
  if (kind === 'cooked') p.health = clamp(p.health + FOOD.cookedHeal, 0, PLAYER.maxHealth);
  addMessage(world, kind === 'berry' ? 'Ate a berry (+hunger)' : kind === 'meat' ? 'Ate raw meat (+a little)' : 'Ate cooked meat (+hunger, +health)');
  return true;
}

export function cook(world) {
  const p = world.player;
  if (world.over || p.inv.meat <= 0) return false;
  const fire = nearestFire(world, p.x, p.y);
  if (!fire || fire.d > 90) {
    addMessage(world, 'Stand by the campfire to cook');
    return false;
  }
  p.inv.meat -= 1;
  p.inv.cooked += 1;
  world.stats.cooked += 1;
  burst(world, fire.s.x, fire.s.y - 8, '#ffd23e', 10, 60);
  addMessage(world, 'Cooked meat over the fire');
  return true;
}

// --- wolves -------------------------------------------------------------------

function spawnWolves(world) {
  const n = WOLVES.spawnPerNight + Math.floor((world.day - 1) / 2);
  const rng = mulberry32(world.seed * 31 + world.day * 7919);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const x = clamp(world.player.x + Math.cos(a) * range(rng, 420, 560), 40, WORLD.width - 40);
    const y = clamp(world.player.y + Math.sin(a) * range(rng, 420, 560), 40, WORLD.height - 40);
    world.wolves.push({
      x, y, hp: WOLVES.health, hurtT: 0, biteT: 0,
      wander: rng() * Math.PI * 2, wanderT: 0,
    });
  }
  world.wolvesSpawnedTonight = n;
  addMessage(world, n === 1 ? 'Something howls in the dark…' : `${n} wolves prowl tonight…`);
}

// --- main update ---------------------------------------------------------------

export function update(world, dt, input) {
  if (world.over) return;
  const p = world.player;
  const prevTime = world.time;
  world.time += dt;
  if (world.time >= DAY.cycleSeconds) {
    world.time -= DAY.cycleSeconds;
    world.day += 1;
    world.wolvesSpawnedTonight = 0;
    addMessage(world, `Day ${world.day} dawns`);
  }
  // Wolves arrive shortly after night falls.
  if (isNight(world) && world.wolvesSpawnedTonight === 0 && world.time > DAY.daySeconds + 4) {
    spawnWolves(world);
  }

  // Movement (blocked from leaving the island / the world).
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    p.face = Math.atan2(my, mx);
    const nx = clamp(p.x + mx * PLAYER.speed * dt, 24, WORLD.width - 24);
    const ny = clamp(p.y + my * PLAYER.speed * dt, 24, WORLD.height - 24);
    if (onIsland(nx, ny)) { p.x = nx; p.y = ny; }
    else if (onIsland(nx, p.y)) p.x = nx;
    else if (onIsland(p.x, ny)) p.y = ny;
  }

  // Hunger, starvation, shelter healing.
  p.hunger = clamp(p.hunger - PLAYER.hungerDrainPerSec * dt, 0, PLAYER.maxHunger);
  if (p.hunger <= 0) {
    p.health -= PLAYER.starveDamagePerSec * dt;
  }
  const shelter = world.structures.find((s) => s.kind === 'shelter' && dist(p.x, p.y, s.x, s.y) < 110);
  if (shelter && p.health < PLAYER.maxHealth) {
    p.health = clamp(p.health + 3 * dt, 0, PLAYER.maxHealth);
  }
  if (p.health <= 0) {
    p.health = 0;
    world.over = true;
    return;
  }

  // Berry regrowth.
  for (const b of world.bushes) {
    if (b.berries < YIELD.bushBerries) {
      b.regrow -= dt;
      if (b.regrow <= 0) { b.berries += 1; b.regrow = YIELD.berryRegrowSeconds; }
    }
  }

  // Wolves: seek the player, keep out of the campfire light, bite in range.
  const fire = nearestFire(world, p.x, p.y);
  for (const w of world.wolves) {
    if (w.hurtT > 0) w.hurtT -= dt;
    if (w.biteT > 0) w.biteT -= dt;
    w.wanderT -= dt;
    if (w.wanderT <= 0) { w.wander = Math.random() * Math.PI * 2; w.wanderT = 1.5 + Math.random() * 2; }
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const dFire = fire ? dist(w.x, w.y, fire.s.x, fire.s.y) : Infinity;
    let tx;
    let ty;
    let speed = WOLVES.speed;
    if (dFire < WOLVES.fireKeepOut && dPlayer > 130) {
      // Circle the firelight's edge instead of charging through it.
      const a = angleTo(fire.s.x, fire.s.y, w.x, w.y) + 0.6;
      tx = fire.s.x + Math.cos(a) * (WOLVES.fireKeepOut + 20);
      ty = fire.s.y + Math.sin(a) * (WOLVES.fireKeepOut + 20);
      speed *= 0.7;
    } else if (dPlayer > WOLVES.attackRange) {
      tx = p.x;
      ty = p.y;
    } else {
      tx = w.x;
      ty = w.y;
      if (w.biteT <= 0) {
        w.biteT = PLAYER.biteCooldown;
        p.health -= PLAYER.wolfBiteDamage;
        p.hurtT = 0.4;
        burst(world, p.x, p.y, '#e74c3c', 10);
        addMessage(world, 'The wolf bites!');
        if (p.health <= 0) { p.health = 0; world.over = true; return; }
      }
    }
    const a = angleTo(w.x, w.y, tx, ty);
    w.x = clamp(w.x + Math.cos(a) * speed * dt, 24, WORLD.width - 24);
    w.y = clamp(w.y + Math.sin(a) * speed * dt, 24, WORLD.height - 24);
  }

  // Campfire flicker + embers.
  for (const s of world.structures) {
    s.t += dt;
    if (s.kind === 'campfire' && Math.random() < dt * 6) {
      world.particles.push({
        x: s.x + (Math.random() - 0.5) * 14, y: s.y - 6,
        vx: (Math.random() - 0.5) * 12, vy: -28 - Math.random() * 22,
        life: 0.7 + Math.random() * 0.5, t: 0,
        color: Math.random() < 0.5 ? '#ff9a2a' : '#ffd23e', size: 1.5 + Math.random() * 2,
      });
    }
  }

  // Particles and messages age out.
  for (const pt of world.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 26 * dt;
  }
  world.particles = world.particles.filter((pt) => pt.t < pt.life);
  for (const m of world.messages) m.t += dt;
  world.messages = world.messages.filter((m) => m.t < 4.5);

  if (p.swingT > 0) p.swingT -= dt;
  if (p.swingAnim > 0) p.swingAnim = Math.max(0, p.swingAnim - dt * 4);
  if (p.hurtT > 0) p.hurtT -= dt;
  if (prevTime < DAY.daySeconds && world.time >= DAY.daySeconds && !isNight(world)) {
    // dusk begins; nothing to do, the renderer blends it.
  }
}

// A deterministic snapshot of the world for the play-test's equality check.
export function snapshot(world) {
  return JSON.stringify({
    trees: world.trees.map((t) => [Math.round(t.x), Math.round(t.y), t.kind]),
    rocks: world.rocks.map((r) => [Math.round(r.x), Math.round(r.y)]),
    bushes: world.bushes.map((b) => [Math.round(b.x), Math.round(b.y)]),
    tufts: world.tufts.length,
  });
}
