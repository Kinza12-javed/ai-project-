// Calls /health and stays silent while all is well. Problems get a clear line under the navigation.
import { useEffect, useState } from "react";
import { getHealth } from "../api.js";
import { useDocuments } from "./DocumentContext.jsx";

const PROBLEMS = {
  offline: "VeriDoc is offline. Start the backend, and this page will connect by itself.",
  nokey: "The AI key is missing. Add LLM_API_KEY to the .env file and restart the backend. You can still upload and read documents.",
};

export default function ServerStatus() {
  const { status: documentStatus, reload } = useDocuments();
  const [status, setStatus] = useState("online");

  useEffect(() => {
    let active = true;
    const check = () =>
      getHealth()
        .then((health) => active && setStatus(health.llm_ready ? "online" : "nokey"))
        .catch(() => active && setStatus("offline"));
    check();
    const timer = setInterval(check, status === "offline" ? 4000 : 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [status]);

  // The server came back, so load the documents that could not be loaded before.
  useEffect(() => {
    if (status !== "offline" && documentStatus === "error") reload();
  }, [status]);

  return (
    <div role="status" className="relative z-20 shrink-0 px-4">
      {PROBLEMS[status] && (
        <p className="mx-auto mb-2 max-w-3xl rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white">{PROBLEMS[status]}</p>
      )}
    </div>
  );
}
