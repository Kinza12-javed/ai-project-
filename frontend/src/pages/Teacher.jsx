// AI Teacher page: an open stage. The teacher walks in and explains any question about the document.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AskBar from "../components/bar/AskBar.jsx";
import DropToUpload from "../components/bar/DropToUpload.jsx";
import { useDocuments } from "../components/DocumentContext.jsx";
import { CaptionsIcon, PauseIcon, PlayIcon, ReplayIcon, StopIcon } from "../components/icons.jsx";
import SourceViewer from "../components/SourceViewer.jsx";
import Board from "../components/teacher/Board.jsx";
import Character from "../components/teacher/character/Character.jsx";
import Feedback from "../components/teacher/Feedback.jsx";
import { useLesson } from "../components/teacher/useLesson.js";
import { Button, ErrorMessage, IconButton } from "../components/ui.jsx";
import { useMedia } from "../hooks.js";

const LEVELS = [["child", "Child"], ["student", "Student"], ["expert", "Expert"]];

export default function Teacher() {
  const { selected, status, error, reload } = useDocuments();
  // The key starts a new stage for every document.
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">AI Teacher</h1>
      <DropToUpload />
      {status === "error" && <div className="mx-auto w-full max-w-3xl px-4"><ErrorMessage onRetry={reload}>{error}</ErrorMessage></div>}
      <Stage key={selected?.id ?? "none"} document={selected} loading={status === "loading"} />
    </main>
  );
}

