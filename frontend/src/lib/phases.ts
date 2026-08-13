export interface StubPhase {
  phase: number;
  path: string;
  label: string;
  purpose: string;
}

/** Purpose lines copied verbatim from spec.md §1 — the roadmap table. */
export const STUB_PHASES: StubPhase[] = [
  {
    phase: 2,
    path: "/ai-infra",
    label: "AI Infra Layer",
    purpose:
      "Proxy that exposes multiple providers (Claude, DeepSeek, OpenRouter, etc.) behind model aliases, e.g. claude-deepseek.",
  },
  {
    phase: 3,
    path: "/templating",
    label: "Templating",
    purpose: "Scaffolding for creating new agent teams and projects from a template.",
  },
  {
    phase: 5,
    path: "/web-chat",
    label: "Web Chat",
    purpose: "Chat-style interface to the agent team, distinct from the raw terminal.",
  },
  {
    phase: 6,
    path: "/git",
    label: "Git",
    purpose: "How agents interact with repos — branches, commits, PRs.",
  },
  {
    phase: 7,
    path: "/assets",
    label: "Assets",
    purpose: "Storage and tracking of files agents produce.",
  },
  {
    phase: 8,
    path: "/skills",
    label: "Skills",
    purpose: "Reusable capabilities agents can invoke.",
  },
  {
    phase: 9,
    path: "/notifications",
    label: "Notifications",
    purpose: "Discord/Telegram notifications, centralized Grafana dashboard.",
  },
];
