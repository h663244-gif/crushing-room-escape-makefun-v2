// audio-synth.js — every sound is synthesized with WebAudio; no audio files.
// Clicks have weight, locks clunk, the walls rumble and creak as they close,
// bells ring real pitches, and the repaired clock chimes the keypad code.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type, gain, slideTo) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const now = ac.currentTime;
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
  amp.gain.setValueAtTime(gain || 0.12, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

function noiseBurst(seconds, gain, filterFreq) {
  const ac = audio();
  if (!ac) return;
  const length = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq || 900;
  const amp = ac.createGain();
  amp.gain.value = gain || 0.15;
  source.connect(filter).connect(amp).connect(ac.destination);
  source.start();
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.08); },
  pickup() { tone(520, 0.09, 'triangle', 0.12, 780); },
  combine() { tone(440, 0.12, 'triangle', 0.12, 880); setTimeout(() => tone(880, 0.14, 'sine', 0.1), 90); },
  refuse() { tone(160, 0.16, 'square', 0.05, 110); },
  bookSlide() { noiseBurst(0.18, 0.08, 1400); },
  nicheOpen() { noiseBurst(0.35, 0.14, 700); tone(196, 0.3, 'triangle', 0.1, 147); },
  keyTurn() { tone(1180, 0.05, 'square', 0.04); setTimeout(() => tone(840, 0.07, 'square', 0.05), 70); },
  lockOpen() { sfx.keyTurn(); setTimeout(() => { tone(523, 0.18, 'triangle', 0.14); tone(784, 0.22, 'sine', 0.1); }, 130); },
  dialTick() { tone(980, 0.04, 'square', 0.045); },
  keypadBeep() { tone(1046, 0.07, 'sine', 0.09); },
  safeOpen() { noiseBurst(0.4, 0.16, 500); tone(262, 0.35, 'triangle', 0.12, 392); },
  vaultOpen() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.12), i * 110)); },
  gem() { tone(1318, 0.16, 'sine', 0.1, 1760); },
  brace() { noiseBurst(0.25, 0.14, 600); tone(147, 0.3, 'triangle', 0.13, 110); },
  // The signature sound: stone grinding, timber creaking, dust falling.
  wallsClose() {
    noiseBurst(1.15, 0.22, 320);
    tone(58, 1.1, 'sine', 0.2, 41);
    [0, 260, 540, 820].forEach((delay, i) => {
      setTimeout(() => tone(220 + i * 47, 0.22, 'sawtooth', 0.025, 150 + i * 31), delay);
    });
  },
  bell(index) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0];
    const freq = scale[index % scale.length];
    tone(freq, 0.7, 'sine', 0.14);
    tone(freq * 2.76, 0.28, 'sine', 0.045);
  },
  chimeDigit(digitValue) {
    tone(440 + digitValue * 55, 0.4, 'sine', 0.13);
    tone((440 + digitValue * 55) * 2, 0.18, 'sine', 0.04);
  },
  escape() {
    [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'triangle', 0.13), i * 130));
    noiseBurst(0.6, 0.06, 2400);
  },
};
