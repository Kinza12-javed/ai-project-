// Test page for the teacher character alone: every action, gesture and mouth shape on a button.
import { useEffect, useRef, useState } from "react";
import Character from "../components/teacher/character/Character.jsx";
import { GESTURES, MOUTHS } from "../components/teacher/character/poses.js";
import { Button } from "../components/ui.jsx";

const SPEECH = "Hello! I am your AI teacher. Plants make their own food with photosynthesis. First, the leaves catch sunlight. Then they mix water with carbon dioxide. The result is sugar and fresh oxygen. Isn't that beautiful?";

export default function TeacherPreview() {
  const teacher = useRef(null);
  const board = useRef(null);
  const stage = useRef(null);
  const [caption, setCaption] = useState("");
  const [sound, setSound] = useState(null);

  useEffect(() => { teacher.current.peek(); }, []);

  function boardSpot() {
    const box = board.current.getBoundingClientRect();
    const frame = stage.current.getBoundingClientRect();
    return { x: box.left - frame.left, y: box.top - frame.top + box.height * 0.3 };
  }

  async function speak() {
    let said = "";
    await teacher.current.speak(SPEECH, {
      onSound: setSound,
      onWord: ({ word, index }) => {
        said = /[.!?]$/.test(said) ? word : `${said} ${word}`.trim();
        setCaption(said);
        if (index === 13) teacher.current.pointAt(boardSpot());
      },
    });
    setCaption("");
    teacher.current.react("happy");
  }

  async function show() {
    await teacher.current.enter();
    teacher.current.react("wave");
    await speak();
  }

  const actions = {
    "Whole show": show, Peek: () => teacher.current.peek(), "Walk in": () => teacher.current.enter(), Think: () => teacher.current.think(), Speak: speak,
    "Point at board": () => teacher.current.pointAt(boardSpot()), Nod: () => teacher.current.react("yes"), "Shake head": () => teacher.current.react("no"),
    Happy: () => teacher.current.react("happy"), Surprised: () => teacher.current.react("surprised"), Idle: () => teacher.current.idle(), Leave: () => teacher.current.leave(),
  };
  const showMouth = (name) => { stage.current.querySelector('[role="img"]').engine.showMouth = name; };

  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <div ref={stage} className="relative min-h-0 flex-1 overflow-hidden">
        <Character ref={teacher} className="absolute inset-0" />
        <div ref={board} className="absolute top-[12%] right-[6%] grid h-[52%] w-[46%] place-items-center rounded-card bg-card text-ink-soft shadow-soft">The board comes here in phase 4</div>
        {caption && <p className="absolute inset-x-4 bottom-3 mx-auto w-fit max-w-2xl rounded-xl bg-ink px-4 py-2 text-center text-white">{caption}</p>}
      </div>
      <div className="max-h-[30dvh] space-y-1 overflow-y-auto bg-card p-3">
        <Row label="Actions" names={Object.keys(actions)} onPick={(name) => actions[name]()} strong />
        <Row label="Gestures" names={Object.keys(GESTURES)} onPick={(name) => teacher.current.gesture(name)} />
        <Row label="Mouth" names={[...Object.keys(MOUTHS), "off"]} onPick={(name) => showMouth(name === "off" ? null : name)} />
        {sound !== null && <p className="text-sm">{sound ? "Voice: on" : "Voice: this browser gives no sound, so the timing is estimated"}</p>}
      </div>
    </main>
  );
}

function Row({ label, names, onPick, strong }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="w-20 text-sm font-semibold">{label}</span>
      {names.map((name) => <Button key={name} variant={strong ? "primary" : "soft"} className="py-1.5" onClick={() => onPick(name)}>{name}</Button>)}
    </div>
  );
}
