// The empty chat: a short welcome (`wait` lets the rising words go first), or three questions that the document can answer.
import { motion } from "motion/react";

export default function Welcome({ hasDocument, questions, onAsk, wait = 0 }) {
  return (
    <div className="flex min-h-full flex-col justify-center py-10">
      <motion.h1 initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: wait }} className="max-w-[14ch] text-[clamp(2.6rem,7vw,4.75rem)] leading-[0.98] font-bold tracking-tight">
        {hasDocument ? "What would you like to know?" : "Ask your document anything."}
      </motion.h1>
      {!hasDocument && (
        <p className="mt-6 max-w-md rounded-xl bg-app/90 text-lg leading-7">
          Press + to add a PDF, or drop one anywhere on this page. Every answer shows the page it came from.
        </p>
      )}
      {hasDocument && questions.length > 0 && (
        <ul className="mt-8 flex flex-col items-start gap-2.5">
          {questions.map((question, index) => (
            <motion.li
              key={question}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3, delay: wait + 0.1 + index * 0.08 }}
              className="max-w-full"
            >
              <button
                type="button"
                onClick={() => onAsk(question)}
                className="cursor-pointer rounded-full bg-card px-5 py-3 text-left text-[17px] font-medium shadow-soft transition-transform hover:translate-x-1"
              >
                {question}
              </button>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
