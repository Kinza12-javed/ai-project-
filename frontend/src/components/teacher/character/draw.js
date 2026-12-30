// Moves the SVG parts of the teacher to match one pose. It only draws; engine.js decides how she moves.
import { FLOOR } from "./engine.js";
import { along, bentLine, clamp, cos, curve, disc, f, knee, lerp, ribbon, sin, turn } from "./geometry.js";

export const BODY = { hip: 318, shoulder: { x: 59, y: -205 }, neck: { x: 0, y: -246 }, head: -96, upperArm: 100, foreArm: 90, thigh: 149, shin: 147 };
const HEAD = 1.2; // the head and the hands are a little larger than life, as in animated films
const HAND = 1.22;
const FINGERS = [ // thumb first: place on the hand, length, thickness, spread direction
  { x: -12, y: 9, length: 19, half: 4.3, angle: -42 },
  { x: -9.6, y: 25, length: 23, half: 3.9, angle: -9 },
  { x: -3.1, y: 27, length: 26, half: 4, angle: -2 },
  { x: 3.5, y: 26, length: 24, half: 3.8, angle: 5 },
  { x: 9.6, y: 23, length: 18.5, half: 3.4, angle: 13 },
];
const SIDES = [["l", -1], ["r", 1]];

export class Drawing {
  constructor(svg) {
    this.svg = svg;
    this.body = BODY;
    this.parts = Object.fromEntries([...svg.querySelectorAll("[data-part]")].map((node) => [node.dataset.part, node]));
  }

  setSize(width, height, units) {
    this.svg.setAttribute("viewBox", `0 ${-FLOOR} ${units.toFixed(0)} 900`);
  }

  dispose() {}

  set(name, attribute, value) {
    this.parts[name].setAttribute(attribute, value);
  }

  // Lays the light across a limb: from its upper left side to its lower right side.
  light(name, from, to, half) {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    let nx = (to.y - from.y) / length;
    let ny = -(to.x - from.x) / length;
    if (nx * 0.8 + ny * 0.6 > 0) { nx = -nx; ny = -ny; }
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    this.set(name, "x1", f(middle.x + nx * half));
    this.set(name, "y1", f(middle.y + ny * half));
    this.set(name, "x2", f(middle.x - nx * half));
    this.set(name, "y2", f(middle.y - ny * half));
  }

  // p: pose, feet: { l, r } with x, y and angle relative to the floor point under the body, hair: swing values
  render(p, { x, feet, hair, breath, facing }) {
    const hip = { x: p.hipX, y: -BODY.hip + p.hipY };
    this.set("root", "transform", `translate(${f(x)} 0)`);
    this.set("shadow", "cx", f(p.hipX * 0.6));
    const torso = `translate(${f(hip.x)} ${f(hip.y)}) rotate(${f(p.lean)})`;
    this.set("torso1", "transform", torso);
    this.set("torso2", "transform", torso);
    this.set("pelvis", "transform", `translate(${f(hip.x)} ${f(hip.y)}) rotate(${f(p.lean * 0.35 + p.hipX * 0.12)}) scale(${f(100 * (1 - Math.abs(sin(p.bodyYaw)) * 0.2)) / 100} 1)`);
    this.legs(p, hip, feet, facing);
    this.torso(p, breath);
    for (const [side, sign] of SIDES) this.arm(p, side, sign, breath);
    this.head(p, hair, breath);
  }

  legs(p, hip, feet, facing) {
    const narrow = 1 - Math.abs(sin(p.bodyYaw)) * 0.45;
    for (const [side, sign] of SIDES) {
      const foot = feet[side];
      const top = { x: hip.x + sign * 25 * narrow, y: hip.y + 6 };
      const ankle = { x: foot.x, y: foot.y - 25 };
      const bend = Math.abs(facing) > 0.2 ? Math.sign(facing) : sign * 0.35;
      const joint = knee(top, ankle, BODY.thigh, BODY.shin, bend);
      const line = bentLine(top, joint, ankle, 5, 0.34);
      this.set(`${side}Leg`, "d", ribbon(line, (t) => lerp(32, 23, Math.min(1, t * 1.6)) + (t > 0.62 ? (t - 0.62) * 14 : 0), { cutEnd: true }));
      this.light(`${side}LegLight`, top, ankle, 31);
      const direction = Math.abs(facing) > 0.2 ? Math.sign(facing) : sign;
      this.set(`${side}Shoe`, "transform", `translate(${f(foot.x)} ${f(foot.y - 21)}) rotate(${f(foot.angle)}) scale(${direction * (Math.abs(facing) > 0.2 ? 1 : 0.8)} 1)`);
    }
  }

