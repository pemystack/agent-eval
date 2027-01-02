import { type ReactNode, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Landing } from "./pages/Landing";
import { Dashboard } from "./pages/Dashboard";
import { Specs } from "./pages/Specs";
import { Runs } from "./pages/Runs";
import { RunDetail } from "./pages/RunDetail";
import { Compare } from "./pages/Compare";
import { Docs } from "./pages/Docs";
import { getApiKey } from "./api";

function ProtectedRoute({ children }: { children: ReactNode }) {
  if (!getApiKey()) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function App() {
  const [, setAuthed] = useState(() => !!getApiKey());

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Landing onAuth={() => setAuthed(true)} />} />
        <Route path="/docs" element={<Docs />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/specs" element={<ProtectedRoute><Specs /></ProtectedRoute>} />
        <Route path="/runs" element={<ProtectedRoute><Runs /></ProtectedRoute>} />
        <Route path="/runs/:runId" element={<ProtectedRoute><RunDetail /></ProtectedRoute>} />
        <Route path="/compare" element={<ProtectedRoute><Compare /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
