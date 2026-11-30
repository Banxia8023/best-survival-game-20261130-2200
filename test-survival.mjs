// Headless play-test for Ember Isle: drives the pure world simulation in
// Node (no DOM, no canvas) and checks the rules hold and the world is
// deterministic. Run: node test-survival.mjs
import { genWorld, update, gather, swing, build, eat, cook, snapshot, darkness, isNight, nearestFire } from './game/src/world.js';
import { stageShot } from './game/src/shots.js';
import { DAY } from './game/src/config.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

const idle = { up: false, down: false, left: false, right: false };
function step(world, seconds, input = idle) {
  const n = Math.round(seconds / 0.05);
  for (let i = 0; i < n; i++) update(world, 0.05, input);
}

// 1. Determinism: two worlds from the same seed are identical.
{
  const a = genWorld();
  const b = genWorld();
  check('world gen deterministic', snapshot(a) === snapshot(b));
  check('world has trees/rocks/bushes', a.trees.length > 30 && a.rocks.length > 10 && a.bushes.length > 8,
    `${a.trees.length} trees, ${a.rocks.length} rocks, ${a.bushes.length} bushes`);
  check('all resources on the island', [...a.trees, ...a.rocks, ...a.bushes].every((e) => e.x > 60 && e.x < 1540 && e.y > 60 && e.y < 1140));
}

// 2. Gathering: chop a tree to the ground, mine a rock, pick a bush.
{
  const w = genWorld();
  // Isolate each target: clear other resources within gather range so the
  // nearest-resource rule cannot pick a neighbour instead.
  function isolate(x, y) {
    const near = (e) => Math.hypot(e.x - x, e.y - y) < 80;
    w.trees = w.trees.filter((e) => !near(e));
    w.rocks = w.rocks.filter((e) => !near(e));
    w.bushes = w.bushes.filter((e) => !near(e));
  }
  const tree = w.trees[0];
  isolate(tree.x, tree.y);
  w.trees.push(tree);
  w.player.x = tree.x - 40;
  w.player.y = tree.y;
  const wood0 = w.player.inv.wood;
  gather(w); step(w, 0.4); gather(w); step(w, 0.4); gather(w); step(w, 0.4); // let the swing cooldown clear
  check('tree felled after 3 chops', !w.trees.includes(tree) && w.player.inv.wood === wood0 + 5,
    `wood ${wood0} -> ${w.player.inv.wood}`);
  const rock = w.rocks[0];
  isolate(rock.x, rock.y);
  w.rocks.push(rock);
  w.player.x = rock.x - 40;
  w.player.y = rock.y;
  const stone0 = w.player.inv.stone;
  gather(w); step(w, 0.4); gather(w); step(w, 0.4); gather(w); step(w, 0.4); // let the swing cooldown clear
  check('rock mined after 3 hits', !w.rocks.includes(rock) && w.player.inv.stone === stone0 + 6,
    `stone ${stone0} -> ${w.player.inv.stone}`);
  const bush = w.bushes[0];
  isolate(bush.x, bush.y);
  w.bushes.push(bush);
  w.player.x = bush.x - 30;
  w.player.y = bush.y;
  const berry0 = w.player.inv.berry;
  gather(w);
  check('bush picked', bush.berries === 2 && w.player.inv.berry === berry0 + 1,
    `berries ${bush.berries}, inv ${berry0} -> ${w.player.inv.berry}`);
}

// 2b. Swinging (click / Space) gathers a nearby resource, not just E.
{
  const w = genWorld();
  const tree = w.trees[0];
  w.player.x = tree.x - 40;
  w.player.y = tree.y;
  w.player.face = 0;
  const wood0 = w.player.inv.wood;
  const r = swing(w);
  check('swing gathers a nearby tree', r === 'gather' && w.player.inv.wood === wood0 + 1 && tree.hp === 2,
    `swing -> ${r}, wood ${wood0} -> ${w.player.inv.wood}, tree hp ${tree.hp}`);
  step(w, 0.4);
  const far = genWorld();
  far.player.x = 800;
  far.player.y = 600;
  const r2 = swing(far);
  check('swing in the open just swings', r2 === 'swing' && far.player.inv.wood === 0);
}
{
  const w = genWorld();
  w.player.inv.wood = 20;
  w.player.inv.stone = 10;
  check('campfire needs resources', build(w, 'campfire') && w.structures.length === 1);
  check('shelter needs resources', build(w, 'shelter') && w.structures.length === 2);
  check('campfire costs 5 wood + 3 stone', w.player.inv.wood === 20 - 5 - 8 && w.player.inv.stone === 10 - 3);
  const poor = genWorld();
  check('cannot build while broke', !build(poor, 'campfire') && poor.structures.length === 0);
}