  torso(p, breath) {
    const narrow = 1 - Math.abs(sin(p.bodyYaw)) * 0.24;
    const w = (value) => f(value * narrow * 1.04);
    const chest = breath * 2.2;
    const lift = -breath * 1.8 - p.shrug * 10;
    const side = (s) => [
      `${w(s * 24)} ${f(-236 + lift)}`,
      `C${w(s * 40)} ${f(-231 + lift)} ${w(s * 60)} ${f(-232 + lift)} ${w(s * 68)} ${f(-210 + lift)}`,
      `C${w(s * 72)} -184 ${w(s * (59 + chest))} -160 ${w(s * (57 + chest))} -136`,
      `C${w(s * (55 + chest))} -100 ${w(s * 45)} -84 ${w(s * 44)} -62`,
      `C${w(s * 44)} -44 ${w(s * 47)} -32 ${w(s * 49)} -18`,
    ];
    const right = side(1);
    // The left side is the mirror image, drawn from bottom to top.
    this.set("shirt", "d", `M${right.join("")}L${w(-49)} -18C${w(-47)} -32 ${w(-44)} -44 ${w(-44)} -62C${w(-45)} -84 ${w(-55 - chest)} -100 ${w(-57 - chest)} -136C${w(-59 - chest)} -160 ${w(-72)} -184 ${w(-68)} ${f(-210 + lift)}C${w(-60)} ${f(-232 + lift)} ${w(-40)} ${f(-231 + lift)} ${w(-24)} ${f(-236 + lift)}L0 -180Z`);
    const shift = sin(p.bodyYaw) * 26;
    this.set("shirtFront", "transform", `translate(${f(shift)} ${f(lift * 0.6)}) scale(${narrow.toFixed(3)} 1)`);
    this.set("belt", "d", `M${w(-49)} -30L${w(49)} -30L${w(51)} -15C${w(24)} -9 ${w(-24)} -9 ${w(-51)} -15Z`);
    this.set("buckle", "transform", `translate(${f(shift)} 0)`);
  }

  arm(p, side, sign, breath) {
    const narrow = 1 - Math.abs(sin(p.bodyYaw)) * 0.3;
    const shoulder = { x: sign * BODY.shoulder.x * narrow, y: BODY.shoulder.y - breath * 1.8 - p.shrug * 10 };
    const elbow = along(shoulder, p[`${side}A`], BODY.upperArm, sign);
    const wrist = along(elbow, p[`${side}B`], BODY.foreArm * p[`${side}Long`], sign);
    const line = bentLine(shoulder, elbow, wrist, 6, 0.26);
    const half = (t) => (t < 0.5 ? lerp(19, 16.5, t * 2) : lerp(16.5, 14.5, (t - 0.5) * 2));
    const count = line.length - 1;
    const part = (from, to, width) => ribbon(line.slice(Math.round(from * count), Math.round(to * count) + 1), width);
    this.set(`${side}Upper`, "d", part(0, 0.58, (t) => half(t * 0.58)) + disc(line[Math.round(count / 2)], 16));
    this.set(`${side}ForeSleeve`, "d", part(0.42, 0.72, (t) => half(0.42 + t * 0.3) + t * 1.2, { cutEnd: true }) + disc(line[Math.round(count / 2)], 16));
    this.set(`${side}Cuff`, "d", ribbon(line.slice(Math.round(0.7 * count), Math.round(0.79 * count) + 1), () => 18.2, { cutStart: true, cutEnd: true }));
    this.set(`${side}ForeSkin`, "d", part(0.62, 1, (t) => lerp(13, 10.5, t)));
    this.light(`${side}UpperLight`, shoulder, elbow, 19);
    this.light(`${side}ForeLight`, elbow, wrist, 17);
    this.light(`${side}SkinLight`, elbow, wrist, 12);
    this.hand(p, side, sign, wrist);
  }

