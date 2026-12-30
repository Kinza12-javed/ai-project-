// Decides how the teacher moves: walking, thinking, speaking, gestures, blinking and small signs of life.
import { BODY, Drawing } from "./draw.js";
import { clamp, lerp, Springs } from "./geometry.js";
import { mouthShapes, shapeAt } from "./lipsync.js";
import { GESTURES, MOUTHS, POSES, STAND, TALKING } from "./poses.js";

const random = (low, high) => low + Math.random() * (high - low);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const HEIGHT = 900; // height of the stage in drawing units
export const FLOOR = 872;
const FLAT = { cycle: 208, speed: 250, peek: 24 }; // floor distance of two steps, speed, place at the edge

// Where she can look: eyes first, and the head follows a part of the way.
const LOOKS = {
  user: { lookX: 0, lookY: 0, headYaw: 0, headPitch: 0 },
  board: { lookX: 0.85, lookY: -0.12, headYaw: 20, headPitch: -1 },
  bar: { lookX: 0.5, lookY: 0.8, headYaw: 9, headPitch: 9 },
};

// Speed and damping of each kind of movement. Below 1 it swings over the target a little, which looks natural.
function feel(name) {
  if (/^m[A-Z]|^v_/.test(name)) return [30, 1];
  if (/^look/.test(name)) return [24, 1];
  if (name === "lid") return [46, 1];
  if (/^(l|r)F\d|Spread|Palm/.test(name)) return [13, 0.9];
  if (/^(l|r)(A)$/.test(name)) return [7.6, 0.82];
  if (/^(l|r)(B|C|Long)$/.test(name)) return [8.8, 0.76];
  if (/^head/.test(name)) return [7.5, 0.82];
  if (/^(brow|squint|smile)/.test(name)) return [11, 1];
  return [5, 0.95]; // body
}

export class Engine {
  // `drawing` shows a pose: the 3D model (model.js) or the flat figure (draw.js).
  constructor(drawing) {
    this.drawing = drawing;
    this.gait = drawing.gait ?? FLAT;
    this.springs = new Springs({ ...STAND, walk: 0 }, feel);
    this.swing = new Springs({ near: 0, far: 0, earring: 0 }, (name) => ({ near: [9, 0.42], far: [6.2, 0.36], earring: [12, 0.16] })[name]);
    this.mode = "off"; // off, peek, walk, idle, think, speak
    this.look = "user";
    this.x = -400;
    this.goal = null; // { x, resolve } while walking
    this.phase = 0;
    this.time = 0;
    this.facing = 0;
    this.gesture = null;
    this.lastGesture = "";
    this.pointing = null;
    this.word = null;
    this.still = false; // reduced motion
    this.nextBlink = 1.5;
    this.blinkAt = -9;
    this.nextShift = 3;
    this.weight = 0;
    this.nextGlance = 4;
    this.glance = { x: 0, y: 0 };
    this.beat = 0;
    this.last = 0;
    this.tick = this.tick.bind(this);
    this.wake = this.wake.bind(this);
    document.addEventListener("visibilitychange", this.wake);
    this.wake();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    document.removeEventListener("visibilitychange", this.wake);
    this.goal?.resolve();
  }

  wake() {
    cancelAnimationFrame(this.frame);
    this.last = 0;
    if (!document.hidden && !this.dead) this.frame = requestAnimationFrame(this.tick);
  }

  tick(now) {
    const step = this.last ? Math.min((now - this.last) / 1000, 0.05) : 0.016;
    this.last = now;
    this.update(step);
    this.frame = requestAnimationFrame(this.tick);
  }

  // Width of the stage in drawing units. The height is always 900, on every screen.
  setSize(width, height) {
    this.width = (width / height) * HEIGHT;
    this.scale = HEIGHT / height;
    this.drawing.setSize(width, height, this.width);
    if (this.mode !== "off" && this.mode !== "peek" && !this.goal && this.place !== undefined) this.x = this.place * this.width;
  }

  // --- What she can do -------------------------------------------------------------------------

  peek() {
    this.finishWalk();
    this.mode = "peek";
    this.look = "bar";
    this.x = this.still ? this.gait.peek : -330;
    this.goal = { x: this.gait.peek, slide: true, resolve() {} };
  }

