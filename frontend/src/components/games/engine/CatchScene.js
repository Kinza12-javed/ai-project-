// Answer Catch: parcels with answers sail down on parachutes over a meadow. Catch the right one in the basket.
import { clamp, GameScene, linear } from "./GameScene.js";

const CLOTH = [["#e4572e", "#ffd9b8"], ["#2e86ab", "#d6eef7"], ["#6a994e", "#e9f3d6"], ["#a44a8c", "#f6d9ee"]];

export class CatchScene extends GameScene {
  build() {
    const { W, H } = this;
    this.ground = H - Math.max(34, H * 0.07);
    this.add.image(0, 0, this.paint("meadow", W, H, (c, w, h) => this.meadow(c, w, h))).setOrigin(0).setScale(0.5);
    this.clouds = [0.1, 0.45, 0.82].map((x, i) => {
      this.paint(`cloud${i}`, 190, 74, (c) => { c.fillStyle = "rgba(255,255,255,.92)"; for (const [a, b, r] of [[48, 48, 26], [84, 34, 32], [122, 40, 28], [150, 52, 20]]) { c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } c.fillRect(40, 50, 114, 22); });
      return this.picture(x * W, this.top + 40 + i * 46, `cloud${i}`).setAlpha(0.8);
    });
    this.basketWide = clamp(W * 0.13, 104, 168);
    this.paintBasket(this.basketWide);
    this.x = clamp(this.x ?? W / 2, 60, W - 60);
    this.goal = this.x;
    this.speed = 0;
    this.back = this.picture(this.x, this.ground, "basketBack").setOrigin(0.5, 1).setDepth(10);
    this.basket = this.picture(this.x, this.ground, "basket").setOrigin(0.5, 1).setDepth(40);
    this.input.off("pointerdown").off("pointermove");
    const follow = (pointer) => { if (!this.held && (pointer.isDown || !pointer.wasTouch)) this.goal = pointer.x; };
    this.input.on("pointerdown", follow);
    this.input.on("pointermove", follow);
    this.parcels = [];
  }

