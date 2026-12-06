// The game's rules and state, with no drawing and no browser in it: the
// charter ship, its fuel and hull, the twelve named sites, the scan that
// answers what is out there, the contracts that pay, and the hazards that
// punish a careless route. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { CARGO, CONTRACTS, DOCK_MAX_SPEED, DOCK_RANGE, FIELD, FUEL, HAZARDS, HULL, RESOURCES, SCAN_RANGE, SCAN_SECONDS, SHIP, SITES } from './config.js';
import { logContract, logDiscovery, logWarning } from './log.js';
import { autopilotThrust } from './flight.js';

export const EVENT_SCAN = 1;
export const EVENT_DISCOVERY = 2;
export const EVENT_CONTRACT = 4;
export const EVENT_DOCKED = 8;
export const EVENT_OUT_OF_FUEL = 16;
export const EVENT_HULL = 32;
export const EVENT_OVER = 64;
export const EVENT_REFUEL = 128;
export const EVENT_CARGO_FULL = 256;

const PARTICLE_POOL = 160;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function hazardAt(x, y) {
  for (let i = 0; i < HAZARDS.length; i += 1) {
    const h = HAZARDS[i];
    if (dist(x, y, h.x, h.y) < h.r) return h;
  }
  return null;
}

export function createWorld(random, log) {
  const ship = { x: 640, y: 500, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: FUEL.start, hull: HULL.max, thrusting: false };
  const cargo = { HELION: 0, CRYSTAL: 0, DATA: 0 };
  const banked = { HELION: 0, CRYSTAL: 0, DATA: 0 };
  const sites = SITES.map((s) => ({ ...s, scanned: false, revealed: !s.hidden }));
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#ffffff', size: 2 });
  const popups = [];
  const state = {
    ship, cargo, banked, sites, particles, popups,
    time: 0, score: 0, credits: 40, scannedCount: 0, discoveries: [],
    contractsDone: [], bankedTotal: 0, status: 'flying',
    targetId: null, scanTarget: null, scanProgress: 0, scanNote: '',
    trauma: 0, flash: 0, strandedTimer: 0, hullWarned: false, dockCooldown: 0,
    endReason: '', endCause: '', bestDiscovery: '—',
  };

  function cargoUsed() {
    return cargo.HELION + cargo.CRYSTAL + cargo.DATA;
  }

  function cargoValue(c) {
    return c.HELION * RESOURCES.HELION.value + c.CRYSTAL * RESOURCES.CRYSTAL.value + c.DATA * RESOURCES.DATA.value;
  }

  function refreshScore() {
    state.score = state.credits + state.discoveries.length * 25 + state.scannedCount * 10;
  }

  function addTrauma(amount) {
    state.trauma = Math.min(1, state.trauma + amount);
  }

  function spawnParticle(x, y, vx, vy, life, color, size) {
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.color = color; p.size = size;
      return;
    }
  }

  /** A burst of sparks at a discovery: tier-besar juice, brief by design. */
  function spawnBurst(x, y, color) {
    for (let i = 0; i < 26; i += 1) {
      const a = random() * Math.PI * 2;
      const sp = 60 + random() * 180;
      spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.5 + random() * 0.5, color, 2 + random() * 3);
    }
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 2.2 });
    if (popups.length > 5) popups.shift();
  }

  function siteById(id) {
    for (let i = 0; i < sites.length; i += 1) if (sites[i].id === id) return sites[i];
    return null;
  }

  function homeSite() {
    return siteById('aurelia');
  }

  /** Fuel left after flying the straight route home from here, in units. */
  function fuelToNearestDepot() {
    const home = homeSite();
    const d = dist(ship.x, ship.y, home.x, home.y);
    const burn = (d / SHIP.maxSpeed) * (FUEL.thrustPerSecond + FUEL.passivePerSecond);
    return Math.max(0, ship.fuel - burn);
  }

  /** Fuel the straight route to `site` would burn, from the ship's spot. */
  function burnFuelForRoute(site) {
    const d = dist(ship.x, ship.y, site.x, site.y);
    return Math.round((d / SHIP.maxSpeed) * (FUEL.thrustPerSecond + FUEL.passivePerSecond));
  }

  function checkContracts() {
    let events = 0;
    const summary = {
      scannedCount: state.scannedCount, banked, bankedTotal: state.bankedTotal,
      discoveries: state.discoveries,
    };
    for (let i = 0; i < CONTRACTS.length; i += 1) {
      const c = CONTRACTS[i];
      if (state.contractsDone.includes(c.id)) continue;
      if (!c.check(summary)) continue;
      state.contractsDone.push(c.id);
      state.credits += c.reward;
      logContract(state, log, c);
      addPopup(ship.x, ship.y - 56, `CONTRACT DONE +${c.reward} cr`, '#2f9e5f');
      addTrauma(0.35);
      events |= EVENT_CONTRACT;
    }
    refreshScore();
    return events;
  }

  /** The beacon's secret: scanning the relic puts the hidden site on the map. */
  function revealHiddenSite() {
    const dark = siteById('longdark');
    if (!dark || dark.revealed) return;
    dark.revealed = true;
    log.add('NEW COORDINATES: THE LONG DARK revealed by the beacon', state);
    addPopup(dark.x, dark.y - 60, 'NEW SITE: THE LONG DARK', '#8a5cff');
  }

  /** Start a scan on the nearest unscanned site in range; returns a reason when it cannot. */
  function scanSite() {
    // A scan already running keeps its channel: calling again must not
    // restart it, or a ship sitting still in range would never finish.
    if (state.scanTarget) return state.scanTarget;
    const site = nearestSiteInRange();
    if (!site) { state.scanNote = 'No site in scan range — fly closer'; return null; }
    if (site.scanned) { state.scanNote = `${site.name} already charted`; return null; }
    const hazard = hazardAt(ship.x, ship.y);
    if (hazard && hazard.rule === 'storm') {
      state.scanNote = 'SOLAR STORM — scan blocked, fly clear of the storm';
      logWarning(state, log, 'SCAN BLOCKED', 'fly clear of the solar storm first');
      return null;
    }
    if (ship.fuel < FUEL.scanCost) {
      state.scanNote = 'Not enough fuel to scan — refuel first';
      return null;
    }
    state.scanTarget = site;
    state.scanProgress = 0;
    state.scanNote = `Scanning ${site.name}…`;
    return site;
  }

  function finishScan(site) {
    let events = EVENT_SCAN;
    ship.fuel = Math.max(0, ship.fuel - FUEL.scanCost);
    site.scanned = true;
    state.scannedCount += 1;
    state.scanTarget = null;
    state.scanProgress = 0;
    if (site.resource) {
      const room = CARGO.max - cargoUsed();
      const taken = Math.min(site.amount, room);
      if (taken > 0) {
        cargo[site.resource] += taken;
        addPopup(site.x, site.y - site.r - 18, `+${taken} ${RESOURCES[site.resource].name}`, RESOURCES[site.resource].color);
      }
      if (taken < site.amount) {
        logWarning(state, log, 'CARGO FULL', 'dock at AURELIA PRIME to bank cargo');
        events |= EVENT_CARGO_FULL;
      }
    }
    if (site.discovery) {
      logDiscovery(state, log, site.discovery, site.name);
      state.bestDiscovery = site.discovery;
      spawnBurst(site.x, site.y, '#ffd23c');
      addTrauma(0.5);
      state.flash = 0.25;
      events |= EVENT_DISCOVERY;
      if (site.id === 'relic') revealHiddenSite();
    } else {
      log.add(`Charted ${site.name} — ${site.blurb}`, state);
    }
    events |= checkContracts();
    refreshScore();
    return events;
  }

  function nearestSiteInRange() {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < sites.length; i += 1) {
      const s = sites[i];
      // Every site except home can be scanned — including the depot, whose
      // FLARE LOG is the 11th unique discovery. (Before this fix the depot
      // was excluded, so only 10 of the 11 named discoveries were findable
      // while the HUD showed a smaller total.)
      if (!s.revealed || s.scanned || s.kind === 'home') continue;
      const d = dist(ship.x, ship.y, s.x, s.y) - s.r;
      if (d < SCAN_RANGE && d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  function nearestSiteAny() {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < sites.length; i += 1) {
      const s = sites[i];
      if (!s.revealed || s.kind === 'home') continue;
      const d = dist(ship.x, ship.y, s.x, s.y);
      if (d < bestD) { best = s; bestD = d; }
    }
    return best;
  }

  /** Bank everything in the hold at the home port and refuel the ship.
   * Docking with a contract done ends the charter (MISSION COMPLETE).
   * Docking early, with no contract done, only resupplies: the ship is
   * pushed clear of the dock with a short re-dock cooldown and the same
   * charter continues — the run does NOT end. */
  function dockAtHomePort() {
    const value = cargoValue(cargo);
    state.scanTarget = null;
    state.scanProgress = 0;
    state.scanNote = '';
    banked.HELION += cargo.HELION;
    banked.CRYSTAL += cargo.CRYSTAL;
    banked.DATA += cargo.DATA;
    state.bankedTotal += cargoUsed();
    cargo.HELION = 0; cargo.CRYSTAL = 0; cargo.DATA = 0;
    state.credits += value;
    ship.fuel = FUEL.max;
    ship.hull = HULL.max;
    ship.vx = 0; ship.vy = 0;
    let events = EVENT_DOCKED;
    events |= checkContracts();
    refreshScore();
    if (state.contractsDone.length > 0) {
      state.status = 'docked';
      state.endReason = 'MISSION COMPLETE';
      state.endCause = `${state.contractsDone.length} contract${state.contractsDone.length > 1 ? 's' : ''} done — ${state.scannedCount} sites charted, best find ${state.bestDiscovery}`;
      log.add(`Docked at AURELIA PRIME — banked ${value} cr of cargo`, state);
      return events | EVENT_OVER;
    }
    // Early dock: resupply, then push the ship clear of the dock so the
    // next step does not re-dock it instantly, and block re-docking for
    // 2 s. The charter goes on; the player chooses when to end it by
    // finishing a contract and docking again.
    const home = homeSite();
    let dx = ship.x - home.x;
    let dy = ship.y - home.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    ship.x = home.x + dx * (DOCK_RANGE + 40);
    ship.y = home.y + dy * (DOCK_RANGE + 40);
    ship.vx = dx * 60;
    ship.vy = dy * 60;
    state.dockCooldown = 2;
    state.targetId = null;
    log.add('Docked at AURELIA PRIME — resupplied, charter still open', state);
    addPopup(ship.x, ship.y - 56, 'RESUPPLIED — charter continues', '#2f9e5f');
    return events;
  }

  function refuelAtDepot() {
    if (ship.fuel >= FUEL.max - 1 || state.credits < 25) return 0;
    state.credits -= 25;
    ship.fuel = FUEL.max;
    log.add('Refuelled at SOLAR FLARE STATION (−25 cr)', state);
    addPopup(ship.x, ship.y - 56, 'FUEL FULL (−25 cr)', '#2f9e5f');
    refreshScore();
    return EVENT_REFUEL;
  }

  function reset() {
    ship.x = 640; ship.y = 500; ship.vx = 0; ship.vy = 0;
    ship.angle = -Math.PI / 2; ship.fuel = FUEL.start; ship.hull = HULL.max; ship.thrusting = false;
    cargo.HELION = 0; cargo.CRYSTAL = 0; cargo.DATA = 0;
    banked.HELION = 0; banked.CRYSTAL = 0; banked.DATA = 0;
    for (let i = 0; i < sites.length; i += 1) { sites[i].scanned = false; sites[i].revealed = !sites[i].hidden; }
    for (let i = 0; i < particles.length; i += 1) particles[i].active = false;
    popups.length = 0;
    state.time = 0; state.score = 40; state.credits = 40; state.scannedCount = 0;
    state.discoveries = []; state.contractsDone = []; state.bankedTotal = 0;
    state.status = 'flying'; state.targetId = null; state.scanTarget = null;
    state.scanProgress = 0; state.scanNote = ''; state.trauma = 0; state.flash = 0;
    state.strandedTimer = 0; state.hullWarned = false; state.dockCooldown = 0;
    state.endReason = ''; state.endCause = ''; state.bestDiscovery = '—';
    log.clear();
    log.add('Charter opened — chart the dark, bring back the light', state);
  }

  /**
   * One fixed step. `thrust` is {x, y} in -1..1 (keys, or null for the
   * autopilot, which steers toward the set target). With `harmless` set the
   * title screen's backdrop drifts but nothing scores or ends the run.
   */
  function step(dt, thrust, harmless) {
    let events = 0;
    if (state.status !== 'flying') return events;
    state.time += dt;
    if (state.trauma > 0) state.trauma = Math.max(0, state.trauma - 1.2 * dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      popups[i].life -= dt;
      popups[i].y -= 14 * dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    // Steering: keys thrust directly; with no keys the autopilot flies the
    // set target, braking as it arrives, and scans when it gets in range.
    let tx = 0;
    let ty = 0;
    if (thrust) { tx = thrust.x; ty = thrust.y; }
    else if (state.targetId) {
      const target = siteById(state.targetId);
      if (target) {
        const auto = autopilotThrust(ship, target);
        if (auto) { tx = auto.x; ty = auto.y; }
        else if (!target.scanned && target.kind !== 'home'
          && Math.hypot(ship.vx, ship.vy) <= 40) {
          scanSite();
        }
      }
    }
    const mag = Math.hypot(tx, ty);
    ship.thrusting = mag > 0.05 && ship.fuel > 0;
    if (ship.thrusting) {
      const nx = tx / (mag || 1);
      const ny = ty / (mag || 1);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - FUEL.thrustPerSecond * dt);
      const backX = ship.x - Math.cos(ship.angle) * SHIP.length * 0.55;
      const backY = ship.y - Math.sin(ship.angle) * SHIP.length * 0.55;
      spawnParticle(backX, backY, -nx * 120 + (random() - 0.5) * 40, -ny * 120 + (random() - 0.5) * 40, 0.35, random() < 0.5 ? '#ffd23c' : '#ff8a3c', 2 + random() * 2);
    }
    // Hazards push, drain and punish — each with its own named rule.
    const hazard = hazardAt(ship.x, ship.y);
    if (hazard && !harmless) {
      if (hazard.rule === 'gravity') {
        const dx = hazard.x - ship.x;
        const dy = hazard.y - ship.y;
        const d = Math.hypot(dx, dy) || 1;
        ship.vx += (dx / d) * 130 * dt;
        ship.vy += (dy / d) * 130 * dt;
      } else if (hazard.rule === 'radiation') {
        ship.fuel = Math.max(0, ship.fuel - 1.2 * dt);
      } else if (hazard.rule === 'storm') {
        ship.fuel = Math.max(0, ship.fuel - 2 * dt);
      } else if (hazard.rule === 'asteroids') {
        const speed = Math.hypot(ship.vx, ship.vy);
        if (speed > 160) {
          ship.hull = Math.max(0, ship.hull - 10 * dt);
          if (!state.hullWarned) {
            state.hullWarned = true;
            logWarning(state, log, 'HULL TAKING HITS', 'slow down in the asteroid field');
            addTrauma(0.4);
            events |= EVENT_HULL;
          }
        } else state.hullWarned = false;
      }
    }
    // Fuel is time is life: a slow passive burn even when the ship coasts.
    if (!harmless) ship.fuel = Math.max(0, ship.fuel - FUEL.passivePerSecond * dt);

    // Drag, integrate, and keep the ship inside the charted system.
    const damp = Math.exp(-SHIP.damping * dt);
    ship.vx *= damp; ship.vy *= damp;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    if (ship.x < 30) { ship.x = 30; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 30) { ship.x = FIELD.width - 30; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 30) { ship.y = 30; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 30) { ship.y = FIELD.height - 30; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // A scan channel ticks down, then the site answers.
    if (state.scanTarget) {
      state.scanProgress += dt / SCAN_SECONDS;
      if (state.scanProgress >= 1) events |= finishScan(state.scanTarget);
    }

    if (harmless) return events;

    // Refuel at the depot when drifting slow past it with credits to spend.
    const depot = siteById('flare');
    if (depot && dist(ship.x, ship.y, depot.x, depot.y) < depot.r + 40 && Math.hypot(ship.vx, ship.vy) < 80) {
      events |= refuelAtDepot();
    }

    // Docking home ends the run with the ledger — but only after a
    // contract is done; an early dock just resupplies (see dockAtHomePort).
    const home = homeSite();
    if (state.dockCooldown > 0) state.dockCooldown -= dt;
    if (state.dockCooldown <= 0 && dist(ship.x, ship.y, home.x, home.y) < DOCK_RANGE && Math.hypot(ship.vx, ship.vy) < DOCK_MAX_SPEED) {
      return events | dockAtHomePort();
    }

    // Hull gone: the run ends as a breach, with the reason named.
    if (ship.hull <= 0) {
      state.status = 'breached';
      state.endReason = 'HULL BREACH';
      state.endCause = 'The hull gave out in the asteroid field — slow down next time';
      log.add('HULL BREACH — charter ended, rescue on its way', state);
      return events | EVENT_OVER;
    }

    // Out of fuel far from help: drift, then the rescue ends the run.
    if (ship.fuel <= 0) {
      const left = fuelToNearestDepot();
      if (left <= 0 && dist(ship.x, ship.y, home.x, home.y) > DOCK_RANGE) {
        state.strandedTimer += dt;
        if (state.strandedTimer === dt || Math.floor(state.strandedTimer) !== Math.floor(state.strandedTimer - dt)) {
          if (state.strandedTimer < 1.5) logWarning(state, log, 'OUT OF FUEL', 'rescue is coming — 100 cr');
        }
        if (state.strandedTimer > 4) {
          state.status = 'stranded';
          state.endReason = 'OUT OF FUEL';
          state.endCause = 'Fuel ran dry beyond depot range — rescue cost 100 cr';
          return events | EVENT_OUT_OF_FUEL | EVENT_OVER;
        }
      }
    } else state.strandedTimer = 0;

    // A low-fuel warning the pilot can still act on.
    if (ship.fuel < 20 && ship.fuel > 0 && fuelToNearestDepot() <= 0 && !state.lowFuelLogged) {
      state.lowFuelLogged = true;
      logWarning(state, log, `FUEL ${Math.round(ship.fuel)}% — NO ROUTE HOME`, 'dock at the nearest depot or turn back now');
    }
    if (ship.fuel >= 25) state.lowFuelLogged = false;
    return events;
  }

  reset();
  return {
    state, reset, step, scanSite, revealHiddenSite, burnFuelForRoute,
    fuelToNearestDepot, dockAtHomePort, bankCargo: () => cargoValue(cargo),
    setTarget: (id) => { state.targetId = id; },
    nearestSiteInRange, nearestSiteAny, siteById, cargoUsed,
  };
}
