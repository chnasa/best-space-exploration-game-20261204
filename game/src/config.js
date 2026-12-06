// STARLIGHT CHARTER — every tuning number, colour and piece of content in
// one place. The playfield is a fixed 1280x720 logical area; the renderer
// scales it to the window, so no rule below depends on the screen size.
// Bright by design: the sky is pale daylight nebula, never black space.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const SHIP = {
  length: 64,
  width: 30,
  accel: 320,
  maxSpeed: 340,
  damping: 0.35,
  turnRate: 5.2,
};

export const FUEL = {
  max: 100,
  passivePerSecond: 0.4,
  thrustPerSecond: 5,
  scanCost: 2,
  start: 100,
};

export const HULL = { max: 100 };

export const CARGO = { max: 40 };

/** How close the ship must be to scan a site, past the site's own radius. */
export const SCAN_RANGE = 95;
/** Seconds a scan channel takes before the site reveals itself. */
export const SCAN_SECONDS = 0.7;
/** Docking needs the ship slow and close to the home port. */
export const DOCK_RANGE = 78;
export const DOCK_MAX_SPEED = 70;

export const RESOURCES = {
  HELION: { name: 'HELION', unit: 'ore', value: 6, color: '#e8703a' },
  CRYSTAL: { name: 'XENOCRYSTAL', unit: 'crystal', value: 14, color: '#7c5cff' },
  DATA: { name: 'SURVEY DATA', unit: 'data', value: 9, color: '#0e7a6b' },
};

/**
 * The twelve named worlds and sites of the charted system. `yield` is what a
 * first scan brings aboard; `discovery` is the unique find logged for it.
 * `hidden` sites do not show until another scan reveals them.
 */
export const SITES = [
  { id: 'aurelia', name: 'AURELIA PRIME', kind: 'home', x: 640, y: 606, r: 56, color: '#f2b13c', ring: '#c98a1b', resource: null, amount: 0, discovery: null, blurb: 'Home port — dock to bank cargo and refuel; with a contract done, docking ends the charter.' },
  { id: 'emberfall', name: 'EMBERFALL', kind: 'planet', x: 296, y: 214, r: 48, color: '#e8542f', ring: '#f2a03c', resource: 'HELION', amount: 8, discovery: 'FIRST LIGHT RELIC', blurb: 'A lava world that still burns with the system\u2019s first sunrise.' },
  { id: 'tideglass', name: 'TIDEGLASS', kind: 'planet', x: 984, y: 178, r: 52, color: '#2f9fd8', ring: '#8fd0f0', resource: 'DATA', amount: 10, discovery: 'FROZEN SIGNAL', blurb: 'An ocean world whose tides spell out a frozen signal.' },
  { id: 'kess', name: 'KESS HOLLOW MOON', kind: 'moon', x: 176, y: 486, r: 34, color: '#9aa3ad', ring: '#d7dde2', resource: 'HELION', amount: 5, discovery: 'HOLLOW CORE MAP', blurb: 'A mined-out moon, hollow as a drum, still rich in seams.' },
  { id: 'verdant', name: 'VERDANT SHELF', kind: 'planet', x: 1084, y: 436, r: 46, color: '#3fae5a', ring: '#a5dd8a', resource: 'DATA', amount: 8, discovery: 'STAR MAP FRAGMENT', blurb: 'Jungle shelves grow in terraces a kilometre tall.' },
  { id: 'shattered', name: 'THE SHATTERED RING', kind: 'debris', x: 520, y: 296, r: 40, color: '#b08a5a', ring: '#e8cf9f', resource: 'CRYSTAL', amount: 6, discovery: 'DERELICT FREIGHTER', blurb: 'A broken ring of wreckage around a dead freighter.' },
  { id: 'palechoir', name: 'PALE CHOIR', kind: 'planet', x: 884, y: 522, r: 44, color: '#cfe6f2', ring: '#ffffff', resource: 'CRYSTAL', amount: 8, discovery: 'CRYSTAL GARDEN', blurb: 'Ice plains that sing when the wind crosses the crystal fields.' },
  { id: 'flare', name: 'SOLAR FLARE STATION', kind: 'depot', x: 118, y: 176, r: 36, color: '#f2d13c', ring: '#fff3b0', resource: null, amount: 0, discovery: 'FLARE LOG', blurb: 'A refuelling depot — 25 credits fills the tank.' },
  { id: 'relic', name: 'WHISPER RELIC', kind: 'relic', x: 700, y: 168, r: 30, color: '#8a5cff', ring: '#d3bfff', resource: 'DATA', amount: 6, discovery: 'ANCIENT BEACON', blurb: 'A whispering monolith older than every chart.' },
  { id: 'bloom', name: 'BLOOM NEBULA', kind: 'nebula', x: 1124, y: 172, r: 58, color: '#f28ab8', ring: '#ffd3e8', resource: 'DATA', amount: 12, discovery: 'VOID WHALE SONG', blurb: 'A flowering nebula where void whales sing in radio.' },
  { id: 'maw', name: 'GRAVITY MAW', kind: 'hazard', x: 420, y: 470, r: 38, color: '#5a3a8a', ring: '#b08ae8', resource: 'HELION', amount: 4, discovery: 'MAW SURVEY', blurb: 'A black pit that pulls at every passing hull.' },
  { id: 'longdark', name: 'THE LONG DARK', kind: 'hidden', x: 150, y: 320, r: 42, color: '#2f4a6b', ring: '#9fc3e8', resource: 'CRYSTAL', amount: 14, discovery: 'THE LONG DARK', blurb: 'The hidden site the beacon was pointing at all along.', hidden: true },
];

