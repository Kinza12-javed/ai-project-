// Chat page: one conversation about the selected document, with the question bar at the bottom.
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { askQuestion, clearMessages, listMessages } from "../api.js";
import AskBar from "../components/bar/AskBar.jsx";
import DropToUpload from "../components/bar/DropToUpload.jsx";
import Conversation from "../components/chat/Conversation.jsx";
import Welcome from "../components/chat/Welcome.jsx";
import { useDocuments } from "../components/DocumentContext.jsx";
import SourceViewer from "../components/SourceViewer.jsx";
import { Button, ErrorMessage, Loading } from "../components/ui.jsx";
import { useSpeaker } from "../speech.js";

export default function Chat() {
  const { selected, status, error, reload, uploading } = useDocuments();
  // The key starts a clean chat for every document.
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <DropToUpload />
      <ChatWith key={selected?.id ?? "none"} document={selected} loading={status === "loading"} uploading={uploading}
        listError={status === "error" ? error : ""} onRetry={reload} />
    </main>
  );
}

function ChatWith({ document, loading, uploading, listError, onRetry }) {
  const { overview, justArrived } = useDocuments();
  const [messages, setMessages] = useState(null);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [freshId, setFreshId] = useState(null);
  const [readingId, setReadingId] = useState(null);
  const [citation, setCitation] = useState(null);
  const speaker = useSpeaker();
  const list = useRef(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    if (document) {
      listMessages(document.id)
        .then((history) => alive.current && setMessages(history))
        .catch((problem) => {
          if (!alive.current) return;
          setMessages([]);
          setError(problem.message);
        });
    }
    return () => { alive.current = false; };
  }, [document?.id]);

  // Follow the conversation to its end: at once for old messages, smoothly for new ones.
  useEffect(() => {
    if (!messages?.length && !pending) return;
    list.current.scrollTo({ top: list.current.scrollHeight, behavior: freshId || pending ? "smooth" : "instant" });
  }, [messages, pending]);

  async function ask(text) {
    if (pending || !document) return;
    setError("");
    setPending(text);
    setQuestion("");
    stopReading();
    try {
      const message = await askQuestion(document.id, text);
      if (!alive.current) return;
      setFreshId(message.id);
      setMessages((history) => [...(history ?? []), message]);
    } catch (problem) {
      if (!alive.current) return;
      setError(problem.message);
      setQuestion(text); // nothing is lost: the question goes back into the bar
    } finally {
      if (alive.current) setPending("");
    }
  }

  function stopReading() {
    speaker.stop();
    setReadingId(null);
  }

  function readAloud(message) {
    setReadingId(message.id);
    speaker.speak(message.answer.statements.map((statement) => statement.text).join(" "), {
      onEnd: () => setReadingId(null),
      onError: () => {
        setReadingId(null);
        setError("The answer could not be read aloud in this browser.");
      },
    });
  }

  async function clear() {
    try {
      await clearMessages(document.id);
      stopReading();
      setCitation(null);
      setMessages([]);
    } catch (problem) {
      setError(problem.message);
    }
  }

  const empty = !messages?.length && !pending;
  return (
    <div className={`flex min-h-0 flex-1 flex-col ${citation ? "lg:mr-[min(42vw,48rem)]" : ""}`}>
      <div ref={list} className={`fade-bottom min-h-0 flex-1 overflow-y-auto transition-opacity duration-300 ${uploading ? "opacity-0" : ""}`}>
        <div className="mx-auto h-full max-w-3xl px-4">
          {(loading || (document && messages === null)) && <div className="pt-8"><Loading>Opening your document…</Loading></div>}
          {listError && <div className="pt-8"><ErrorMessage onRetry={onRetry}>{listError}</ErrorMessage></div>}
          {!loading && !listError && empty && (!document || messages) && (
            <Welcome hasDocument={Boolean(document)} questions={overview?.questions ?? []} onAsk={ask} wait={justArrived ? 1.5 : 0} />
          )}
          {!empty && (
            <div className="pt-4 pb-12">
              <Conversation
                messages={messages ?? []} pending={pending} freshId={freshId} readingId={readingId}
                onRead={readAloud} onStopReading={stopReading} onOpenSource={setCitation}
              />
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4"><ErrorMessage>{error}</ErrorMessage></div>
      <AskBar
        value={question} onChange={setQuestion} onSend={ask} onListen={stopReading} busy={Boolean(pending)}
        placeholder="Ask about this document"
        status={messages?.length > 0 && <ClearChat onClear={clear} />}
      />
      <AnimatePresence>
        {document && citation && <SourceViewer document={document} citation={citation} onClose={() => setCitation(null)} />}
      </AnimatePresence>
    </div>
  );
}

// Clearing cannot be undone, so it asks once more in the same place.
function ClearChat({ onClear }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button variant="quiet" onClick={() => setAsking(true)}>Clear chat</Button>;
  return (
    <span role="alert" className="flex items-center gap-1 rounded-full bg-card pl-3 text-sm shadow-soft">
      Clear everything?
      <Button variant="quiet" className="text-low" autoFocus onClick={() => { setAsking(false); onClear(); }}>Yes</Button>
      <Button variant="quiet" onClick={() => setAsking(false)}>No</Button>
    </span>
  );
}
