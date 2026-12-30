// The 3D teacher. It moves the bones and the face of the model to match one pose from engine.js.
// It has the same methods as the flat drawing in draw.js: setSize, render and dispose.
import {
  AmbientLight, CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry,
  MeshStandardMaterial, Quaternion, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clamp, lerp } from "./geometry.js";
import { VISEMES } from "./poses.js";

const UNITS = 462; // drawing units for one metre: she is as tall as the flat version
const STAGE = 900 / UNITS; // height of the stage in metres
const BELOW = 28 / UNITS; // space under the floor line
const VIEW = 17; // degrees. A long lens keeps her natural at the side of the stage
const DISTANCE = STAGE / 2 / Math.tan((VIEW * Math.PI) / 360);
const RAD = Math.PI / 180;
const FINGERS = ["Thumb", "Index", "Middle", "Ring", "Pinky"];
// "l" is the arm on the left of the screen, which is her own right arm.
const SIDES = [["l", -1, "Right"], ["r", 1, "Left"]];

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const vec = (x, y, z) => new Vector3(x, y, z);
const about = (axis, degrees) => new Quaternion().setFromAxisAngle(axis, degrees * RAD);
const smooth = (value, low, high) => { const t = clamp((value - low) / (high - low), 0, 1); return t * t * (3 - 2 * t); };

// The turn that moves the direction `from` to `to`, and the side direction `fromSide` as near as possible to `toSide`.
function aim(from, fromSide, to, toSide) {
  const first = new Quaternion().setFromUnitVectors(from, to);
  const side = fromSide.clone().applyQuaternion(first).projectOnPlane(to).normalize();
  const wanted = toSide.clone().projectOnPlane(to);
  if (wanted.lengthSq() < 1e-4) return first;
  wanted.normalize();
  const angle = Math.atan2(side.clone().cross(wanted).dot(to), side.dot(wanted));
  return new Quaternion().setFromAxisAngle(to, angle).multiply(first);
}

function shadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const paint = canvas.getContext("2d");
  const glow = paint.createRadialGradient(64, 64, 4, 64, 64, 62);
  glow.addColorStop(0, "rgba(20,33,61,.42)");
  glow.addColorStop(0.5, "rgba(20,33,61,.18)");
  glow.addColorStop(1, "rgba(20,33,61,0)");
  paint.fillStyle = glow;
  paint.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

export class Model {
  // Rejects when the browser has no WebGL or the model file is missing, so the flat version can be used.
  static async load(canvas, url = "/avatar/teacher.glb") {
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    try {
      const file = await new GLTFLoader().loadAsync(url);
      return new Model(renderer, file.scene);
    } catch (problem) {
      renderer.dispose();
      throw problem;
    }
  }