// 4. Eating and cooking.
{
  const w = genWorld();
  w.player.hunger = 50;
  w.player.inv.berry = 1;
  check('eat berry restores hunger', eat(w, 'berry') && w.player.hunger === 64);
  w.player.inv.wood = 5;
  w.player.inv.stone = 3;
  build(w, 'campfire');
  w.player.inv.meat = 1;
  const fire = nearestFire(w, w.player.x, w.player.y);
  w.player.x = fire.s.x + 20;
  w.player.y = fire.s.y;
  check('cook meat at campfire', cook(w) && w.player.inv.cooked === 1 && w.player.inv.meat === 0);
  w.player.hunger = 50;
  w.player.health = 90;
  check('eat cooked restores hunger+health', eat(w, 'cooked') && w.player.hunger === 84 && w.player.health === 96);
}

// 5. Night, wolves, and combat.
{
  const w = genWorld();
  check('day starts bright', darkness(w) < 0.05);
  step(w, DAY.daySeconds + 6);
  check('night falls after daySeconds', isNight(w) && darkness(w) > 0.9);
  check('wolves spawn at night', w.wolves.length >= 2, `${w.wolves.length} wolves`);
  const wolf = w.wolves[0];
  w.player.x = wolf.x - 20;
  w.player.y = wolf.y;
  w.player.face = 0;
  swing(w); step(w, 0.4); swing(w); step(w, 0.4); swing(w);
  check('wolf slain after 3 swings, meat dropped', !w.wolves.includes(wolf) && w.player.inv.meat === 2);
  check('wolves slain counted', w.stats.wolvesSlain === 1);
}

// 6. Hunger, starvation, game over.
{
  const w = genWorld();
  w.player.hunger = 1;
  w.player.health = 5;
  step(w, 30);
  check('starvation ends the game', w.over === true, `health ${w.player.health.toFixed(1)}`);
}

// 7. Movement stays on the island and in the world.
{
  const w = genWorld();
  w.player.x = 800;
  w.player.y = 600;
  step(w, 8, { up: true, down: false, left: false, right: true });
  check('player moved diagonally', w.player.x > 800 && w.player.y < 600, `(${w.player.x.toFixed(0)}, ${w.player.y.toFixed(0)})`);
  w.player.x = 30;
  w.player.y = 30;
  step(w, 5, { up: true, down: false, left: true, right: false });
  check('player cannot leave the world', w.player.x >= 24 && w.player.y >= 24);
}

// 8. Shot staging is deterministic and shows every required element.
{
  for (const name of ['title', 'day', 'night', 'build']) {
    const a = stageShot(name);
    const b = stageShot(name);
    check(`shot ${name} deterministic`,
      JSON.stringify(a.structures) === JSON.stringify(b.structures) &&
      JSON.stringify(a.wolves.map((x) => [x.x, x.y])) === JSON.stringify(b.wolves.map((x) => [x.x, x.y])));
  }
  const night = stageShot('night');
  check('night shot: campfire + 2 wolves + fire nearby',
    night.structures.some((s) => s.kind === 'campfire') && night.wolves.length === 2 &&
    nearestFire(night, night.player.x, night.player.y).d < 120);
  const buildShot = stageShot('build');
  check('build shot: campfire + shelter',
    buildShot.structures.some((s) => s.kind === 'campfire') &&
    buildShot.structures.some((s) => s.kind === 'shelter'));
  const day = stageShot('day');
  check('day shot: player by a tree with wood in hand',
    day.player.inv.wood >= 6 && day.trees.length > 0);
}

console.log(failures === 0 ? 'ALL PASS' : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
