// Every pose, gesture and mouth shape of the teacher, written as numbers.
// Arms: 0 degrees hangs down, positive turns away from the body, negative crosses the body.
// "l" is the arm on the left of the screen, "r" the arm on the right.

const RELAXED = [0.55, 0.86, 0.82, 0.78, 0.74]; // thumb, index, middle, ring, little finger: 1 is straight
const OPEN = [1, 1, 1, 1, 1];
const POINT = [0.35, 1.08, 0.2, 0.16, 0.14];

// One arm: upper arm, forearm, hand turn, visible forearm length, fingers, finger spread, palm side.
function arm(side, { a = 11, b = 3, c = 0, long = 1, fingers = RELAXED, spread = 0.25, palm = 1 }) {
  const pose = { [`${side}A`]: a, [`${side}B`]: b, [`${side}C`]: c, [`${side}Long`]: long, [`${side}Spread`]: spread, [`${side}Palm`]: palm };
  fingers.forEach((value, i) => { pose[`${side}F${i}`] = value; });
  return pose;
}

export const MOUTHS = {
  rest: { mW: 1, mOpen: 0, mRound: 0, mTeeth: 0, mTongue: 0, mTuck: 0 },
  closed: { mW: 0.94, mOpen: 0, mRound: 0.1, mTeeth: 0, mTongue: 0, mTuck: 0.7 }, // m, b, p
  ah: { mW: 1.02, mOpen: 0.95, mRound: 0.05, mTeeth: 0.55, mTongue: 0.4, mTuck: 0 }, // a
  eh: { mW: 1.12, mOpen: 0.55, mRound: 0, mTeeth: 0.7, mTongue: 0.45, mTuck: 0 }, // e
  ee: { mW: 1.25, mOpen: 0.3, mRound: 0, mTeeth: 1, mTongue: 0.1, mTuck: 0 }, // i, ee, y
  oh: { mW: 0.85, mOpen: 0.75, mRound: 0.62, mTeeth: 0.2, mTongue: 0.3, mTuck: 0 }, // o
  oo: { mW: 0.7, mOpen: 0.32, mRound: 1, mTeeth: 0, mTongue: 0, mTuck: 0 }, // u, w
  ff: { mW: 1, mOpen: 0.16, mRound: 0, mTeeth: 1, mTongue: 0, mTuck: 1 }, // f, v
  ss: { mW: 1.1, mOpen: 0.2, mRound: 0, mTeeth: 1, mTongue: 0, mTuck: 0 }, // s, z, t, d, n
  sh: { mW: 0.82, mOpen: 0.32, mRound: 0.6, mTeeth: 0.9, mTongue: 0, mTuck: 0 }, // sh, ch, j, r
  ll: { mW: 1.02, mOpen: 0.42, mRound: 0, mTeeth: 0.6, mTongue: 1, mTuck: 0 }, // l, th
};

// The same mouth shapes as they are called in the face of the 3D model.
export const VISEMES = { closed: "PP", ah: "aa", eh: "E", ee: "I", oh: "O", oo: "U", ff: "FF", ss: "SS", sh: "CH", ll: "TH" };
for (const [name, mouth] of Object.entries(MOUTHS)) {
  for (const shape of Object.keys(VISEMES)) mouth[`v_${shape}`] = shape === name ? 1 : 0;
}

export const STAND = {
  hipX: 0, hipY: 0, lean: 0, bodyYaw: 0, shrug: 0,
  headYaw: 0, headPitch: 0, headRoll: 0,
  lookX: 0, lookY: 0, lid: 1, squint: 0.1, browUp: 0.12, browTilt: 0.1, smile: 0.72,
  ...MOUTHS.rest,
  ...arm("l", {}),
  ...arm("r", {}),
};

const handsReady = {
  ...arm("l", { a: 17, b: -66, c: -8, long: 0.86, fingers: RELAXED }),
  ...arm("r", { a: 17, b: -70, c: -8, long: 0.86, fingers: RELAXED }),
};

export const POSES = {
  stand: {},
  talk: handsReady,
  think: {
    ...arm("r", { a: 21, b: -152, c: 8, fingers: [0.8, 1, 0.3, 0.25, 0.2], palm: -1 }),
    ...arm("l", { a: 12, b: -84, c: -4, long: 0.95 }),
    headRoll: 7, headPitch: -5, headYaw: 10, lookX: 0.6, lookY: -0.75, browUp: 0.45, browTilt: 0.35, smile: 0.28, hipX: -7, lean: -1.5,
  },
  peek: {
    lean: 17, headRoll: -9, headYaw: 9, headPitch: 2, smile: 0.95, squint: 0.3, browUp: 0.35,
    ...arm("r", { a: 74, b: 96, fingers: POINT, long: 0.96 }),
  },
};

