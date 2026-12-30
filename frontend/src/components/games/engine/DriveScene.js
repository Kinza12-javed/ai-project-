// Answer Drive: a coast road in the morning. Steer the car through the gate with the right answer.
import { clamp, GameScene, linear } from "./GameScene.js";
import { sounds } from "./sounds.js";

const FAR = 0.1; // size of things at the horizon, compared with things at the front
const NEAR = 1.2;
const CAR = 0.86; // how far forward the car stands on the road, as a size
const LETTERS = "ABCD";
export const GATE_COLOURS = ["#2f6f8f", "#c1553b", "#5b7f3a", "#8a5a9e"];
const sizeAt = (u) => FAR * (NEAR / FAR) ** u; // u goes from 0 (horizon) to 1 (behind the camera)
const CAR_AT = Math.log(CAR / FAR) / Math.log(NEAR / FAR);

export class DriveScene extends GameScene {
  build() {
    const { W, H } = this;
    this.horizon = Math.max(this.top + 46, H * 0.34);
    this.half = Math.min(W * 0.5, 640);
    this.lane ??= 1;
    this.at ??= 1; // where the car is now, between the lanes
    this.speed = 0.1;
    this.scroll ??= 0;
    this.add.image(0, 0, this.paint("coast", W, this.horizon + 2, (c, w, h) => this.sky(c, w, h))).setOrigin(0).setScale(0.5);
    this.road = this.add.graphics().setDepth(1);
    this.scenery();
    this.paintCar();
    this.shadow = this.add.ellipse(0, 0, 150, 26, 0x14213d, 0.28).setDepth(80);
    this.car = this.picture(0, 0, "car").setOrigin(0.5, 1).setDepth(81);
    this.gates = null;
    // Touch or click: the car drives to the lane under the finger.
    this.input.off("pointerdown").off("pointermove");
    const steer = (pointer) => { if (pointer.isDown && !this.held) this.setLane(Math.floor(((pointer.x - W / 2) / (this.half * CAR) + 1) * 2)); };
    this.input.on("pointerdown", steer);
    this.input.on("pointermove", steer);
    this.input.keyboard.off("keydown");
    this.input.keyboard.on("keydown", ({ code, repeat }) => {
      if (repeat || this.held) return;
      if (code === "ArrowLeft" || code === "KeyA") this.setLane(this.lane - 1);
      if (code === "ArrowRight" || code === "KeyD") this.setLane(this.lane + 1);
    });
  }

  setLane(lane) {
    const next = clamp(lane, 0, 3);
    if (next !== this.lane) sounds.play("move");
    this.lane = next;
  }

