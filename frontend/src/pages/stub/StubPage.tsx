import { HumButton } from "@/components/app/HumButton";
import type { StubPhase } from "@/lib/phases";

export function StubPage({ phase }: { phase: StubPhase }) {
  return (
    <div className="stub-page">
      <p className="eyebrow">PHASE {phase.phase} · NOT YET BUILT</p>
      <h1>{phase.label}</h1>
      <p>{phase.purpose}</p>
      <p>
        This phase hasn't gone through <code>superpowers:brainstorming</code> yet — per{" "}
        <code>CLAUDE.md</code>, scope gets written into <code>task.md</code> before any of this is
        built.
      </p>
      <div>
        <HumButton humStyle="outline" disabled>
          Nothing to do here yet
        </HumButton>
      </div>
    </div>
  );
}
