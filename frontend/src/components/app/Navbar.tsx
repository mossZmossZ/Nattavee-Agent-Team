import { useSessions, useConnectionStatuses } from "@/hooks/useSessions";

export function Navbar() {
  const sessions = useSessions();
  const statuses = useConnectionStatuses();
  const active = sessions.filter((s) => statuses.get(s.agentId) === "open").length;

  return (
    <header className="navbar">
      <div className="navbar__brand">
        <span className="navbar__mark" aria-hidden="true" />
        Agent Terminal
      </div>
      <div className="navbar__right">
        <span className="navbar__status">
          <span
            className="sidebar__dot"
            data-status={active > 0 ? "open" : "idle"}
            aria-hidden="true"
          />
          {active > 0 ? `${active} running` : "Idle"}
        </span>
      </div>
    </header>
  );
}
