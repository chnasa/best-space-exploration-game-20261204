// Flight: how the charter ship moves. Pure steering math, no drawing and
// no browser — the autopilot the player hires with a click, and the same
// steering the screenshot scenes use, so a shot flies like a real pilot.
import { SCAN_RANGE, SHIP } from './config.js';

/** Speed of the ship, in pixels per second. */
export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * The thrust vector that flies `ship` toward `target` and stops inside its
 * scan ring: full burn while far away, a braking burn as it arrives, and
 * nothing once it is slow and in range. The closing speed is capped by the
 * stopping distance, so the ship arrives instead of overshooting and
 * swinging back. Returns {x, y} in -1..1, or null when the ship is already
 * where it should be.
 */
export function autopilotThrust(ship, target) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = speedOf(ship);
  // A dock is a landing, not a scan: creep right up to the port. A planet
  // is a scan: hold at its ring, never fly into the body.
  const isDock = target.kind === 'home' || target.kind === 'depot';
  const stop = isDock ? 55 : target.r + SCAN_RANGE * 0.6;
  if (d > stop) {
    const along = (ship.vx * dx + ship.vy * dy) / d;
    // Fastest closing speed that can still stop at the ring, with margin.
    const want = Math.min(SHIP.maxSpeed, Math.sqrt(2 * SHIP.accel * Math.max(d - stop, 0)) * 0.95 + 20);
    if (along < want) return { x: dx / d, y: dy / d };
    if (along > want + 30 && speed > 0) return { x: -ship.vx / speed, y: -ship.vy / speed };
    return null;
  }
  if (!isDock && d < target.r + 24) return { x: -dx / d, y: -dy / d };
  if (speed > 40) return { x: -ship.vx / speed, y: -ship.vy / speed };
  return null;
}

/** The thrust vector for held keys: eight-way, normalised. */
export function thrustVectorFromKeys(keys) {
  const x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  const mag = Math.hypot(x, y);
  if (mag === 0) return null;
  return { x: x / mag, y: y / mag };
}
