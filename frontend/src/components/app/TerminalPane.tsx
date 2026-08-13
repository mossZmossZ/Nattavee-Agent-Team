import { useEffect, useRef } from "react";
import { useTerminalSession } from "@/hooks/useTerminalSession";

export function TerminalPane({ agentId }: { agentId: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { refit } = useTerminalSession(agentId, containerRef);

  // Always-on observer: the container is `display:none` while its session is
  // backgrounded and `flex` when active, so a ResizeObserver (rather than a
  // one-shot refit gated on `active`) is what reliably re-fits xterm the
  // moment the pane regains a real size — including window resizes.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => refit());
    observer.observe(el);
    return () => observer.disconnect();
  }, [refit]);

  return <div className="terminal-pane" ref={containerRef} />;
}
