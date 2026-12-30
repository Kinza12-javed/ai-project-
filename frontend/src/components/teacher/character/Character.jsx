// The teacher as one component. Pages only use these actions and never depend on how she is drawn:
// peek, enter, think, speak, pointAt, react, idle, pause, resume, stop and leave.
// She is a 3D model. When the browser cannot show 3D, or the model file is missing, a flat drawing takes her place.
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { useReducedMotion } from "../../../hooks.js";
import { Voice } from "../../../voice.js";
import { Engine } from "./engine.js";

export default function Character({ ref, className = "" }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const engine = useRef(null);
  const voice = useRef(null);
  const waiting = useRef([]); // actions that were asked for before she was loaded
  const [Flat, setFlat] = useState(null); // the flat figure, only loaded when it is needed
  const still = useReducedMotion();
  const calm = useRef(still);
  calm.current = still;

  // Gives the engine a drawing, and then does everything that was asked for in the meantime.
  function start(drawing) {
    const body = new Engine(drawing);
    body.still = calm.current;
    const { clientWidth, clientHeight } = box.current;
    if (clientWidth && clientHeight) body.setSize(clientWidth, clientHeight);
    engine.current = body;
    box.current.engine = body; // lets the browser tests read the pose
    waiting.current.splice(0).forEach((action) => action(body));
  }

  useEffect(() => {
    let gone = false;
    let drawing = null;
    const speaker = new Voice();
    voice.current = speaker;
    import("./model.js")
      .then(({ Model }) => Model.load(canvas.current))
      .then((model) => {
        if (gone) { model.dispose(); return; }
        drawing = model;
        start(model);
      })
      .catch(() => import("./Figure.jsx").then((file) => !gone && setFlat(() => file.default)));
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) engine.current?.setSize(width, height);
    });
    observer.observe(box.current);
    return () => {
      gone = true;
      observer.disconnect();
      speaker.stop();
      engine.current?.destroy();
      drawing?.dispose();
    };
  }, []);

  useEffect(() => { if (engine.current) engine.current.still = still; }, [still]);

  useImperativeHandle(ref, () => {
    // Runs an action now, or as soon as she is loaded.
    const act = (action) => new Promise((resolve) => {
      const run = (body) => resolve(action(body));
      if (engine.current) run(engine.current);
      else waiting.current.push(run);
    });
    return {
      peek: () => act((body) => body.peek()),
      // `place` goes from 0 (left edge of the stage) to 1 (right edge).
      enter: (place = 0.24) => act((body) => body.walkTo(place)),
      think: () => act((body) => body.think()),
      pointAt: (target, seconds) => act((body) => body.pointAt(target, seconds)),
      react: (kind) => act((body) => body.react(kind)),
      gesture: (name) => act((body) => body.playGesture(name)),
      idle: () => { voice.current.stop(); return act((body) => body.idle()); },
      leave: () => { voice.current.stop(); return act((body) => body.leave()); },
      prepare: (text) => voice.current.prepare(text),
      // Speaks a text. The promise ends with true when she finished, or false when she was stopped.
      speak: (text, { onWord, onSound } = {}) => new Promise((resolve) => {
        voice.current.done?.(false);
        voice.current.done = resolve;
        act((body) => body.startSpeaking());
        voice.current.speak(text, {
          onSound,
          onWord: (item) => { engine.current?.sayWord(item.word, item.time, item.mouth); onWord?.(item); },
          onEnd: () => { voice.current.done = null; engine.current?.idle(); resolve(true); },
        });
      }),
      pause: () => { voice.current.pause(); return act((body) => body.idle()); },
      resume: () => { voice.current.resume(); return act((body) => body.startSpeaking()); },
      stop: () => { voice.current.stop(); voice.current.done?.(false); voice.current.done = null; return act((body) => body.idle()); },
    };
  }, []);

  return (
    <div ref={box} role="img" aria-label="Your AI teacher" className={`h-full w-full ${className}`}>
      {Flat ? <FlatFigure Flat={Flat} onReady={start} /> : <canvas ref={canvas} className="block h-full w-full" />}
    </div>
  );
}

function FlatFigure({ Flat, onReady }) {
  const svg = useRef(null);
  useEffect(() => { import("./draw.js").then(({ Drawing }) => svg.current && onReady(new Drawing(svg.current))); }, []);
  return <svg ref={svg} aria-hidden="true" className="block h-full w-full" preserveAspectRatio="xMinYMax meet"><Flat /></svg>;
}
