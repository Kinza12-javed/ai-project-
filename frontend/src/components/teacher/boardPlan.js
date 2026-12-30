// Decides at which spoken word each line of the board begins, so the text appears in time with the voice.
const clean = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// All lines of a board in reading order. The title always comes first.
export function boardLines(board) {
  if (board.type === "comparison") return board.columns.flatMap((column) => [column.name, ...column.items]);
  return board.items;
}

// Returns, for every line, the index of the word at which it starts.
export function planBoard(board, speech) {
  const words = speech.split(/\s+/).filter(Boolean).map(clean);
  const lines = boardLines(board);
  const last = Math.max(1, words.length - 3);
  let from = 1;
  return lines.map((line, index) => {
    const wanted = line.split(/\s+/).map(clean).filter((word) => word.length > 3 || /\d/.test(word));
    const even = Math.round(1 + (index / lines.length) * last * 0.85);
    const found = words.findIndex((word, at) => at >= from && wanted.some((part) => word === part || (part.length > 4 && word.startsWith(part.slice(0, -1)))));
    // A match that comes much too late would leave the board empty for a long time.
    const start = found >= 0 && found <= even + words.length * 0.4 ? found : even;
    from = Math.min(last, Math.max(from, start));
    return from;
  });
}
