// End of a round: score, best score, wrong questions and the topics to learn again.
import { useNavigate } from "react-router-dom";
import Citations from "../Citations.jsx";
import { Button } from "../ui.jsx";
import { Actions, Panel } from "./GameScreen.jsx";

// "2.1 Leave requests" becomes "Leave requests".
const plain = (title) => title.replace(/^[\d.\s]+/, "") || title;

export default function Results({ info, won, summary, onAgain, onExit, onOpenSource }) {
  const navigate = useNavigate();
  return (
    <Panel title={won ? "You did it!" : "No lives left"}>
      <p className="font-heading text-6xl font-bold tabular-nums">{summary.score}</p>
      <p className="mt-1 text-lg">
        {summary.new_best ? "New best score" : `Best score: ${summary.best}`}. {summary.right} of {summary.answered} right in {info.name}.
      </p>
      {summary.weak_topics.length > 0 && (
        <section className="mt-5">
          <h3 className="text-xl">Learn this again</h3>
          <ul className="mt-2 space-y-2">
            {summary.weak_topics.map((topic) => (
              <li key={topic.id} className="flex items-center gap-3 rounded-xl bg-app py-2 pr-2 pl-4">
                <span className="min-w-0 flex-1"><strong className="block truncate">{plain(topic.title)}</strong><span className="text-sm">{topic.correct} of the last {topic.answered} right</span></span>
                <Button onClick={() => navigate("/teacher", { state: { question: `Explain ${plain(topic.title)}` } })}>Teach me this</Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {summary.wrong.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer font-semibold">Questions to look at again ({summary.wrong.length})</summary>
          <ul className="mt-2 space-y-3">
            {summary.wrong.map((item) => (
              <li key={item.question}>{item.question} <strong>{item.answer}</strong><Citations citations={[item.citation]} onOpen={onOpenSource} /></li>
            ))}
          </ul>
        </details>
      )}
      <Actions><Button autoFocus={summary.weak_topics.length === 0} onClick={onAgain}>Play again</Button><Button variant="quiet" onClick={onExit}>All games</Button></Actions>
    </Panel>
  );
}
