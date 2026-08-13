import { useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Navbar } from "@/components/app/Navbar";
import { Sidebar } from "@/components/app/Sidebar";
import { NewAgentModal } from "@/components/app/NewAgentModal";
import { SessionsPage } from "@/pages/SessionsPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { StubPage } from "@/pages/stub/StubPage";
import { STUB_PHASES } from "@/lib/phases";

export function AppShell() {
  const [modalOpen, setModalOpen] = useState(false);
  const location = useLocation();
  const isSessionsRoute = location.pathname === "/";

  return (
    <div className="app-shell">
      <Navbar />
      <div className="app-shell__body">
        <Sidebar onNewAgent={() => setModalOpen(true)} />
        <main className="app-shell__main">
          <div style={{ display: isSessionsRoute ? "contents" : "none" }}>
            <SessionsPage onNewAgent={() => setModalOpen(true)} />
          </div>
          {!isSessionsRoute && (
            <Routes>
              <Route path="/dashboard" element={<DashboardPage />} />
              {STUB_PHASES.map((phase) => (
                <Route key={phase.path} path={phase.path} element={<StubPage phase={phase} />} />
              ))}
            </Routes>
          )}
        </main>
      </div>
      <NewAgentModal open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  );
}
