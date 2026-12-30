// Game sounds made in code with Web Audio, so no sound files are needed.
let context;

function tone(at, frequency, length, { type = "triangle", volume = 0.14, to } = {}) {
  const wave = context.createOscillator();
  const level = context.createGain();
  const start = context.currentTime + at;
  wave.type = type;
  wave.frequency.setValueAtTime(frequency, start);
  if (to) wave.frequency.exponentialRampToValueAtTime(to, start + length);
  level.gain.setValueAtTime(0.0001, start);
  level.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  level.gain.exponentialRampToValueAtTime(0.0001, start + length);
  wave.connect(level).connect(context.destination);
  wave.start(start);
  wave.stop(start + length + 0.02);
}

const SOUNDS = {
  move: () => tone(0, 320, 0.07, { volume: 0.05, to: 420 }),
  right: () => [523, 659, 784, 1047].forEach((note, i) => tone(i * 0.07, note, 0.24)),
  wrong: () => { tone(0, 220, 0.28, { type: "sawtooth", volume: 0.07, to: 120 }); tone(0.12, 160, 0.34, { type: "sawtooth", volume: 0.07, to: 80 }); },
  shoot: () => tone(0, 900, 0.16, { type: "sine", volume: 0.12, to: 240 }),
  pop: () => tone(0, 700, 0.09, { type: "square", volume: 0.08, to: 90 }),
  won: () => [523, 659, 784, 1047, 1319].forEach((note, i) => tone(i * 0.12, note, 0.4)),
  lost: () => [392, 330, 262].forEach((note, i) => tone(i * 0.2, note, 0.4, { volume: 0.1 })),
};

export const sounds = {
  on: true,
  play(name) {
    if (!this.on) return;
    try {
      context ??= new AudioContext();
      context.resume();
      SOUNDS[name]();
    } catch { /* a computer without sound can still play */ }
  },
};
