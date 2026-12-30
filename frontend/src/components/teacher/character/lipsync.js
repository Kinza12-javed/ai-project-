// Turns written English words into a row of mouth shapes. It follows spelling, which is close enough to read well.
const PAIRS = {
  th: "ll", sh: "sh", ch: "sh", ph: "ff", wh: "oo", qu: "oo", ck: "ss", ng: "ss", oo: "oo", ou: "oh", ow: "oh",
  ee: "ee", ea: "ee", ie: "ee", ai: "eh", ay: "eh", ey: "eh", oa: "oh", oi: "oh", oy: "oh", au: "oh", aw: "oh", ew: "oo", ue: "oo",
};
const LETTERS = {
  a: "ah", e: "eh", i: "ee", o: "oh", u: "oo", y: "ee", m: "closed", b: "closed", p: "closed", f: "ff", v: "ff", w: "oo",
  l: "ll", r: "sh", j: "sh", s: "ss", z: "ss", c: "ss", t: "ss", d: "ss", n: "ss", x: "ss", k: "eh", g: "eh", q: "oo",
};
const VOWELS = new Set(["ah", "eh", "ee", "oh", "oo"]);

export function mouthShapes(word) {
  const text = word.toLowerCase().replace(/[0-9]/g, "on").replace(/[^a-z]/g, "");
  const shapes = [];
  for (let i = 0; i < text.length; i += 1) {
    let shape = PAIRS[text.slice(i, i + 2)];
    if (shape) i += 1;
    else if (text[i] === "e" && i === text.length - 1 && shapes.length > 1) continue; // silent e
    else shape = LETTERS[text[i]];
    if (shape && shapes.at(-1)?.shape !== shape) shapes.push({ shape, weight: VOWELS.has(shape) ? 1.7 : 1 });
  }
  return shapes.length ? shapes : [{ shape: "eh", weight: 1 }];
}

// The mouth shape at `progress` (0 to 1) of a word.
export function shapeAt(shapes, progress) {
  const total = shapes.reduce((sum, item) => sum + item.weight, 0);
  let passed = 0;
  for (const item of shapes) {
    passed += item.weight / total;
    if (progress <= passed) return item.shape;
  }
  return "rest";
}