  sky(c, w, h) {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#7fb6d6"); sky.addColorStop(0.55, "#fbd9b0"); sky.addColorStop(1, "#ffb48a");
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const sun = c.createRadialGradient(w * 0.72, h * 0.8, 4, w * 0.72, h * 0.8, h * 0.6);
    sun.addColorStop(0, "#fff7df"); sun.addColorStop(0.16, "#ffeebf"); sun.addColorStop(0.2, "rgba(255,226,170,.55)"); sun.addColorStop(1, "rgba(255,220,170,0)");
    c.fillStyle = sun; c.fillRect(0, 0, w, h);
    c.fillStyle = "#5e9fb8"; c.fillRect(0, h * 0.9, w, h * 0.1); // the sea
    c.fillStyle = "rgba(255,240,205,.7)";
    for (let i = 0; i < 9; i += 1) c.fillRect(w * 0.72 - 60 + ((i * 37) % 90), h * 0.905 + i * h * 0.01, 34, 1.5);
    const hills = (colour, base, height, step, shift) => {
      c.fillStyle = colour; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w + step; x += 8) c.lineTo(x, base - (Math.sin((x + shift) / step) * 0.5 + 0.5) * height - Math.sin((x + shift) / (step * 0.37)) * height * 0.12);
      c.lineTo(w, h); c.fill();
    };
    hills("#8fa9b5", h * 0.93, h * 0.26, 150, 40);
    hills("#5f8a86", h * 1.0, h * 0.24, 105, 300);
  }

  scenery() {
    this.paint("palm", 150, 230, (c) => {
      c.strokeStyle = "#6a4a36"; c.lineWidth = 11; c.lineCap = "round"; c.beginPath(); c.moveTo(72, 226); c.quadraticCurveTo(62, 130, 80, 72); c.stroke();
      for (const [x, y, k, colour] of [[-62, 20, -34, "#3e7a55"], [62, 24, -30, "#3e7a55"], [-50, -20, -38, "#4e9468"], [54, -18, -40, "#4e9468"], [-28, 44, -4, "#33694a"], [36, 46, -6, "#33694a"], [6, -48, -30, "#5ba877"]]) {
        c.fillStyle = colour; c.beginPath(); c.moveTo(80, 72); c.quadraticCurveTo(80 + x * 0.5, 72 + k, 80 + x, 72 + y); c.quadraticCurveTo(80 + x * 0.45, 72 + k + 22, 80, 72); c.fill();
      }
    });
    this.paint("bush", 150, 80, (c) => { for (const [x, r, colour] of [[38, 32, "#3b7350"], [104, 34, "#3b7350"], [70, 42, "#4f9166"]]) { c.fillStyle = colour; c.beginPath(); c.arc(x, 80, r, Math.PI, 0); c.fill(); } c.fillStyle = "#f5b7a0"; for (const [x, y] of [[52, 56], [74, 48], [92, 62], [110, 66], [34, 66]]) { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); } });
    this.paint("lamp", 70, 210, (c) => { c.strokeStyle = "#33475f"; c.lineWidth = 7; c.lineCap = "round"; c.beginPath(); c.moveTo(20, 208); c.lineTo(20, 34); c.quadraticCurveTo(20, 12, 46, 14); c.stroke(); c.fillStyle = "#fff0b8"; c.beginPath(); c.ellipse(50, 20, 13, 7, 0, 0, 7); c.fill(); });
    const kinds = ["palm", "bush", "lamp", "bush"];
    this.props = Array.from({ length: 16 }, (_, i) => {
      const kind = kinds[(i >> 1) % 4];
      return { u: i / 16, side: i % 2 ? 1 : -1, away: kind === "lamp" ? 1.09 : 1.3 + ((i * 7) % 5) * 0.16, image: this.picture(0, 0, kind).setOrigin(0.5, 1) };
    });
  }

  paintCar() {
    this.paint("car", 170, 128, (c) => {
      const box = (x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
      box(16, 88, 32, 38, 9, "#1b2233"); box(122, 88, 32, 38, 9, "#1b2233");
      const paint = c.createLinearGradient(0, 40, 0, 116); paint.addColorStop(0, "#b85a40"); paint.addColorStop(1, "#7c3524");
      c.fillStyle = "#8a3f2b"; c.beginPath(); c.moveTo(34, 58); c.quadraticCurveTo(42, 12, 58, 10); c.lineTo(112, 10); c.quadraticCurveTo(128, 12, 136, 58); c.fill();
      const glass = c.createLinearGradient(0, 16, 0, 54); glass.addColorStop(0, "#bfe0ec"); glass.addColorStop(1, "#5d8aa3");
      c.fillStyle = glass; c.beginPath(); c.moveTo(44, 54); c.quadraticCurveTo(50, 20, 62, 18); c.lineTo(108, 18); c.quadraticCurveTo(120, 20, 126, 54); c.fill();
      c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.moveTo(60, 52); c.lineTo(76, 20); c.lineTo(88, 20); c.lineTo(72, 52); c.fill();
      box(8, 52, 154, 58, 20, paint); box(18, 56, 134, 9, 5, "rgba(255,255,255,.22)");
      box(16, 68, 32, 17, 8, "#ff6b57"); box(122, 68, 32, 17, 8, "#ff6b57"); box(20, 71, 14, 6, 3, "#ffc3b5"); box(126, 71, 14, 6, 3, "#ffc3b5");
      box(60, 72, 50, 20, 4, "#f7f3ea"); c.fillStyle = "#14213d"; c.font = "bold 13px sans-serif"; c.textAlign = "center"; c.fillText("LEARN", 85, 87);
      box(12, 98, 146, 13, 6, "#dfe5ec");
    });
  }

  spawn(question) {
    const lane = (this.half * 2) / 4;
    this.gates = { u: 0, all: question.options.map((text, i) => {
      const w = lane * 0.94;
      const h = Math.min(170, w * 0.95 + 24);
      const key = this.paint(`gate${i}`, w + 8, h + 128, (c) => {
        c.fillStyle = "#e9edf3"; c.fillRect(6, 20, 11, h + 106); c.fillRect(w - 9, 20, 11, h + 106);
        c.fillStyle = GATE_COLOURS[i]; c.beginPath(); c.roundRect(2, 2, w + 4, h, 14); c.fill();
        c.fillStyle = "#fff"; c.beginPath(); c.roundRect(8, 34, w - 8, h - 38, 9); c.fill();
        c.font = 'bold 24px "Figtree Variable", sans-serif'; c.textAlign = "center"; c.fillText(LETTERS[i], w / 2 + 4, 27);
      });
      const board = this.picture(0, 0, key).setOrigin(0.5, 1);
      const words = this.label(text, w - 20, h - 46, { size: 34, smallest: 12 }).setPosition(0, -(h + 128) + 2 + 34 + (h - 38) / 2);
      const gate = this.add.container(0, 0, [board, words]).setVisible(false);
      this.items.push(gate);
      return gate;
    }) };
  }

  go() {
    this.gates.all.forEach((gate) => gate.setVisible(true));
  }

  spot(offset, size) { // offset -1 is the left edge of the road, 1 the right edge
    return { x: this.W / 2 + offset * this.half * size, y: this.horizon + (this.H * 1.04 - this.horizon) * ((size - FAR) / (1 - FAR)) };
  }

  step(step, flow) {
    const driving = this.state === "waiting" ? 0.25 : 1;
    const speed = 0.148 * this.pace_() * driving;
    this.scroll = (this.scroll + flow * speed) % 1;
    this.at = linear(this.at, this.lane, 1 - Math.exp(-step * 9));
    this.drawRoad();
    for (const prop of this.props) {
      const u = (prop.u + this.scroll) % 1;
      const size = sizeAt(u);
      const { x, y } = this.spot(prop.side * prop.away, size);
      prop.image.setPosition(x, y).setScale(size * 0.62).setDepth(2 + u * 70).setAlpha(clamp(u * 9, 0, 1));
    }
    const place = this.spot((this.at - 1.5) / 2, CAR);
    const y = Math.min(this.H - 12, place.y);
    const wide = clamp((this.half * 2 / 4) * 0.62, 58, 150) / 150;
    const bounce = this.bridge.calm ? 0 : Math.sin(this.time.now / 60) * 0.8;
    this.car.setPosition(place.x, y + bounce).setScale(wide * 0.5).setAngle((this.lane - this.at) * 5);
    this.shadow.setPosition(place.x, y - 3).setScale(wide);
    this.carSpot = { x: place.x, y };
    if (this.state !== "moving" && this.state !== "waiting") return;
    const { gates } = this;
    if (!gates) return;
    gates.u += flow * speed;
    const size = sizeAt(gates.u);
    gates.all.forEach((gate, i) => {
      const spot = this.spot((i - 1.5) / 2, size);
      gate.setPosition(spot.x, spot.y).setScale(size).setDepth(3 + gates.u * 90);
      if (gates.u > CAR_AT + 0.02) gate.setAlpha(clamp(1 - (gates.u - CAR_AT) * 14, 0, 1));
    });
    if (this.state === "moving" && gates.u >= CAR_AT - 0.02) this.choose(Math.round(this.at));
  }

  pace_() { return this.pace ?? 1; }

  drawRoad() {
    const { road, W, H } = this;
    road.clear();
    road.fillStyle(0x7fa86f).fillRect(0, this.horizon, W, H);
    const quad = (offset, width, from, to, colour, alpha = 1) => {
      const a = this.spot(offset, from);
      const b = this.spot(offset, to);
      const wa = width * this.half * from;
      const wb = width * this.half * to;
      road.fillStyle(colour, alpha);
      road.fillPoints([{ x: a.x - wa, y: a.y }, { x: a.x + wa, y: a.y }, { x: b.x + wb, y: b.y }, { x: b.x - wb, y: b.y }], true);
    };
    for (let i = 0; i < 12; i += 1) { // light and dark bands on the grass
      const u = (i / 12 + this.scroll) % 1;
      quad(0, 9, sizeAt(u), sizeAt(Math.min(1.02, u + 1 / 24)), 0x76a067);
    }
    quad(0, 1.06, FAR, NEAR, 0xe8dcc3);
    quad(0, 1, FAR, NEAR, 0x4a5568);
    for (let i = 0; i < 14; i += 1) {
      const u = (i / 14 + this.scroll) % 1;
      const from = sizeAt(u);
      const to = sizeAt(Math.min(1.02, u + 0.03));
      for (const lane of [-0.5, 0, 0.5]) quad(lane, 0.011, from, to, 0xf4f1e6, 0.9);
      for (const edge of [-1.03, 1.03]) quad(edge, 0.028, from, to, 0xc1553b);
    }
  }

  show(option, reply) {
    const gate = this.gates.all[option];
    if (reply.correct) {
      this.burst(this.carSpot.x, this.carSpot.y - 70, [0xffd166, 0xffffff, 0xff9f7a, 0x7fd1ae]);
      this.floatText(this.carSpot.x, this.carSpot.y - 130, `+${reply.points}`);
      if (!this.bridge.calm) this.tweens.add({ targets: this.car, y: this.carSpot.y - 34, duration: 190, yoyo: true, ease: "Quad.easeOut" });
    } else if (gate) this.burst(this.carSpot.x, this.carSpot.y - 60, [0x8a94a6, 0xc7cedb], 14);
  }
}