  constructor(renderer, figure) {
    this.renderer = renderer;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setClearColor(0, 0);
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(VIEW, 1, 1, 20);
    const key = new DirectionalLight(0xfff1e2, 2.5);
    key.position.set(-2.4, 3.4, 4);
    const rim = new DirectionalLight(0xbfd4ff, 1.5);
    rim.position.set(3, 2.6, -2.5);
    this.scene.add(new AmbientLight(0xffffff, 0.75), new HemisphereLight(0xffffff, 0xd9c8bd, 1.35), key, rim);

    this.shadow = new Mesh(new PlaneGeometry(0.95, 0.42), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.002;
    this.figure = figure;
    this.scene.add(this.shadow, figure);
    this.readBones();
    this.readFace();
    this.gait = { cycle: 440, speed: 380, peek: 118 };
    // For the pointing arm: where her shoulder is, in drawing units.
    const shoulder = this.rest.LeftArm.at;
    this.body = { hip: this.rest.Hips.at.y * UNITS, shoulder: { x: shoulder.x * UNITS, y: (this.rest.Hips.at.y - shoulder.y) * UNITS } };
    renderer.compile(this.scene, this.camera); // prepares the graphics card now, so her first step does not stop
  }

  readBones() {
    this.figure.updateMatrixWorld(true);
    this.bones = {};
    this.rest = {};
    this.figure.traverse((node) => {
      if (node.isMesh || node.isSkinnedMesh) {
        node.frustumCulled = false; // she is always in view, and her size changes with the pose
        return;
      }
      if (!node.name || this.bones[node.name]) return;
      this.bones[node.name] = node;
      this.rest[node.name] = { at: node.getWorldPosition(vec()), turn: node.getWorldQuaternion(new Quaternion()), local: node.quaternion.clone() };
    });
    const { rest } = this;
    const way = (from, to) => rest[to].at.clone().sub(rest[from].at).normalize();
    this.ways = {};
    for (const [, sign, name] of SIDES) {
      this.ways[name] = {
        upper: way(`${name}Arm`, `${name}ForeArm`), fore: way(`${name}ForeArm`, `${name}Hand`), hand: way(`${name}Hand`, `${name}HandMiddle1`),
        thigh: way(`${name}UpLeg`, `${name}Leg`), shin: way(`${name}Leg`, `${name}Foot`),
        thighLength: rest[`${name}UpLeg`].at.distanceTo(rest[`${name}Leg`].at), shinLength: rest[`${name}Leg`].at.distanceTo(rest[`${name}Foot`].at),
        palm: vec(0, -1, 0), out: vec(sign, 0, 0),
      };
    }
    this.eyes = [this.bones.LeftEye, this.bones.RightEye];
  }

  readFace() {
    this.faces = [];
    this.figure.traverse((node) => {
      if (node.morphTargetDictionary) this.faces.push(node);
      if (node.material) node.material.metalness = 0;
      if (node.name === "Wolf3D_Hair") this.dressHair(node);
    });
    // As in animated films, her head is a little larger than life.
    this.bones.Head.scale.setScalar(1.12);
    this.addEarrings();
  }

  // Chestnut hair. Its ends follow the movement of the head a little later than the top.
  dressHair(mesh) {
    const { material, geometry } = mesh;
    material.map = null;
    material.color.set(0x70391f);
    material.roughness = 0.5;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    this.sway = { value: 0 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.sway = this.sway;
      shader.vertexShader = `uniform float sway;\n${shader.vertexShader}`.replace("#include <skinning_vertex>", `#include <skinning_vertex>
        float loose = smoothstep(${(max.y * 0.6 + min.y * 0.4).toFixed(3)}, ${min.y.toFixed(3)}, position.y);
        transformed.x += sway * loose;`);
    };
  }

  addEarrings() {
    const gold = new MeshStandardMaterial({ color: 0xffc64d, roughness: 0.3, metalness: 0.2, emissive: 0x6b4300 });
    const eye = this.rest.LeftEye.at;
    this.earrings = [-1, 1].map((sign) => {
      const drop = new Mesh(new SphereGeometry(0.0085, 14, 10), gold);
      drop.geometry.scale(1, 1.7, 1).translate(0, -0.016, 0);
      drop.position.copy(this.bones.Head.worldToLocal(vec(sign * 0.0815, eye.y - 0.047, eye.z - 0.082)));
      this.bones.Head.add(drop);
      return drop;
    });
  }

  setSize(width, height, units) {
    this.units = units;
    this.renderer.setPixelRatio(clamp(window.devicePixelRatio || 1, 1.5, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.position.set(0, STAGE / 2 - BELOW, DISTANCE);
    this.camera.updateProjectionMatrix();
  }

  // Turns a bone to an absolute direction: `delta` is the turn away from its rest position.
  place(name, delta) {
    const bone = this.bones[name];
    const world = delta.clone().multiply(this.rest[name].turn);
    bone.quaternion.copy(this.turnOf(bone.parent).invert().multiply(world));
    bone.userData.world = world;
    bone.userData.delta = delta.clone();
  }

  turnOf(node) {
    return (node.userData.world ?? node.getWorldQuaternion(new Quaternion())).clone();
  }

  render(p, { x, feet, hair, breath, facing, phase = 0 }) {
    const away = Math.abs(facing);
    const metres = (x - this.units / 2) / UNITS;
    // A figure at the side of the picture is seen from an angle. This turns her back to the user.
    const toUser = Math.atan2(-metres, DISTANCE) / RAD;
    const turn = facing * 66 + p.bodyYaw * (1 - away) + toUser * (1 - away);
    const lean = p.lean * (1 - away * 0.6);
    const hip = this.rest.Hips.at;

    this.figure.position.set(metres, 0, 0);
    this.shadow.position.x = metres + (p.hipX / UNITS) * 0.6;
    const hipAt = vec(p.hipX / UNITS, hip.y - p.hipY * (1 - away) / UNITS - 0.006 - away * 0.014 * (1.2 + Math.cos(phase * Math.PI * 4)), 0);
    this.bones.Hips.position.copy(this.bones.Hips.parent.worldToLocal(vec(metres, 0, 0).add(hipAt)));

    const base = about(Y, turn);
    const forward = Z.clone().applyQuaternion(base);
    const pelvis = about(Z, -lean * 0.35 - p.hipX * 0.12).multiply(base).multiply(about(Y, Math.sin(phase * Math.PI * 2) * 7 * away));
    this.place("Hips", pelvis);
    // The chest: leaning, breathing and a small counter turn while walking.
    const stoop = away * 5 + breath * -1.2;
    const chest = (share) => about(Z, -lean * (0.35 + share * 0.65)).multiply(base).multiply(about(Y, -Math.sin(phase * Math.PI * 2) * 7 * away * share)).multiply(about(X, stoop * share));
    this.place("Spine", chest(0.33));
    this.place("Spine1", chest(0.66));
    const top = chest(1);
    this.place("Spine2", top);

    this.legs(feet, hipAt, pelvis, forward, away);
    for (const side of SIDES) this.arm(p, side, top, breath, away, phase);
    this.head(p, turn, toUser, lean, away);
    this.face(p);
    this.sway.value = ((hair?.far ?? 0) / UNITS) * 1.1;
    for (const drop of this.earrings) drop.rotation.z = -((hair?.earring ?? 0) * RAD);
    this.renderer.render(this.scene, this.camera);
  }

  legs(feet, hipAt, pelvis, forward, away) {
    const hip = this.rest.Hips.at;
    for (const [side, sign, name] of SIDES) {
      const way = this.ways[name];
      const foot = feet[side];
      const start = this.rest[`${name}UpLeg`].at.clone().sub(hip).applyQuaternion(pelvis).add(hipAt);
      // Feet stay on the lines under the hips. A foot that rolls over the toes lifts the ankle.
      const roll = foot.angle * Math.sign(forward.x || 1);
      const sideways = vec(sign * 0.075, 0, 0).applyQuaternion(about(Y, Math.atan2(forward.x, forward.z) / RAD)).multiplyScalar(away);
      const ankle = vec(foot.x / UNITS + sideways.x, this.rest[`${name}Foot`].at.y - foot.y / UNITS + Math.max(0, Math.sin(roll * RAD)) * 0.09, sideways.z);
      const line = ankle.clone().sub(start);
      const distance = Math.min(line.length(), way.thighLength + way.shinLength - 0.002);
      line.normalize();
      const reach = (way.thighLength ** 2 - way.shinLength ** 2 + distance ** 2) / (2 * distance);
      const height = Math.sqrt(Math.max(0, way.thighLength ** 2 - reach ** 2));
      const kneeWay = forward.clone().applyQuaternion(about(Y, sign * 6 * (1 - away))).projectOnPlane(line).normalize();
      const knee = start.clone().addScaledVector(line, reach).addScaledVector(kneeWay, height);
      const thigh = knee.clone().sub(start).normalize();
      const shin = start.clone().addScaledVector(line, distance).sub(knee).normalize();
      this.place(`${name}UpLeg`, aim(way.thigh, Z, thigh, kneeWay));
      this.place(`${name}Leg`, aim(way.shin, Z, shin, kneeWay));
      const heading = about(Y, Math.atan2(forward.x, forward.z) / RAD + sign * 9 * (1 - away));
      this.place(`${name}Foot`, heading.multiply(about(X, roll)));
      this.bones[`${name}ToeBase`].quaternion.copy(this.rest[`${name}ToeBase`].local).multiply(about(X, -Math.max(0, roll) * 0.8));
    }
  }

  arm(p, [side, sign, name], chest, breath, away, phase) {
    const way = this.ways[name];
    const a = p[`${side}A`];
    const b = p[`${side}B`];
    const long = clamp(p[`${side}Long`], 0.3, 1);
    // The pose is flat, so the depth is added here: raised and crossing arms come forward.
    const lifted = smooth(Math.abs(b), 18, 70);
    const crossing = smooth(-b, 20, 80);
    const aside = smooth(a, 55, 80); // a stretched arm that points stays in the plane of the board
    const upperFront = lifted * (0.2 + crossing * 0.14) * (1 - aside);
    const upper = vec(sign * Math.sin(a * RAD), -Math.cos(a * RAD), upperFront + 0.05).normalize();
    const front = Math.max(Math.sqrt(1 - long * long), lifted * (0.34 + crossing * 0.34)) * (1 - aside * 0.8) + 0.1;
    const fore = vec(sign * Math.sin(b * RAD), -Math.cos(b * RAD), front).normalize();
    if (away > 0.01) { // walking: arms swing forward and back, each with the opposite leg
      const swing = -Math.cos(phase * Math.PI * 2) * (side === "l" ? 1 : -1);
      const out = sign * 0.13;
      upper.lerp(vec(out, -Math.cos(swing * 24 * RAD), -Math.sin(swing * 24 * RAD)).normalize(), away).normalize();
      fore.lerp(vec(out * 0.6, -Math.cos((swing * 24 - 20) * RAD), -Math.sin((swing * 24 - 20) * RAD)).normalize(), away).normalize();
    }
    const c = p[`${side}C`];
    const hand = vec(sign * Math.sin((b + c) * RAD), -Math.cos((b + c) * RAD), front * 0.8).normalize().lerp(fore, away).normalize();

    // Which way the palm looks: to the body when the arm hangs, to the user or away from the user when it is raised.
    const palmSide = p[`${side}Palm`];
    const raised = lifted * (1 - away);
    const hanging = vec(-sign, 0, -0.15);
    const shown = palmSide > 0 ? vec(-sign * 0.25, -0.35, -1) : vec(0, 0.75, 0.8);
    if (aside > 0) shown.lerp(vec(0, -0.8, 0.6), aside);
    const palm = hanging.lerp(shown, raised * Math.min(1, Math.abs(palmSide) + 0.2)).normalize();

    for (const direction of [upper, fore, hand, palm]) direction.applyQuaternion(chest);
    this.place(`${name}Shoulder`, chest.clone().multiply(about(Z, sign * (breath * 1.3 + p.shrug * 12 + smooth(a, 40, 90) * 12))));
    const upperTurn = new Quaternion().setFromUnitVectors(way.upper.clone().applyQuaternion(chest), upper).multiply(chest);
    this.place(`${name}Arm`, upperTurn);
    // The forearm takes a part of the turn of the hand, as real arms do.
    const natural = way.palm.clone().applyQuaternion(upperTurn).applyQuaternion(new Quaternion().setFromUnitVectors(upper, fore));
    this.place(`${name}ForeArm`, aim(way.fore, way.palm, fore, natural.lerp(palm, 0.62).normalize()));
    this.place(`${name}Hand`, aim(way.hand, way.palm, hand, palm));
    this.fingers(p, side, name, way);
  }

  fingers(p, side, name, way) {
    const handTurn = this.bones[`${name}Hand`].userData.delta;
    const curlAxis = way.hand.clone().cross(way.palm).normalize();
    FINGERS.forEach((finger, i) => {
      const straight = clamp(p[`${side}F${i}`], 0.1, 1.1);
      const spread = p[`${side}Spread`];
      let turn = handTurn.clone();
      for (let part = 1; part <= 3; part += 1) {
        let bend;
        if (i === 0) {
          // The thumb folds across the palm.
          const across = Z.clone().cross(way.palm).normalize();
          bend = new Quaternion().setFromAxisAngle(across, (1 - straight) * [0.32, 0.5, 0.6][part - 1])
            .premultiply(new Quaternion().setFromAxisAngle(way.hand, part === 1 ? (1 - straight) * -0.4 * way.out.x : 0));
        } else {
          bend = new Quaternion().setFromAxisAngle(curlAxis, (1 - straight) * [1.35, 1.55, 1.1][part - 1]);
          if (part === 1) bend.premultiply(new Quaternion().setFromAxisAngle(way.palm, (i - 2.4) * (spread - 0.25) * 0.17 * way.out.x));
        }
        turn = turn.multiply(bend);
        this.place(`${name}Hand${finger}${part}`, turn);
      }
    });
  }

  head(p, turn, toUser, lean, away) {
    // While walking she still looks a little to the user.
    const yaw = lerp(toUser + p.bodyYaw * 0.25 + p.headYaw, turn * 0.55, away);
    const roll = -p.headRoll - lean * 0.25;
    const pose = (share) => about(Z, lerp(-lean, roll, share)).multiply(about(Y, lerp(turn, yaw, share))).multiply(about(X, lerp(0, p.headPitch + 1, share)));
    this.place("Neck", pose(0.45));
    this.place("Head", pose(1));
    const eyeTurn = about(Y, p.lookX * 24).multiply(about(X, p.lookY * 17));
    const headTurn = this.bones.Head.userData.delta;
    this.place("LeftEye", headTurn.clone().multiply(eyeTurn));
    this.place("RightEye", headTurn.clone().multiply(eyeTurn));
  }

  face(p) {
    const smile = p.smile * (1 - p.mRound * 0.6);
    const values = {
      eyeBlinkLeft: clamp(1 - p.lid, 0, 1), eyeBlinkRight: clamp(1 - p.lid, 0, 1),
      eyeWideLeft: clamp(p.lid - 1, 0, 1) * 4 + 0.22 + p.browUp * 0.3, eyeWideRight: clamp(p.lid - 1, 0, 1) * 4 + 0.22 + p.browUp * 0.3,
      eyeSquintLeft: p.squint * 0.8, eyeSquintRight: p.squint * 0.8, cheekSquintLeft: p.squint * 0.6 + smile * 0.15, cheekSquintRight: p.squint * 0.6 + smile * 0.15,
      browInnerUp: clamp(p.browUp * 0.75 + p.browTilt * 0.5, 0, 1), browOuterUpLeft: clamp(p.browUp * 0.8, 0, 1), browOuterUpRight: clamp(p.browUp * 0.8, 0, 1),
      browDownLeft: clamp(-p.browTilt * 1.6, 0, 1), browDownRight: clamp(-p.browTilt * 1.6, 0, 1),
      mouthSmileLeft: smile * 0.74, mouthSmileRight: smile * 0.74, mouthDimpleLeft: smile * 0.25, mouthDimpleRight: smile * 0.25,
      jawOpen: p.mOpen * 0.2, eyeLookDownLeft: clamp(p.lookY, 0, 1) * 0.5, eyeLookDownRight: clamp(p.lookY, 0, 1) * 0.5,
    };
    let open = 0;
    for (const [shape, name] of Object.entries(VISEMES)) {
      values[`viseme_${name}`] = clamp(p[`v_${shape}`], 0, 1) * 0.9;
      open += p[`v_${shape}`];
    }
    // A smile without a word shows her teeth a little.
    values.mouthOpen = clamp(p.mOpen * p.mTeeth * (1 - open), 0, 1) * 0.5;
    for (const mesh of this.faces) {
      for (const [name, value] of Object.entries(values)) {
        const index = mesh.morphTargetDictionary[name];
        if (index !== undefined) mesh.morphTargetInfluences[index] = value;
      }
    }
  }

  // The point of a bone in pixels of the page. Used by the tests.
  spot(name) {
    const point = this.bones[name].getWorldPosition(vec()).project(this.camera);
    const box = this.renderer.domElement.getBoundingClientRect();
    return { x: box.left + ((point.x + 1) / 2) * box.width, y: box.top + ((1 - point.y) / 2) * box.height };
  }

  dispose() {
    this.scene.traverse((node) => {
      node.geometry?.dispose();
      if (node.material) {
        for (const value of Object.values(node.material)) if (value?.isTexture) value.dispose();
        node.material.dispose();
      }
    });
    this.renderer.dispose();
  }
}
