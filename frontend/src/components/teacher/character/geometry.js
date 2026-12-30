// Small geometry helpers for the character: joints, soft ribbons for limbs and hair, and springs.
const RAD = Math.PI / 180;
export const sin = (degrees) => Math.sin(degrees * RAD);
export const cos = (degrees) => Math.cos(degrees * RAD);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
export const f = (value) => value.toFixed(1);

// The point `length` away from `from`. 0 degrees points down, positive degrees turn to `side`.
export const along = (from, degrees, length, side = 1) => ({
  x: from.x + side * sin(degrees) * length,
  y: from.y + cos(degrees) * length,
});

// Turns a point around the origin, as SVG rotate() does.
export const turn = (point, degrees) => ({
  x: point.x * cos(degrees) - point.y * sin(degrees),
  y: point.x * sin(degrees) + point.y * cos(degrees),
});

// Points along two bones, with a soft bend at the joint instead of a sharp corner.
export function bentLine(start, joint, end, steps = 5, soft = 0.3) {
  const before = { x: lerp(joint.x, start.x, soft), y: lerp(joint.y, start.y, soft) };
  const after = { x: lerp(joint.x, end.x, soft), y: lerp(joint.y, end.y, soft) };
  const points = [];
  for (let i = 0; i < steps; i += 1) points.push({ x: lerp(start.x, before.x, i / steps), y: lerp(start.y, before.y, i / steps) });
  for (let i = 0; i <= steps * 2; i += 1) {
    const t = i / (steps * 2);
    points.push({
      x: (1 - t) ** 2 * before.x + 2 * t * (1 - t) * joint.x + t * t * after.x,
      y: (1 - t) ** 2 * before.y + 2 * t * (1 - t) * joint.y + t * t * after.y,
    });
  }
  for (let i = 1; i <= steps; i += 1) points.push({ x: lerp(after.x, end.x, i / steps), y: lerp(after.y, end.y, i / steps) });
  return points;
}

// A smooth curve through a few points (Catmull-Rom), used for hair.
export function curve(points, steps = 6) {
  const result = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps;
      const mix = (key) => 0.5 * (2 * b[key] + (c[key] - a[key]) * t + (2 * a[key] - 5 * b[key] + 4 * c[key] - d[key]) * t * t
        + (3 * b[key] - a[key] - 3 * c[key] + d[key]) * t ** 3);
      result.push({ x: mix("x"), y: mix("y") });
    }
  }
  result.push(points.at(-1));
  return result;
}

// Outline of a soft ribbon around a line. `width(t)` gives half of the thickness from start (0) to end (1).
// The ends are round, or cut straight for sleeves and trousers.
export function ribbon(line, width, { cutStart = false, cutEnd = false } = {}) {
  const left = [];
  const right = [];
  const last = line.length - 1;
  line.forEach((point, i) => {
    const next = line[Math.min(last, i + 1)];
    const previous = line[Math.max(0, i - 1)];
    const length = Math.hypot(next.x - previous.x, next.y - previous.y) || 1;
    const half = width(i / last);
    const nx = (-(next.y - previous.y) / length) * half;
    const ny = ((next.x - previous.x) / length) * half;
    left.push(`${f(point.x + nx)} ${f(point.y + ny)}`);
    right.unshift(`${f(point.x - nx)} ${f(point.y - ny)}`);
  });
  const start = f(width(0));
  const end = f(width(1));
  const cap = (cut, radius) => (cut ? "L" : `A${radius} ${radius} 0 0 0 `);
  return `M${left.join("L")}${cap(cutEnd, end)}${right.join("L")}${cap(cutStart, start)}${left[0]}Z`;
}

// A full circle, used to close the outside of a sharply bent elbow.
export const disc = ({ x, y }, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;

// Knee position for a leg of two bones between hip and foot. `bend` chooses the side.
export function knee(hip, foot, upper, lower, bend) {
  const dx = foot.x - hip.x;
  const dy = foot.y - hip.y;
  const distance = clamp(Math.hypot(dx, dy), 1, upper + lower - 0.5);
  const reach = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, upper ** 2 - reach ** 2)) * bend;
  return { x: hip.x + (dx / distance) * reach + (dy / distance) * height, y: hip.y + (dy / distance) * reach - (dx / distance) * height };
}

// A set of numbers that move to their targets like soft springs, so every movement blends.
export class Springs {
  constructor(values, settings) {
    this.settings = settings; // (name) => [speed, damping]
    this.now = { ...values };
    this.speed = Object.fromEntries(Object.keys(values).map((name) => [name, 0]));
  }

  step(targets, time) {
    const parts = Math.max(1, Math.ceil(time / 0.012));
    const dt = time / parts;
    for (const name in targets) {
      const [w, damping] = this.settings(name);
      for (let i = 0; i < parts; i += 1) {
        this.speed[name] += (w * w * (targets[name] - this.now[name]) - 2 * damping * w * this.speed[name]) * dt;
        this.now[name] += this.speed[name] * dt;
      }
    }
  }
}
