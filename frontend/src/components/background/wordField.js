// Draws the document's words on one canvas: they drift slowly, and can rise out of an uploaded file.
const NAVY = "#14213d";
const CHESTNUT = "#8a3f2b";
const FADE = 0.7; // seconds
const RISE = 1.5; // seconds one word needs to travel from the file to its place
const STAGGER = 0.055; // seconds between two words leaving the file
const SHEET = { width: 150, height: 194 };

// The eight travel directions: straight and diagonal.
const DIRECTIONS = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]];

const random = (low, high) => low + Math.random() * (high - low);
const easeOut = (t) => 1 - (1 - t) ** 3;

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const other = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[other]] = [copy[other], copy[i]];
  }
  return copy;
}

export class WordField {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.words = [];
    this.queue = []; // words that wait for a free place
    this.sheet = null; // the uploaded file: { x, y, opacity, leaving }
    this.moving = true;
    this.instant = false; // reduced motion: no transitions at all
    this.last = 0;
    this.time = 0;
    this.frame = 0;
    this.tick = this.tick.bind(this);
    this.wake = this.wake.bind(this);
    document.addEventListener("visibilitychange", this.wake);
    this.resize();
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    document.removeEventListener("visibilitychange", this.wake);
  }

  resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { innerWidth: width, innerHeight: height } = window;
    const scaleX = this.width ? width / this.width : 1;
    const scaleY = this.height ? height / this.height : 1;
    const crossedSize = this.width && this.width < 700 !== width < 700;
    Object.assign(this, { width, height, ratio });
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    if (crossedSize && this.all) {
      this.setWords(this.all);
      return;
    }
    for (const word of this.words) {
      word.x *= scaleX;
      word.y *= scaleY;
    }
    this.wake();
  }

  setMoving(moving, instant) {
    this.moving = moving;
    this.instant = instant;
    this.wake();
  }

  // Shows the uploaded file in the middle of the screen while it is being read.
  showSheet() {
    this.sheet = { x: this.width / 2, y: this.height * 0.44, opacity: this.instant ? 1 : 0, leaving: false };
    // The old words make room for the words of the new document.
    for (const word of this.words) word.leaving = true;
    this.wake();
  }

  hideSheet() {
    if (this.sheet) this.sheet.leaving = true;
    this.wake();
  }

  // Replaces the words. With `rise`, the new ones come out of the uploaded file.
  setWords(all, { rise = false } = {}) {
    this.all = all;
    const count = this.width < 700 ? 12 : 25;
    const phone = this.width < 700;
    // The best words come first in the list. They are always on the screen at the start.
    const shown = shuffle(all.slice(0, count));
    this.queue = shuffle(all.slice(count));
    const directions = shuffle(DIRECTIONS);
    const from = rise && !this.instant ? this.sheet : null;
    const old = this.instant ? [] : this.words.map((word) => ({ ...word, leaving: true, rise: null }));
    const fresh = [];
    shown.forEach((text, index) => {
      const word = this.makeWord(text, directions[index % directions.length], index / shown.length, phone);
      Object.assign(word, this.freePlace(word, fresh));
      if (from) {
        const line = index % 9;
        word.rise = {
          delay: 0.25 + index * STAGGER,
          x: from.x + random(-20, 20),
          y: from.y - SHEET.height * 0.3 + line * 15,
          bendX: from.x + (word.x - from.x) * 0.25 + random(-60, 60),
          bendY: Math.min(from.y, word.y) - this.height * random(0.12, 0.3),
        };
        word.opacity = 1;
      } else {
        word.opacity = this.instant ? 1 : 0;
      }
      fresh.push(word);
    });
    this.time = 0;
    this.words = [...old, ...fresh];
    if (this.sheet) this.sheet.leaving = true;
    if (this.sheet && this.instant) this.sheet = null;
    this.wake();
  }

  // Depth goes from 0 (far: small, slow) to 1 (near: large, fast, but paler because it is large).
  makeWord(text, [dx, dy], depth, phone) {
    const word = { text, depth, leaving: false, rise: null };
    word.size = phone ? 17 + depth * 27 : 19 + depth ** 1.6 * 74;
    word.alpha = 0.21 - depth * 0.115;
    word.colour = Math.random() < 0.28 ? CHESTNUT : NAVY;
    const speed = 8 + depth * 13 + random(0, 4); // 8 to 25 pixels per second
    const length = Math.hypot(dx, dy);
    word.vx = (dx / length) * speed;
    word.vy = (dy / length) * speed;
    this.paint(word);
    return word;
  }

  // Each word is painted once and then only moved, which keeps every frame cheap.
  paint(word) {
    const sprite = document.createElement("canvas");
    const pen = sprite.getContext("2d");
    const font = (size) => `600 ${size}px "Bricolage Grotesque Variable", sans-serif`;
    pen.font = font(word.size);
    const widest = this.width * 0.55;
    const natural = pen.measureText(word.text).width;
    if (natural > widest) word.size *= widest / natural;
    pen.font = font(word.size);
    word.width = pen.measureText(word.text).width + 4;
    word.height = word.size * 1.3;
    sprite.width = Math.ceil(word.width * this.ratio);
    sprite.height = Math.ceil(word.height * this.ratio);
    pen.scale(this.ratio, this.ratio);
    pen.font = font(word.size);
    pen.fillStyle = word.colour;
    pen.textBaseline = "middle";
    pen.fillText(word.text, 2, word.height / 2);
    word.sprite = sprite;
  }

  // Tries some random places and keeps the one with the most space around it.
  freePlace(word, others) {
    let best = null;
    for (let i = 0; i < 24; i += 1) {
      const place = {
        x: random(word.width * 0.3, Math.max(word.width * 0.3, this.width - word.width * 0.3)),
        y: random(word.height, this.height - word.height * 0.5),
      };
      const space = Math.min(...others.map((other) => Math.max(
        Math.abs(other.x - place.x) - (other.width + word.width) / 2,
        (Math.abs(other.y - place.y) - (other.height + word.height) / 2) * 2,
      )), 400);
      if (!best || space > best.space) best = { ...place, space };
    }
    return { x: best.x, y: best.y };
  }

  // A word that left the screen comes back on the other side as the next waiting word.
  recycle(word) {
    if (this.queue.length) {
      this.queue.push(word.text);
      word.text = this.queue.shift();
      this.paint(word);
    }
    const halfWidth = word.width / 2;
    const halfHeight = word.height / 2;
    // Diagonal words may leave by either edge, so they enter by one of the two opposite edges.
    const bySide = word.vx !== 0 && (word.vy === 0 || Math.random() < 0.5);
    if (bySide) {
      word.x = word.vx > 0 ? -halfWidth : this.width + halfWidth;
      word.y = random(this.height * 0.1, this.height * 0.9);
    } else {
      word.y = word.vy > 0 ? -halfHeight : this.height + halfHeight;
      word.x = random(this.width * 0.1, this.width * 0.9);
    }
  }

  isOutside(word) {
    const x = word.width / 2 + 2;
    const y = word.height / 2 + 2;
    return word.x < -x || word.x > this.width + x || word.y < -y || word.y > this.height + y;
  }

  // True while a fade, a rise or the file animation still has to finish.
  isChanging() {
    return Boolean(this.sheet) || this.words.some((word) => word.leaving || word.rise || word.opacity < 1);
  }

  wake() {
    cancelAnimationFrame(this.frame);
    this.last = 0;
    if (document.hidden) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  tick(now) {
    const step = this.last ? Math.min((now - this.last) / 1000, 0.05) : 0;
    this.last = now;
    this.update(step);
    this.draw();
    if (!document.hidden && ((this.moving && !this.instant) || (this.isChanging() && !this.instant))) {
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  update(step) {
    this.time += step;
    for (const word of this.words) {
      if (word.leaving) word.opacity -= step / FADE;
      else word.opacity = Math.min(1, word.opacity + step / FADE);
      if (word.rise) {
        if (this.time > word.rise.delay + RISE) word.rise = null;
        continue;
      }
      if (this.moving && !this.instant) {
        word.x += word.vx * step;
        word.y += word.vy * step;
        if (!word.leaving && this.isOutside(word)) this.recycle(word);
      }
    }
    this.words = this.words.filter((word) => word.opacity > 0 || !word.leaving);
    if (this.sheet) {
      this.sheet.opacity += (this.sheet.leaving ? -step / 1.3 : step / 0.3);
      this.sheet.opacity = Math.min(1, this.sheet.opacity);
      if (this.sheet.leaving && (this.sheet.opacity <= 0 || this.instant)) this.sheet = null;
    }
  }

  draw() {
    const pen = this.context;
    pen.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    pen.clearRect(0, 0, this.width, this.height);
    if (this.sheet) this.drawSheet(pen);
    for (const word of this.words) {
      let { x, y, alpha } = word;
      let scale = 1;
      if (word.rise) {
        const t = Math.min(1, Math.max(0, (this.time - word.rise.delay) / RISE));
        if (t <= 0) continue;
        const e = easeOut(t);
        const { x: startX, y: startY, bendX, bendY } = word.rise;
        x = (1 - e) ** 2 * startX + 2 * (1 - e) * e * bendX + e * e * x;
        y = (1 - e) ** 2 * startY + 2 * (1 - e) * e * bendY + e * e * y;
        scale = 0.26 + 0.74 * e;
        alpha += (0.85 - alpha) * (1 - t) ** 1.4 * Math.min(1, t * 8);
      }
      pen.globalAlpha = Math.max(0, alpha * word.opacity);
      const width = word.width * scale;
      const height = word.height * scale;
      pen.drawImage(word.sprite, x - width / 2, y - height / 2, width, height);
    }
    pen.globalAlpha = 1;
  }

  // A white page with text lines. A marigold marker runs down the lines while the file is read.
  drawSheet(pen) {
    const { x, y, opacity } = this.sheet;
    const { width, height } = SHEET;
    const eased = easeOut(Math.max(0, opacity));
    pen.save();
    pen.globalAlpha = eased;
    pen.translate(x, y + (this.sheet.leaving ? 0 : (1 - eased) * 40));
    pen.rotate(-0.035);
    pen.shadowColor = "rgb(20 33 61 / 0.22)";
    pen.shadowBlur = 40;
    pen.shadowOffsetY = 16;
    pen.fillStyle = "#ffffff";
    pen.beginPath();
    pen.roundRect(-width / 2, -height / 2, width, height, 10);
    pen.fill();
    pen.shadowColor = "transparent";
    const reading = Math.floor((performance.now() / 260) % 9);
    for (let line = 0; line < 9; line += 1) {
      const top = -height / 2 + 26 + line * 17;
      const length = (width - 44) * [0.6, 1, 0.92, 1, 0.7, 1, 0.95, 1, 0.5][line];
      if (line === reading && !this.sheet.leaving) {
        pen.fillStyle = "#ffd166";
        pen.fillRect(-width / 2 + 18, top - 5, length + 8, 15);
      }
      pen.fillStyle = line === 0 ? NAVY : "#c3cbd9";
      pen.fillRect(-width / 2 + 22, top, length, line === 0 ? 6 : 5);
    }
    pen.restore();
  }
}
