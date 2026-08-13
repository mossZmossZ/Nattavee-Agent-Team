import { useNavigate } from "react-router-dom";
import { deleteAgent } from "@/lib/api";
import { removeSession } from "@/lib/sessionStore";
import { useSessions } from "@/hooks/useSessions";

/**
 * Shared close handler for both the sidebar and the terminal session header.
 * Terminates the agent server-side (best-effort), drops it from the persisted
 * tab list, and navigates away if the closed session was the active one.
 */
export function useCloseSession() {
  const navigate = useNavigate();
  const sessions = useSessions();

  return function closeSession(agentId: string, activeId?: string) {
    deleteAgent(agentId).catch(() => {
      // best-effort — the session may already be gone server-side
    });
    removeSession(agentId);
    const remaining = sessions.filter((s) => s.agentId !== agentId);
    if (activeId === agentId) {
      navigate(remaining[0] ? `/?session=${remaining[0].agentId}` : "/");
    }
  };
}
