// Games page: three games with questions from the selected document.
import { useEffect, useState } from "react";
import { getScores } from "../api.js";
import { useDocuments } from "../components/DocumentContext.jsx";
import { GAMES } from "../components/games/catalog.js";
import GameScreen from "../components/games/GameScreen.jsx";
import Preview from "../components/games/Preview.jsx";
import { ErrorMessage, NeedDocument } from "../components/ui.jsx";

export default function Game() {
  const { selected, status, error, reload } = useDocuments();
  const [game, setGame] = useState(null);
  const [scores, setScores] = useState({});

  useEffect(() => {
    if (!selected || game) return undefined;
    let active = true;
    getScores(selected.id).then((reply) => active && setScores(reply)).catch(() => {}); // only decoration
    return () => { active = false; };
  }, [selected?.id, game]);

  if (game && selected) return <GameScreen game={game} document={selected} onExit={() => setGame(null)} />;
  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 pt-4 pb-10 sm:pt-8">
        <h1 className="text-4xl sm:text-5xl">Play what you read</h1>
        <p className="mt-2 mb-6 text-lg">{selected ? <>The questions come from <strong>{selected.name}</strong>.</> : "The questions come from your own document."}</p>
        {status === "error" && <ErrorMessage onRetry={reload}>{error}</ErrorMessage>}
        {status === "ready" && !selected && <div className="mb-6 max-w-md"><NeedDocument /></div>}
        <ul className="grid gap-5 lg:grid-cols-3">
          {Object.entries(GAMES).map(([key, info]) => (
            <li key={key}>
              <button
                type="button"
                disabled={!selected}
                onClick={() => setGame(key)}
                className="group flex h-full w-full cursor-pointer flex-col sm:max-lg:flex-row overflow-hidden rounded-card bg-card text-left shadow-soft transition-transform duration-300 hover:-translate-y-1.5 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="block aspect-[400/230] overflow-hidden sm:max-lg:w-72 sm:max-lg:shrink-0"><Preview game={key} /></span>
                <span className="block px-5 py-4">
                  <span className="block font-heading text-2xl font-semibold">{info.name}</span>
                  <span className="mt-1 block">{info.line}</span>
                  <span className="mt-3 flex items-center justify-between font-semibold">
                    <span className="rounded-full bg-primary px-5 py-2 text-white">Play</span>
                    {scores[key] > 0 && <span className="text-sm">Best: {scores[key]}</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
