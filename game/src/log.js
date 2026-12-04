// The discovery log: every scan, contract and warning is one dated line in
// the ship's manifest, written the way a charter pilot would write it.
// The log keeps the last 6 lines; older lines scroll off the panel.
export const LOG_MAX_LINES = 6;

export function createLog() {
  const lines = [];
  return {
    lines,
    /** Add one line, stamped with the in-game day and time. */
    add(text, state) {
      const sol = 12 + Math.floor((state ? state.time : 0) / 60);
      const clock = Math.floor(state ? state.time % 60 : 0);
      const stamp = `SOL ${sol} +${String(clock).padStart(2, '0')}s`;
      lines.push(`${stamp} — ${text}`);
      while (lines.length > LOG_MAX_LINES) lines.shift();
    },
    clear() {
      lines.length = 0;
    },
  };
}

/** Write a discovery into the log and remember it on the state. */
export function logDiscovery(state, log, name, siteName) {
  state.discoveries.push(name);
  log.add(`FOUND: ${name} at ${siteName}`, state);
}

/** Write a contract completion into the log, with its reward. */
export function logContract(state, log, contract) {
  log.add(`CONTRACT DONE: ${contract.title} (+${contract.reward} cr)`, state);
}

/** Write a named failure reason into the log, with one line of advice. */
export function logWarning(state, log, reason, advice) {
  log.add(`${reason} — ${advice}`, state);
}
