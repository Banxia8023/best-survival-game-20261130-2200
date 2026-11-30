// Ember Isle — entry point: the game loop, screen states, and the
// screenshot staging hook (?shot=day|night|build|title renders one fixed
// frame and stops, so headless Chrome captures a deterministic scene).
import { VIEW, WORLD, DAY } from './config.js';
import { genWorld, update, gather, swing, build, eat, cook, nearestFire } from './world.js';
import { drawWorld, drawHUD, drawTitle, drawPaused, drawGameOver } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const shotMode = shotName !== null;

let world = genWorld();
let state = 'title'; // 'title' | 'playing' | 'paused' | 'over'
let buildOpen = false;
let playSeconds = 0;
let time = 0;
let last = performance.now();

const input = createInput(canvas);

function camFor() {
  const p = world.player;
  const x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
  const y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
  return { x, y };
}

function render() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  const cam = camFor();
  drawWorld(ctx, world, cam, time);
  if (state === 'title') {
    drawTitle(ctx, world, time);
  } else {
    drawHUD(ctx, world, { buildOpen, showHints: !shotMode && playSeconds < 14 && state === 'playing' });
    if (state === 'paused') drawPaused(ctx);
    if (state === 'over') drawGameOver(ctx, world);
  }
}

function startGame() {
  world = genWorld();
  state = 'playing';
  buildOpen = false;
  playSeconds = 0;
  ensureAudio();
  sfx.dawn();
}

function handleAction(a) {
  if (a === 'pause') {
    if (state === 'playing') state = 'paused';
    else if (state === 'paused') state = 'playing';
    return;
  }
  if (a === 'restart') {
    if (state === 'over' || state === 'paused') startGame();
    return;
  }
  if (state === 'title') {
    if (a === 'click' || a === 'swing' || a === 'gather') startGame();
    return;
  }
  if (state !== 'playing') return;
  ensureAudio();
  const p = world.player;
  switch (a) {
    case 'click': {
      // Face the click, then swing: it gathers a nearby resource or
      // strikes a wolf in front of the player.
      const cam = camFor();
      const wx = input.read().mouseX + cam.x;
      const wy = input.read().mouseY + cam.y;
      p.face = Math.atan2(wy - p.y, wx - p.x);
      const r = swing(world);
      if (r === 'chop') sfx.chop();
      else if (r === 'mine') sfx.mine();
      else if (r === 'berry' || r === 'gather') sfx.pickup();
      else if (r === 'hit' || r === 'slay') sfx.slay();
      break;
    }
    case 'gather': {
      const r = gather(world);
      if (r === 'chop') sfx.chop();
      else if (r === 'mine') sfx.mine();
      else if (r === 'berry') sfx.pickup();
      break;
    }
    case 'swing': {
      const r = swing(world);
      if (r === 'chop') sfx.chop();
      else if (r === 'mine') sfx.mine();
      else if (r === 'berry' || r === 'gather') sfx.pickup();
      else if (r === 'hit' || r === 'slay') sfx.slay();
      break;
    }
    case 'toggle-build':
      buildOpen = !buildOpen;
      break;
    case 'build-fire':
      if (build(world, 'campfire')) { sfx.build(); buildOpen = false; }
      break;
    case 'build-shelter':
      if (build(world, 'shelter')) { sfx.build(); buildOpen = false; }
      break;
    case 'eat-berry':
      if (p.inv.berry > 0) { if (eat(world, 'berry')) sfx.eat(); }
      else if (p.inv.cooked > 0) { if (eat(world, 'cooked')) sfx.eat(); }
      break;
    case 'cook':
      if (cook(world)) sfx.cook();
      break;
    default:
      break;
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  for (const a of input.drainActions()) handleAction(a);
  if (state === 'playing') {
    const prevDay = world.day;
    const prevHealth = world.player.health;
    playSeconds += dt;
    update(world, dt, input.read());
    if (world.day !== prevDay) sfx.dawn();
    if (world.player.health < prevHealth && world.player.hurtT > 0.3) sfx.hurt();
    if (world.over) { state = 'over'; sfx.over(); }
    if (world.messages.length > 0 && world.messages[world.messages.length - 1].text.includes('wolves prowl')) sfx.howl();
  }
  render();
  requestAnimationFrame(frame);
}

// Screenshot staging: one fixed frame, no loop, no audio.
if (shotName) {
  world = stageShot(shotName);
  state = shotName === 'title' ? 'title' : 'playing';
  buildOpen = shotName === 'build';
  time = 0;
  render();
  document.title = `Ember Isle — shot ${shotName}`;
} else {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && state === 'title') startGame();
  });
  requestAnimationFrame(frame);
}
