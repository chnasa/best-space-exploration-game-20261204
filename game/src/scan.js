// Scan: what the scanner answers, in words the pilot can act on. The world
// owns the scan channel; this module owns the readout — whether a scan is
// possible here, what it costs, and the one-line advice the HUD shows.
import { FUEL, RESOURCES, SCAN_RANGE } from './config.js';

/** True when the ship is close enough to scan `site` right now. */
export function siteInScanRange(ship, site) {
  return Math.hypot(ship.x - site.x, ship.y - site.y) - site.r < SCAN_RANGE;
}

/**
 * Why a scan cannot start here, or null when it can. The same reasons the
 * log prints, so the HUD never disagrees with the manifest.
 */
export function scanBlockReason(state, site) {
  if (!site) return 'No site in scan range — fly closer';
  if (site.scanned) return `${site.name} already charted`;
  if (state.ship.fuel < FUEL.scanCost) return 'Not enough fuel to scan — refuel first';
  return null;
}

/** The one-line readout a finished scan prints under the site's name.
 * Kept short on purpose: the full "found X" announcement lives in the
 * toast rail and the discovery log, so a long status pill can no longer
 * stretch across a neighbouring label (panel R1: the FROZEN SIGNAL pill
 * reached the SOLAR STORM label). */
export function scanReadout(site) {
  if (!site.resource) return site.blurb;
  const res = RESOURCES[site.resource];
  return `+${site.amount} ${res.name}`;
}

/** The advice line the HUD shows while the pilot picks a route. */
export function scanAdvice(state) {
  if (state.scanTarget) return `Scanning ${state.scanTarget.name}… ${Math.round(state.scanProgress * 100)}%`;
  if (state.scanNote) return state.scanNote;
  const site = state.sites.find((s) => s.revealed && !s.scanned && s.kind !== 'home' && siteInScanRange(state.ship, s));
  if (site) return `In range: ${site.name} — press E to scan (${FUEL.scanCost} fuel)`;
  return 'Click a planet to set a course — E scans when you arrive';
}
