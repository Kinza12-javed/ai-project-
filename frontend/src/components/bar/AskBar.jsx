// The question bar at the bottom of Chat and AI Teacher: + menu, text field, microphone and Send.
import { useLayoutEffect, useRef, useState } from "react";
import { canListen, useListener } from "../../speech.js";
import { useDocuments } from "../DocumentContext.jsx";
import { MicIcon, SendIcon, StopIcon } from "../icons.jsx";
import { IconButton } from "../ui.jsx";
import DocumentMenu from "./DocumentMenu.jsx";

const NO_VOICE = "Voice input does not work in this browser. Please type your question.";

export default function AskBar({ value, onChange, onSend, onListen, busy, placeholder, label = "Your question", maxLength = 500, tools, status }) {
  const { selected, uploading, problem, clearProblem } = useDocuments();
  const [note, setNote] = useState("");
  const field = useRef(null);
  const { start, stop, listening, error } = useListener((heard) => onSend(heard));
  const disabled = !selected || busy || Boolean(uploading);
  const message = problem || error || note;

  // The field grows with the text, up to about six lines.
  useLayoutEffect(() => {
    field.current.style.height = "auto";
    field.current.style.height = `${Math.min(field.current.scrollHeight, 160)}px`;
  }, [value]);

  function send() {
    if (!disabled && value.trim().length > 1) onSend(value.trim());
  }

  function onKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  function listen() {
    if (!canListen) return setNote(NO_VOICE);
    setNote("");
    if (listening) return stop();
    onListen?.();
    return start();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-3 pb-3 sm:px-4 sm:pb-5">
      {message && (
        <div role="alert" className="mb-2 flex items-start gap-3 rounded-2xl bg-card px-4 py-3 text-sm text-low shadow-soft">
          <span className="flex-1">{message}</span>
          {(problem || note) && (
            <button type="button" className="cursor-pointer font-semibold underline" onClick={() => { clearProblem(); setNote(""); }}>Close</button>
          )}
        </div>
      )}
      <div className="mb-1.5 flex min-h-8 items-center gap-2 px-1">
        <CurrentDocument />
        <div className="ml-auto flex items-center gap-1">{status}</div>
      </div>
      <form
        onSubmit={(event) => { event.preventDefault(); send(); }}
        className="flex items-end gap-1 rounded-[26px] bg-card p-1.5 shadow-bar focus-within:ring-2 focus-within:ring-ink"
      >
        <DocumentMenu />
        <textarea
          ref={field}
          rows={1}
          value={value}
          maxLength={maxLength}
          aria-label={label}
          placeholder={selected ? placeholder : "Add a PDF to begin"}
          disabled={!selected || Boolean(uploading)}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 resize-none self-center bg-transparent px-2 py-2 text-[17px] leading-6 placeholder:whitespace-nowrap placeholder:text-ink-soft focus-visible:outline-none"
        />
        {tools}
        <IconButton
          label={listening ? "Stop listening" : "Ask with your voice"}
          aria-pressed={listening}
          disabled={disabled && !listening}
          onClick={listen}
          className={listening ? "animate-pulse bg-low text-white hover:bg-low" : ""}
        >
          {listening ? <StopIcon /> : <MicIcon />}
        </IconButton>
        <button
          type="submit"
          aria-label="Send"
          title="Send"
          disabled={disabled || value.trim().length < 2}
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-primary text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
        >
          <SendIcon />
        </button>
      </form>
    </div>
  );
}

// A small line above the bar: which document is used, or how far the upload is.
function CurrentDocument() {
  const { selected, uploading } = useDocuments();
  if (uploading) {
    const sent = uploading.percent >= 100;
    return (
      <p role="status" className="flex min-w-0 items-center gap-2 rounded-full bg-card px-3 py-1 text-sm shadow-soft">
        <span className="truncate font-semibold">{uploading.name}</span>
        <span className="shrink-0">{sent ? "Reading the pages…" : `Uploading ${uploading.percent}%`}</span>
      </p>
    );
  }
  if (!selected) return null;
  return (
    <p className="flex min-w-0 items-center gap-2 rounded-full bg-card/90 px-3 py-1 text-sm" title={selected.name}>
      <span className="truncate font-semibold">{selected.name}</span>
      <span className="shrink-0 text-ink-soft">{selected.pages} {selected.pages === 1 ? "page" : "pages"}</span>
    </p>
  );
}
