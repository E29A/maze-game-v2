// Synthesized WebAudio for Emberdeep: no audio files, everything is an
// oscillator, a gain envelope and a little cavern reverb from a delay line.

let ctx = null;
let master = null;
let musicTimer = null;
let step = 0;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  const delay = ctx.createDelay(0.6);
  delay.delayTime.value = 0.23;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.32;
  const wet = ctx.createGain();
  wet.gain.value = 0.25;
  master.connect(ctx.destination);
  master.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(ctx.destination);
  startMusic();
}

function tone(freq, dur, type, vol, slideTo, when) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (when || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  step() { tone(180 + Math.random() * 60, 0.07, 'triangle', 0.05); },
  gem(n) { tone(880 + n * 60, 0.22, 'sine', 0.22, 1320 + n * 80); },
  key() { tone(659, 0.18, 'triangle', 0.25); tone(988, 0.3, 'triangle', 0.25, null, 0.12); },
  gate() { tone(110, 0.7, 'sawtooth', 0.12, 55); tone(440, 0.5, 'sine', 0.15, 880, 0.25); },
  dash() { tone(300, 0.25, 'sine', 0.18, 900); },
  trap() { tone(220, 0.3, 'square', 0.14, 110); },
  caught() { tone(392, 0.35, 'sawtooth', 0.2, 196); tone(147, 0.5, 'triangle', 0.22, null, 0.1); },
  portal() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.6, 'sine', 0.22, null, i * 0.13)); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.9, 'triangle', 0.24, null, i * 0.16)); },
  bump() { tone(90, 0.09, 'triangle', 0.1); },
};

// A slow pentatonic music-box loop, like dripping water in a crystal cave.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];
const MELODY = [4, -1, 5, 4, 2, -1, 3, 2, 0, -1, 2, 3, 4, -1, -1, -1,
                5, -1, 6, 5, 4, -1, 3, 4, 2, -1, 1, 2, 0, -1, -1, -1];
function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const note = MELODY[step % MELODY.length];
    if (note >= 0) tone(SCALE[note], 1.1, 'sine', 0.07);
    if (step % 16 === 0) tone(131, 2.4, 'triangle', 0.06);
    step++;
  }, 420);
}
