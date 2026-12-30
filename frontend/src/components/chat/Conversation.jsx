// The list of questions and answers. Each pair is one sheet of paper with its sources marked.
import { motion } from "motion/react";
import Citations from "../Citations.jsx";
import ConfidenceBadge from "../ConfidenceBadge.jsx";
import { SpeakerIcon, StopIcon } from "../icons.jsx";

export default function Conversation({ messages, pending, freshId, readingId, onRead, onStopReading, onOpenSource }) {
  return (
    <div className="space-y-5" aria-live="polite">
      {messages.map((message) => (
        <Sheet key={message.id} question={message.question} animate={message.id === freshId}>
          <div className="space-y-3">
            {message.answer.statements.map((statement, index) => (
              <motion.p
                key={index}
                initial={message.id === freshId ? { opacity: 0, y: 8 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.12 }}
                className="text-[17px] leading-7"
              >
                {statement.text}
                <Citations citations={statement.citations} onOpen={onOpenSource} />
              </motion.p>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <ConfidenceBadge level={message.answer.confidence} />
            <button
              type="button"
              onClick={() => (readingId === message.id ? onStopReading() : onRead(message))}
              className="flex cursor-pointer items-center gap-1.5 rounded-full py-1 pr-2 text-sm font-semibold hover:underline"
            >
              {readingId === message.id ? <StopIcon /> : <SpeakerIcon />}
              {readingId === message.id ? "Stop reading" : "Read aloud"}
            </button>
          </div>
        </Sheet>
      ))}
      {pending && (
        <Sheet question={pending} animate>
          <p role="status" className="mb-4 text-ink-soft">Reading the document and checking the sources…</p>
          <div aria-hidden="true" className="space-y-3">
            {["w-11/12", "w-4/5", "w-3/5"].map((width, index) => (
              <div key={width} className={`relative h-3 overflow-hidden rounded-sm bg-line ${width}`}>
                <span className="marker-sweep absolute inset-0 origin-left bg-proof" style={{ animationDelay: `${index * 0.45}s` }} />
              </div>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}

function Sheet({ question, animate, children }) {
  return (
    <motion.article
      initial={animate ? { opacity: 0, y: 16 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="rounded-card bg-card px-5 py-5 shadow-soft sm:px-7 sm:py-6"
    >
      <h2 className="mb-3 text-xl leading-snug break-words whitespace-pre-wrap sm:text-[22px]">{question}</h2>
      {children}
    </motion.article>
  );
}
