// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. Everything is
// drawn with canvas shapes — no images, no fonts, no network. Day and night are
// a darkness layer with light cut out around the player and every campfire.
import { FIELD, FONT, PALETTE, PLAYER, WOLF } from './config.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, w: 0, h: 0 };
  const light = document.createElement('canvas');
  light.width = FIELD.width;
  light.height = FIELD.height;
  const lctx = light.getContext('2d');

  // Seeded-looking terrain speckles, fixed for the life of the page.
  const speckles = [];
  let s = 12345;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 260; i += 1) {
    speckles.push({ x: rnd() * FIELD.width, y: rnd() * FIELD.height, r: 2 + rnd() * 7, c: rnd() });
  }
  const flowers = [];
  for (let i = 0; i < 26; i += 1) {
    flowers.push({ x: 40 + rnd() * (FIELD.width - 80), y: 60 + rnd() * (FIELD.height - 120), c: ['#e8e06a', '#d46a9e', '#ffffff'][i % 3] });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.w = FIELD.width * view.scale;
    view.h = FIELD.height * view.scale;
    view.x = (width - view.w) / 2;
    view.y = (height - view.h) / 2;
  }

  function text(value, x, y, size, color, align, baseline = 'alphabetic') {
    context.font = `${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, TAU);
    context.fill();
  }

  function bar(x, y, w, h, frac, color, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 2, y - 2, w + 4, h + 4);
    context.fillStyle = '#222';
    context.fillRect(x, y, w, h);
    context.fillStyle = color;
    context.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    text(label, x + 6, y + h / 2, 13, '#fff', 'left', 'middle');
  }

  function drawTerrain(state, animT) {
    context.fillStyle = PALETTE.grassA;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const sp of speckles) {
      context.fillStyle = sp.c < 0.5 ? PALETTE.grassB : PALETTE.grassC;
      context.globalAlpha = 0.5;
      context.beginPath();
      context.ellipse(sp.x, sp.y, sp.r * 1.6, sp.r, 0, 0, TAU);
      context.fill();
    }
    context.globalAlpha = 1;
    // Dirt clearing around the spawn.
    context.fillStyle = PALETTE.dirt;
    context.beginPath();
    context.ellipse(FIELD.width / 2, FIELD.height / 2 + 60, 92, 58, 0, 0, TAU);
    context.fill();
    // Pond, north-west, with a shimmer.
    context.fillStyle = PALETTE.water;
    context.beginPath();
    context.ellipse(170, 130, 110, 62, -0.3, 0, TAU);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(170, 130, 80 + Math.sin(animT * 1.4) * 6, 40, -0.3, 0, TAU);
    context.stroke();
    for (const f of flowers) {
      circle(f.x, f.y, 3, f.c);
      context.fillStyle = '#2e6b2a';
      context.fillRect(f.x - 1, f.y, 2, 7);
    }
  }

  function drawNode(n, animT) {
    if (n.kind === KIND_TREE) {
      if (n.amount <= 0) {
        context.fillStyle = PALETTE.treeTrunk;
        context.fillRect(n.x - 4, n.y - 8, 8, 12);
        return;
      }
      context.fillStyle = PALETTE.treeTrunk;
      context.fillRect(n.x - 5, n.y - 6, 10, 26);
      circle(n.x, n.y - 18, 24, PALETTE.treeLeaf);
      circle(n.x - 14, n.y - 6, 16, PALETTE.treeLeaf2);
      circle(n.x + 14, n.y - 6, 16, PALETTE.treeLeaf);
      circle(n.x, n.y - 30, 15, PALETTE.treeLeaf2);
    } else if (n.kind === KIND_ROCK) {
      if (n.amount <= 0) return;
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.moveTo(n.x - 20, n.y + 10);
      context.lineTo(n.x - 8, n.y - 16);
      context.lineTo(n.x + 12, n.y - 14);
      context.lineTo(n.x + 20, n.y + 10);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(n.x - 14, n.y + 8);
      context.lineTo(n.x - 6, n.y - 10);
      context.lineTo(n.x + 8, n.y - 8);
      context.lineTo(n.x + 14, n.y + 8);
      context.closePath();
      context.fill();
    } else {
      if (n.amount <= 0) {
        context.fillStyle = PALETTE.berryBush;
        circle(n.x, n.y, 14, PALETTE.berryBush);
        return;
      }
      circle(n.x, n.y, 20, PALETTE.berryBush);
      circle(n.x - 8, n.y - 6, 12, '#3a6e33');
      circle(n.x + 9, n.y - 4, 11, '#3a6e33');
      for (let i = 0; i < 5; i += 1) {
        const a = i * 1.256 + 0.4;
        circle(n.x + Math.cos(a) * 11, n.y + Math.sin(a) * 9 - 2, 3.2, PALETTE.berry);
      }
    }
    if (n.progress > 0) {
      context.strokeStyle = '#fff';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(n.x, n.y - 34, 12, -Math.PI / 2, -Math.PI / 2 + n.progress * TAU);
      context.stroke();
    }
  }

  function drawBuildings(state, animT) {
    for (const b of state.buildings) {
      if (b.kind === 'campfire') {
        context.fillStyle = '#5d5348';
        context.beginPath();
        context.ellipse(b.x, b.y + 8, 26, 10, 0, 0, TAU);
        context.fill();
        context.strokeStyle = '#3a2f24';
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(b.x - 16, b.y + 12);
        context.lineTo(b.x + 16, b.y + 2);
        context.moveTo(b.x - 16, b.y + 2);
        context.lineTo(b.x + 16, b.y + 12);
        context.stroke();
        const flick = Math.sin(animT * 9 + b.x) * 3 + Math.sin(animT * 23) * 2;
        context.fillStyle = PALETTE.fire;
        context.beginPath();
        context.moveTo(b.x, b.y - 26 - flick);
        context.quadraticCurveTo(b.x + 12, b.y - 6, b.x + 6, b.y + 4);
        context.quadraticCurveTo(b.x, b.y + 8, b.x - 6, b.y + 4);
        context.quadraticCurveTo(b.x - 12, b.y - 6, b.x, b.y - 26 - flick);
        context.fill();
        context.fillStyle = PALETTE.fireCore;
        context.beginPath();
        context.moveTo(b.x, b.y - 14 - flick * 0.6);
        context.quadraticCurveTo(b.x + 6, b.y - 2, b.x, b.y + 4);
        context.quadraticCurveTo(b.x - 6, b.y - 2, b.x, b.y - 14 - flick * 0.6);
        context.fill();
      } else if (b.kind === 'shelter') {
        context.fillStyle = PALETTE.shelterWood;
        context.fillRect(b.x - 40, b.y - 10, 80, 42);
        context.fillStyle = PALETTE.shelterRoof;
        context.beginPath();
        context.moveTo(b.x - 48, b.y - 8);
        context.lineTo(b.x, b.y - 44);
        context.lineTo(b.x + 48, b.y - 8);
        context.closePath();
        context.fill();
        context.fillStyle = '#1c1410';
        context.fillRect(b.x - 12, b.y + 6, 24, 26);
        context.fillStyle = '#ffd23e';
        context.fillRect(b.x - 30, b.y + 2, 10, 10);
        context.fillRect(b.x + 20, b.y + 2, 10, 10);
      } else {
        context.fillStyle = PALETTE.shelterWood;
        context.fillRect(b.x - 20, b.y - 12, 40, 24);
        context.strokeStyle = '#5d3a1f';
        context.lineWidth = 2;
        context.strokeRect(b.x - 20, b.y - 12, 40, 24);
        context.beginPath();
        context.moveTo(b.x, b.y - 12);
        context.lineTo(b.x, b.y + 12);
        context.stroke();
      }
    }
  }

  function drawWolves(state, animT, night) {
    for (const w of state.wolves) {
      const bob = Math.sin(w.phase) * 2;
      context.fillStyle = PALETTE.wolf;
      context.beginPath();
      context.ellipse(w.x, w.y + bob, 22, 12, 0, 0, TAU);
      context.fill();
      circle(w.x + 18, w.y - 6 + bob, 9, PALETTE.wolf);
      context.fillStyle = PALETTE.wolfDark;
      context.beginPath();
      context.moveTo(w.x + 14, w.y - 12 + bob);
      context.lineTo(w.x + 18, w.y - 20 + bob);
      context.lineTo(w.x + 22, w.y - 12 + bob);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(w.x - 20, w.y - 2 + bob);
      context.lineTo(w.x - 32, w.y - 10 + bob);
      context.lineTo(w.x - 30, w.y + 2 + bob);
      context.closePath();
      context.fill();
      circle(w.x + 22, w.y - 8 + bob, night ? 2.6 : 1.8, night ? '#ffdf3e' : '#222');
      // Health bar when hurt.
      if (w.hp < WOLF.hp) {
        context.fillStyle = '#222';
        context.fillRect(w.x - 18, w.y - 30, 36, 5);
        context.fillStyle = '#e5534b';
        context.fillRect(w.x - 18, w.y - 30, 36 * (w.hp / WOLF.hp), 5);
      }
    }
  }

  function drawPlayer(state, animT) {
    const p = state.player;
    const blink = p.hurtTimer > 0 && Math.floor(p.hurtTimer * 12) % 2 === 0;
    context.save();
    context.translate(p.x, p.y);
    if (blink) context.globalAlpha = 0.45;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(0, 14, 16, 6, 0, 0, TAU);
    context.fill();
    // Cloak body.
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.moveTo(0, -16);
    context.quadraticCurveTo(14, -8, 12, 12);
    context.quadraticCurveTo(0, 17, -12, 12);
    context.quadraticCurveTo(-14, -8, 0, -16);
    context.fill();
    // Hood + face.
    context.fillStyle = PALETTE.playerDark;
    circle(0, -8, 10, PALETTE.playerDark);
    circle(0, -6, 6.5, '#e8b98a');
    circle(-2.4, -7, 1.3, '#222');
    circle(2.4, -7, 1.3, '#222');
    // Axe, swinging toward the facing angle.
    const swing = p.swing > 0 ? Math.sin(p.swing * Math.PI) : 0;
    const axeAngle = p.swingAngle + (p.swing > 0 ? -1.1 + swing * 2.2 : -0.5);
    context.save();
    context.rotate(axeAngle);
    context.strokeStyle = '#6b4a2f';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(10, 0);
    context.lineTo(30, 0);
    context.stroke();
    context.fillStyle = '#c8ccd2';
    context.beginPath();
    context.moveTo(30, -7);
    context.lineTo(40, 0);
    context.lineTo(30, 7);
    context.closePath();
    context.fill();
    context.restore();
    context.restore();
  }

  function drawNight(state, animT) {
    const day = state.daylight;
    if (day >= 0.98) return;
    const dark = 1 - day;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, FIELD.width, FIELD.height);
    lctx.fillStyle = `rgba(4, 7, 20, ${0.78 * dark})`;
    lctx.fillRect(0, 0, FIELD.width, FIELD.height);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = lctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, TAU);
      lctx.fill();
    };
    hole(state.player.x, state.player.y, 150);
    for (const b of state.buildings) {
      if (b.kind === 'campfire') hole(b.x, b.y, 230 + Math.sin(animT * 7) * 10);
      if (b.kind === 'shelter') hole(b.x, b.y, 90);
    }
    lctx.globalCompositeOperation = 'source-over';
    context.drawImage(light, 0, 0);
    // Stars at night.
    if (dark > 0.5) {
      context.fillStyle = `rgba(255,255,255,${0.7 * dark})`;
      for (let i = 0; i < 40; i += 1) {
        const x = (i * 197) % FIELD.width;
        const y = (i * 89) % 260;
        context.fillRect(x, y, 2, 2);
      }
    }
  }

  function drawHud(state, screen) {
    const p = state.player;
    const inv = state.inventory;
    // Top-left: health + hunger.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(14, 12, 340, 64);
    bar(24, 22, 230, 16, p.health / PLAYER.maxHealth, PALETTE.health, `❤ ${Math.ceil(p.health)}`);
    bar(24, 46, 230, 16, p.hunger / PLAYER.maxHunger, PALETTE.hunger, `🍖 ${Math.ceil(p.hunger)}`);
    text('Health', 262, 30, 13, PALETTE.text, 'left');
    text('Hunger', 262, 54, 13, PALETTE.text, 'left');
    // Top-centre: day + clock.
    const phase = state.phase;
    const clock = phase === 0 ? '☀️ Day' : phase === 1 ? '🌇 Dusk' : '🌙 Night';
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(FIELD.width / 2 - 130, 12, 260, 40);
    text(`${clock} ${state.day}  •  Score ${state.score}`, FIELD.width / 2, 40, 22, PALETTE.text, 'center');
    // Top-right: wolves + fangs.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(FIELD.width - 214, 12, 200, 40);
    text(`🐺 ${state.wolvesDown} down  •  🦷 ${inv.fangs}`, FIELD.width - 24, 40, 20, PALETTE.text, 'right');
    // Bottom-left: inventory.
    const slots = [
      ['🪵', 'Wood', inv.wood],
      ['🪨', 'Stone', inv.stone],
      ['🫐', 'Berries', `${inv.berries} (Q)`],
      ['🦷', 'Fangs', inv.fangs],
    ];
    slots.forEach((s, i) => {
      const x = 16 + i * 92;
      const y = FIELD.height - 66;
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(x, y, 84, 52);
      context.strokeStyle = 'rgba(255,255,255,0.25)';
      context.lineWidth = 1;
      context.strokeRect(x, y, 84, 52);
      text(s[0], x + 42, y + 24, 22, '#fff', 'center');
      text(`${s[1]} ${s[2]}`, x + 42, y + 44, 13, PALETTE.text, 'center');
    });
    // Bottom-right: build menu.
    const builds = [
      ['1', '🔥 Campfire', '5 wood + 3 stone'],
      ['2', '🏕️ Shelter', '8 wood + 4 stone'],
      ['3', '🪵 Wall', '4 wood'],
    ];
    builds.forEach((b, i) => {
      const y = FIELD.height - 66 + i * 0; // stacked in one row of three boxes
      const x = FIELD.width - 330 + i * 108;
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(x, y, 100, 52);
      context.strokeStyle = 'rgba(255,255,255,0.25)';
      context.strokeRect(x, y, 100, 52);
      text(`${b[0]} ${b[1]}`, x + 50, y + 22, 13, '#fff', 'center');
      text(b[2], x + 50, y + 42, 11, PALETTE.muted, 'center');
    });
    // Message line.
    if (state.message) {
      text(state.message, FIELD.width / 2, 96, 20, '#ffe9a8', 'center');
    }
    // Gather prompt, only while actually playing.
    if (screen === SCREEN_PLAY && state.nearNode) {
      const names = ['tree — hold E to chop', 'rock — hold E to mine', 'bush — hold E to pick'];
      text(`Near ${names[state.nearNode.kind]}  •  E to gather  •  Click / Space to swing axe`, FIELD.width / 2, FIELD.height - 84, 17, '#fff', 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const w = 680;
    const h = 150 + lines.length * 34;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 2;
    context.strokeRect(x, y, w, h);
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center');
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 118 + i * 34, 20, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + h - 32, 22, '#ffd23e', 'center');
  }

  /** Paint one frame: terrain, world, night, then HUD or a panel. */
  function draw(state, screen, best, animT) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawTerrain(state, animT);
    const sorted = [...state.nodes, ...state.buildings].sort((a, b) => a.y - b.y);
    for (const o of sorted) {
      if (o.kind === 'campfire' || o.kind === 'shelter' || o.kind === 'wall') continue;
      drawNode(o, animT);
    }
    drawBuildings(state, animT);
    drawWolves(state, animT, state.phase === 2);
    drawPlayer(state, animT);
    drawNight(state, animT);
    if (screen === SCREEN_TITLE) {
      drawHud(state, screen);
      drawPanel('EMBERWILD', [
        'Survive 3 nights in the wild. Gather by day, build by dusk,',
        'fight the wolves by night — and do not go hungry.',
        'WASD / Arrows move  •  Mouse aims  •  E gather  •  Click / Space swing axe',
        'Q eat a berry  •  1 campfire  2 shelter  3 wall  •  P pause  •  M mute',
        `Best score: ${best}`,
      ], 'Press Space or click to start');
      return;
    }
    drawHud(state, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The wild waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawPanel(state.won ? 'You survived!' : 'Game over', [
        state.won
          ? `You survived 3 nights in Emberwild.`
          : state.player.health <= 0 && state.player.hunger <= 0
            ? 'Hunger took you in the end.'
            : 'The wolves got you.',
        `Days survived: ${state.day}   •   Gathered: ${state.gathered}   •   Wolves driven off: ${state.wolvesDown}`,
        `Score ${state.score}   •   Best ${Math.max(best, state.score)}`,
      ], 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a point in canvas CSS pixels to field coordinates. */
    toField(cx, cy) {
      const ratio = window.devicePixelRatio || 1;
      return {
        x: (cx * ratio - view.x) / view.scale,
        y: (cy * ratio - view.y) / view.scale,
      };
    },
    view,
  };
}