// Gestures: short key frames in seconds. `both` movements use two hands. The pose blends back at the end.
export const GESTURES = {
  open: { length: 2.1, frames: [
    [0, { ...arm("l", { a: 27, b: 72, c: 22, long: 0.82, fingers: OPEN, spread: 0.7, palm: -1 }), ...arm("r", { a: 27, b: 72, c: 22, long: 0.82, fingers: OPEN, spread: 0.7, palm: -1 }), headPitch: 2, browUp: 0.3 }],
    [0.9, { ...arm("l", { a: 34, b: 84, c: 24, long: 0.86, fingers: OPEN, spread: 0.85, palm: -1 }), ...arm("r", { a: 34, b: 84, c: 24, long: 0.86, fingers: OPEN, spread: 0.85, palm: -1 }), browUp: 0.45 }],
  ] },
  raise: { length: 2.2, frames: [
    [0, { ...arm("l", { a: 38, b: 160, c: 4, long: 0.92, fingers: POINT }), browUp: 0.7, headRoll: -4, headPitch: -2 }],
    [0.7, { ...arm("l", { a: 42, b: 150, c: 2, long: 0.92, fingers: POINT }), browUp: 0.35, headPitch: 4 }],
    [1.05, { ...arm("l", { a: 38, b: 160, c: 4, long: 0.92, fingers: POINT }), browUp: 0.5 }],
  ] },
  count: { length: 3, frames: [
    [0, { ...arm("l", { a: 36, b: 154, long: 0.88, fingers: [0.3, 1.05, 0.2, 0.16, 0.14], palm: -1 }), headYaw: -8, lookX: -0.4 }],
    [0.95, { ...arm("l", { a: 36, b: 154, long: 0.88, fingers: [0.3, 1.05, 1.05, 0.16, 0.14], spread: 0.6, palm: -1 }), headPitch: 3 }],
    [1.85, { ...arm("l", { a: 36, b: 154, long: 0.88, fingers: [0.3, 1.05, 1.05, 1, 0.14], spread: 0.7, palm: -1 }), headYaw: 2 }],
  ] },
  heart: { length: 2, frames: [
    [0, { ...arm("l", { a: 31, b: -110, c: 4, long: 0.93, fingers: OPEN, spread: 0.3 }), headRoll: 5, smile: 0.85, squint: 0.3 }],
  ] },
  offer: { length: 1.9, frames: [
    [0, { ...arm("l", { a: 21, b: 66, c: 20, long: 0.72, fingers: OPEN, spread: 0.5, palm: -1 }), headRoll: -4, headYaw: -7 }],
    [0.8, { ...arm("l", { a: 27, b: 80, c: 24, long: 0.78, fingers: OPEN, spread: 0.6, palm: -1 }), browUp: 0.35 }],
  ] },
  pinch: { length: 2.1, frames: [ // a small, exact detail
    [0, { ...arm("r", { a: 31, b: 146, c: -10, long: 0.84, fingers: [0.92, 0.62, 0.42, 0.32, 0.28] }), squint: 0.5, headPitch: 4, browTilt: -0.2 }],
    [0.8, { ...arm("r", { a: 34, b: 138, c: -16, long: 0.84, fingers: [0.92, 0.62, 0.42, 0.32, 0.28] }), squint: 0.35 }],
  ] },
  together: { length: 2, frames: [ // two things that belong together
    [0, { ...arm("l", { a: 30, b: 40, long: 0.8, fingers: OPEN, spread: 0.2 }), ...arm("r", { a: 30, b: 40, long: 0.8, fingers: OPEN, spread: 0.2 }) }],
    [0.6, { ...arm("l", { a: 22, b: -76, long: 0.72, fingers: OPEN, spread: 0.1 }), ...arm("r", { a: 22, b: -78, long: 0.72, fingers: OPEN, spread: 0.1 }), headPitch: 4 }],
  ] },
  wave: { length: 2.3, sway: true, frames: [
    [0, { ...arm("l", { a: 52, b: 166, fingers: OPEN, spread: 0.8, palm: -1 }), headRoll: -7, smile: 1, squint: 0.45, browUp: 0.4 }],
  ] },
  stop: { length: 1.8, frames: [ // careful, important
    [0, { ...arm("r", { a: 30, b: 150, long: 0.76, fingers: OPEN, spread: 0.45, palm: -1 }), headPitch: 3, browTilt: -0.25, browUp: 0.2 }],
  ] },
};

// The gestures she uses by herself while speaking. Waving is only for hello and goodbye.
export const TALKING = ["open", "raise", "count", "heart", "offer", "pinch", "together", "stop"];
