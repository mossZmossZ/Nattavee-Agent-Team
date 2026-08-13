import { Link, NavLink, useLocation, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import { HumButton } from "@/components/app/HumButton";
import { useSessions, useConnectionStatuses } from "@/hooks/useSessions";
import { useCloseSession } from "@/hooks/useCloseSession";
import { STUB_PHASES } from "@/lib/phases";

export function Sidebar({ onNewAgent }: { onNewAgent: () => void }) {
  const sessions = useSessions();
  const statuses = useConnectionStatuses();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const closeSession = useCloseSession();
  const isSessionsRoute = location.pathname === "/";
  const requested = searchParams.get("session");
  const activeId =
    requested && sessions.some((s) => s.agentId === requested)
      ? requested
      : sessions[0]?.agentId;

  return (
    <nav className="sidebar" aria-label="Primary">
      <div className="sidebar__group">
        <p className="eyebrow sidebar__label">Sessions</p>
        {sessions.map((session) => (
          <div
            key={session.agentId}
            className="sidebar__row"
            data-active={isSessionsRoute && session.agentId === activeId ? "true" : "false"}
          >
            <Link to={`/?session=${session.agentId}`} className="sidebar__link">
              <span
                className="sidebar__dot"
                data-status={statuses.get(session.agentId) ?? "connecting"}
                aria-hidden="true"
              />
              <span className="sidebar__name">{session.name}</span>
            </Link>
            <button
              type="button"
              className="sidebar__close"
              aria-label={`Close ${session.name}`}
              title={`Close ${session.name}`}
              onClick={() => closeSession(session.agentId, activeId)}
            >
              <X size={13} />
            </button>
          </div>
        ))}
        <HumButton
          humStyle="soft"
          size="sm"
          className="sidebar__new"
          aria-label="New agent session"
          onClick={onNewAgent}
        >
          <span aria-hidden="true">+</span>
          <span>New agent</span>
        </HumButton>
      </div>

      <div className="sidebar__group">
        <p className="eyebrow sidebar__label">Platform</p>
        <NavLink
          to="/dashboard"
          className="sidebar__link"
          data-active={location.pathname === "/dashboard" ? "true" : "false"}
        >
          Dashboard
        </NavLink>
        {STUB_PHASES.map((phase) => (
          <NavLink
            key={phase.path}
            to={phase.path}
            className="sidebar__link"
            data-active={location.pathname === phase.path ? "true" : "false"}
            data-disabled="true"
          >
            {phase.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
