export interface SessionRecord {
  agentId: string;
  name: string;
  workingDirectory: string;
  modelAlias: string;
  createdAt: string;
}

const STORAGE_KEY = "agent-tabs";

function readFromStorage(): SessionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// useSyncExternalStore requires getSnapshot to return a stable reference
// when nothing changed — cache it in memory instead of re-parsing
// localStorage (and allocating a new array) on every read.
let cachedSessions: SessionRecord[] = readFromStorage();

function writeAll(sessions: SessionRecord[]) {
  cachedSessions = sessions;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  listeners.forEach((cb) => cb());
}

const listeners = new Set<() => void>();

export function subscribeSessions(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

export function getSessionsSnapshot(): SessionRecord[] {
  return cachedSessions;
}

export function addSession(record: SessionRecord) {
  writeAll([...cachedSessions, record]);
}

export function removeSession(agentId: string) {
  writeAll(cachedSessions.filter((s) => s.agentId !== agentId));
}

export type ConnectionStatus = "connecting" | "open" | "closed" | "error";

// Same stable-reference requirement as above — replace the Map wholesale on
// every mutation rather than mutating in place, so useSyncExternalStore's
// Object.is check actually sees the change.
let statusMap = new Map<string, ConnectionStatus>();
const statusListeners = new Set<() => void>();

export function subscribeStatus(callback: () => void): () => void {
  statusListeners.add(callback);
  return () => statusListeners.delete(callback);
}

export function getStatusSnapshot(): Map<string, ConnectionStatus> {
  return statusMap;
}

export function setStatus(agentId: string, status: ConnectionStatus) {
  statusMap = new Map(statusMap).set(agentId, status);
  statusListeners.forEach((cb) => cb());
}

export function clearStatus(agentId: string) {
  const next = new Map(statusMap);
  next.delete(agentId);
  statusMap = next;
  statusListeners.forEach((cb) => cb());
}
