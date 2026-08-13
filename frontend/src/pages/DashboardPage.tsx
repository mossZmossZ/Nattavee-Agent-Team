import { Link } from "react-router-dom";
import { useSessions, useConnectionStatuses } from "@/hooks/useSessions";

const STATUS_LABEL: Record<string, string> = {
  open: "Connected",
  connecting: "Connecting",
  closed: "Disconnected",
  error: "Error",
};

export function DashboardPage() {
  const sessions = useSessions();
  const statuses = useConnectionStatuses();

  const counts = sessions.reduce(
    (acc, s) => {
      const status = statuses.get(s.agentId) ?? "connecting";
      if (status === "open") acc.open += 1;
      else if (status === "connecting") acc.connecting += 1;
      else acc.idle += 1;
      return acc;
    },
    { open: 0, connecting: 0, idle: 0 },
  );

  return (
    <div className="dashboard-page">
      <h1>Dashboard</h1>
      <p className="dashboard-page__lede">
        {sessions.length === 0
          ? "No agents running right now."
          : `Overview of your ${sessions.length} agent session${sessions.length === 1 ? "" : "s"}.`}
      </p>

      {sessions.length > 0 && (
        <div className="dashboard-stats" aria-label="Session summary">
          <span className="dashboard-stat">
            <strong>{counts.open}</strong> connected
          </span>
          <span className="dashboard-stat">
            <strong>{counts.connecting}</strong> connecting
          </span>
          <span className="dashboard-stat">
            <strong>{counts.idle}</strong> idle
          </span>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="card dashboard-empty">
          <p>No agents yet — use the + tab above to spawn your first session.</p>
        </div>
      ) : (
        <div className="dashboard-grid">
          {sessions.map((session) => {
            const status = statuses.get(session.agentId) ?? "connecting";
            return (
              <Link
                key={session.agentId}
                to={`/?session=${session.agentId}`}
                className="card dashboard-card"
              >
                <div className="dashboard-card__top">
                  <h3>{session.name}</h3>
                  <span className="status-badge" data-status={status}>
                    {STATUS_LABEL[status]}
                  </span>
                </div>
                <dl>
                  <dt>Working directory</dt>
                  <dd>
                    <span className="mono">{session.workingDirectory}</span>
                  </dd>
                  <dt>Model alias</dt>
                  <dd>
                    <span className="mono">{session.modelAlias}</span>
                  </dd>
                </dl>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
