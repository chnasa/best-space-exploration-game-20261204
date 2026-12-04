// The screenshot scenes behind ?shot=start|play|scan|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the same autopilot a player hires with a click, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const SAMPLE = 1 / 60;

/** Fly the autopilot toward `siteId`, scanning on arrival, for up to `seconds`. */
function flyTo(world, siteId, seconds) {
  world.setTarget(siteId);
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(SAMPLE, null, false) & EVENT_OVER) return true;
    const site = world.siteById(siteId);
    if (site && site.scanned) return false;
  }
  return false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. start: the title over a drifting sky. play: the
 * ship mid-flight between two scanned worlds. scan: a relic discovery with
 * the fuel gauge already critical. end: three sites charted, docked home,
 * the mission ledger on screen.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    // The title's backdrop parks the ship in clear sky at bottom left, so
    // the cover shows the ship as well as the map.
    world.state.ship.x = 240;
    world.state.ship.y = 620;
    world.state.ship.angle = -0.5;
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, null, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    flyTo(world, 'emberfall', 14);
    flyTo(world, 'tideglass', 14);
    for (let i = 0; i < Math.round(PLAY_SECONDS / STEP); i += 1) {
      if (world.step(STEP, null, false) & EVENT_OVER) break;
    }
    return { screen: world.state.status === 'flying' ? SCREEN_PLAY : SCREEN_OVER, best: world.state.score };
  }
  if (name === 'scan') {
    // A charter already deep in: fuel spent on the long way out, so the
    // relic's answer lands with the gauge in the red.
    world.state.ship.fuel = 34;
    flyTo(world, 'relic', 16);
    world.setTarget(null);
    for (let i = 0; i < Math.round(3 / STEP); i += 1) world.step(STEP, null, false);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // end: chart three sites, then fly home and dock — the ledger appears.
  flyTo(world, 'emberfall', 14);
  flyTo(world, 'tideglass', 14);
  flyTo(world, 'verdant', 14);
  world.setTarget('aurelia');
  for (let i = 0; i < Math.round(40 / STEP); i += 1) {
    if (world.step(STEP, null, false) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