  // The hand has five separate fingers, so it can point, count, wave and rest.
  hand(p, side, sign, wrist) {
    const direction = -sign * (p[`${side}B`] + p[`${side}C`]);
    // `Palm` goes from 1 to -1 when the hand turns over, which moves the thumb to the other side.
    const turned = p[`${side}Palm`] * sign;
    const wide = Math.sign(turned || 1) * Math.max(0.35, Math.abs(turned));
    this.set(`${side}Hand`, "transform", `translate(${f(wrist.x)} ${f(wrist.y)}) rotate(${f(direction)}) scale(${(wide * HAND).toFixed(3)} ${HAND})`);
    this.set(`${side}PalmShape`, "d", "M-8 -4C-12 2 -14.5 10 -14 20C-13.5 29 -9 32 0 32C9 32 13.5 28 13.5 19C13.5 10 11 3 8 -4C4 -7 -4 -7 -8 -4Z");
    FINGERS.forEach((finger, i) => {
      const straight = p[`${side}F${i}`];
      const spread = finger.angle * (i === 0 ? 0.55 + p[`${side}Spread`] * 0.6 : 0.35 + p[`${side}Spread`] * 1.5);
      const length = finger.length * clamp(straight, 0.2, 1.15);
      const base = { x: finger.x, y: finger.y };
      const bend = (1 - clamp(straight, 0, 1)) * (i === 0 ? 40 : 26);
      const joint = along(base, spread, length * 0.52);
      const tip = along(joint, spread + (i === 0 ? bend : -bend * 0.4), length * 0.48);
      this.set(`${side}Finger${i}`, "d", ribbon(bentLine(base, joint, tip, 2, 0.4), (t) => finger.half * (1 - t * 0.14)));
    });
  }

  head(p, hair, breath) {
    const lift = -breath * 1.8 - p.shrug * 4;
    const place = `translate(${f(sin(p.bodyYaw) * 7)} ${f(BODY.neck.y + lift)}) rotate(${f(p.headRoll)}) translate(0 ${BODY.head}) scale(${HEAD})`;
    for (const name of ["head1", "head2", "head3"]) this.set(name, "transform", place);

    // The face lies on a ball: each feature moves with the turn of the head, by its depth.
    const yaw = p.headYaw;
    const pitch = p.headPitch;
    const on = (x, y, depth) => ({
      x: x * cos(yaw) + depth * sin(yaw),
      y: y * cos(pitch) + depth * cos(yaw) * sin(pitch),
      wide: clamp(cos(yaw) - (x / 70) * sin(yaw) * 0.9, 0.55, 1.15),
    });
    const move = (name, x, y, depth, flip = 1) => {
      const spot = on(x, y, depth);
      this.set(name, "transform", `translate(${f(spot.x)} ${f(spot.y)}) scale(${(spot.wide * flip).toFixed(3)} 1)`);
      return spot;
    };
    const s = sin(yaw);
    const open = p.mOpen;
    const chin = 82 + open * 7 + pitch * 0.12;
    const face = `M${f(-64 + s * 14)} -20C${f(-66 + s * 14)} 20 ${f(-56 + s * 18)} 46 ${f(-35 + s * 20)} ${f(chin - 16)}C${f(-20 + s * 20)} ${f(chin - 3)} ${f(-10 + s * 18)} ${f(chin)} ${f(s * 18)} ${f(chin)}C${f(10 + s * 18)} ${f(chin)} ${f(20 + s * 18)} ${f(chin - 3)} ${f(35 + s * 16)} ${f(chin - 16)}C${f(56 + s * 12)} 46 ${f(66 + s * 10)} 20 ${f(64 + s * 10)} -20C62 -72 30 -94 0 -94C-30 -94 -62 -72 ${f(-64 + s * 14)} -20Z`;
    this.set("faceShape", "d", face);
    this.set("faceClip", "d", face);
    this.set("hairShadow", "transform", `translate(${f(s * 12)} ${f(8 + pitch * 0.22)})`);
    move("foreheadGlow", -12, -44, 46);
    move("nose", 0, 32, 72);

    for (const [side, sign] of SIDES) {
      move(`${side}Blush`, sign * 43, 38, 42);
      const eye = on(sign * 30, 5, 54);
      this.set(`${side}Eye`, "transform", `translate(${f(eye.x)} ${f(eye.y)}) scale(${(eye.wide * sign * 1.2).toFixed(3)} 1.24)`);
      this.eye(p, side, sign);
      const lift = p.browUp * 9;
      const brow = on(sign * 31, -40 - lift, 56);
      const tilt = sign * (p.browTilt * 13 + 5);
      this.set(`${side}Brow`, "transform", `translate(${f(brow.x)} ${f(brow.y)}) rotate(${f(tilt)}) scale(${(brow.wide * sign).toFixed(3)} 1)`);
      this.set(`${side}Brow`, "d", `M-19 4C-10 ${f(-4 - p.browUp * 2)} 6 ${f(-7 - p.browUp * 2)} 21 2C8 ${f(-1.5 - p.browUp)} -8 ${f(1 - p.browUp)} -18 8.5C-20 8 -20.5 5.5 -19 4Z`);
      const ear = on(sign * 69, 34, 2);
      this.set(`${side}Earring`, "transform", `translate(${f(ear.x)} ${f(ear.y)}) rotate(${f(-p.headRoll - p.lean + hair.earring)})`);
    }
    this.mouth(p, move);
    this.hair(p, hair, s, pitch);
  }

