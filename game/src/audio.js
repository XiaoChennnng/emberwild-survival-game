// All sound is synthesized with WebAudio — no audio files, no network.
// Each effect is a few oscillators / filtered noise bursts, so the game stays
// a handful of static files.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let fireNodes = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type = 'lowpass') {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted && fireNodes) {
        try { fireNodes.src.stop(); } catch { /* already stopped */ }
        fireNodes = null;
      }
      return muted;
    },
    isMuted() { return muted; },
    chop() { noise(0.09, 0.25, 900); tone(180, 0.08, 'triangle', 0.18, 90); },
    pickup() { tone(660, 0.09, 'sine', 0.16); tone(990, 0.12, 'sine', 0.12); },
    eat() { tone(320, 0.12, 'sine', 0.18, 240); tone(520, 0.1, 'sine', 0.12, 700); },
    swing() { noise(0.12, 0.1, 2400, 'bandpass'); },
    wolfDown() { tone(220, 0.25, 'sawtooth', 0.14, 55); },
    hurt() { tone(140, 0.25, 'sawtooth', 0.22, 70); noise(0.15, 0.15, 500); },
    build() { noise(0.18, 0.22, 700); tone(120, 0.15, 'triangle', 0.2, 80); },
    howl() { tone(420, 0.9, 'sine', 0.07, 640); tone(640, 0.7, 'sine', 0.05, 430); },
    dusk() { tone(330, 0.5, 'triangle', 0.12, 220); tone(220, 0.7, 'triangle', 0.1, 165); },
    dawn() { tone(523, 0.25, 'sine', 0.14); tone(659, 0.25, 'sine', 0.14); tone(784, 0.4, 'sine', 0.14); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.16), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.14), i * 160)); },
    startFire() {
      if (muted || fireNodes) return;
      const c = ensure();
      if (!c) return;
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 420;
      const g = c.createGain();
      g.gain.value = 0.035;
      src.connect(f).connect(g).connect(c.destination);
      src.start();
      fireNodes = { src };
    },
  };
}
