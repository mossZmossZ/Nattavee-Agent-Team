import { useSyncExternalStore } from "react";
import {
  getSessionsSnapshot,
  getStatusSnapshot,
  subscribeSessions,
  subscribeStatus,
  type ConnectionStatus,
  type SessionRecord,
} from "@/lib/sessionStore";

export function useSessions(): SessionRecord[] {
  return useSyncExternalStore(subscribeSessions, getSessionsSnapshot, getSessionsSnapshot);
}

export function useConnectionStatuses(): Map<string, ConnectionStatus> {
  return useSyncExternalStore(subscribeStatus, getStatusSnapshot, getStatusSnapshot);
}