  eye(p, side, sign) {
    // A happy eye closes from below: the lower lid moves up and makes an arch.
    const low = 13 - p.squint * 29;
    const high = lerp(low - 1, -27, clamp(p.lid, 0, 1.12) * (1 - p.squint * 0.08));
    const upper = `C-14 ${f(high)} 9 ${f(high - 1.5)} 20 -2`;
    const shape = `M-19 3${upper}C14 ${f(low)} -9 ${f(low + 1)} -19 3Z`;
    this.set(`${side}EyeClip`, "d", shape);
    this.set(`${side}Lash`, "d", `M-19 3${upper}C22.5 -3.5 24.5 -5.5 26 -8C25.5 -4 24 -1 20.5 1C10 ${f(high + 3.6)} -12 ${f(high + 3.2)} -19 3Z`);
    this.set(`${side}Crease`, "d", `M-15 ${f(-9 - p.lid * 6)}C-6 ${f(-17 - p.lid * 9)} 9 ${f(-17 - p.lid * 9)} 20 ${f(-9 - p.lid * 4)}`);
    this.set(`${side}LowerLid`, "d", `M-14 ${f(low * 0.62)}C-4 ${f(low + 1.4)} 8 ${f(low + 0.6)} 16 ${f(low * 0.42)}`);
    // The eye group is mirrored for one side, so the direction of the look is mirrored back.
    this.set(`${side}Iris`, "transform", `translate(${f(sign * p.lookX * 7.5 + 0.5)} ${f(-3 + p.lookY * 7)}) scale(${sign} 1)`);
  }

  mouth(p, move) {
    move("mouth", 0, 57, 64);
    const wide = 23.5 * p.mW * lerp(1, 0.6, p.mRound) * (1 + p.smile * 0.16 * (1 - p.mRound));
    const height = p.mOpen * lerp(23, 19, p.mRound);
    const corner = -p.smile * 7.5 * (1 - p.mRound * 0.7);
    const middle = p.smile * 3.2;
    const top = middle - height * 0.36;
    const bottom = middle + height * 0.64;
    const upperLip = lerp(5.4, 2.4, p.mTuck * 0.6) + p.mRound * 1.4;
    const lowerLip = lerp(7, 1.8, p.mTuck) + p.mRound * 1.2;
    this.set("lips", "d", `M${f(-wide)} ${f(corner)}C${f(-wide * 0.55)} ${f(top - upperLip)} -5 ${f(top - upperLip - 2)} 0 ${f(top - upperLip + 0.8)}C5 ${f(top - upperLip - 2)} ${f(wide * 0.55)} ${f(top - upperLip)} ${f(wide)} ${f(corner)}C${f(wide * 0.62)} ${f(bottom + lowerLip * 0.9)} ${f(wide * 0.3)} ${f(bottom + lowerLip)} 0 ${f(bottom + lowerLip)}C${f(-wide * 0.3)} ${f(bottom + lowerLip)} ${f(-wide * 0.62)} ${f(bottom + lowerLip * 0.9)} ${f(-wide)} ${f(corner)}Z`);
    const w = wide * 0.88;
    const inside = `M${f(-w)} ${f(corner + 0.3)}C${f(-w * 0.5)} ${f(top)} ${f(w * 0.5)} ${f(top)} ${f(w)} ${f(corner + 0.3)}C${f(w * 0.55)} ${f(bottom + height * 0.14)} ${f(-w * 0.55)} ${f(bottom + height * 0.14)} ${f(-w)} ${f(corner + 0.3)}Z`;
    this.set("mouthInside", "d", inside);
    this.set("mouthClip", "d", inside);
    const teeth = top + 1 + p.mTeeth * lerp(3, 8.5, Math.min(1, height / 12));
    this.set("teeth", "d", `M${f(-w * 0.86)} ${f(corner - 9)}L${f(w * 0.86)} ${f(corner - 9)}L${f(w * 0.8)} ${f(teeth - 2)}Q0 ${f(teeth + 2.5)} ${f(-w * 0.8)} ${f(teeth - 2)}Z`);
    this.set("teeth", "opacity", f(clamp(p.mTeeth * 1.6, 0, 1)));
    this.set("tongue", "cy", f(bottom + 3 - p.mTongue * height * 0.36));
    this.set("tongue", "rx", f(w * 0.62));
    this.set("lipLine", "d", `M${f(-w)} ${f(corner)}C${f(-w * 0.5)} ${f(middle + 0.6)} ${f(w * 0.5)} ${f(middle + 0.6)} ${f(w)} ${f(corner)}`);
    this.set("lipLine", "opacity", f(clamp(1 - height / 3, 0, 1)));
    this.set("lipGlow", "cy", f(bottom + lowerLip * 0.55));
    const out = wide + 3;
    this.set("dimples", "d", `M${f(-out)} ${f(corner - 3)}Q${f(-out - 2.6)} ${f(corner)} ${f(-out + 0.4)} ${f(corner + 2.6)}M${f(out)} ${f(corner - 3)}Q${f(out + 2.6)} ${f(corner)} ${f(out - 0.4)} ${f(corner + 2.6)}`);
    this.set("dimples", "opacity", f(clamp(p.smile * 1.1 - p.mRound, 0, 0.7)));
  }

