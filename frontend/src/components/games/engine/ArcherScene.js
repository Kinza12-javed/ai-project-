// Sky Archer: lantern balloons in a night sky. Aim the bow, mind the wind and hit the right answer.
import { clamp, GameScene, linear } from "./GameScene.js";
import { sounds } from "./sounds.js";

const SILK = [["#ff8a5b", "#c94f3d"], ["#5cc8c2", "#2a7f8e"], ["#f4b942", "#c47f1c"], ["#b79cf0", "#6d55b5"]];
const TIME = 26; // seconds before the balloons fly away
const GRAVITY = 0.62; // in stage heights per second squared

export class ArcherScene extends GameScene {
  build() {
    const { W, H } = this;
    this.add.image(0, 0, this.paint("night", W, H, (c, w, h) => this.night(c, w, h))).setOrigin(0).setScale(0.5);
    this.bowAt = { x: W / 2, y: H - 58 };
    this.aim ??= -90; // degrees, -90 is straight up
    this.guide = this.add.graphics().setDepth(5);
    this.paint("bow", 150, 74, (c) => {
      c.strokeStyle = "#d59a5b"; c.lineWidth = 9; c.lineCap = "round"; c.beginPath(); c.moveTo(8, 62); c.quadraticCurveTo(30, 10, 75, 12); c.quadraticCurveTo(120, 10, 142, 62); c.stroke();
      c.strokeStyle = "#8a5428"; c.lineWidth = 12; c.beginPath(); c.moveTo(64, 12.5); c.lineTo(86, 12.5); c.stroke();
    });
    this.paint("arrow", 16, 84, (c) => { c.fillStyle = "#f1e3c8"; c.fillRect(6.5, 12, 3, 62); c.fillStyle = "#e8edf5"; c.beginPath(); c.moveTo(8, 0); c.lineTo(15, 17); c.lineTo(8, 13); c.lineTo(1, 17); c.fill(); c.fillStyle = "#ff8a5b"; c.beginPath(); c.moveTo(8, 60); c.lineTo(15, 74); c.lineTo(15, 84); c.lineTo(8, 75); c.lineTo(1, 84); c.lineTo(1, 74); c.fill(); });
    this.string = this.add.graphics().setDepth(41);
    this.bow = this.picture(this.bowAt.x, this.bowAt.y, "bow").setOrigin(0.5, 0.62).setDepth(42);
    this.nocked = this.picture(this.bowAt.x, this.bowAt.y, "arrow").setOrigin(0.5, 0.72).setDepth(43);
    this.flying = null;
    this.flag = this.add.graphics().setDepth(6);
    this.windText = this.label("", 160, 30, { size: 16, colour: "#dfe8ff" }).setPosition(74, H - 26).setDepth(6);
    this.balloons = [];
    this.wind ??= 0;
    this.input.off("pointerdown").off("pointermove").off("pointerup");
    const look = (pointer) => {
      if (this.held) return;
      const angle = (Math.atan2(pointer.y - this.bowAt.y, pointer.x - this.bowAt.x) * 180) / Math.PI;
      if (angle < 0) this.aim = clamp(angle, -168, -12);
    };
    // Mouse: move to aim and click to shoot. Touch: put the finger down, move it and let go to shoot.
    this.input.on("pointermove", look);
    this.input.on("pointerdown", (pointer) => { look(pointer); if (!pointer.wasTouch) this.shoot(); });
    this.input.on("pointerup", (pointer) => { if (pointer.wasTouch) this.shoot(); });
    this.input.keyboard.off("keydown");
    this.input.keyboard.on("keydown", ({ code, repeat }) => { if (code === "Space" && !repeat) this.shoot(); });
  }

