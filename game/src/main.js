// Emberwild boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the world. ?shot=start|play|night|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, PLAYER, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  ACTION_ATTACK,
  ACTION_BUILD_FIRE,
  ACTION_BUILD_SHELTER,
  ACTION_BUILD_WALL,
  ACTION_CONFIRM,
  ACTION_EAT,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createWorld, EVENT_DAWN, EVENT_DUSK, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_OVER, EVENT_WIN, EVENT_WOLF_DOWN } from './world.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
let animT = 0;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

/** Attach the derived fields the renderer reads onto the world state. */
function enrich() {
  const s = world.state;
  s.daylight = world.daylight();
  s.phase = world.phaseOf(s.time);
  const near = world.nearestNode();
  s.nearNode = near && near.d <= PLAYER.gatherRange ? near.node : null;
  return s;
}

function runShot(name) {
  const scene = stageShot(name, world);
  enrich();
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, animT);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, build by dusk, survive the night.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) audio.win();
    else audio.lose();
    announce(won ? `You survived! Score ${world.state.score}.` : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function buildAt(kind, mx, my) {
    const p = world.state.player;
    // Build at the mouse if it is close, else beside the player.
    const d = Math.hypot(mx - p.x, my.y - p.y);
    const x = d < 220 ? mx : p.x + Math.cos(p.face) * 60;
    const y = d < 220 ? my : p.y + Math.sin(p.face) * 60;
    if (world.build(kind, x, y)) audio.build();
    else announce('Not enough wood or stone — gather first (E near trees and rocks).');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const m = audio.toggleMute();
      announce(m ? 'Sound muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const mouse = input.mouse();
    const field = renderer.toField(mouse.x, mouse.y);
    if (actions & ACTION_EAT) {
      if (world.eatBerry()) audio.eat();
    } else if (actions & ACTION_BUILD_FIRE) buildAt('campfire', field.x, field.y);
    else if (actions & ACTION_BUILD_SHELTER) buildAt('shelter', field.x, field.y);
    else if (actions & ACTION_BUILD_WALL) buildAt('wall', field.x, field.y);
    else if (actions & ACTION_ATTACK) {
      const p = world.state.player;
      const a = Math.atan2(field.y - p.y, field.x - p.x);
      world.attack(a);
      audio.swing();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Idle world behind the title: slow clock, no wolves, no hunger.
      world.state.time += STEP;
      return;
    }
    const mouse = input.mouse();
    const field = renderer.toField(mouse.x, mouse.y);
    const p = world.state.player;
    const aim = Math.atan2(field.y - p.y, field.x - p.x);
    const events = world.step(STEP, input.move(), true, aim, input.gatherHeld());
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_WOLF_DOWN) audio.wolfDown();
    if (events & EVENT_DUSK) { audio.dusk(); audio.howl(); }
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
    // Campfire crackle while one burns nearby.
    const nearFire = world.state.buildings.some((b) => b.kind === 'campfire'
      && Math.hypot(b.x - p.x, b.y - p.y) < 200);
    if (nearFire) audio.startFire();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    animT += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    enrich();
    renderer.draw(world.state, screen, best, animT);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
