// Buttons that open the source page of a statement.
export default function Citations({ citations, onOpen }) {
  return citations.map((citation) => (
    <button
      key={citation.chunk_id + citation.lines}
      type="button"
      title={citation.quote || "Show the source"}
      onClick={() => onOpen(citation)}
      className="ml-1.5 inline-block cursor-pointer rounded-[4px] bg-proof px-2 py-0.5 align-baseline text-[13px] leading-5 font-semibold text-ink transition-transform hover:-rotate-1 hover:scale-105"
    >
      Page {citation.page}
    </button>
  ));
}
