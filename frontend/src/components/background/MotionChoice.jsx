// Remembers whether the user paused the moving background, and shows the button for it.
import { createContext, useContext, useState } from "react";
import { PauseIcon, PlayIcon } from "../icons.jsx";
import { IconButton } from "../ui.jsx";

const KEY = "veridoc.background";
const MotionChoice = createContext(null);
export const useMotionChoice = () => useContext(MotionChoice);

export function MotionChoiceProvider({ children }) {
  const [paused, setPaused] = useState(() => localStorage.getItem(KEY) === "paused");
  const [hidden, setHidden] = useState(false); // true during a game
  const toggle = () => {
    localStorage.setItem(KEY, paused ? "moving" : "paused");
    setPaused(!paused);
  };
  return <MotionChoice value={{ paused, toggle, hidden, setHidden }}>{children}</MotionChoice>;
}

export function MotionButton() {
  const { paused, toggle, hidden } = useMotionChoice();
  if (hidden) return <span className="size-10" />; // a game has its own pause button in the same corner
  return (
    <IconButton label={paused ? "Resume background movement" : "Pause background movement"} onClick={toggle}>
      {paused ? <PlayIcon /> : <PauseIcon />}
    </IconButton>
  );
}
