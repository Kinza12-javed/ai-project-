// The board beside the teacher. It draws itself, and its text is typed while she speaks.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useReducedMotion } from "../../hooks.js";
import Citations from "../Citations.jsx";

// `started` is the number of lines that may be visible now.
export default function Board({ part, partKey, started, onOpenSource, children }) {
  const still = useReducedMotion();
  return (
    <motion.section
      aria-label="Board"
      initial={{ opacity: 0, scale: still ? 1 : 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="relative flex max-h-full min-h-0 w-full flex-col rounded-[14px] bg-card shadow-soft"
    >
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <motion.rect
          x="0" y="0" width="100%" height="100%" rx="14" fill="none" stroke="var(--color-ink)" strokeWidth="5"
          initial={{ pathLength: still ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: "easeInOut" }}
        />
      </svg>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-9 sm:py-8">
        {children ?? (
          <AnimatePresence mode="wait">
            <motion.div key={partKey} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <Content board={part.board} started={started} />
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }} className="mt-5 -ml-1.5 sm:mt-7">
                <Citations citations={part.citations.filter((one, index, all) => all.findIndex((other) => other.page === one.page) === index)} onOpen={onOpenSource} />
              </motion.div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </motion.section>
  );
}

function Content({ board, started }) {
  if (board.type === "term") {
    return (
      <div className="py-3 sm:py-8">
        <h2 className="text-4xl leading-tight text-balance text-primary sm:text-6xl"><Typed text={board.title} show /></h2>
        <p data-line="0" className="mt-3 text-xl sm:mt-5 sm:text-3xl sm:leading-snug"><Typed text={board.items[0]} show={started > 0} /></p>
      </div>
    );
  }
  const title = board.title && <h2 className="mb-3 text-2xl leading-tight sm:mb-6 sm:text-[34px]"><Typed text={board.title} show /></h2>;
  if (board.type === "comparison") {
    let line = 0;
    return (
      <>
        {title}
        <div className="grid grid-cols-2 gap-4 sm:gap-8">
          {board.columns.map((column, index) => {
            const head = line;
            line += 1;
            return (
              <div key={column.name} className={index ? "border-l-2 border-line pl-4 sm:pl-8" : ""}>
                <h3 data-line={head} className="mb-2 text-lg text-primary sm:text-2xl"><Typed text={column.name} show={started > head} /></h3>
                <ul className="space-y-2 text-base sm:text-xl">
                  {column.items.map((item) => {
                    const own = line;
                    line += 1;
                    return <li key={own} data-line={own}><Typed text={item} show={started > own} /></li>;
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </>
    );
  }
  const flow = board.type === "flowchart";
  return (
    <>
      {title}
      <ol className={flow ? "" : "space-y-2.5 sm:space-y-4"}>
        {board.items.map((item, index) => (
          <li key={index} data-line={index} className={`transition-opacity duration-300 ${started > index ? "" : "opacity-0"}`}>
            {flow && index > 0 && (
              <svg viewBox="0 0 24 26" aria-hidden="true" className="ml-6 h-5 w-5 sm:h-7 sm:w-6" fill="none" stroke="var(--color-primary)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M6 16l6 6 6-6" />
              </svg>
            )}
            <div className={flow ? "w-fit rounded-xl bg-app px-4 py-2 text-lg font-semibold sm:px-5 sm:py-3 sm:text-xl" : "flex gap-3 text-lg leading-snug sm:text-[23px]"}>
              {!flow && <span aria-hidden="true" className="mt-[0.55em] h-1 w-4 shrink-0 rounded-full bg-primary" />}
              <Typed text={item} show={started > index} />
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

// Types a text letter by letter. The space for the whole text is kept, so nothing jumps.
export function Typed({ text, show }) {
  const still = useReducedMotion();
  const [length, setLength] = useState(0);
  useEffect(() => {
    if (!show || still) return undefined;
    const timer = setInterval(() => setLength((now) => {
      if (now >= text.length) clearInterval(timer);
      return now + 1;
    }), 26);
    return () => clearInterval(timer);
  }, [text, show, still]);
  const seen = !show ? 0 : still ? text.length : length;
  return (
    <span>
      <span className="sr-only">{show ? text : ""}</span>
      <span aria-hidden="true">{text.slice(0, seen)}<span className="invisible">{text.slice(seen)}</span></span>
    </span>
  );
}
