// App layout: living background, navigation and the three pages.
import { motion } from "motion/react";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import LivingBackground from "./components/background/LivingBackground.jsx";
import { MotionChoiceProvider } from "./components/background/MotionChoice.jsx";
import { DocumentProvider } from "./components/DocumentContext.jsx";
import NavBar from "./components/NavBar.jsx";
import ServerStatus from "./components/ServerStatus.jsx";
import Chat from "./pages/Chat.jsx";
import Teacher from "./pages/Teacher.jsx";
import Game from "./pages/Game.jsx";

// Tries out every movement of the teacher. Only for development, not part of the finished website.
const TeacherPreview = import.meta.env.DEV ? lazy(() => import("./pages/TeacherPreview.jsx")) : null;

export default function App() {
  const location = useLocation();
  return (
    <MotionChoiceProvider>
      <DocumentProvider>
        <LivingBackground />
        <div className="flex h-dvh flex-col overflow-hidden">
          <NavBar />
          <ServerStatus />
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 flex min-h-0 flex-1 flex-col"
          >
            <Routes location={location}>
              <Route path="/chat" element={<Chat />} />
              <Route path="/teacher" element={<Teacher />} />
              {TeacherPreview && <Route path="/teacher-preview" element={<Suspense><TeacherPreview /></Suspense>} />}
              <Route path="/game" element={<Game />} />
              <Route path="*" element={<Navigate to="/chat" replace />} />
            </Routes>
          </motion.div>
        </div>
      </DocumentProvider>
    </MotionChoiceProvider>
  );
}
