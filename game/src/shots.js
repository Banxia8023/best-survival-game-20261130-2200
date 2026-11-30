// Ember Isle — deterministic staged scenes for the screenshots. Each shot
// builds a fixed world state (no Math.random, no real time) so the same
// scene renders identically every run.
import { WORLD, DAY, PLAYER } from './config.js';
import { genWorld, addMessage } from './world.js';
import { clamp, dist } from './random.js';

function nearestTree(world, x, y) {
  let best = null;
  let bd = Infinity;
  for (const t of world.trees) {
    const d = dist(x, y, t.x, t.y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

function fixedBurst(world, x, y, color, pts) {
  for (const [dx, dy, size] of pts) {
    world.particles.push({ x: x + dx, y: y + dy, vx: 0, vy: 0, life: 2, t: 0.2, color, size });
  }
}

function placePlayerNear(world, x, y) {
  world.player.x = clamp(x, 60, WORLD.width - 60);
  world.player.y = clamp(y, 60, WORLD.height - 60);
}

export function stageShot(name) {
  const world = genWorld();
  const p = world.player;
  if (name === 'title') {
    world.time = 16;
    const tree = nearestTree(world, p.x, p.y);
    placePlayerNear(world, tree.x - 90, tree.y + 70);
    p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
    return world;
  }
  if (name === 'day') {
    world.time = 18;
    const tree = nearestTree(world, p.x, p.y);
    placePlayerNear(world, tree.x - 56, tree.y + 30);
    p.face = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.inv.wood = 6;
    p.inv.stone = 2;
    p.inv.berry = 3;
    p.swingAnim = 1;
    world.stats.gathered = 6;
    tree.hp = 2;
    fixedBurst(world, tree.x, tree.y - 12, '#8a6d3b', [[-8, 0, 3], [6, -6, 2], [0, 4, 3], [10, 2, 2]]);
    addMessage(world, '+1 wood');
    return world;
  }
  if (name === 'night') {
    world.time = DAY.daySeconds + 14; // deep night
    world.day = 1;
    p.inv.wood = 12;
    p.inv.stone = 6;
    p.inv.berry = 3;
    p.inv.meat = 2;
    p.hunger = 62;
    p.health = 88;
    world.stats.gathered = 14;
    world.stats.built = 1;
    const fx = p.x + 40;
    const fy = p.y - 30;
    world.structures.push({ kind: 'campfire', x: fx, y: fy, t: 3 });
    placePlayerNear(world, fx - 46, fy + 52);
    p.face = Math.atan2(fy - p.y, fx - p.x);
    // Two wolves circling just outside the firelight, close enough to the
    // light's edge to read clearly.
    world.wolves.push(
      { x: fx + 132, y: fy - 32, hp: 3, hurtT: 0, biteT: 0, wander: 0, wanderT: 2 },
      { x: fx - 140, y: fy + 80, hp: 3, hurtT: 0, biteT: 0, wander: 0, wanderT: 2 },
    );
    world.wolvesSpawnedTonight = 2;
    addMessage(world, '2 wolves prowl tonight…');
    return world;
  }
  if (name === 'build') {
    world.time = 30;
    p.inv.wood = 9;
    p.inv.stone = 4;
    p.inv.berry = 5;
    p.inv.cooked = 1;
    world.stats.gathered = 16;
    world.stats.built = 2;
    const fx = p.x + 60;
    const fy = p.y - 40;
    world.structures.push({ kind: 'campfire', x: fx, y: fy, t: 8 });
    world.structures.push({ kind: 'shelter', x: fx + 120, y: fy + 60, t: 8 });
    placePlayerNear(world, fx + 58, fy + 78);
    p.face = Math.atan2(fy - p.y, fx - p.x);
    addMessage(world, 'Shelter built — rest nearby to heal');
    return world;
  }
  // Unknown shot name: plain daytime scene.
  world.time = 12;
  return world;
}