function Stage({ document, loading }) {
  const { overview } = useDocuments();
  const wide = useMedia("(min-width: 768px)");
  const teacher = useRef(null);
  const figure = useRef(null);
  const board = useRef(null);
  const [question, setQuestion] = useState("");
  const [level, setLevel] = useState(() => localStorage.getItem("veridoc.level") ?? "student");
  const [captions, setCaptions] = useState(() => localStorage.getItem("veridoc.captions") !== "off");
  const [explaining, setExplaining] = useState(false); // the user explains now
  const [citation, setCitation] = useState(null);

  // The place of a board line, in pixels of the picture of the teacher.
  function spotOf(line) {
    const row = board.current?.querySelector(`[data-line="${line}"]`)?.getBoundingClientRect();
    const frame = figure.current?.getBoundingClientRect();
    return row && frame && { x: row.left - frame.left - 8, y: Math.max(20, row.top + row.height / 2 - frame.top) };
  }
  const lesson = useLesson({ document, teacher, spotOf, place: () => (wide ? 0.19 : 0.36) });
  const { phase, view } = lesson;
  const busy = phase === "thinking";
  const talking = phase === "speaking" || phase === "paused";

  // A weak topic of a game arrives here as a question that is asked at once.
  const location = useLocation();
  const navigate = useNavigate();
  const asked = useRef(false);
  useEffect(() => {
    const wanted = location.state?.question;
    if (!wanted || !document || asked.current) return undefined;
    const timer = setTimeout(() => {
      asked.current = true;
      navigate(location.pathname, { replace: true, state: null });
      lesson.ask(wanted, level);
    }, 0);
    return () => clearTimeout(timer);
  }, [document?.id]);

  async function send(text) {
    if (busy || !document) return;
    if (explaining && text.length < 10) return;
    setQuestion("");
    setCitation(null);
    const ok = await (explaining ? lesson.checkMe(text) : lesson.ask(text, level));
    if (!ok) setQuestion(text); // nothing is lost: the text goes back into the bar
    else setExplaining(false);
  }

  function chooseLevel(event) {
    setLevel(event.target.value);
    localStorage.setItem("veridoc.level", event.target.value);
  }

  function openSource(source) {
    if (phase === "speaking") lesson.pause();
    setCitation(source);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={figure} className="absolute inset-x-0 bottom-0 h-[52%] md:inset-y-0 md:h-full">
          <Character ref={teacher} />
        </div>

        <div ref={board} className="absolute inset-x-3 top-3 flex h-[54%] items-start md:top-6 md:bottom-16 md:right-[4%] md:left-[36%] md:h-auto md:items-center lg:left-[38%]">
          <AnimatePresence>
            {view && (
              <Board key={view.feedback ? "feedback" : "lesson"} part={view.part} partKey={view.key} started={lesson.started} onOpenSource={openSource}>
                {view.feedback && <Feedback feedback={view.feedback} onOpenSource={openSource} />}
              </Board>
            )}
          </AnimatePresence>
          {phase === "waiting" && !view && !loading && (
            <Invitation hasDocument={Boolean(document)} questions={overview?.questions ?? []} onAsk={send} />
          )}
        </div>

        {captions && lesson.caption && (
          <p className="absolute inset-x-3 bottom-2 z-10 mx-auto w-fit max-w-2xl rounded-xl bg-ink px-4 py-2 text-center text-base text-white sm:text-lg">{lesson.caption}</p>
        )}
        <p role="status" className="sr-only">{busy ? "The teacher is thinking." : ""}</p>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4"><ErrorMessage>{lesson.error}</ErrorMessage></div>
      <AskBar
        value={question} onChange={setQuestion} onSend={send} busy={busy}
        onListen={() => phase === "speaking" && lesson.pause()}
        placeholder={explaining ? "Explain it in your own words" : lesson.lesson ? (wide ? "Ask the next question" : "Next question") : wide ? "What should I explain?" : "Your question"}
        label={explaining ? "Your explanation" : "Your question"}
        maxLength={explaining ? 4000 : 500}
        tools={!explaining && (
          <select aria-label="Level of the explanation" value={level} onChange={chooseLevel} className="h-10 shrink-0 cursor-pointer rounded-full bg-app px-2 text-sm font-semibold sm:px-3">
            {LEVELS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        )}
        status={(
          <>
            {phase === "done" && lesson.lesson && (explaining
              ? <Button variant="quiet" onClick={() => setExplaining(false)}>Ask a question instead</Button>
              : <Button variant="quiet" className="bg-card" onClick={() => setExplaining(true)}>Let me explain it back</Button>)}
            {phase === "speaking" && <IconButton label="Pause" onClick={lesson.pause}><PauseIcon /></IconButton>}
            {phase === "paused" && <IconButton label="Continue" onClick={lesson.resume}><PlayIcon /></IconButton>}
            {(phase === "done" || talking) && lesson.lesson && <IconButton label="Replay" onClick={lesson.replay}><ReplayIcon /></IconButton>}
            {talking && <IconButton label="Stop" onClick={lesson.stop}><StopIcon /></IconButton>}
            {phase !== "waiting" && (
              <IconButton label="Captions" aria-pressed={captions} active={captions}
                onClick={() => { localStorage.setItem("veridoc.captions", captions ? "off" : "on"); setCaptions(!captions); }}><CaptionsIcon /></IconButton>
            )}
          </>
        )}
      />
      <AnimatePresence>
        {document && citation && <SourceViewer document={document} citation={citation} onClose={() => setCitation(null)} />}
      </AnimatePresence>
    </div>
  );
}

function Invitation({ hasDocument, questions, onAsk }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.5 }} className="w-full">
      <h2 className="max-w-xl text-3xl leading-tight text-balance sm:text-5xl">{hasDocument ? "What shall I explain?" : "Bring me a document"}</h2>
      <p className="mt-3 max-w-md text-lg">{hasDocument ? "Ask anything about your document. I will show it on the board." : "Add a PDF with the + button below, and I will explain it to you."}</p>
      {hasDocument && (
        <ul className="mt-5 space-y-2">
          {questions.map((question) => (
            <li key={question}>
              <button type="button" onClick={() => onAsk(question)} className="cursor-pointer rounded-2xl bg-card px-4 py-2.5 text-left font-semibold shadow-soft transition-transform hover:translate-x-1">{question}</button>
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}
