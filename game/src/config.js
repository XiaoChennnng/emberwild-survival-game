// Emberwild — tuning numbers and palette in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to fit
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  attackRange: 78,
  attackArc: 1.9,
  attackDamage: 34,
  attackCooldown: 0.38,
  gatherRange: 62,
  gatherTime: 0.8,
};

export const DAY_LENGTH = 120; // seconds per full day/night cycle
export const WIN_DAY = 4; // survive to the dawn of day 4 to win

export const HUNGER_DRAIN = 100 / 260; // per second while awake
export const HUNGER_STARVE_DPS = 4; // health lost per second at 0 hunger
export const BERRY_FOOD = 18;
export const BERRY_HEAL = 6;

export const WOLF = {
  radius: 15,
  hp: 100,
  speed: 132,
  biteDamage: 10,
  biteCooldown: 1.0,
  aggroRange: 420,
  campfireFear: 150, // will not willingly come closer than this to a lit fire
};

export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  shelter: { wood: 8, stone: 4 },
  wall: { wood: 4, stone: 0 },
};

export const PALETTE = {
  backdrop: '#0b0f16',
  grassA: '#4a7c3a',
  grassB: '#3f6d33',
  grassC: '#557f42',
  dirt: '#8a6b48',
  water: '#2e6f8e',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2e6b2a',
  treeLeaf2: '#3a7d33',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berryBush: '#2f5d2a',
  berry: '#d43d5c',
  player: '#e8862e',
  playerDark: '#b85c14',
  wolf: '#7a7f8a',
  wolfDark: '#565b66',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  shelterWood: '#8a5a33',
  shelterRoof: '#5d3a1f',
  text: '#f2f0e6',
  muted: '#b9b3a4',
  panel: 'rgba(12, 16, 22, 0.88)',
  health: '#58c96b',
  hunger: '#f2a13d',
  night: '#060a18',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'emberwild.best';
