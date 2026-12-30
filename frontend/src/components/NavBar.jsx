// Light navigation: the current page is marked like a line in a book, with a highlighter.
import { motion } from "motion/react";
import { NavLink } from "react-router-dom";
import { MotionButton } from "./background/MotionChoice.jsx";

const LINKS = [
  { to: "/chat", label: "Chat" },
  { to: "/teacher", label: "AI Teacher" },
  { to: "/game", label: "Games" },
];

export default function NavBar() {
  return (
    <header className="relative z-30 shrink-0 bg-linear-to-b from-app via-app/85 to-transparent">
      <nav aria-label="Main" className="flex h-16 items-center gap-2 px-4 sm:px-6">
        <span className="font-heading text-lg font-bold tracking-tight sm:text-xl">VeriDoc</span>
        <div className="ml-auto flex items-center sm:mx-auto sm:gap-3">
          {LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to} className="relative rounded-md px-2.5 py-2 text-[15px] font-semibold sm:px-4 sm:text-base">
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="marker"
                      aria-hidden="true"
                      transition={{ duration: 0.28, ease: "easeOut" }}
                      className="absolute inset-x-1 inset-y-2 -rotate-1 rounded-[3px] bg-proof sm:inset-x-2.5"
                    />
                  )}
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
        <MotionButton />
      </nav>
    </header>
  );
}
