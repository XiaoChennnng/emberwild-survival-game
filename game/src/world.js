// Emberwild's rules and state, with no drawing and no browser in it: the player,
// the gatherable world, buildings, wolves, the day/night clock, health, hunger and
// score. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react (and play sounds) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
import {
  BERRY_FOOD,
  BERRY_HEAL,
  COSTS,
  DAY_LENGTH,
  FIELD,
  HUNGER_DRAIN,
  HUNGER_STARVE_DPS,
  PLAYER,
  WIN_DAY,
  WOLF,
} from './config.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const EVENT_GATHER = 1;
export const EVENT_HIT = 2;
export const EVENT_WOLF_DOWN = 4;
export const EVENT_EAT = 8;
export const EVENT_BUILD = 16;
export const EVENT_DUSK = 32;
export const EVENT_DAWN = 64;
export const EVENT_WIN = 128;
export const EVENT_OVER = 256;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 60,
    vx: 0,
    vy: 0,
    face: -Math.PI / 2,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    attackTimer: 0,
    swing: 0, // 0..1 progress of the axe swing animation
    swingAngle: 0,
    hurtTimer: 0,
    moving: false,
  };
  const inventory = { wood: 0, stone: 0, berries: 0, fangs: 0 };
  const nodes = []; // {kind, x, y, amount, regrow}
  const buildings = []; // {kind: 'campfire'|'shelter'|'wall', x, y, r}
  const wolves = []; // {x, y, hp, biteTimer, phase}
  const state = {
    player,
    inventory,
    nodes,
    buildings,
    wolves,
    time: 0, // seconds since dawn of day 1
    day: 1,
    score: 0,
    gathered: 0,
    wolvesDown: 0,
    built: 0,
    over: false,
    won: false,
    message: '',
    messageTimer: 0,
  };

  function scatter(kind, count, amount, minX, maxX, minY, maxY) {
    for (let i = 0; i < count; i += 1) {
      nodes.push({
        kind,
        x: minX + random() * (maxX - minX),
        y: minY + random() * (maxY - minY),
        amount,
        maxAmount: amount,
        regrow: 0,
      });
    }
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2 + 60;
    player.face = -Math.PI / 2;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.attackTimer = 0;
    player.swing = 0;
    player.hurtTimer = 0;
    player.moving = false;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.berries = 0;
    inventory.fangs = 0;
    nodes.length = 0;
    buildings.length = 0;
    wolves.length = 0;
    state.time = 0;
    state.day = 1;
    state.score = 0;
    state.gathered = 0;
    state.wolvesDown = 0;
    state.built = 0;
    state.over = false;
    state.won = false;
    state.message = '';
    state.messageTimer = 0;
    // A pond in the north-west, a clearing in the middle, resources spread out.
    scatter(KIND_TREE, 13, 3, 60, FIELD.width - 60, 90, FIELD.height - 60);
    scatter(KIND_ROCK, 9, 2, 60, FIELD.width - 60, 90, FIELD.height - 60);
    scatter(KIND_BUSH, 8, 3, 60, FIELD.width - 60, 90, FIELD.height - 60);
  }

  /** 0 = day, 1 = dusk, 2 = night, from the clock. */
  function phaseOf(t) {
    const p = (t % DAY_LENGTH) / DAY_LENGTH;
    if (p < 0.58) return 0;
    if (p < 0.68) return 1;
    return 2;
  }

  function isNight() {
    return phaseOf(state.time) === 2;
  }

  /** 0 (full dark) .. 1 (full daylight) for the renderer. */
  function daylight() {
    const p = (state.time % DAY_LENGTH) / DAY_LENGTH;
    if (p < 0.55) return 1;
    if (p < 0.68) return 1 - (p - 0.55) / 0.13;
    if (p < 0.9) return 0;
    return (p - 0.9) / 0.1;
  }

  /** Nearest node with anything left, however far, with its distance. */
  function nearestNode() {
    let best = null;
    let bestD = Infinity;
    for (const n of nodes) {
      if (n.amount <= 0) continue;
      const d = dist(player.x, player.y, n.x, n.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best === null ? null : { node: best, d: bestD };
  }

  function canAfford(cost) {
    return inventory.wood >= cost.wood && inventory.stone >= cost.stone;
  }

  function build(kind, x, y) {
    const cost = COSTS[kind];
    if (!cost || !canAfford(cost)) return false;
    if (kind === 'wall') {
      // Walls snap to a ring just outside the player; no overlapping another wall.
      for (const b of buildings) {
        if (b.kind === 'wall' && dist(b.x, b.y, x, y) < 46) return false;
      }
    } else {
      for (const b of buildings) {
        if (b.kind === kind && dist(b.x, b.y, x, y) < 70) return false;
      }
    }
    inventory.wood -= cost.wood;
    inventory.stone -= cost.stone;
    buildings.push({ kind, x, y, r: kind === 'wall' ? 22 : kind === 'campfire' ? 20 : 46 });
    state.built += 1;
    state.score += 100;
    state.message = kind === 'campfire' ? 'Campfire built — light and warmth!' : kind === 'shelter' ? 'Shelter built — rest here to heal.' : 'Wall raised.';
    state.messageTimer = 2.5;
    return true;
  }

  function eatBerry() {
    if (inventory.berries <= 0) return false;
    if (player.hunger >= PLAYER.maxHunger && player.health >= PLAYER.maxHealth) return false;
    inventory.berries -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + BERRY_FOOD);
    player.health = Math.min(PLAYER.maxHealth, player.health + BERRY_HEAL);
    state.message = 'Ate a berry. +hunger, +health';
    state.messageTimer = 2;
    return true;
  }

  function spawnWolf() {
    // At a field edge, on the side furthest from any campfire.
    const side = Math.floor(random() * 4);
    let x = 40;
    let y = 40;
    if (side === 0) { x = random() * FIELD.width; y = 30; }
    if (side === 1) { x = random() * FIELD.width; y = FIELD.height - 30; }
    if (side === 2) { x = 30; y = random() * FIELD.height; }
    if (side === 3) { x = FIELD.width - 30; y = random() * FIELD.height; }
    wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, phase: random() * TAU });
  }

  function nearestWolf() {
    let best = null;
    let bestD = Infinity;
    for (const w of wolves) {
      const d = dist(player.x, player.y, w.x, w.y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return { wolf: best, d: bestD };
  }

  function attack(angle) {
    if (player.attackTimer > 0 || state.over) return 0;
    player.attackTimer = PLAYER.attackCooldown;
    player.swing = 0.0001;
    player.swingAngle = angle;
    let events = 0;
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const w = wolves[i];
      const d = dist(player.x, player.y, w.x, w.y);
      if (d > PLAYER.attackRange + WOLF.radius) continue;
      const a = Math.atan2(w.y - player.y, w.x - player.x);
      let diff = Math.abs(a - angle);
      if (diff > Math.PI) diff = TAU - diff;
      if (diff > PLAYER.attackArc / 2 + 0.25) continue;
      w.hp -= PLAYER.attackDamage;
      const kb = 140;
      w.x += Math.cos(a) * kb * 0.12;
      w.y += Math.sin(a) * kb * 0.12;
      if (w.hp <= 0) {
        wolves.splice(i, 1);
        inventory.fangs += 1;
        state.wolvesDown += 1;
        state.score += 150;
        state.message = 'Wolf driven off! +1 fang';
        state.messageTimer = 2;
        events |= EVENT_WOLF_DOWN;
      }
    }
    return events;
  }

  /**
   * One fixed step. `move` is {x, y} in -1..1, `gather` holds E, `aim` is the
   * angle the player faces (mouse or movement). Returns event bit flags.
   */
  function step(dt, move, gather, aim, gatherHeld) {
    let events = 0;
    if (state.over) return events;
    const prevPhase = phaseOf(state.time);
    state.time += dt;
    const phase = phaseOf(state.time);
    if (prevPhase !== phase) {
      if (phase === 1) {
        events |= EVENT_DUSK;
        state.message = 'Dusk — wolves come out at night. Light a fire!';
        state.messageTimer = 3;
      } else if (phase === 0) {
        events |= EVENT_DAWN;
        state.day = Math.floor(state.time / DAY_LENGTH) + 1;
        if (state.day >= WIN_DAY) {
          state.won = true;
          state.over = true;
          state.score += 1000;
          events |= EVENT_WIN;
          return events;
        }
        state.message = `Day ${state.day} — you survived the night!`;
        state.messageTimer = 3;
      }
    }

    // Movement, clamped to the field, blocked by walls and shelter.
    const len = Math.hypot(move.x, move.y);
    player.moving = len > 0.05;
    if (player.moving) {
      const nx = player.x + (move.x / Math.max(1, len)) * PLAYER.speed * dt;
      const ny = player.y + (move.y / Math.max(1, len)) * PLAYER.speed * dt;
      let blocked = false;
      for (const b of buildings) {
        if (b.kind === 'shelter') continue;
        if (dist(nx, ny, b.x, b.y) < b.r + PLAYER.radius - 6) { blocked = true; break; }
      }
      if (!blocked) {
        player.x = Math.min(FIELD.width - 24, Math.max(24, nx));
        player.y = Math.min(FIELD.height - 24, Math.max(24, ny));
      }
      player.face = aim;
    } else {
      player.face = aim;
    }

    // Hunger drains; starving hurts. Near a campfire or in a shelter, heal.
    const nearFire = buildings.some((b) => b.kind === 'campfire' && dist(player.x, player.y, b.x, b.y) < 130);
    const inShelter = buildings.some((b) => b.kind === 'shelter' && dist(player.x, player.y, b.x, b.y) < b.r);
    player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt * (nearFire ? 0.5 : 1));
    if (player.hunger <= 0) {
      player.health -= HUNGER_STARVE_DPS * dt;
    } else if (nearFire || inShelter) {
      player.health = Math.min(PLAYER.maxHealth, player.health + (inShelter ? 3 : 2) * dt);
    }
    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      events |= EVENT_OVER;
      return events;
    }

    // Gathering: hold E near a node; a short channel, then the yield.
    if (gatherHeld && gather) {
      const near = nearestNode();
      if (near && near.d <= PLAYER.gatherRange) {
        near.node.progress = (near.node.progress ?? 0) + dt / PLAYER.gatherTime;
        if (near.node.progress >= 1) {
          near.node.progress = 0;
          const n = near.node;
          if (n.kind === KIND_TREE) { inventory.wood += 3; state.message = '+3 wood'; }
          if (n.kind === KIND_ROCK) { inventory.stone += 2; state.message = '+2 stone'; }
          if (n.kind === KIND_BUSH) { inventory.berries += 3; state.message = '+3 berries — press Q to eat'; }
          n.amount -= 1;
          n.regrow = 45;
          state.gathered += 1;
          state.score += 10;
          state.messageTimer = 1.6;
          events |= EVENT_GATHER;
        }
      }
    } else {
      for (const n of nodes) n.progress = 0;
    }
    // Regrowth.
    for (const n of nodes) {
      if (n.amount <= 0) {
        n.regrow -= dt;
        if (n.regrow <= 0) {
          n.amount = n.maxAmount;
          n.x = 60 + random() * (FIELD.width - 120);
          n.y = 90 + random() * (FIELD.height - 150);
        }
      }
    }

    // Wolves: spawn at night, one at a time, chase, fear campfires, bite.
    if (phase === 2) {
      const want = 1 + state.day; // night 1: 2 wolves, night 2: 3, night 3: 4
      state.spawnTimer = (state.spawnTimer ?? 0) - dt;
      if (wolves.length < want && state.spawnTimer <= 0 && random() < dt * 0.6) {
        spawnWolf();
        state.spawnTimer = 6;
      }
    } else if (phase === 0 && state.time % DAY_LENGTH < 2) {
      wolves.length = 0; // dawn scatters them
    }
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const w = wolves[i];
      w.phase += dt * 6;
      const d = dist(w.x, w.y, player.x, player.y);
      const fire = buildings.find((b) => b.kind === 'campfire');
      const fireD = fire ? dist(w.x, w.y, fire.x, fire.y) : Infinity;
      let tx = player.x;
      let ty = player.y;
      let speed = WOLF.speed;
      if (fire && fireD < WOLF.campfireFear && d > 90) {
        // Circle the fire's edge instead of charging through it.
        const a = Math.atan2(w.y - fire.y, w.x - fire.x) + dt * 0.6;
        tx = fire.x + Math.cos(a) * WOLF.campfireFear;
        ty = fire.y + Math.sin(a) * WOLF.campfireFear;
        speed = WOLF.speed * 0.6;
      } else if (d > WOLF.aggroRange && phase !== 2) {
        continue; // daytime stragglers wander off
      }
      const a = Math.atan2(ty - w.y, tx - w.x);
      w.x += Math.cos(a) * speed * dt;
      w.y += Math.sin(a) * speed * dt;
      w.x = Math.min(FIELD.width - 20, Math.max(20, w.x));
      w.y = Math.min(FIELD.height - 20, Math.max(20, w.y));
      w.biteTimer -= dt;
      if (d < WOLF.radius + PLAYER.radius + 6 && w.biteTimer <= 0) {
        w.biteTimer = WOLF.biteCooldown;
        player.health -= WOLF.biteDamage;
        player.hurtTimer = 0.6;
        const ka = Math.atan2(player.y - w.y, player.x - w.x);
        player.x = Math.min(FIELD.width - 24, Math.max(24, player.x + Math.cos(ka) * 18));
        player.y = Math.min(FIELD.height - 24, Math.max(24, player.y + Math.sin(ka) * 18));
        state.message = 'Bitten! Drive it off with your axe (Space / click).';
        state.messageTimer = 2;
        events |= EVENT_HIT;
        if (player.health <= 0) {
          player.health = 0;
          state.over = true;
          events |= EVENT_OVER;
          return events;
        }
      }
    }

    if (player.attackTimer > 0) player.attackTimer -= dt;
    if (player.swing > 0) {
      player.swing += dt / 0.28;
      if (player.swing >= 1) player.swing = 0;
    }
    if (player.hurtTimer > 0) player.hurtTimer -= dt;
    if (state.messageTimer > 0) {
      state.messageTimer -= dt;
      if (state.messageTimer <= 0) state.message = '';
    }
    return events;
  }

  reset();
  return {
    state, reset, step, build, eatBerry, attack, isNight, daylight, phaseOf,
    nearestNode, nearestWolf, canAfford,
  };
}
