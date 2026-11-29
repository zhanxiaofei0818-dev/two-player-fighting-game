// Synthesised sound effects with WebAudio: no audio files, nothing fetched.
// The context is created lazily on the first user gesture (main.js calls ensure()),
// and every call is a no-op when sound is off or the context cannot start
// (for example in a headless screenshot run).

export function createSound() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;

  function ensure() {
    if (ctx || muted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
  }

  function tone(freqFrom, freqTo, dur, type, vol, delay = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noise(dur, filterFrom, filterTo, vol, delay = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFrom, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), t0 + dur);
      filter.Q.value = 0.9;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  return {
    ensure,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.22;
      return muted;
    },
    get muted() { return muted; },
    punch() { tone(150, 55, 0.12, 'sine', 0.9); noise(0.08, 900, 300, 0.5); },
    kick() { tone(110, 40, 0.16, 'sine', 1.0); noise(0.12, 600, 200, 0.6); },
    block() { tone(720, 520, 0.05, 'square', 0.25); noise(0.05, 2400, 1800, 0.25); },
    whoosh() { noise(0.16, 500, 1600, 0.35); },
    fireball() { tone(420, 90, 0.35, 'sawtooth', 0.35); noise(0.3, 1200, 300, 0.4); },
    clash() { tone(300, 120, 0.2, 'square', 0.4); noise(0.18, 1800, 400, 0.6); },
    ko() { tone(90, 28, 0.55, 'sine', 1.0); noise(0.5, 500, 90, 0.8); tone(55, 30, 0.6, 'triangle', 0.7, 0.05); },
    round() { tone(220, 220, 0.14, 'sawtooth', 0.3); tone(330, 330, 0.2, 'sawtooth', 0.3, 0.14); },
    select() { tone(660, 880, 0.07, 'sine', 0.4); },
    jump() { noise(0.1, 300, 900, 0.18); },
  };
}
