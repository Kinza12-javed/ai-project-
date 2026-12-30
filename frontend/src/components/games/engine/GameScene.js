// What all three games share: the order of a question, painting with canvas, labels and effects.
// Each game adds its own world in build, spawn, step and show.
import Phaser from "phaser";
import { sounds } from "./sounds.js";

const FONT = '"Figtree Variable", sans-serif';
export const { clamp, linear } = { clamp: Phaser.Math.Clamp, linear: Phaser.Math.Linear };

export class GameScene extends Phaser.Scene {
  constructor(bridge) {
    super("game");
    this.bridge = bridge; // { top(): height of the question area, calm: reduced motion, onAnswer(option) }
    this.state = "idle"; // idle, reading, moving, waiting
    this.slow = false;
    this.held = false; // paused by the player
    this.items = [];
  }

  create() {
    this.keys = this.input.keyboard.addKeys("LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE");
    this.input.keyboard.disableGlobalCapture(); // the buttons above the game still need the keyboard
    this.rebuild();
    this.scale.on("resize", this.rebuild, this);
    this.events.once("destroy", () => this.scale?.off("resize", this.rebuild, this));
    this.bridge.ready(this);
  }

  // Draws the world for the current size. A running question starts again, so nothing is outside the picture.
  rebuild() {
    this.W = this.scale.width;
    this.H = this.scale.height;
    this.tweens.killAll();
    this.children.removeAll(true);
    this.items = [];
    this.build();
    if (this.question && (this.state === "reading" || this.state === "moving")) this.ask(this.question, this.pace);
  }

  get top() {
    return this.bridge.top();
  }

  // Paints a picture in code. The drawing function gets a normal 2D canvas.
  paint(key, width, height, draw) {
    const sharp = 2;
    if (this.textures.exists(key)) this.textures.remove(key);
    const texture = this.textures.createCanvas(key, Math.ceil(width * sharp), Math.ceil(height * sharp));
    texture.context.scale(sharp, sharp);
    draw(texture.context, width, height);
    texture.refresh();
    return key;
  }

  // Adds a picture that was painted with paint(), at its normal size.
  picture(x, y, key) {
    return this.add.image(x, y, key).setScale(0.5);
  }

  // Text that always fits into its box: the letters become smaller until it does.
  label(text, width, height, { size = 24, colour = "#14213d", smallest = 11 } = {}) {
    const item = this.add.text(0, 0, text, {
      fontFamily: FONT, fontSize: size, fontStyle: "700", color: colour, align: "center", wordWrap: { width }, lineSpacing: -2,
    }).setOrigin(0.5).setResolution(Math.max(2, window.devicePixelRatio || 1));
    while (size > smallest && (item.width > width || item.height > height)) {
      size -= 1;
      item.setFontSize(size);
    }
    return item;
  }

  // --- The order of a question -------------------------------------------------------------------

  // pace: 1 at the start, and slowly more with every question and streak.
  ask(question, pace) {
    this.question = question;
    this.pace = pace;
    this.items.forEach((item) => item.destroy());
    this.items = [];
    this.state = "reading";
    const words = `${question.question} ${question.options.join(" ")}`.split(/\s+/).length;
    this.readTime = (1100 + words * 165) * (this.slow ? 1.5 : 1);
    this.spawn(question);
  }

  update(time, delta) {
    if (this.held) return;
    const step = Math.min(delta, 50) / 1000;
    const flow = step * (this.slow ? 0.62 : 1);
    if (this.state === "reading") {
      this.readTime -= step * 1000;
      if (this.readTime <= 0) { this.state = "moving"; this.go?.(); }
    }
    this.step(step, flow, time);
  }

  choose(option) {
    if (this.state !== "moving") return;
    this.state = "waiting";
    this.bridge.onAnswer(option);
  }

  // Shows the result of the choice. The promise ends when the effect is over.
  result(option, reply) {
    sounds.play(reply.correct ? "right" : "wrong");
    if (!reply.correct && !this.bridge.calm) this.cameras.main.shake(260, 0.008);
    this.show(option, reply);
    return new Promise((resolve) => { this.time.delayedCall(reply.correct ? 900 : 700, resolve); });
  }

  hold(on) {
    this.held = on;
    this.tweens.timeScale = on ? 0 : 1;
  }

  // --- Effects -----------------------------------------------------------------------------------

  burst(x, y, colours, amount = 26) {
    if (this.bridge.calm) return;
    if (!this.textures.exists("bit")) this.paint("bit", 10, 10, (c) => { c.fillStyle = "#fff"; c.beginPath(); c.roundRect(0, 0, 10, 10, 3); c.fill(); });
    const cloud = this.add.particles(x, y, "bit", {
      speed: { min: 120, max: 430 }, angle: { min: 0, max: 360 }, gravityY: 620, lifespan: 850, rotate: { start: 0, end: 280 },
      scale: { start: 0.75, end: 0.1 }, tint: colours, emitting: false,
    }).setDepth(900);
    cloud.explode(amount);
    this.time.delayedCall(1000, () => cloud.destroy());
  }

  floatText(x, y, text, colour = "#ffffff") {
    const item = this.label(text, 300, 60, { size: 38, colour }).setPosition(x, y).setDepth(950).setStroke("#14213d", 7);
    this.tweens.add({ targets: item, y: y - 90, alpha: { from: 1, to: 0 }, duration: 1000, ease: "Cubic.easeOut", onComplete: () => item.destroy() });
  }

  get left() { return this.keys.LEFT.isDown || this.keys.A.isDown; }

  get right() { return this.keys.RIGHT.isDown || this.keys.D.isDown; }
}
