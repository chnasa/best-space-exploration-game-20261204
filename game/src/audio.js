// Sound, all procedural Web Audio: a soft thruster hum, a scan chime that
// rises as the channel completes, and a discovery arpeggio. No audio files,
// no network — and nothing plays until the player first interacts, so the
// screenshot scenes stay silent. Every pitch wobbles a few percent off a
// seeded random so repeats never sound exactly alike.
export function createAudio(random) {
  let context = null;
  let hum = null;
  let humGain = null;

  function ensure() {
    if (context) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      humGain = context.createGain();
      humGain.gain.value = 0;
      hum = context.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 52;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      hum.connect(filter);
      filter.connect(humGain);
      humGain.connect(context.destination);
      hum.start();
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, seconds, type, volume) {
    if (!ensure() || context.state === 'suspended') return;
    try {
      const wobble = 1 + (random() - 0.5) * 0.12;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq * wobble;
      gain.gain.setValueAtTime(volume || 0.08, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + seconds);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + seconds);
    } catch {
      // Sound is garnish: a failed blip never stops the game.
    }
  }

  return {
    /** Call on the first user gesture so the browser unlocks audio. */
    unlock() { ensure(); },
    /** The thruster hum follows the throttle: 0 silent, 1 full. */
    setThrust(level) {
      if (!ensure() || !humGain) return;
      try { humGain.gain.setTargetAtTime(level * 0.045, context.currentTime, 0.08); } catch { /* garnish */ }
    },
    scanTick(progress) { blip(620 + progress * 320, 0.09, 'sine', 0.05); },
    scanDone() { blip(880, 0.18, 'sine', 0.09); blip(1320, 0.22, 'sine', 0.06); },
    discovery() {
      blip(523, 0.16, 'triangle', 0.09);
      setTimeout(() => blip(659, 0.16, 'triangle', 0.09), 90);
      setTimeout(() => blip(784, 0.3, 'triangle', 0.09), 180);
    },
    contract() { blip(392, 0.14, 'square', 0.05); setTimeout(() => blip(523, 0.24, 'square', 0.05), 110); },
    warning() { blip(220, 0.2, 'sawtooth', 0.06); },
    docked() { blip(440, 0.2, 'triangle', 0.08); setTimeout(() => blip(660, 0.34, 'triangle', 0.08), 140); },
  };
}
