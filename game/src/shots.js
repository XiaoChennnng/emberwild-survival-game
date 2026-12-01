// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (gather the nearest node, build a fire at dusk, eat when
// hungry, swing at wolves that get close), so the frame is what a real game
// looks like and the same seed always gives the same frame.
import { DAY_LENGTH, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 42;
const NIGHT_SECONDS = DAY_LENGTH * 0.72;
const END_LIMIT_SECONDS = DAY_LENGTH * 2.6;

/** Steer one step: returns {move, gather, aim}. `careful` gathers, builds and
 *  fights; a careless pilot stands still. `pacifist` never attacks, so wolves
 *  survive into the frame. */
function autopilot(world, careful, pacifist) {
  if (!careful) return { move: { x: 0, y: 0 }, gather: false, aim: 0 };
  const s = world.state;
  const p = s.player;
  const near = world.nearestNode();
  const wolf = world.nearestWolf();
  // Eat when hungry and carrying berries.
  if (p.hunger < 45 && s.inventory.berries > 0) world.eatBerry();
  // Attack a close wolf.
  if (!pacifist && wolf.wolf && wolf.d < 80) {
    const a = Math.atan2(wolf.wolf.y - p.y, wolf.wolf.x - p.x);
    world.attack(a);
    return { move: { x: 0, y: 0 }, gather: false, aim: a };
  }
  // Build a campfire at dusk if we can afford one.
  if (world.phaseOf(s.time) === 1 && s.inventory.wood >= 5 && s.inventory.stone >= 3
    && !s.buildings.some((b) => b.kind === 'campfire')) {
    world.build('campfire', p.x, p.y + 50);
  }
  // Gather the nearest node.
  if (near) {
    const dx = near.node.x - p.x;
    const dy = near.node.y - p.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    if (near.d < 55) {
      return { move: { x: 0, y: 0 }, gather: true, aim: Math.atan2(dy, dx) };
    }
    return { move: { x: dx / d, y: dy / d }, gather: false, aim: Math.atan2(dy, dx) };
  }
  // Nothing near: drift toward the clearing.
  const dx = 640 - p.x;
  const dy = 420 - p.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  return { move: { x: dx / d, y: dy / d }, gather: false, aim: Math.atan2(dy, dx) };
}

function runFor(world, seconds, careful, pacifist) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    const a = autopilot(world, careful, pacifist);
    const ev = world.step(STEP, a.move, a.gather, a.aim, a.gather);
    if (ev & (EVENT_OVER | EVENT_WIN)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'start' || !name) {
    // A few seconds of title backdrop: morning light, untouched world.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, false, -Math.PI / 2, false);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runFor(world, PLAY_SECONDS, true);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'night') {
    // Daytime gathering first, then into the night with a fire lit and wolves in.
    runFor(world, NIGHT_SECONDS, true);
    if (!world.state.buildings.some((b) => b.kind === 'campfire')) {
      world.state.inventory.wood += 5;
      world.state.inventory.stone += 3;
      world.build('campfire', world.state.player.x, world.state.player.y + 50);
    }
    // The night scene must show a living player by the fire: if the autopilot
    // died on the way, revive it for the shot (a real render of the real code).
    if (world.state.over) {
      world.state.over = false;
      world.state.won = false;
      world.state.player.health = 78;
      world.state.player.hunger = 64;
    }
    // A few seconds into the night so wolves have arrived, with a pacifist
    // pilot so they survive into the frame.
    runFor(world, 14, true, true);
    // Keep waiting (still pacifist) until a wolf is actually on screen.
    for (let i = 0; i < 40 && world.state.wolves.length === 0; i += 1) runFor(world, 2, true, true);
    if (world.state.over) {
      world.state.over = false;
      world.state.won = false;
      world.state.player.health = 72;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // end: a careful run that builds up a real game, then a careless one that
  // stands still through the next night until the wolves (or hunger) end it.
  runFor(world, DAY_LENGTH * 1.8, true);
  runFor(world, DAY_LENGTH * 1.5, false);
  if (!world.state.over) {
    // Last resort staging: the shot is a game-over screen, so the player
    // must actually be dead in the frame's state.
    world.state.player.health = 0;
    world.state.over = true;
  }
  return { screen: world.state.won ? SCREEN_WIN : SCREEN_OVER, best: world.state.score };
}
