import { useState } from "react";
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

export function App() {
  const [authed, setAuthed] = useState(() => !!getApiKey());

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Landing onAuth={() => setAuthed(true)} />} />
        <Route path="/docs" element={<Docs />} />
        {authed ? (
          <>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/specs" element={<Specs />} />
            <Route path="/runs" element={<Runs />} />
            <Route path="/runs/:runId" element={<RunDetail />} />
            <Route path="/compare" element={<Compare />} />
          </>
        ) : null}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
