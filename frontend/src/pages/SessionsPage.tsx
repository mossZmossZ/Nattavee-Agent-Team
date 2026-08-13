import { useSearchParams } from "react-router-dom";
import { Terminal, X } from "lucide-react";
import { SessionTabs } from "@/components/app/SessionTabs";
import { TerminalPane } from "@/components/app/TerminalPane";
import { HumButton } from "@/components/app/HumButton";
import { useSessions, useConnectionStatuses } from "@/hooks/useSessions";
import { useCloseSession } from "@/hooks/useCloseSession";

const STATUS_LABEL: Record<string, string> = {
  open: "Connected",
  connecting: "Connecting",
  closed: "Disconnected",
  error: "Error",
};

export function SessionsPage({ onNewAgent }: { onNewAgent: () => void }) {
  const sessions = useSessions();
  const statuses = useConnectionStatuses();
  const closeSession = useCloseSession();
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("session");
  const activeId =
    requested && sessions.some((s) => s.agentId === requested)
      ? requested
      : sessions[0]?.agentId;

  if (sessions.length === 0) {
    return (
      <div className="sessions-page">
        <div className="session-empty">
          <div className="session-empty__card">
            <div className="session-empty__glyph" aria-hidden="true">
              <Terminal size={22} />
            </div>
            <h2>No agents running yet.</h2>
            <p>
              Spawn a <code>claude</code> CLI session in a server-side PTY, scoped to a working
              directory inside the allowlisted projects root.
            </p>
            <HumButton onClick={onNewAgent}>+ New agent</HumButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sessions-page">
      <SessionTabs onNewAgent={onNewAgent} />
      {sessions.map((session) => {
        const active = session.agentId === activeId;
        const status = statuses.get(session.agentId) ?? "connecting";
        return (
          <section
            key={session.agentId}
            className="session-shell"
            style={{ display: active ? "flex" : "none" }}
          >
            <header className="session-header">
              <div className="session-header__identity">
                <span className="sidebar__dot" data-status={status} aria-hidden="true" />
                <span className="session-header__name">{session.name}</span>
              </div>
              <div className="session-header__meta">
                <span>{session.modelAlias}</span>
                <span className="session-header__sep" aria-hidden="true">
                  ·
                </span>
                <span>{session.workingDirectory}</span>
              </div>
              <span className="status-badge" data-status={status}>
                {STATUS_LABEL[status]}
              </span>
              <button
                type="button"
                className="session-header__close"
                aria-label={`Close ${session.name}`}
                title="Close session"
                onClick={() => closeSession(session.agentId, activeId)}
              >
                <X size={16} />
              </button>
            </header>
            <TerminalPane agentId={session.agentId} />
          </section>
        );
      })}
    </div>
  );
}
