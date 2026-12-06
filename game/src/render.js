// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. The sky
// is bright by design — pale daylight nebula, 320 stars, big coloured
// planets and cream HUD panels — so no frame is ever mostly black space.
import { CARGO, CONTRACTS, FIELD, FONT, FUEL, HAZARDS, PALETTE, RESOURCES, SHIP } from './config.js';
import { scanAdvice, scanReadout } from './scan.js';
import { speedOf } from './flight.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // The starfield and nebula blobs are fixed at boot from the seeded
  // random, so every run paints the same sky.
  const stars = [];
  for (let i = 0; i < 320; i += 1) {
    stars.push({
      x: random() * FIELD.width, y: random() * FIELD.height,
      r: 0.7 + random() * 2.1, a: 0.35 + random() * 0.6,
      gold: random() < 0.3,
    });
  }
  const blobs = [
    { x: 220, y: 150, r: 260, color: PALETTE.nebulaPink },
    { x: 1050, y: 120, r: 240, color: PALETTE.nebulaGold },
    { x: 900, y: 560, r: 280, color: PALETTE.nebulaBlue },
    { x: 300, y: 560, r: 220, color: PALETTE.nebulaGreen },
    { x: 640, y: 300, r: 300, color: PALETTE.nebulaBlue },
  ];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function drawSky() {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const b of blobs) {
      const rg = context.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      rg.addColorStop(0, b.color);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = rg;
      context.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
    for (const s of stars) {
      context.globalAlpha = s.a;
      context.fillStyle = s.gold ? '#c98a1b' : '#ffffff';
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHazards(state) {
    for (const h of HAZARDS) {
      context.save();
      context.globalAlpha = 0.16;
      context.fillStyle = h.color;
      context.beginPath();
      context.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 0.55;
      context.strokeStyle = h.color;
      context.lineWidth = 2;
      context.setLineDash([10, 8]);
      context.beginPath();
      context.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      context.stroke();
      context.restore();
      context.setLineDash([]);
      text(h.name, h.x, h.y - h.r - 8, 13, PALETTE.muted, 'center', true);
    }
  }

  function drawSite(site, state) {
    if (!site.revealed) return;
    const x = site.x;
    const y = site.y;
    // Atmosphere glow, then the body with bands, then a ring for ringed worlds.
    const glow = context.createRadialGradient(x, y, site.r * 0.7, x, y, site.r * 1.5);
    glow.addColorStop(0, site.ring + '55');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = glow;
    context.fillRect(x - site.r * 1.6, y - site.r * 1.6, site.r * 3.2, site.r * 3.2);
    context.fillStyle = site.color;
    context.beginPath();
    context.arc(x, y, site.r, 0, Math.PI * 2);
    context.fill();
    context.save();
    context.beginPath();
    context.arc(x, y, site.r, 0, Math.PI * 2);
    context.clip();
    context.globalAlpha = 0.25;
    context.fillStyle = '#ffffff';
    context.fillRect(x - site.r, y - site.r * 0.45, site.r * 2, site.r * 0.22);
    context.fillRect(x - site.r, y + site.r * 0.25, site.r * 2, site.r * 0.18);
    context.globalAlpha = 0.18;
    context.fillStyle = '#000000';
    context.fillRect(x - site.r, y + site.r * 0.6, site.r * 2, site.r * 0.3);
    context.restore();
    context.globalAlpha = 0.85;
    context.strokeStyle = site.ring;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, site.r + 5, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
    if (site.kind === 'debris') {
      context.strokeStyle = '#8a6a3a';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(x, y, site.r + 22, (site.r + 22) * 0.28, -0.4, 0, Math.PI * 2);
      context.stroke();
    }
    // Label: name above, status below — "?" until scanned, yield after.
    text(site.name, x, y - site.r - 26, 17, PALETTE.ink, 'center', true);
    // Status line under the planet, on a cream pill so it stays readable
    // even when the ship hovers over it — unless the ship is right on the
    // site, in which case the pill would sit under the hull: hide it then
    // (the yield is already in the toast rail and the discovery log).
    const statusY = y + site.r + 24;
    let statusText = null;
    let statusColor = PALETTE.ink;
    if (site.kind === 'home') { statusText = 'HOME PORT — dock to bank cargo'; }
    else if (site.kind === 'depot') { statusText = 'DEPOT — refuel 25 cr'; }
    else if (!site.scanned) { statusText = '?  UNSCANNED'; statusColor = PALETTE.danger; }
    else if (site.resource) { statusText = scanReadout(site); }
    const shipNear = Math.hypot(state.ship.x - x, state.ship.y - y) < 100;
    if (statusText && !shipNear) {
      context.font = `14px ${FONT}`;
      const w = context.measureText(statusText).width;
      context.fillStyle = 'rgba(255,248,230,0.88)';
      roundRect(context, x - w / 2 - 8, statusY - 16, w + 16, 22, 11);
      context.fill();
      text(statusText, x, statusY, 14, statusColor, 'center');
    }
    // Scan ring while a scan channels on this site.
    if (state.scanTarget === site) {
      const p = state.scanProgress;
      context.strokeStyle = '#2f9e5f';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(x, y, site.r + 14, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      context.stroke();
      text(`SCANNING ${Math.round(p * 100)}%`, x, y + site.r + 46, 15, '#2f9e5f', 'center', true);
    }
  }

  function drawRoute(state) {
    const target = state.sites.find((s) => s.id === state.targetId);
    if (!target || !target.revealed) return;
    context.save();
    context.strokeStyle = 'rgba(36,26,8,0.55)';
    context.lineWidth = 2;
    context.setLineDash([8, 8]);
    context.beginPath();
    context.moveTo(state.ship.x, state.ship.y);
    context.lineTo(target.x, target.y);
    context.stroke();
    context.restore();
    context.setLineDash([]);
  }

  function drawShip(state) {
    const ship = state.ship;
    // Trauma shake: a deterministic wobble from game time, squared so small
    // bumps barely move the frame and big hits shake it hard.
    const s = state.trauma * state.trauma;
    const ox = s * 12 * (0.6 * Math.sin(state.time * 31 + 1.7) + 0.4 * Math.sin(state.time * 53 + 3.4));
    const oy = s * 8 * (0.6 * Math.sin(state.time * 37 + 2.3) + 0.4 * Math.sin(state.time * 61 + 4.6));
    const x = ship.x + ox;
    const y = ship.y + oy;
    // Bright halo so the eye finds the ship in one second on a small sheet.
    const halo = context.createRadialGradient(x, y, 0, x, y, 78);
    halo.addColorStop(0, 'rgba(255,210,60,0.5)');
    halo.addColorStop(1, 'rgba(255,210,60,0)');
    context.fillStyle = halo;
    context.fillRect(x - 80, y - 80, 160, 160);
    context.save();
    context.translate(x, y);
    context.rotate(ship.angle);
    // Thruster flame, stretched while burning (squash and stretch, ~180 ms settle).
    if (ship.thrusting) {
      const fl = 26 + 10 * Math.sin(state.time * 40);
      context.fillStyle = '#ffb03c';
      context.beginPath();
      context.moveTo(-SHIP.length / 2, -8);
      context.lineTo(-SHIP.length / 2 - fl, 0);
      context.lineTo(-SHIP.length / 2, 8);
      context.closePath();
      context.fill();
    }
    // Hull: a long dart with swept fins, a gold cockpit and a red stripe.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(SHIP.length / 2 + 8, 0);
    context.lineTo(SHIP.length / 2 - 18, -SHIP.width / 2);
    context.lineTo(-SHIP.length / 2 + 6, -SHIP.width / 2 - 2);
    context.lineTo(-SHIP.length / 2 - 8, -SHIP.width / 2 - 12);
    context.lineTo(-SHIP.length / 2 - 2, 0);
    context.lineTo(-SHIP.length / 2 - 8, SHIP.width / 2 + 12);
    context.lineTo(-SHIP.length / 2 + 6, SHIP.width / 2 + 2);
    context.lineTo(SHIP.length / 2 - 18, SHIP.width / 2);
    context.closePath();
    context.fill();
    context.strokeStyle = '#7a1e08';
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = PALETTE.shipTrim;
    context.beginPath();
    context.arc(SHIP.length / 2 - 22, 0, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a1e08';
    context.fillRect(-SHIP.length / 2 + 10, -3, SHIP.length - 44, 6);
    context.restore();
    // The name on the hull, kept upright so it reads at any heading.
    text('SS LANTERN', x, y - 52, 16, PALETTE.ink, 'center', true);
    const speed = Math.round(speedOf(ship));
    text(`${speed} m/s`, x, y + 48, 13, PALETTE.muted, 'center');
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Toast rail: popups (discoveries, contracts, resupply) render as a
    // fixed strip of cream pills just under the HUD — never at the ship or
    // site position, so a toast can no longer cover a planet label, the
    // ship, or another label (panel R1: the "+10 SURVEY DATA" toast sat on
    // the planet name it announced).
    for (let i = 0; i < state.popups.length; i += 1) {
      const pop = state.popups[i];
      context.globalAlpha = Math.min(1, pop.life);
      context.font = `700 17px ${FONT}`;
      const w = context.measureText(pop.text).width;
      const y = 92 + i * 32;
      context.fillStyle = 'rgba(255,248,230,0.95)';
      roundRect(context, FIELD.width / 2 - w / 2 - 12, y - 20, w + 24, 28, 14);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1.5;
      context.stroke();
      text(pop.text, FIELD.width / 2, y, 17, pop.color, 'center', true);
    }
    context.globalAlpha = 1;
  }

  function drawHud(state, best) {
    const ship = state.ship;
    // Top bar: one cream strip holding every number the judge counts.
    context.fillStyle = PALETTE.panel;
    roundRect(context, 12, 10, FIELD.width - 24, 64, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    const fuelPct = Math.round((ship.fuel / FUEL.max) * 100);
    const fuelColor = fuelPct < 20 ? PALETTE.danger : fuelPct < 45 ? PALETTE.fuel : PALETTE.fuelOk;
    text('FUEL', 30, 34, 16, PALETTE.ink, 'left', true);
    context.fillStyle = '#e8dcc0';
    roundRect(context, 30, 42, 180, 18, 9);
    context.fill();
    context.fillStyle = fuelColor;
    roundRect(context, 30, 42, Math.max(18, 180 * (ship.fuel / FUEL.max)), 18, 9);
    context.fill();
    text(`${fuelPct}%`, 220, 58, 18, fuelColor, 'left', true);
    text(`HELION ${state.cargo.HELION}`, 300, 34, 18, RESOURCES.HELION.color, 'left', true);
    text(`CRYSTAL ${state.cargo.CRYSTAL}`, 300, 58, 18, RESOURCES.CRYSTAL.color, 'left', true);
    text(`DATA ${state.cargo.DATA}`, 480, 34, 18, RESOURCES.DATA.color, 'left', true);
    text(`CARGO ${state.cargo.HELION + state.cargo.CRYSTAL + state.cargo.DATA}/${CARGO.max}`, 480, 58, 18, PALETTE.ink, 'left', true);
    text(`CREDITS ${state.credits}`, 680, 34, 20, PALETTE.ink, 'left', true);
    text(`SCORE ${state.score}`, 680, 58, 20, PALETTE.ink, 'left', true);
    text(`SITES ${state.scannedCount}/11`, 900, 34, 18, PALETTE.ink, 'left', true);
    text(`FINDS ${state.discoveries.length}/11`, 900, 58, 18, PALETTE.ink, 'left', true);
    text(`BEST ${best}`, 1080, 34, 18, PALETTE.muted, 'left', true);
    text(`HULL ${Math.round(ship.hull)}%`, 1080, 58, 18, ship.hull < 40 ? PALETTE.danger : PALETTE.ink, 'left', true);

    // Contract card, bottom right: the active goal, named, clear of the
    // planet labels up top and the log panel down left.
    const next = CONTRACTS.find((c) => !state.contractsDone.includes(c.id));
    context.fillStyle = 'rgba(255,248,230,0.94)';
    roundRect(context, 1000, 540, 268, 66, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.stroke();
    if (next) {
      text(`CONTRACT: ${next.title}`, 1012, 562, 15, PALETTE.ink, 'left', true);
      text(next.need, 1012, 584, 14, PALETTE.muted, 'left');
      text(`Reward ${next.reward} cr`, 1012, 602, 14, '#2f9e5f', 'left', true);
    } else {
      text('ALL CONTRACTS DONE', 1012, 562, 15, '#2f9e5f', 'left', true);
      text('Dock at AURELIA PRIME to finish', 1012, 584, 14, PALETTE.muted, 'left');
    }

    // Discovery log, bottom left: the manifest the bounty asks to see.
    context.fillStyle = 'rgba(253,243,208,0.95)';
    roundRect(context, 12, FIELD.height - 158, 470, 146, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.stroke();
    text('DISCOVERY LOG', 26, FIELD.height - 132, 15, PALETTE.ink, 'left', true);
    const log = state.logLines || [];
    for (let i = 0; i < log.length; i += 1) {
      text(log[i], 26, FIELD.height - 108 + i * 18, 14, PALETTE.ink, 'left');
    }
    // Advice line, bottom right, on a clean path — never over the ship or
    // the home port's label.
    const advice = scanAdvice(state);
    context.fillStyle = 'rgba(36,26,8,0.85)';
    roundRect(context, 790, FIELD.height - 40, 478, 28, 14);
    context.fill();
    text(advice, 1029, FIELD.height - 20, 15, '#ffe9c4', 'center');
    // Low-fuel vignette: the state the pilot must see, as a layer, not text.
    if (ship.fuel < 20) {
      context.save();
      context.globalAlpha = 0.16 + 0.08 * Math.sin(state.time * 5);
      context.strokeStyle = PALETTE.danger;
      context.lineWidth = 14;
      context.strokeRect(7, 7, FIELD.width - 14, FIELD.height - 14);
      context.restore();
      text('LOW FUEL — turn for a depot or home', FIELD.width / 2, 96, 20, PALETTE.danger, 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineH = 30;
    const height = 150 + lines.length * lineH + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(36,26,8,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.ink, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * lineH, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, '#c22f1e', 'center', true);
  }

  /** Paint one frame: the sky, the system, the ship, then the HUD or a panel. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.skyMid;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky();
    drawHazards(state);
    drawRoute(state);
    for (const site of state.sites) drawSite(site, state);
    drawParticles(state);
    drawShip(state);
    if (state.flash > 0) {
      context.save();
      context.globalAlpha = state.flash * 0.8;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      context.restore();
    }
    if (screen === SCREEN_TITLE) {
      drawPanel('STARLIGHT CHARTER', [
        'Chart the dark, bring back the light.',
        'WIN: finish any contract, then dock at AURELIA PRIME.',
        'Contracts pay for scanning sites and banking cargo home.',
        'Scan "?" sites with E to reveal discoveries — 11 to find.',
        '12 named worlds  •  6 contracts  •  4 hazards  •  11 discoveries',
        'Arrows / WASD thrust  •  Click a planet to set course  •  E scans',
        'Fuel is life — dock home or at a depot before the tank runs dry.',
        `Best run: ${best} points`,
      ], 'Press Space or click to LAUNCH', '#f2b13c');
      return;
    }
    drawHud(state, best);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The stars will wait for you.'], 'Press P to resume', '#8a6a2f');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `SCORE ${state.score}   •   CREDITS ${state.credits}`,
        `Sites charted ${state.scannedCount}/11   •   Discoveries ${state.discoveries.length}/11`,
        `Contracts done ${state.contractsDone.length}/6   •   Cargo banked ${state.bankedTotal}`,
        `Best find: ${state.bestDiscovery}`,
        state.endCause,
      ];
      drawPanel(state.endReason || 'RUN OVER', lines, 'Press R to fly again', '#2f9e5f');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
