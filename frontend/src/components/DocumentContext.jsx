// Shares the document list, the selected document and the running upload between all pages.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { deleteDocument, getOverview, listDocuments, uploadDocument } from "../api.js";

const DocumentContext = createContext(null);
export const useDocuments = () => useContext(DocumentContext);

export function DocumentProvider({ children }) {
  const [documents, setDocuments] = useState([]);
  const [selectedId, setSelectedId] = useState(() => localStorage.getItem("veridoc.document"));
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [error, setError] = useState(""); // the list could not be loaded
  const [uploading, setUploading] = useState(null); // { name, percent } while a file is sent and read
  const [problem, setProblem] = useState(""); // an upload or a delete failed
  const [arrivedId, setArrivedId] = useState(null); // the document that was just uploaded
  const [overview, setOverview] = useState(null); // { id, words, questions } of the selected document

  const reload = useCallback(async () => {
    setStatus("loading");
    try {
      setDocuments(await listDocuments());
      setStatus("ready");
    } catch (failure) {
      setError(failure.message);
      setStatus("error");
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const selected = documents.find((doc) => doc.id === selectedId) ?? documents[0] ?? null;
  const currentId = selected?.id;

  useEffect(() => {
    if (!currentId) return undefined;
    localStorage.setItem("veridoc.document", currentId);
    let active = true;
    getOverview(currentId)
      .catch(() => ({ words: [], questions: [] })) // decoration only: the app works without it
      .then((result) => active && setOverview({ id: currentId, ...result }));
    return () => { active = false; };
  }, [currentId]);

  async function upload(file) {
    if (uploading || !file) return;
    setProblem("");
    setUploading({ name: file.name, percent: 0 });
    try {
      const added = await uploadDocument(file, (percent) => setUploading({ name: file.name, percent }));
      setDocuments((list) => [added, ...list]);
      setSelectedId(added.id);
      setArrivedId(added.id);
    } catch (failure) {
      setProblem(failure.message);
    } finally {
      setUploading(null);
    }
  }

  async function remove(id) {
    setProblem("");
    try {
      await deleteDocument(id);
      setDocuments((list) => list.filter((doc) => doc.id !== id));
    } catch (failure) {
      setProblem(failure.message);
    }
  }

  const value = {
    documents, selected, status, error, reload, uploading, problem, upload, remove,
    select: (id) => { setSelectedId(id); setArrivedId(null); },
    justArrived: Boolean(currentId) && arrivedId === currentId,
    clearProblem: () => setProblem(""),
    overview: overview?.id === currentId ? overview : null,
  };
  return <DocumentContext value={value}>{children}</DocumentContext>;
}
