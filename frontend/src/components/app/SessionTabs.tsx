import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Plus, X } from "lucide-react";
import { useSessions, useConnectionStatuses } from "@/hooks/useSessions";
import { useCloseSession } from "@/hooks/useCloseSession";

export function SessionTabs({ onNewAgent }: { onNewAgent: () => void }) {
  const sessions = useSessions();
  const statuses = useConnectionStatuses();
  const closeSession = useCloseSession();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isSessionsRoute = location.pathname === "/";
  const requested = searchParams.get("session");
  const activeId =
    requested && sessions.some((s) => s.agentId === requested)
      ? requested
      : sessions[0]?.agentId;

  return (
    <div className="tab-bar" aria-label="Agent sessions">
      {sessions.map((session) => {
        const status = statuses.get(session.agentId) ?? "connecting";
        const active = isSessionsRoute && session.agentId === activeId;
        return (
          <div key={session.agentId} className="tab" data-active={active ? "true" : "false"}>
            <Link
              to={`/?session=${session.agentId}`}
              className="tab__link"
              aria-current={active ? "page" : undefined}
              title={`${session.name} · ${session.modelAlias}`}
            >
              <span className="sidebar__dot" data-status={status} aria-hidden="true" />
              <span className="tab__name">{session.name}</span>
            </Link>
            <button
              type="button"
              className="tab__close"
              aria-label={`Close ${session.name}`}
              title={`Close ${session.name}`}
              onClick={() => closeSession(session.agentId, activeId)}
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="tab-bar__add"
        aria-label="New agent session"
        title="New agent"
        onClick={onNewAgent}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
