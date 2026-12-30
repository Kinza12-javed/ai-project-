// One round of a game: loads the questions and Phaser, shows the question and the score, and handles right and wrong answers.
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { sendAnswer, startRound } from "../../api.js";
import { useReducedMotion } from "../../hooks.js";
import { useMotionChoice } from "../background/MotionChoice.jsx";
import { CloseIcon, PauseIcon, PlayIcon, ReplayIcon, SoundOffIcon, SpeakerIcon } from "../icons.jsx";
import SourceViewer from "../SourceViewer.jsx";
import { Button, IconButton } from "../ui.jsx";
import { GAMES } from "./catalog.js";
import { sounds } from "./engine/sounds.js";
import Results from "./Results.jsx";

const LETTERS = "ABCD";
const COLOURS = ["#2f6f8f", "#c1553b", "#5b7f3a", "#8a5a9e"];

export default function GameScreen({ game, document: doc, onExit }) {
  const info = GAMES[game];
  const calm = useReducedMotion();
  const { setHidden } = useMotionChoice();
  const [phase, setPhase] = useState("loading"); // loading, intro, playing, wrong, over, error
  const [round, setRound] = useState(null);
  const [answer, setAnswer] = useState(null); // the last wrong answer with its source
  const [summary, setSummary] = useState(null);
  const [problem, setProblem] = useState("");
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(() => localStorage.getItem("veridoc.sound") !== "off");
  const [slow, setSlow] = useState(() => localStorage.getItem("veridoc.slow") === "on");
  const [citation, setCitation] = useState(null);
  const stage = useRef(null);
  const top = useRef(null);
  const engine = useRef(null);
  const live = useRef({}); // the newest values for the game loop
  live.current = { round, phase };

  useEffect(() => { setHidden(true); return () => setHidden(false); }, []);
  useEffect(() => { sounds.on = sound; localStorage.setItem("veridoc.sound", sound ? "on" : "off"); }, [sound]);
  useEffect(() => { if (engine.current) engine.current.scene.slow = slow; localStorage.setItem("veridoc.slow", slow ? "on" : "off"); }, [slow, phase]);
  useEffect(() => { engine.current?.scene.hold(paused || Boolean(citation)); }, [paused, citation]);

  const load = useCallback(async () => {
    setPhase("loading");
    setProblem("");
    setSummary(null);
    setAnswer(null);
    try {
      const [next] = await Promise.all([startRound(doc.id, game), engine.current ? null : openEngine()]);
      if (!stage.current) return;
      setRound(next);
      setPhase("intro");
    } catch (failure) {
      setProblem(failure.message);
      setPhase("error");
    }
  }, [doc.id, game]);

  async function openEngine() {
    const { startGame } = await import("./engine/start.js");
    if (!stage.current) return;
    const made = await startGame(stage.current, game, {
      top: () => (top.current ? top.current.offsetTop + top.current.offsetHeight + 8 : 150), calm, onAnswer: (option) => decide(option),
    });
    if (!stage.current) { made.stop(); return; }
    engine.current = made;
    made.scene.slow = slow;
    stage.current.scene = made.scene; // lets the browser tests play
  }

  // A short delay, so that the double start of React in development asks for one round only.
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => { clearTimeout(timer); };
  }, [load]);
  useEffect(() => () => { engine.current?.stop(); engine.current = null; }, []);

  // Pause when the user looks at something else, and with the keys P and Escape.
  useEffect(() => {
    const leave = () => document.hidden && live.current.phase === "playing" && setPaused(true);
    const press = (event) => { if (["KeyP", "Escape"].includes(event.code) && live.current.phase === "playing") setPaused((now) => !now); };
    document.addEventListener("visibilitychange", leave);
    window.addEventListener("keydown", press);
    return () => { document.removeEventListener("visibilitychange", leave); window.removeEventListener("keydown", press); };
  }, []);

  function play(state) {
    setAnswer(null);
    setRound(state);
    setPhase("playing");
    document.activeElement?.blur?.(); // the arrow keys and Space now belong to the game
    // The question text must be on the page first, because the game begins below it.
    requestAnimationFrame(() => engine.current?.scene.ask(state.question, 1 + (state.number - 1) * 0.05 + Math.min(state.streak, 5) * 0.03));
  }

  async function decide(option) {
    const { round: now } = live.current;
    let reply;
    try {
      reply = await sendAnswer(now.id, now.question.id, option);
    } catch (failure) {
      setProblem(failure.message);
      setPhase("error");
      return;
    }
    if (!engine.current) return;
    setRound({ ...reply.round, question: now.question, number: now.number });
    await engine.current.scene.result(option, reply);
    if (!engine.current) return;
    if (reply.summary) setSummary(reply.summary);
    if (!reply.correct) {
      setAnswer({ ...reply, chosen: option === null ? null : now.question.options[option], right: now.question.options[reply.answer_index] });
      setPhase("wrong");
    } else next(reply.round, reply.summary);
  }

  function next(state, end) {
    if (state.status === "playing") return play(state);
    sounds.play(state.status);
    setRound(state);
    return setPhase("over");
  }

  const running = phase === "playing" || phase === "wrong";
  return (
    <main className="relative min-h-0 flex-1 overflow-hidden bg-ink text-ink">
      <h1 className="sr-only">{info.name}</h1>
      <div ref={stage} className="absolute inset-0 touch-none" />

      {running && round?.question && (
        <div ref={top} className="pointer-events-none absolute inset-x-2 top-2 mx-auto max-w-4xl sm:top-3">
          <div className="pointer-events-auto rounded-2xl bg-card px-3 py-2 shadow-bar sm:px-5 sm:py-3">
            <div className="flex items-center gap-2 sm:gap-4">
              <Lives left={round.lives} />
              <span className="font-heading text-lg font-bold tabular-nums sm:text-xl" aria-label={`Score ${round.score}`}>{round.score}</span>
              {round.streak > 1 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold whitespace-nowrap text-white sm:text-sm">{round.streak} in a row</span>}
              <span className="ml-auto text-sm whitespace-nowrap">{round.number} of {round.total}</span>
              <div className="flex">
                <IconButton label={sound ? "Sound off" : "Sound on"} onClick={() => setSound(!sound)}>{sound ? <SpeakerIcon /> : <SoundOffIcon />}</IconButton>
                <IconButton label="Pause" onClick={() => setPaused(true)}><PauseIcon /></IconButton>
              </div>
            </div>
            <h2 aria-live="polite" className="text-lg leading-snug text-balance sm:text-2xl">{round.question.question}</h2>
            {game === "drive" && (
              <ul className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-sm font-semibold sm:grid-cols-4 sm:text-base">
                {round.question.options.map((option, index) => (
                  <li key={option} className="flex items-baseline gap-1.5"><span className="shrink-0 rounded px-1.5 text-white" style={{ background: COLOURS[index] }}>{LETTERS[index]}</span>{option}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {phase === "loading" && <Panel title={info.name}><p role="status" className="text-lg">Preparing questions from your document…</p><div aria-hidden="true" className="relative mt-4 h-3 overflow-hidden rounded-sm bg-line"><span className="marker-sweep absolute inset-0 origin-left bg-primary" /></div></Panel>}
      {phase === "error" && <Panel title="The round cannot go on"><p role="alert" className="text-lg">{problem}</p><Actions><Button autoFocus onClick={load}>Try again</Button><Button variant="quiet" onClick={onExit}>Back to the games</Button></Actions></Panel>}
      {phase === "intro" && (
        <Panel title={info.name}>
          <p className="text-lg">{info.line} {round.total} questions, three lives.</p>
          <dl className="mt-4 grid gap-x-4 gap-y-2 sm:grid-cols-[auto_1fr]">
            {[["Keyboard", info.keys], ["Mouse", info.pointer], ["Touch", info.touch], ["Pause", "P or Escape"]].map(([name, value]) => <div key={name} className="contents"><dt className="font-bold">{name}</dt><dd>{value}</dd></div>)}
          </dl>
          <SlowChoice slow={slow} onChange={setSlow} />
          <Actions><Button autoFocus className="px-7 py-3 text-lg" onClick={() => { sounds.play("move"); play(round); }}>Start</Button><Button variant="quiet" onClick={onExit}>Back to the games</Button></Actions>
        </Panel>
      )}
      {paused && phase === "playing" && (
        <Panel title="Paused">
          <SlowChoice slow={slow} onChange={setSlow} />
          <Actions>
            <Button autoFocus onClick={() => { setPaused(false); document.activeElement?.blur?.(); }}><Icon><PlayIcon /></Icon>Go on</Button>
            <Button variant="quiet" onClick={() => { setPaused(false); load(); }}><Icon><ReplayIcon /></Icon>New round</Button>
            <Button variant="quiet" onClick={onExit}><Icon><CloseIcon /></Icon>Exit</Button>
          </Actions>
        </Panel>
      )}
      {phase === "wrong" && (
        <Panel title={answer.chosen === null ? "Time is over" : "Not this one"}>
          {answer.chosen !== null && <p className="text-lg"><span className="font-bold text-low">✕ Your answer:</span> {answer.chosen}</p>}
          <p className="text-lg"><span className="font-bold text-high">✓ Right answer:</span> {answer.right}</p>
          <p className="mt-2">{answer.explanation}</p>
          <button type="button" onClick={() => setCitation(answer.citation)} className="mt-3 cursor-pointer rounded-[4px] bg-proof px-2.5 py-1 text-sm font-semibold">See page {answer.citation.page}</button>
          <Actions><Button autoFocus onClick={() => next(answer.round, summary)}>{answer.round.status === "playing" ? "Next question" : "See the result"}</Button></Actions>
        </Panel>
      )}
      {phase === "over" && <Results info={info} won={round.status === "won"} summary={summary} onAgain={load} onExit={onExit} onOpenSource={setCitation} />}
      <AnimatePresence>
        {citation && <SourceViewer document={doc} citation={citation} onClose={() => setCitation(null)} />}
      </AnimatePresence>
    </main>
  );
}

function Lives({ left }) {
  return (
    <span role="img" aria-label={`${left} of 3 lives`} className="flex gap-0.5">
      {[1, 2, 3].map((number) => (
        <svg key={number} viewBox="0 0 24 22" aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" fill={number <= left ? "var(--color-low)" : "none"} stroke="var(--color-low)" strokeWidth="2"><path d="M12 20S2.5 14 2.5 7.6A5 5 0 0 1 12 5.4a5 5 0 0 1 9.5 2.2C21.5 14 12 20 12 20Z" /></svg>
      ))}
    </span>
  );
}

export function Panel({ title, children }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center overflow-y-auto bg-ink/45 p-3">
      <section aria-label={title} className="w-full max-w-lg rounded-card bg-card p-6 shadow-bar sm:p-8">
        <h2 className="mb-3 text-3xl sm:text-4xl">{title}</h2>
        {children}
      </section>
    </div>
  );
}

export const Actions = ({ children }) => <div className="mt-6 flex flex-wrap items-center gap-2">{children}</div>;
const Icon = ({ children }) => <span className="mr-1 inline-block align-[-4px]">{children}</span>;

function SlowChoice({ slow, onChange }) {
  return (
    <label className="mt-4 flex w-fit cursor-pointer items-center gap-2.5 font-semibold">
      <input type="checkbox" checked={slow} onChange={(event) => onChange(event.target.checked)} className="size-5 accent-primary" />
      Slower game
    </label>
  );
}