  // Walks to a place on the stage (0 is the left edge, 1 the right edge).
  walkTo(place) {
    this.finishWalk();
    this.place = place;
    const x = place * this.width;
    if (this.mode === "off") this.x = -190;
    this.clearPlan();
    this.look = "user";
    if (this.still || Math.abs(x - this.x) < 12) {
      this.x = x;
      this.mode = "idle";
      return Promise.resolve();
    }
    this.mode = "walk";
    return new Promise((resolve) => { this.goal = { x, resolve }; });
  }

  async leave() {
    this.finishWalk();
    this.clearPlan();
    this.mode = "walk";
    if (!this.still) await new Promise((resolve) => { this.goal = { x: -230, resolve }; });
    this.x = -400;
    this.mode = "off";
  }

  finishWalk() {
    const { goal } = this;
    this.goal = null;
    goal?.resolve();
  }

  clearPlan() {
    this.gesture = null;
    this.pointing = null;
    this.word = null;
  }

  idle() {
    this.clearPlan();
    this.look = "user";
    if (this.mode !== "off" && !this.goal) this.mode = "idle";
  }

  // During the walk she only remembers that she must think, and starts when she arrives.
  think() {
    this.clearPlan();
    if (this.goal && !this.goal.slide) this.goal.then = "think";
    else this.mode = "think";
  }

  startSpeaking() {
    this.clearPlan();
    this.mode = "speak";
    this.look = "user";
    this.nextGesture = this.time + 0.35;
  }

  // One spoken word: moves the mouth, and sometimes the head and the eyebrows.
  // `mouth` holds the real sounds with their lengths. Without it, the shapes come from the spelling.
  sayWord(word, milliseconds, mouth) {
    this.word = { shapes: mouth?.length ? mouth : mouthShapes(word), start: this.time, length: clamp(milliseconds / 1000, 0.09, 0.95) };
    const strong = word.replace(/\W/g, "").length > 6 || /[!?]/.test(word);
    if (!this.still && (strong || Math.random() < 0.16)) {
      this.springs.speed.headPitch += random(26, 48);
      this.springs.speed.headRoll += random(-16, 16);
      this.beat = this.time;
    }
  }

  playGesture(name) {
    if (!GESTURES[name]) return;
    this.gesture = { ...GESTURES[name], name, start: this.time };
    this.lastGesture = name;
    this.pointing = null;
  }

  // Points at a spot given in pixels of the stage, for example a line on the board.
  pointAt(target, seconds = 2.4) {
    this.gesture = null;
    this.pointing = target && { ...target, until: this.time + seconds };
    this.lastGesture = "point";
    this.look = target ? "board" : "user";
  }

  react(kind) {
    if (kind === "yes" || kind === "no") this.answer = { kind, start: this.time };
    if (kind === "no") this.playGesture("heart");
    if (kind === "happy") this.happy = this.time;
    if (kind === "surprised") this.surprised = this.time;
    if (kind === "wave") this.playGesture("wave");
  }

  // --- One moment in time ----------------------------------------------------------------------

  update(step) {
    this.time += step;
    const target = { ...STAND, walk: 0 };
    Object.assign(target, POSES[{ peek: "peek", think: "think", speak: "talk" }[this.mode]] ?? {});
    if (this.mode !== "peek" && this.mode !== "think") Object.assign(target, LOOKS[this.look]);
    if (this.mode === "peek") Object.assign(target, { lookX: LOOKS.bar.lookX, lookY: LOOKS.bar.lookY });

    this.move(step, target);
    this.planGesture(target);
    this.point(target);
    this.live(target);
    this.face(target);
    this.springs.step(target, step);

    const p = this.springs.now;
    const feet = this.feet(p.walk);
    this.follow(step);
    const breath = this.still ? 0 : Math.sin(this.time * 1.75) * 0.5 + 0.5;
    if (this.mode === "off") this.x = -400;
    this.drawing.render(p, { x: this.x, feet, hair: this.swing.now, breath, facing: this.facing * p.walk, phase: this.phase });
  }

