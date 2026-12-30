// Confidence label: always text plus colour, never colour alone.
const LEVELS = {
  high: ["High confidence", "bg-high"],
  medium: ["Medium confidence", "bg-medium"],
  low: ["Low confidence: please check the source", "bg-low"],
};

export default function ConfidenceBadge({ level }) {
  const [label, colour] = LEVELS[level] ?? ["Not in the document", "bg-ink"];
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${colour}`} />
      {label}
    </span>
  );
}
