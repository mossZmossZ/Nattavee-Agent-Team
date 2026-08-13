// Must share a host with the frontend (both "localhost") — the session
// cookie is SameSite=Lax, and Chrome treats "127.0.0.1" and "localhost" as
// different sites, so a 127.0.0.1 backend would never receive the cookie
// on cross-origin fetches from a localhost:5173 page.
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      const body = await res.json();
      message = body?.detail ?? body?.message ?? message;
    } catch {
      // no JSON body
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function login(token: string): Promise<{ status: string }> {
  return request("/login", { method: "POST", body: JSON.stringify({ token }) });
}

export function getWsTicket(): Promise<{ ticket: string }> {
  return request("/ws-ticket");
}

export interface CreateAgentInput {
  name: string;
  working_directory: string;
  model_alias: string;
}

export function createAgent(input: CreateAgentInput): Promise<{ agent_id: string }> {
  return request("/agents", { method: "POST", body: JSON.stringify(input) });
}

export function deleteAgent(agentId: string): Promise<{ status: string }> {
  return request(`/agents/${agentId}`, { method: "DELETE" });
}

export function wsUrl(agentId: string, ticket: string): string {
  const httpUrl = new URL(API_BASE);
  const wsProtocol = httpUrl.protocol === "https:" ? "wss:" : "ws:";
  return `${wsProtocol}//${httpUrl.host}/ws/agents/${agentId}?ticket=${encodeURIComponent(ticket)}`;
}