  meadow(c, w, h) {
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#8fd0ee"); sky.addColorStop(0.7, "#e2f5f2"); sky.addColorStop(1, "#f3f8df");
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const hill = (colour, x, y, rx, ry) => { c.fillStyle = colour; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    hill("#b9dcb0", w * 0.2, h * 1.02, w * 0.5, h * 0.3); hill("#a5d19c", w * 0.85, h * 1.04, w * 0.55, h * 0.34); hill("#8cc183", w * 0.5, h * 1.12, w * 0.75, h * 0.28);
    const tree = (x, y, s) => { c.fillStyle = "#7b5a3f"; c.fillRect(x - 5 * s, y - 34 * s, 10 * s, 36 * s); for (const [a, b, r, colour] of [[-20, -54, 24, "#4d9060"], [20, -52, 24, "#4d9060"], [0, -76, 30, "#5fa873"]]) { c.fillStyle = colour; c.beginPath(); c.arc(x + a * s, y + b * s, r * s, 0, 7); c.fill(); } };
    tree(w * 0.08, h * 0.83, 1.05); tree(w * 0.93, h * 0.82, 1.2); tree(w * 0.8, h * 0.79, 0.7);
    const grass = c.createLinearGradient(0, h * 0.88, 0, h); grass.addColorStop(0, "#74b56c"); grass.addColorStop(1, "#4f9150");
    c.fillStyle = grass; c.beginPath(); c.moveTo(0, h * 0.92); c.quadraticCurveTo(w * 0.5, h * 0.88, w, h * 0.92); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    for (let i = 0; i < w / 17; i += 1) { const x = (i * 97.3) % w, y = h * 0.93 + ((i * 31) % 100) * 0.0006 * h; c.fillStyle = ["#fff", "#ffe08a", "#f7b2c4"][i % 3]; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill(); }
  }

  paintBasket(w) {
    const h = w * 0.6;
    this.paint("basketBack", w, h, (c) => { c.fillStyle = "#6d4527"; c.beginPath(); c.ellipse(w / 2, h * 0.24, w * 0.47, h * 0.17, 0, 0, 7); c.fill(); });
    this.paint("basket", w, h, (c) => {
      c.beginPath(); c.moveTo(w * 0.03, h * 0.24); c.quadraticCurveTo(w * 0.5, h * 0.62, w * 0.97, h * 0.24); c.lineTo(w * 0.84, h * 0.92); c.quadraticCurveTo(w * 0.5, h * 1.04, w * 0.16, h * 0.92); c.closePath();
      c.save(); c.clip(); c.fillStyle = "#b97a41"; c.fillRect(0, 0, w, h);
      for (let y = 0; y < 9; y += 1) for (let x = 0; x < 14; x += 1) { c.fillStyle = (x + y) % 2 ? "#cf9156" : "#a5682f"; c.beginPath(); c.roundRect((x * w) / 13 - 3, (y * h) / 8, w / 13 - 1.5, h / 8 - 2, 3); c.fill(); }
      c.restore();
      c.strokeStyle = "#8f5626"; c.lineWidth = w * 0.055; c.lineCap = "round"; c.beginPath(); c.moveTo(w * 0.035, h * 0.24); c.quadraticCurveTo(w * 0.5, h * 0.62, w * 0.965, h * 0.24); c.stroke();
    });
  }

  spawn(question) {
    const { W } = this;
    const w = clamp(W * 0.2, 142, 232);
    const h = w * 0.42 + 8;
    // Each parcel has its own place, start and speed. The places are mixed, so the order says nothing.
    const places = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    this.parcels = question.options.map((text, i) => {
      const sail = w * 0.62;
      const key = this.paint(`parcel${i}`, w, h + sail, (c) => {
        const [strong, soft] = CLOTH[i];
        c.strokeStyle = "rgba(20,33,61,.45)"; c.lineWidth = 1.5;
        for (const x of [0.1, 0.36, 0.64, 0.9]) { c.beginPath(); c.moveTo(w * x, sail * 0.55); c.lineTo(w * 0.5, sail + 2); c.stroke(); }
        c.save(); c.beginPath(); c.moveTo(w * 0.05, sail * 0.6); c.bezierCurveTo(w * 0.08, -sail * 0.14, w * 0.92, -sail * 0.14, w * 0.95, sail * 0.6); c.quadraticCurveTo(w * 0.8, sail * 0.44, w * 0.65, sail * 0.58); c.quadraticCurveTo(w * 0.5, sail * 0.44, w * 0.35, sail * 0.58); c.quadraticCurveTo(w * 0.2, sail * 0.44, w * 0.05, sail * 0.6); c.clip();
        c.fillStyle = soft; c.fillRect(0, 0, w, sail); c.fillStyle = strong; for (const x of [0.05, 0.35, 0.65]) { c.beginPath(); c.moveTo(w * 0.5, -sail * 0.2); c.lineTo(w * x, sail); c.lineTo(w * (x + 0.16), sail); c.fill(); } c.restore();
        c.shadowColor = "rgba(20,33,61,.25)"; c.shadowBlur = 8; c.shadowOffsetY = 3; c.fillStyle = "#fffdf8"; c.beginPath(); c.roundRect(5, sail, w - 10, h - 8, 12); c.fill();
        c.shadowColor = "transparent"; c.strokeStyle = strong; c.lineWidth = 3.5; c.stroke();
      });
      const body = this.picture(0, 0, key).setOrigin(0.5, 1);
      const words = this.label(text, w - 28, h - 18, { size: 25, smallest: 12 }).setPosition(0, -h / 2 - 1);
      const start = this.top + 6;
      const x = clamp(((places[i] + 0.5) / 4) * W, w / 2 + 6, W - w / 2 - 6);
      const box = this.add.container(x, start, [body, words]).setDepth(20 + i).setVisible(false);
      this.items.push(box);
      return { box, option: i, x, y: start, w, wait: order[i] * 1.15, speed: 0.9 + Math.random() * 0.28, swing: Math.random() * 6, gone: false };
    });
  }

  step(step, flow, time) {
    const { W } = this;
    if (!this.bridge.calm) this.clouds.forEach((cloud, i) => { cloud.x += step * (6 + i * 4); if (cloud.x > W + 110) cloud.x = -110; });
    const push = (this.right ? 1 : 0) - (this.left ? 1 : 0);
    if (push) {
      this.speed = linear(this.speed, push * Math.max(520, W * 0.72), 1 - Math.exp(-step * 10));
      this.goal = clamp(this.x + this.speed * step, 0, W);
      this.x = this.goal;
    } else {
      this.speed = 0;
      this.x = linear(this.x, this.goal, 1 - Math.exp(-step * 13));
    }
    const edge = this.basketWide / 2;
    this.x = clamp(this.x, edge, W - edge);
    const tilt = clamp((this.goal - this.x) * 0.06, -9, 9);
    for (const part of [this.back, this.basket]) part.setPosition(this.x, this.ground).setAngle(tilt);
    if (this.state !== "moving") return;

    const rim = this.ground - this.basketWide * 0.43;
    const fall = ((this.ground - this.top) / 6.6) * this.pace;
    for (const parcel of this.parcels) {
      if (parcel.gone) continue;
      parcel.wait -= flow;
      if (parcel.wait > 0) continue;
      parcel.box.setVisible(true);
      const before = parcel.y;
      parcel.y += fall * parcel.speed * flow;
      const sway = this.bridge.calm ? 0 : Math.sin(time / 640 + parcel.swing);
      parcel.box.setPosition(parcel.x + sway * 9, parcel.y).setAngle(sway * 2.5);
      if (before < rim + 14 && parcel.y >= rim && Math.abs(parcel.box.x - this.x) < this.basketWide * 0.52) {
        this.caught = parcel;
        this.choose(parcel.option);
        return;
      }
      if (parcel.y > this.ground + 6) {
        parcel.gone = true;
        this.tweens.add({ targets: parcel.box, alpha: 0, duration: 350 });
      }
    }
    if (this.parcels.every((parcel) => parcel.gone)) this.choose(null);
  }

  show(option, reply) {
    const others = this.parcels.filter((parcel) => parcel !== this.caught || option === null);
    this.tweens.add({ targets: others.map((parcel) => parcel.box), alpha: 0, duration: 300 });
    if (option === null) return;
    const { box } = this.caught;
    if (reply.correct) {
      this.tweens.add({ targets: box, x: this.x, y: this.ground - 8, scale: 0.35, alpha: 0.2, duration: 260, ease: "Quad.easeIn" });
      this.burst(this.x, this.ground - this.basketWide * 0.5, [0xffd166, 0xffffff, 0xf7b2c4, 0x8fd0ee]);
      this.floatText(this.x, this.ground - this.basketWide * 0.9, `+${reply.points}`);
      if (!this.bridge.calm) this.tweens.add({ targets: [this.basket, this.back], scaleY: 0.42, scaleX: 0.56, duration: 110, yoyo: true });
    } else {
      this.tweens.add({ targets: box, x: this.x + 190, y: this.ground - 150, angle: 170, alpha: 0, duration: 600, ease: "Quad.easeOut" });
    }
  }
}