/**
 * Four hazards, each a named region with its own rule. Storm blocks scans,
 * the asteroid field punishes speed, the maw pulls, radiation burns fuel.
 */
export const HAZARDS = [
  { id: 'storm', name: 'SOLAR STORM', x: 780, y: 380, r: 108, color: '#f2a03c', rule: 'storm', text: 'SOLAR STORM — scans blocked, fuel drains fast' },
  { id: 'asteroids', name: 'ASTEROID FIELD', x: 520, y: 296, r: 118, color: '#8a6a3a', rule: 'asteroids', text: 'ASTEROID FIELD — slow down or the hull takes hits' },
  { id: 'radiation', name: 'RADIATION BELT', x: 884, y: 522, r: 118, color: '#7c5cff', rule: 'radiation', text: 'RADIATION BELT — fuel burns twice as fast here' },
  { id: 'maw', name: 'GRAVITY MAW', x: 420, y: 470, r: 130, color: '#5a3a8a', rule: 'gravity', text: 'GRAVITY MAW — it pulls your ship off course' },
];

/** Six charter contracts: the structured goals that pay the charter. */
export const CONTRACTS = [
  { id: 'chart3', title: 'FIRST CHART', need: 'Scan any 3 sites', reward: 150, check: (s) => s.scannedCount >= 3 },
  { id: 'helion', title: 'HELION HAUL', need: 'Bank 30 HELION ore', reward: 220, check: (s) => s.banked.HELION >= 30 },
  { id: 'crystal', title: 'CRYSTAL RUN', need: 'Bank 12 XENOCRYSTAL', reward: 260, check: (s) => s.banked.CRYSTAL >= 12 },
  { id: 'deep', title: 'DEEP SURVEY', need: 'Scan 6 sites', reward: 300, check: (s) => s.scannedCount >= 6 },
  { id: 'beacon', title: 'BEACON CHAIN', need: 'Find the relic, then THE LONG DARK', reward: 400, check: (s) => s.discoveries.includes('THE LONG DARK') },
  { id: 'full', title: 'FULL CHARTER', need: 'Scan 9 sites and bank 50 cargo', reward: 600, check: (s) => s.scannedCount >= 9 && s.bankedTotal >= 50 },
];

export const PALETTE = {
  skyTop: '#ffe9c4',
  skyMid: '#cfe8f7',
  skyBottom: '#e9d9f7',
  nebulaPink: 'rgba(242,138,184,0.34)',
  nebulaGold: 'rgba(242,177,60,0.30)',
  nebulaBlue: 'rgba(120,180,240,0.32)',
  nebulaGreen: 'rgba(120,220,150,0.26)',
  panel: '#fff8e6',
  panelEdge: '#8a6a2f',
  ink: '#241a08',
  muted: '#6b5a33',
  fuel: '#e8703a',
  fuelOk: '#2f9e5f',
  danger: '#c22f1e',
  ship: '#ff5a3c',
  shipTrim: '#ffd23c',
  log: '#fdf3d0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-charter.best';

/** Fixed seeds: the same seed always gives the same sky, shots and playtest. */
export const SHOT_SEED = 7;
export const PLAYTEST_SEED = 7;
