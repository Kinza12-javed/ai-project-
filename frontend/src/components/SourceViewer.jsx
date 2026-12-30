// The PDF page with the cited lines highlighted. Slides in from the right, or from the bottom on a phone.
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { pageImageUrl } from "../api.js";
import { useMedia } from "../hooks.js";
import { BackIcon, CloseIcon, MinusIcon, NextIcon, PlusIcon } from "./icons.jsx";
import { ErrorMessage, IconButton, Loading } from "./ui.jsx";

const ZOOMS = [75, 100, 150, 200];

export default function SourceViewer({ document: doc, citation, onClose }) {
  const [page, setPage] = useState(citation.page);
  const [zoom, setZoom] = useState(100);
  const [status, setStatus] = useState("loading");
  const wide = useMedia("(min-width: 1024px)");
  const panel = useRef(null);
  const url = pageImageUrl(doc.id, page, page === citation.page ? citation : null);
  const step = ZOOMS.indexOf(zoom);
  const hidden = wide ? { x: "100%" } : { y: "100%" };

  useEffect(() => { setPage(citation.page); panel.current?.focus({ preventScroll: true }); }, [citation]);
  useEffect(() => setStatus("loading"), [url]);

  // Give the focus back to the source button when the panel closes.
  const opener = useRef(document.activeElement); // read before the panel takes the focus
  useEffect(() => () => opener.current?.isConnected && opener.current.focus({ preventScroll: true }), []);

  // Drawn at the end of the page, so that nothing else can lie on top of it.
  return createPortal(
    <motion.section
      ref={panel}
      tabIndex={-1}
      aria-label="Source page"
      initial={hidden}
      animate={{ x: 0, y: 0 }}
      exit={hidden}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      className="fixed inset-x-0 bottom-0 z-40 flex h-[78dvh] flex-col rounded-t-3xl bg-card shadow-bar focus-visible:outline-none lg:top-16 lg:right-0 lg:left-auto lg:h-auto lg:w-[42vw] lg:max-w-3xl lg:rounded-tr-none"
    >
      <div className="flex items-center gap-0.5 px-3 py-3 sm:px-5">
        <h2 className="mr-auto text-lg whitespace-nowrap">Page {page} of {doc.pages}</h2>
        <IconButton label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}><BackIcon /></IconButton>
        <IconButton label="Next page" disabled={page >= doc.pages} onClick={() => setPage(page + 1)}><NextIcon /></IconButton>
        <IconButton label="Zoom out" disabled={step === 0} onClick={() => setZoom(ZOOMS[step - 1])}><MinusIcon /></IconButton>
        <span className="w-11 text-center text-sm" aria-live="polite">{zoom}%</span>
        <IconButton label="Zoom in" disabled={step === ZOOMS.length - 1} onClick={() => setZoom(ZOOMS[step + 1])}><PlusIcon /></IconButton>
        <IconButton label="Close the source" onClick={onClose}><CloseIcon /></IconButton>
      </div>
      {page !== citation.page && (
        <button type="button" className="mx-5 mb-2 w-fit cursor-pointer text-sm font-semibold text-primary underline" onClick={() => setPage(citation.page)}>
          Back to the source on page {citation.page}
        </button>
      )}
      <div tabIndex={0} role="group" aria-label="Page image, scrollable" className="min-h-0 flex-1 overflow-auto bg-line/60 p-3">
        {status === "loading" && <Loading>Loading page…</Loading>}
        {status === "error" && <ErrorMessage>This page could not be loaded.</ErrorMessage>}
        <img
          key={url}
          src={url}
          alt={`Page ${page} of ${doc.name}${page === citation.page ? ", with the source highlighted" : ""}`}
          style={{ width: `${zoom}%` }}
          className={`mx-auto max-w-none rounded-sm shadow-soft transition-opacity ${status === "ready" ? "" : "opacity-0"}`}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("error")}
        />
      </div>
    </motion.section>,
    document.body,
  );
}
