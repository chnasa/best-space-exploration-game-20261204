// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and mission over.
//
// ?seed=N fixes the starfield and the game. ?shot=start|play|scan|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, SHOT_SEED, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CONTRACT, EVENT_DISCOVERY, EVENT_DOCKED, EVENT_HULL, EVENT_OUT_OF_FUEL, EVENT_OVER, EVENT_REFUEL, EVENT_SCAN } from './world.js';
import { createLog } from './log.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const log = createLog();
const world = createWorld(createRandom(seed), log);
const renderer = createRenderer(canvas, createRandom(seed + 1));
const audio = createAudio(createRandom(seed + 2));

/** Live numbers for the playtest bot: frame, score, state, ship spot. */
function diagnostics(screen) {
  return {
    frame: world.state.time.toFixed(2),
    score: world.state.score,
    status: world.state.status,
    screen,
    ship: { x: Math.round(world.state.ship.x), y: Math.round(world.state.ship.y) },
    fuel: Math.round(world.state.ship.fuel),
    sitesScanned: world.state.scannedCount,
    discoveries: world.state.discoveries.length,
    contractsDone: world.state.contractsDone.length,
  };
}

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
    // Storage can be off (private windows): the best then lasts one visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  world.state.logLines = log.lines;
  let painted = 0;
  function paint() {
    world.state.logLines = log.lines;
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      window.__GAME_DIAGNOSTICS__ = diagnostics(scene.screen);
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => {
    // Clicking the map sets the autopilot target to the nearest revealed
    // site; a click in empty space clears the course.
    let best = null;
    let bestD = Infinity;
    for (const site of world.state.sites) {
      if (!site.revealed) continue;
      const d = Math.hypot(site.x - x, site.y - y);
      if (d < bestD) { best = site; bestD = d; }
    }
    if (best && bestD < best.r + 60) {
      world.setTarget(best.id);
      audio.unlock();
    } else world.setTarget(null);
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each discovery.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Chart the dark, bring back the light.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.setThrust(0);
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`${world.state.endReason}. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PAUSED)) startGame();
    else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(0);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if ((actions & ACTION_SCAN) && screen === SCREEN_PLAY) world.scanSite();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true);
      return;
    }
    const thrust = input.thrustVector();
    const events = world.step(STEP, thrust, false);
    audio.setThrust(world.state.ship.thrusting ? 1 : 0);
    if (events & EVENT_SCAN) audio.scanDone();
    if (events & EVENT_DISCOVERY) audio.discovery();
    if (events & EVENT_CONTRACT) audio.contract();
    if (events & EVENT_HULL) audio.warning();
    if (events & EVENT_REFUEL) audio.docked();
    if (events & EVENT_DOCKED) audio.docked();
    if (events & EVENT_OUT_OF_FUEL) audio.warning();
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_DISCOVERY) announce(`Discovery: ${world.state.bestDiscovery}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    world.state.logLines = log.lines;
    renderer.draw(world.state, screen, best);
    window.__GAME_DIAGNOSTICS__ = diagnostics(screen);
  }

  // Leaving the tab pauses a running game rather than burning fuel unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(0);
      announce('Paused.');
    }
  });

  window.__GAME_TEST_HOOKS__ = {
    seed: () => seed,
    setState: (name) => {
      if (name === 'title') { screen = SCREEN_TITLE; return true; }
      if (name === 'play') { startGame(); return true; }
      return false;
    },
  };

  announce('Starlight Charter. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
