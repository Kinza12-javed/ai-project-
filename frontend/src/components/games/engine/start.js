// Starts Phaser with one of the three games inside a page element. This file is loaded only when a game opens.
import Phaser from "phaser";
import { ArcherScene } from "./ArcherScene.js";
import { CatchScene } from "./CatchScene.js";
import { DriveScene } from "./DriveScene.js";

const SCENES = { drive: DriveScene, catch: CatchScene, archer: ArcherScene };

export async function startGame(parent, name, bridge) {
  await document.fonts.load('700 24px "Figtree Variable"').catch(() => {}); // signs are painted with this font
  return new Promise((resolve) => {
    const scene = new SCENES[name]({ ...bridge, ready: () => resolve({ scene, stop: () => game.destroy(true) }) });
    const game = new Phaser.Game({
      type: Phaser.AUTO, parent, scene, banner: false, backgroundColor: "#14213d", audio: { noAudio: true },
      scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
      input: { windowEvents: false }, render: { antialias: true, powerPreference: "high-performance" },
    });
  });
}
