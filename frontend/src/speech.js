// React helpers for speaking (with the voice of the teacher) and listening (Web Speech API).
import { useCallback, useEffect, useRef, useState } from "react";
import { Voice } from "./voice.js";

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);

// Reads text aloud. `speaking` is true from the start of the text to its end.
export function useSpeaker() {
  const [speaking, setSpeaking] = useState(false);
  const voice = useRef(null);
  voice.current ??= new Voice();

  const stop = useCallback(() => {
    voice.current.stop();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text, { onEnd } = {}) => {
    setSpeaking(true);
    voice.current.speak(text, { onEnd: () => { setSpeaking(false); onEnd?.(); } });
  }, []);

  useEffect(() => stop, [stop]); // stop talking when the user leaves the page

  return { speak, stop, speaking };
}

const LISTEN_ERRORS = {
  "not-allowed": "The microphone is blocked. Allow it in the browser, or type instead.",
  "service-not-allowed": "Voice input is not allowed here. Please type instead.",
  "audio-capture": "No microphone was found. Please type instead.",
  "no-speech": "I did not hear anything. Please try again or type.",
  network: "Voice input needs an internet connection. Please type instead.",
};

// Listens to the microphone and calls onText with what was heard.
export function useListener(onText) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognition = useRef(null);
  const callback = useRef(onText);
  callback.current = onText;

  const stop = useCallback(() => recognition.current?.stop(), []);

  const start = useCallback(({ continuous = false } = {}) => {
    if (!canListen || recognition.current) return;
    setError("");
    const listener = new Recognition();
    listener.lang = "en-US";
    listener.continuous = continuous;
    listener.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        if (event.results[i].isFinal) callback.current(event.results[i][0].transcript.trim());
      }
    };
    listener.onerror = (event) => {
      if (event.error !== "aborted") setError(LISTEN_ERRORS[event.error] ?? "Voice input failed. Please type instead.");
    };
    listener.onend = () => {
      recognition.current = null;
      setListening(false);
    };
    recognition.current = listener;
    setListening(true);
    listener.start();
  }, []);

  useEffect(() => () => recognition.current?.abort(), []);

  return { start, stop, listening, error };
}
