// What was correct, wrong and missed in the user's own explanation. Shown on the board.
import Citations from "../Citations.jsx";

const LISTS = [
  { key: "correct", title: "Correct", colour: "text-high", sign: "✓" },
  { key: "incorrect", title: "Not quite", colour: "text-low", sign: "✕" },
  { key: "missed", title: "Missed", colour: "text-medium", sign: "+" },
];

export default function Feedback({ feedback, onOpenSource }) {
  return (
    <>
      <h2 className="mb-4 text-2xl sm:text-[34px]">Your explanation</h2>
      <div className="space-y-5">
        {LISTS.filter(({ key }) => feedback[key].length > 0).map(({ key, title, colour, sign }) => (
          <section key={key}>
            <h3 className={`text-lg sm:text-xl ${colour}`}><span aria-hidden="true">{sign} </span>{title}</h3>
            <ul className="mt-1 space-y-2">
              {feedback[key].map((item, index) => (
                <li key={index} className="text-base sm:text-lg">
                  <strong>{item.point.replace(/[.!?]+$/, "")}.</strong> {item.explanation}
                  <Citations citations={item.citations} onOpen={onOpenSource} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

// What the teacher says about the result. The corrections come from the checked feedback.
export function feedbackSpeech({ correct, incorrect, missed }) {
  const lines = [];
  if (correct.length) lines.push(`Well done, you explained ${count(correct.length, "point", "points")} correctly.`);
  else lines.push("Thank you for trying. Let us look at it together.");
  if (incorrect.length) lines.push(incorrect.length === 1 ? "One point is not quite right." : `${incorrect.length} points are not quite right.`, ...incorrect.map((item) => item.explanation));
  if (missed.length) lines.push("You did not mention this.", ...missed.map((item) => item.explanation));
  if (!incorrect.length && !missed.length) lines.push("You did not miss anything important.");
  return lines.join(" ");
}
