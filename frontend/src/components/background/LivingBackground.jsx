// The living background: connects the selected document and the motion choice to the word canvas.
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../../hooks.js";
import { useDocuments } from "../DocumentContext.jsx";
import { useMotionChoice } from "./MotionChoice.jsx";
import { WordField } from "./wordField.js";

const GENERAL_WORDS = [
  "ask", "learn", "source", "play", "read", "page", "question", "answer", "explain", "discover", "idea", "proof",
  "remember", "chapter", "listen", "highlight", "understand", "practise", "teacher", "notes", "why", "how", "meaning",
  "example", "curious",
];

export default function LivingBackground() {
  const { selected, overview, uploading, status } = useDocuments();
  const { paused, hidden } = useMotionChoice();
  const reduced = useReducedMotion();
  const canvas = useRef(null);
  const field = useRef(null);
  const shown = useRef(null); // which document's words are on the canvas
  const fromFile = useRef(false);
  const [ready, setReady] = useState(false);
  const [inFront, setInFront] = useState(false); // the rising words fly in front of the page

  useEffect(() => {
    let active = true;
    let made = null;
    const resize = () => made?.resize();
    // The words must be painted with the right font, so wait until it is loaded.
    document.fonts.load('600 40px "Bricolage Grotesque Variable"').catch(() => {}).then(() => {
      if (!active) return;
      made = new WordField(canvas.current);
      field.current = made;
      canvas.current.wordField = made; // lets the browser tests read the state
      window.addEventListener("resize", resize);
      setReady(true);
    });
    return () => {
      active = false;
      window.removeEventListener("resize", resize);
      made?.destroy();
      field.current = null;
      shown.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    if (ready) field.current.setMoving(!paused && !hidden, reduced);
  }, [ready, paused, hidden, reduced]);

  useEffect(() => {
    if (!ready) return;
    if (uploading) {
      fromFile.current = true;
      setInFront(true);
      field.current.showSheet();
    } else if (fromFile.current && (selected?.id ?? "general") === shown.current) {
      // The upload failed, so no new words will come.
      fromFile.current = false;
      setInFront(false);
      field.current.hideSheet();
      field.current.setWords(field.current.all); // bring the old words back
    }
  }, [ready, Boolean(uploading)]);

  useEffect(() => {
    if (!ready || status === "loading") return undefined;
    const id = selected ? overview?.id : "general";
    if (!id || id === shown.current || uploading) return undefined;
    const words = selected && overview.words.length ? overview.words : GENERAL_WORDS;
    const rise = fromFile.current;
    fromFile.current = false;
    shown.current = id;
    field.current.setWords(words, { rise });
    if (!rise) return undefined;
    const timer = setTimeout(() => setInFront(false), reduced ? 0 : 2600);
    return () => clearTimeout(timer);
  }, [ready, status, selected, overview, uploading, reduced]);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 h-full w-full ${hidden ? "invisible" : ""} ${inFront ? "z-40" : "z-0"}`}
    />
  );
}
