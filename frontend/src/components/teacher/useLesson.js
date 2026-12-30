// Runs a lesson: the question, the walk, the thinking, every part with its board, and the end.
import { useEffect, useRef, useState } from "react";
import { explain, sendTeachBack } from "../../api.js";
import { useReducedMotion } from "../../hooks.js";
import { boardLines, planBoard } from "./boardPlan.js";
import { feedbackSpeech } from "./Feedback.jsx";

const NEXT = ["What would you like to know next?", "Do you want to ask something else?", "Is there anything else I can explain?"];
const NOT_FOUND = "I am sorry, I could not find this in the document, and I do not want to guess. Please ask me something else about it.";
const rest = (milliseconds) => new Promise((resolve) => { setTimeout(resolve, milliseconds); });

// phase: waiting, thinking, speaking, paused, done
export function useLesson({ document, teacher, spotOf, place }) {
  const [phase, setPhase] = useState("waiting");
  const [lesson, setLesson] = useState(null); // the explanation of the backend
  const [view, setView] = useState(null); // what the board shows: { key, part } or { key, feedback }
  const [started, setStarted] = useState(0); // lines of the board that are visible
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const run = useRef(0); // increases with every new action, so an older lesson stops itself
  const onStage = useRef(false);
  const held = useRef(null); // while paused: { wait, go }
  const still = useReducedMotion();

  useEffect(() => {
    teacher.current.peek();
    return () => { run.current += 1; };
  }, []);

  function release() {
    held.current?.go();
    held.current = null;
  }

  // Speaks and keeps the caption: always the current sentence, word by word.
  async function say(text, onWord) {
    const id = run.current;
    while (held.current) await held.current.wait; // paused in the short rest between two ideas
    if (id !== run.current) return false;
    let sentence = "";
    return teacher.current.speak(text, {
      onWord: (item) => {
        sentence = /[.!?]["')]*$/.test(sentence) ? item.word : `${sentence} ${item.word}`.trim();
        setCaption(sentence);
        onWord?.(item);
      },
    });
  }

  async function arrive() {
    if (onStage.current) return;
    onStage.current = true;
    await teacher.current.enter(place());
  }

  function begin() {
    run.current += 1;
    release();
    teacher.current.stop();
    setError("");
    setCaption("");
    setPhase("thinking");
    return run.current;
  }

  // Waits for the walk and the answer. She starts to think as soon as she stands on her place.
  async function wait(id, request) {
    const walk = arrive();
    teacher.current.think();
    try {
      const [reply] = await Promise.all([request, walk]);
      return id === run.current ? reply : null;
    } catch (problem) {
      if (id !== run.current) return null;
      await walk;
      teacher.current.idle();
      setError(problem.message);
      setPhase(lesson ? "done" : "waiting");
      throw problem;
    }
  }

  async function teach(id, parts) {
    setPhase("speaking");
    for (const [index, part] of parts.entries()) {
      const plan = planBoard(part.board, part.speech);
      setStarted(0);
      setView({ key: `${id}-${index}`, part });
      if (parts[index + 1]) setTimeout(() => id === run.current && teacher.current.prepare(parts[index + 1].speech), 1200);
      await rest(index ? 260 : 650); // the board draws itself first
      if (id !== run.current) return false;
      let shown = 0;
      const total = boardLines(part.board).length;
      const finished = await say(part.speech, ({ index: word }) => {
        while (shown < total && plan[shown] <= word) {
          // She points at the first line of a board, and at every line when the part needs it.
          const line = shown;
          if (line === 0 || part.gesture === "point") setTimeout(() => { const spot = spotOf(line); if (spot && id === run.current) teacher.current.pointAt(spot, 1.9); }, 60);
          shown += 1;
          setStarted(shown);
        }
        if (word === Math.round(part.speech.split(/\s+/).length * 0.55) && part.gesture !== "point") teacher.current.gesture(part.gesture);
      });
      setStarted(total);
      if (!finished || id !== run.current) return false;
      await rest(still ? 300 : 650);
      if (id !== run.current) return false;
    }
    return true;
  }

  async function close(id, text = NEXT[id % NEXT.length]) {
    teacher.current.react("happy");
    await say(text);
    if (id !== run.current) return;
    setCaption("");
    setPhase("done");
  }

  // Returns false when the question could not be answered because of a problem, so the text can go back into the bar.
  async function ask(question, level) {
    const id = begin();
    setView(null);
    let reply;
    try {
      reply = await wait(id, explain(document.id, question, level, lesson?.id ?? null));
    } catch {
      return false;
    }
    if (!reply) return true;
    if (!reply.found) {
      setPhase("speaking");
      teacher.current.react("no");
      await say(NOT_FOUND);
      if (id === run.current) { setPhase("done"); setCaption(""); }
      return true;
    }
    setLesson(reply);
    if (await teach(id, reply.parts)) await close(id);
    return true;
  }

  async function replay() {
    const id = begin();
    if (await teach(id, lesson.parts)) await close(id);
  }

  async function checkMe(text) {
    const id = begin();
    let feedback;
    try {
      feedback = await wait(id, sendTeachBack(lesson.id, text));
    } catch {
      return false;
    }
    if (!feedback) return true;
    setView({ key: `${id}-feedback`, feedback });
    setPhase("speaking");
    teacher.current.react(feedback.incorrect.length ? "yes" : "happy");
    if (await say(feedbackSpeech(feedback)) && id === run.current) await close(id);
    return true;
  }

  function stop() {
    run.current += 1;
    release();
    teacher.current.stop();
    setCaption("");
    setStarted(99);
    setPhase("done");
  }

  return {
    phase, lesson, view, started, caption, error, ask, replay, checkMe, stop,
    pause: () => {
      if (!held.current) {
        let go;
        const wait = new Promise((resolve) => { go = resolve; });
        held.current = { wait, go };
      }
      teacher.current.pause();
      setPhase("paused");
    },
    resume: () => { release(); teacher.current.resume(); setPhase("speaking"); },
  };
}