  night(c, w, h) {
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#101b3f"); sky.addColorStop(0.6, "#2b3a78"); sky.addColorStop(1, "#6a5a96");
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 6500; i += 1) { const x = (i * 137.5) % w, y = (i * 89.7) % (h * 0.8); c.globalAlpha = 0.3 + ((i * 7) % 10) / 15; c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, 0.6 + (i % 4) * 0.35, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    const moon = { x: w * 0.88, y: this.top + 70, r: 34 };
    const glow = c.createRadialGradient(moon.x, moon.y, 20, moon.x, moon.y, 130); glow.addColorStop(0, "rgba(255,244,214,.5)"); glow.addColorStop(1, "rgba(255,244,214,0)");
    c.fillStyle = glow; c.fillRect(moon.x - 130, moon.y - 130, 260, 260); c.fillStyle = "#fff4d6"; c.beginPath(); c.arc(moon.x, moon.y, moon.r, 0, 7); c.fill();
    c.fillStyle = "#efe0b8"; for (const [x, y, r] of [[-10, -8, 6], [9, 4, 8], [-6, 13, 4]]) { c.beginPath(); c.arc(moon.x + x, moon.y + y, r, 0, 7); c.fill(); }
    const peaks = (colour, base, tall, count, shift) => { c.fillStyle = colour; c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= count * 2; i += 1) c.lineTo((i / (count * 2)) * w, i % 2 ? base - tall * (0.55 + (((i * 13 + shift) % 7) / 7) * 0.45) : base); c.lineTo(w, h); c.fill(); };
    peaks("#3d4585", h * 0.96, h * 0.24, 5, 2); peaks("#2a3166", h * 1.0, h * 0.18, 7, 5);
    c.fillStyle = "#171f45"; c.beginPath(); c.moveTo(0, h * 0.95); c.quadraticCurveTo(w / 2, h * 0.86, w, h * 0.95); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = "#ffcf70"; for (let i = 0; i < 12; i += 1) c.fillRect((i * 0.083 + 0.03) * w, h * (0.955 + (i % 3) * 0.012), 3, 4); // windows of a village
  }

  spawn(question) {
    const { W, H } = this;
    const small = W < 640;
    const w = clamp(W * (small ? 0.4 : 0.165), 132, 206);
    const h = w * 0.86;
    this.left_ = TIME;
    // Wind begins with the fourth question and becomes stronger.
    const strength = clamp((this.pace - 1.1) * 0.9, 0, 0.34);
    this.wind = strength ? (Math.random() < 0.5 ? -1 : 1) * (0.1 + strength) : 0;
    this.windText.setText(this.wind ? `Wind ${"›".repeat(1 + Math.round(strength * 6))}`.replaceAll("›", this.wind < 0 ? "‹" : "›") : "No wind");
    const places = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    this.balloons = question.options.map((text, i) => {
      const key = this.paint(`balloon${i}`, w, h + 56, (c) => {
        const [light, dark] = SILK[i];
        const skin = c.createRadialGradient(w * 0.38, h * 0.34, w * 0.05, w * 0.5, h * 0.5, w * 0.56); skin.addColorStop(0, "#fff3d9"); skin.addColorStop(0.35, light); skin.addColorStop(1, dark);
        c.fillStyle = skin; c.beginPath(); c.moveTo(w * 0.4, h + 8); c.bezierCurveTo(w * 0.3, h * 0.92, 2, h * 0.74, 2, h * 0.44); c.bezierCurveTo(2, h * 0.14, w * 0.24, 2, w * 0.5, 2); c.bezierCurveTo(w * 0.76, 2, w - 2, h * 0.14, w - 2, h * 0.44); c.bezierCurveTo(w - 2, h * 0.74, w * 0.7, h * 0.92, w * 0.6, h + 8); c.fill();
        c.fillStyle = "rgba(255,253,246,.95)"; c.beginPath(); c.roundRect(w * 0.08, h * 0.24, w * 0.84, h * 0.46, 12); c.fill();
        c.strokeStyle = "#e6d3ae"; c.lineWidth = 1.5; for (const x of [0.42, 0.58]) { c.beginPath(); c.moveTo(w * x, h + 6); c.lineTo(w * (x < 0.5 ? 0.44 : 0.56), h + 30); c.stroke(); }
        c.fillStyle = "#ffdf8c"; c.beginPath(); c.arc(w / 2, h + 14, 5, 0, 7); c.fill(); c.fillStyle = "#9a6233"; c.beginPath(); c.roundRect(w * 0.42, h + 29, w * 0.16, 20, 4); c.fill();
      });
      const body = this.picture(0, 0, key).setOrigin(0.5, (h * 0.47) / (h + 56));
      const words = this.label(text, w * 0.8, h * 0.43, { size: 23, smallest: 11 });
      const row = small ? Math.floor(places[i] / 2) : places[i] % 2;
      const column = small ? (places[i] % 2) / 2 + 0.25 : (places[i] + 0.5) / 4;
      const y = this.top + h * 0.55 + 12 + row * Math.min(h + 48, (H - this.top) * 0.3);
      const box = this.add.container(column * W, y, [body, words]).setDepth(20 + i).setAlpha(0);
      this.tweens.add({ targets: box, alpha: 1, duration: 450, delay: i * 90 });
      this.items.push(box);
      return { box, option: i, x: column * W, y, w, h, drift: W * (small ? 0.045 : 0.05), swing: places[i] * 1.7, hit: false };
    });
  }

  shoot() {
    if (this.state !== "moving" || this.flying || this.held) return;
    sounds.play("shoot");
    const angle = (this.aim * Math.PI) / 180;
    const power = this.H * 1.5;
    const image = this.picture(this.bowAt.x, this.bowAt.y, "arrow").setOrigin(0.5, 0.1).setDepth(44);
    this.flying = { image, x: this.bowAt.x + Math.cos(angle) * 40, y: this.bowAt.y + Math.sin(angle) * 40, vx: Math.cos(angle) * power, vy: Math.sin(angle) * power };
  }

  step(step, flow, time) {
    const { W, H } = this;
    const push = (this.right || this.keys.UP.isDown ? 1 : 0) - (this.left || this.keys.DOWN.isDown ? 1 : 0);
    if (push) this.aim = clamp(this.aim + push * step * 62, -168, -12);
    const turn = this.aim + 90;
    this.bow.setAngle(turn);
    this.nocked.setAngle(turn).setVisible(!this.flying);
    this.drawGuide(time);

    if (!this.bridge.calm || this.state === "moving") {
      for (const balloon of this.balloons) {
        const swing = Math.sin((time / 1000) * 0.55 * this.pace * (this.slow ? 0.62 : 1) + balloon.swing);
        if (!balloon.hit) balloon.box.setPosition(balloon.x + swing * balloon.drift, balloon.y + Math.sin(time / 900 + balloon.swing) * 7);
      }
    }
    if (this.state === "moving") {
      this.left_ -= flow;
      if (this.left_ < 6) this.balloons.forEach((balloon) => { balloon.y -= flow * 26; }); // they begin to fly away
      if (this.left_ <= 0 && !this.flying) { this.choose(null); return; }
    }
    const { flying } = this;
    if (!flying) return;
    const parts = 3; // small steps, so a fast arrow never jumps over a balloon
    for (let i = 0; i < parts; i += 1) {
      const dt = step / parts;
      flying.vy += H * GRAVITY * dt;
      flying.vx += W * this.wind * dt;
      flying.x += flying.vx * dt;
      flying.y += flying.vy * dt;
      const target = this.state === "moving" && this.balloons.find((balloon) => ((flying.x - balloon.box.x) / (balloon.w * 0.5)) ** 2 + ((flying.y - balloon.box.y) / (balloon.h * 0.5)) ** 2 < 1);
      if (target) {
        sounds.play("pop");
        target.hit = true;
        this.struck = target;
        flying.image.destroy();
        this.flying = null;
        this.choose(target.option);
        return;
      }
    }
    flying.image.setPosition(flying.x, flying.y).setAngle((Math.atan2(flying.vy, flying.vx) * 180) / Math.PI + 90);
    if (flying.x < -60 || flying.x > W + 60 || flying.y > H + 60 || flying.y < -H * 0.4) {
      flying.image.destroy();
      this.flying = null;
    }
  }

  // The string of the bow, the first part of the way of the arrow, and the wind flag.
  drawGuide(time) {
    const { x, y } = this.bowAt;
    const angle = ((this.aim + 90) * Math.PI) / 180;
    const turn = (dx, dy) => ({ x: x + dx * Math.cos(angle) - dy * Math.sin(angle), y: y + dx * Math.sin(angle) + dy * Math.cos(angle) });
    const [a, m, b] = [turn(-66, 16), turn(0, this.flying ? 16 : 32), turn(66, 16)];
    this.string.clear().lineStyle(2, 0xf6ead2, 0.9).beginPath().moveTo(a.x, a.y).lineTo(m.x, m.y).lineTo(b.x, b.y).strokePath();
    this.guide.clear();
    if (this.state === "moving" && !this.flying) {
      const way = (this.aim * Math.PI) / 180;
      for (let i = 2; i < 13; i += 1) {
        const t = i * 0.034;
        const px = x + Math.cos(way) * (40 + this.H * 1.5 * t) + 0.5 * this.W * this.wind * t * t;
        const py = y + Math.sin(way) * (40 + this.H * 1.5 * t) + 0.5 * this.H * GRAVITY * t * t;
        this.guide.fillStyle(0xffffff, 0.75 - i * 0.05).fillCircle(px, py, 3.4 - i * 0.12);
      }
    }
    const pole = { x: 74, y: this.H - 48 };
    const wave = this.bridge.calm ? 0 : Math.sin(time / 170) * 4;
    const reach = this.wind * 150;
    this.flag.clear().lineStyle(3, 0xdfe8ff).lineBetween(pole.x, pole.y, pole.x, pole.y - 52);
    this.flag.fillStyle(0xff8a5b).fillTriangle(pole.x, pole.y - 52, pole.x, pole.y - 32, pole.x + (reach || 6), pole.y - 42 + (reach ? wave : 14));
  }

  show(option, reply) {
    if (option === null) return;
    const { box } = this.struck;
    if (reply.correct) {
      this.burst(box.x, box.y, [0xffd166, 0xffffff, 0xff8a5b, 0x5cc8c2, 0xb79cf0], 34);
      this.floatText(box.x, box.y - 10, `+${reply.points}`);
      this.tweens.add({ targets: box, scale: 1.25, alpha: 0, duration: 170 });
    } else {
      this.tweens.add({ targets: box, y: this.H + 160, angle: 38, duration: 800, ease: "Quad.easeIn" });
    }
  }
}
