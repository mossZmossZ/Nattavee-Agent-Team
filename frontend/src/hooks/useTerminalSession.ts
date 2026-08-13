import { useCallback, useEffect, useRef } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { getWsTicket, wsUrl } from "@/lib/api";
import { setStatus, clearStatus } from "@/lib/sessionStore";

/**
 * Owns one xterm.js instance + its WebSocket for the lifetime of the agent
 * session (mount to unmount == session created to session removed). Visible
 * or not, the socket and buffer stay alive so background sessions keep
 * running per spec.md §2.4 ("multiple agents can run concurrently").
 */
export function useTerminalSession(agentId: string, containerRef: React.RefObject<HTMLDivElement | null>) {
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const term = new Terminal({
      cursorBlink: true,
      fontFamily: "var(--font-label), monospace",
      fontSize: 13,
      theme: {
        background: "#1a1a1a",
      },
      allowProposedApi: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(container);
    termRef.current = term;
    fitRef.current = fit;

    let cancelled = false;
    let ws: WebSocket | null = null;

    setStatus(agentId, "connecting");

    getWsTicket()
      .then(({ ticket }) => {
        if (cancelled) return;
        ws = new WebSocket(wsUrl(agentId, ticket));
        ws.binaryType = "arraybuffer";
        wsRef.current = ws;

        ws.onopen = () => {
          setStatus(agentId, "open");
          try {
            fit.fit();
            ws?.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
          } catch {
            // container may be hidden (0 size) on first connect; a later
            // visibility-triggered fit will resend the correct size.
          }
        };
        ws.onmessage = (event) => {
          if (event.data instanceof ArrayBuffer) {
            term.write(new Uint8Array(event.data));
          }
        };
        ws.onclose = () => setStatus(agentId, "closed");
        ws.onerror = () => setStatus(agentId, "error");

        term.onData((data) => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "input", data }));
          }
        });
      })
      .catch(() => {
        if (!cancelled) setStatus(agentId, "error");
      });

    return () => {
      cancelled = true;
      ws?.close();
      term.dispose();
      clearStatus(agentId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  const refit = useCallback(() => {
    const term = termRef.current;
    const fit = fitRef.current;
    const ws = wsRef.current;
    if (!term || !fit) return;
    try {
      fit.fit();
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
      }
    } catch {
      // container hidden; skip until visible again
    }
  }, []);

  return { refit };
}