  move(step, target) {
    if (!this.goal) return;
    const distance = this.goal.x - this.x;
    const direction = Math.sign(distance);
    // She slows down for the last step.
    const speed = this.goal.slide ? Math.max(30, Math.abs(distance) * 5) : this.gait.speed * clamp(Math.abs(distance) / 110, 0.32, 1);
    const travel = Math.min(Math.abs(distance), speed * step);
    this.x += direction * travel;
    if (!this.goal.slide) {
      this.phase += travel / this.gait.cycle;
      this.facing = direction;
      const near = clamp(Math.abs(distance) / 80, 0, 1);
      const swing = -Math.cos(this.phase * Math.PI * 2); // each arm goes with the opposite leg
      Object.assign(target, {
        walk: near > 0.25 ? 1 : 0, lean: direction * 3.2 * near, bodyYaw: direction * 34 * near, headYaw: direction * 17 * near, headPitch: 0,
        hipY: Math.cos(this.phase * Math.PI * 4) * 5 * near + 4, hipX: 0, smile: 0.8,
        lA: 12 - swing * 24 * near * direction, lB: 12 - swing * 32 * near * direction + direction * -14, rA: 12 - swing * 24 * near * direction, rB: 12 - swing * 32 * near * direction + direction * 14,
      });
    }
    if (Math.abs(this.goal.x - this.x) < 0.5) {
      const { then } = this.goal;
      const walked = !this.goal.slide;
      this.finishWalk();
      if (walked && this.mode === "walk") this.mode = then ?? "idle";
    }
  }

  // Feet stay on the floor while the body passes over them, then swing forward.
  feet(walk) {
    const place = (offset, stand) => {
      const t = (((this.phase + offset) % 1) + 1) % 1;
      const reach = this.gait.cycle * 0.3;
      let x;
      let y = 0;
      let angle;
      if (t < 0.6) {
        x = lerp(reach, -reach, t / 0.6);
        angle = t < 0.1 ? lerp(-16, 0, t / 0.1) : t > 0.44 ? lerp(0, 26, (t - 0.44) / 0.16) : 0;
        if (t > 0.44) y = -((t - 0.44) / 0.16) * 9;
      } else {
        const s = (t - 0.6) / 0.4;
        x = lerp(-reach, reach, s * s * (3 - 2 * s));
        y = -Math.sin(Math.PI * s) * 26 - 9 * (1 - s);
        angle = lerp(26, -16, s);
      }
      return { x: lerp(stand, x * this.facing, walk), y: y * walk, angle: angle * this.facing * walk };
    };
    return { l: place(0, -30), r: place(0.5, 30) };
  }

  planGesture(target) {
    if (this.mode === "speak" && !this.still && !this.gesture && !this.pointing && this.time > this.nextGesture && this.word) {
      this.playGesture(pick(TALKING.filter((name) => name !== this.lastGesture)));
    }
    if (!this.gesture) return;
    const passed = this.time - this.gesture.start;
    if (passed > this.gesture.length) {
      this.gesture = null;
      this.nextGesture = this.time + random(0.5, 1.7);
      return;
    }
    for (const [at, pose] of this.gesture.frames) if (passed >= at) Object.assign(target, pose);
    if (this.gesture.sway && !this.still) {
      const wave = Math.sin(passed * 13) * clamp(passed * 3 - 0.6, 0, 1);
      target.lB += wave * 17;
      target.lC += wave * 12;
    }
  }

  point(target) {
    if (!this.pointing) return;
    if (this.time > this.pointing.until) {
      this.pointing = null;
      this.look = "user";
      this.nextGesture = this.time + random(0.4, 1.2);
      return;
    }
    const { scale } = this;
    const BODY = this.drawing.body;
    const dx = this.pointing.x * scale - this.x - BODY.shoulder.x;
    const dy = this.pointing.y * scale - FLOOR + BODY.hip - BODY.shoulder.y; // seen from the shoulder
    const angle = (Math.atan2(dx, dy) * 180) / Math.PI;
    Object.assign(target, {
      rA: angle - 13, rB: angle + 7, rC: 0, rLong: 1, rPalm: 1, rSpread: 0.2, rF0: 0.35, rF1: 1.08, rF2: 0.2, rF3: 0.16, rF4: 0.14,
      bodyYaw: 13, lean: 1.5,
    });
    // A short look back at the user keeps the contact.
    const left = this.pointing.until - this.time;
    if (left < 0.9) Object.assign(target, LOOKS.user);
  }

