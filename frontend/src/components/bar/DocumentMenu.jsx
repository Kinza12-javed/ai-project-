// The + button: upload a PDF, choose an earlier document, or delete one after a confirmation.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useDocuments } from "../DocumentContext.jsx";
import { BinIcon, CheckIcon, FileIcon, PlusIcon } from "../icons.jsx";
import { Button, IconButton } from "../ui.jsx";

export default function DocumentMenu() {
  const { documents, selected, select, status, error, reload, upload, uploading, remove } = useDocuments();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(null); // id of the document that waits for a confirmation
  const root = useRef(null);
  const input = useRef(null);

  function close(returnFocus = false) {
    setOpen(false);
    setDeleting(null);
    if (returnFocus) root.current?.querySelector("button")?.focus();
  }

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => !root.current.contains(event.target) && close();
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => event.key === "Escape" && open && close(true)}
      onBlur={(event) => event.relatedTarget && !root.current.contains(event.relatedTarget) && close()}
    >
      <IconButton
        label="Documents: upload, choose or delete"
        aria-expanded={open}
        disabled={Boolean(uploading)}
        onClick={() => (open ? close() : setOpen(true))}
        className="bg-ink text-white hover:bg-ink/85"
      >
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={{ duration: 0.2 }}><PlusIcon /></motion.span>
      </IconButton>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="PDF file"
        tabIndex={-1}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files[0];
          event.target.value = "";
          close();
          upload(file);
        }}
      />
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18 }}
            style={{ originX: 0, originY: 1 }}
            className="absolute bottom-14 -left-1.5 z-40 w-[min(22rem,calc(100vw-1.5rem))] rounded-3xl bg-card p-2 shadow-bar"
          >
            <button
              type="button"
              onClick={() => input.current.click()}
              className="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-3 text-left font-semibold hover:bg-app"
            >
              <span className="grid size-9 place-items-center rounded-full bg-primary text-white"><PlusIcon /></span>
              Upload a PDF
            </button>
            {status === "error" && (
              <div className="px-3 py-2 text-sm">
                <p className="mb-2 text-low">{error}</p>
                <Button onClick={reload}>Try again</Button>
              </div>
            )}
            {documents.length > 0 && <h2 className="px-3 pt-2 pb-1 text-sm text-ink-soft">Your documents</h2>}
            <ul className="max-h-64 overflow-y-auto">
              {documents.map((doc) => (
                <li key={doc.id}>
                  {deleting === doc.id ? (
                    <div role="alert" className="rounded-2xl bg-app px-3 py-3 text-sm">
                      <p className="mb-2">Delete <strong className="break-words">{doc.name}</strong> and everything made from it?</p>
                      <div className="flex gap-2">
                        <Button variant="danger" autoFocus onClick={() => { remove(doc.id); setDeleting(null); }}>Delete</Button>
                        <Button variant="quiet" onClick={() => setDeleting(null)}>Keep</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-current={doc.id === selected?.id ? "true" : undefined}
                        onClick={() => { select(doc.id); close(true); }}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-app"
                      >
                        <span className="text-ink-soft">{doc.id === selected?.id ? <CheckIcon /> : <FileIcon />}</span>
                        <span className={`truncate ${doc.id === selected?.id ? "font-semibold" : ""}`}>{doc.name}</span>
                      </button>
                      <IconButton label={`Delete ${doc.name}`} onClick={() => setDeleting(doc.id)}><BinIcon /></IconButton>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
