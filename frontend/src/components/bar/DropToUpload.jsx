// Lets the user drop a PDF anywhere on the page. A full-screen hint appears while a file is over it.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useDocuments } from "../DocumentContext.jsx";

const hasFile = (event) => event.dataTransfer?.types.includes("Files");

export default function DropToUpload() {
  const { upload } = useDocuments();
  const [over, setOver] = useState(false);
  const latest = useRef(upload);
  latest.current = upload;

  useEffect(() => {
    let depth = 0; // enter and leave also fire for every element inside the page
    const handlers = {
      dragenter: (event) => { if (hasFile(event)) { depth += 1; setOver(true); } },
      dragleave: (event) => { if (hasFile(event)) { depth -= 1; if (depth <= 0) setOver(false); } },
      dragover: (event) => hasFile(event) && event.preventDefault(),
      drop: (event) => {
        if (!hasFile(event)) return;
        event.preventDefault();
        depth = 0;
        setOver(false);
        latest.current(event.dataTransfer.files[0]);
      },
    };
    Object.entries(handlers).forEach(([name, handler]) => window.addEventListener(name, handler));
    return () => Object.entries(handlers).forEach(([name, handler]) => window.removeEventListener(name, handler));
  }, []);

  return (
    <AnimatePresence>
      {over && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-ink/80 p-6"
        >
          <p className="text-center font-heading text-4xl font-semibold text-white sm:text-6xl">Drop it. Let the words out.</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