  // Breathing, shifting the weight, small head movements, glances and blinking.
  live(target) {
    if (this.time > this.nextBlink) {
      this.blinkAt = this.time;
      this.nextBlink = this.time + (Math.random() < 0.16 ? 0.28 : random(1.8, 5.6));
    }
    const blink = this.time - this.blinkAt;
    if (blink < 0.12) target.lid = 0;
    if (this.still) return;
    if (this.time > this.nextShift) {
      this.weight = this.weight > 0 ? random(-11, -5) : random(5, 11);
      this.nextShift = this.time + random(3.2, 7);
    }
    if (this.mode !== "walk" && this.mode !== "peek") {
      target.hipX += this.weight;
      target.lean -= this.weight * 0.16;
      target.headRoll += this.weight * 0.2;
    }
    const t = this.time;
    target.headYaw += Math.sin(t * 0.83) * 2.2 + Math.sin(t * 1.9 + 1) * 1.1;
    target.headPitch += Math.sin(t * 1.13 + 2) * 1.3;
    target.headRoll += Math.sin(t * 0.61 + 4) * 1.4;
    for (const [side, shift] of [["l", 0], ["r", 1.7]]) {
      target[`${side}A`] += Math.sin(t * 1.75 + shift) * 0.9;
      target[`${side}B`] += Math.sin(t * 1.3 + shift) * 1.8;
    }
    // Eyes never rest on exactly one point.
    if (t > this.nextGlance) {
      const far = this.mode === "idle" && Math.random() < 0.3;
      this.glance = far ? { x: random(-0.7, 0.7), y: random(-0.35, 0.3) } : { x: random(-0.13, 0.13), y: random(-0.1, 0.1) };
      this.nextGlance = t + (far ? random(0.6, 1.2) : random(0.7, 2.4));
      if (Math.abs(this.glance.x) > 0.5) this.blinkAt = t; // people often blink when they look away
    }
    target.lookX += this.glance.x;
    target.lookY += this.glance.y;
  }

  face(target) {
    if (this.word) {
      const progress = (this.time - this.word.start) / this.word.length;
      Object.assign(target, MOUTHS[progress > 1 ? "rest" : shapeAt(this.word.shapes, progress)]);
      if (this.mode === "speak") target.smile *= 0.72;
    }
    if (this.showMouth) Object.assign(target, MOUTHS[this.showMouth]);
    if (this.time - this.beat < 0.3) target.browUp += 0.4;
    if (this.answer) {
      const passed = this.time - this.answer.start;
      const fade = clamp((1.7 - passed) * 2, 0, 1);
      if (this.answer.kind === "yes") target.headPitch += Math.sin(passed * 8.5) * 9 * fade;
      else Object.assign(target, { headYaw: Math.sin(passed * 7) * 17 * fade, browTilt: 0.55, browUp: 0.2, smile: 0.35 });
      if (passed > 1.7) this.answer = null;
    }
    if (this.time - this.happy < 2.2) Object.assign(target, { smile: 1, squint: 0.55, browUp: Math.max(target.browUp, 0.4), ...(this.word ? {} : { mOpen: 0.32, mTeeth: 1, mW: 1.18 }) });
    if (this.time - this.surprised < 1.4) Object.assign(target, { browUp: 1, lid: Math.min(target.lid, 1) * 1.1, squint: 0, mOpen: 0.5, mRound: 0.7, smile: 0.2 });
  }

  // Hair and earrings arrive a little later than the head.
  follow(step) {
    const { now, speed } = this.springs;
    const walked = step ? (this.x - (this.lastX ?? this.x)) / step : 0;
    this.lastX = this.x;
    const push = this.still || Math.abs(walked) > 2000 ? 0 : -(walked * 0.045 + speed.headYaw * 0.11 + speed.headRoll * 0.16 + speed.lean * 0.5 + speed.hipX * 0.1);
    const bounce = now.walk * Math.sin(this.phase * Math.PI * 4) * 3;
    const force = clamp(push + bounce, -30, 30);
    this.swing.step({ near: force * 0.55, far: force, earring: -force * 1.5 }, step);
  }
}