  hair(p, swing, s, pitch) {
    const { near, far } = swing; // how far the middle and the ends of the hair hang behind the movement
    this.set("frontHair", "transform", `translate(${f(s * 12)} ${f(pitch * 0.22)})`);
    // Long hair hangs straight down, even when the head tilts.
    const hang = -p.headRoll - p.lean;
    const down = (x, y, push) => turn({ x: x + push, y }, hang);
    const a = { x: -92 - s * 6, y: -10 };
    const b = { x: 92 - s * 6, y: -10 };
    const [l1, l2, m, r2, r1] = [down(-99, 84, near), down(-70, 164, far), down(-4, 178, far * 1.1), down(70, 166, far), down(99, 84, near)];
    this.set("backHair", "d", `M${f(a.x)} ${a.y}C-100 -86 -50 -122 0 -122C50 -122 100 -86 ${f(b.x)} ${b.y}C${f(b.x + 4)} 30 ${f(r1.x + 6)} ${f(r1.y - 30)} ${f(r1.x)} ${f(r1.y)}C${f(r1.x - 3)} ${f(r1.y + 50)} ${f(r2.x + 14)} ${f(r2.y - 26)} ${f(r2.x)} ${f(r2.y)}C${f(r2.x - 24)} ${f(r2.y + 20)} ${f(m.x + 34)} ${f(m.y + 6)} ${f(m.x)} ${f(m.y)}C${f(m.x - 34)} ${f(m.y + 6)} ${f(l2.x + 24)} ${f(l2.y + 20)} ${f(l2.x)} ${f(l2.y)}C${f(l2.x - 14)} ${f(l2.y - 26)} ${f(l1.x + 3)} ${f(l1.y + 50)} ${f(l1.x)} ${f(l1.y)}C${f(l1.x - 6)} ${f(l1.y - 30)} ${f(a.x - 4)} 30 ${f(a.x)} ${a.y}Z`);

    // Three soft locks fall over each shoulder. They start at the head and hang in the body's space.
    const neck = { x: sin(p.bodyYaw) * 7, y: BODY.neck.y };
    for (const [side, sign] of SIDES) {
      const from = (x, y) => {
        const spot = turn({ x: (x + s * 8) * HEAD, y: y * HEAD + BODY.head }, p.headRoll);
        return { x: spot.x + neck.x, y: spot.y + neck.y };
      };
      const lock = (name, x, reach, half, wave) => {
        const start = from(sign * x, 6);
        const drop = (dx, dy, push) => {
          const fall = turn({ x: dx + push, y: dy }, -p.lean);
          return { x: start.x + fall.x, y: start.y + fall.y };
        };
        const line = curve([start, drop(sign * (3 + wave), 56, near * 0.5), drop(sign * (wave - 13), 120, near), drop(sign * (-9 - wave), reach, far)], 6);
        this.set(name, "d", ribbon(line, (t) => Math.max(0.6, half * Math.sin(Math.PI * clamp(0.3 + t * 0.7, 0, 1)) ** 0.8)));
        return line;
      };
      lock(`${side}LockA`, 80, 204, 20, 7);
      lock(`${side}LockB`, 73, 186, 14, -1);
      const line = lock(`${side}LockC`, 86, 170, 9, 9);
      this.set(`${side}LockShine`, "d", `M${line.slice(3, 13).map((point) => `${f(point.x - 2)} ${f(point.y)}`).join("L")}`);
    }
  }
}
