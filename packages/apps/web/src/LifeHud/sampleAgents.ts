import type { AgentStatus, AgentSummary } from "@cribbit/core/domain";

/** The hand-drawn creatures available for an agent's HUD portrait. */
export type Critter = "frog" | "rabbit" | "bear";

/**
 * Pairs the shared agent summary with what the HUD alone needs: a portrait and a
 * one-line task, so presentation details stay out of core's portable domain.
 */
export type HudAgent = AgentSummary & {
  critter: Critter;
  task: string;
};

/** A household always has someone selected, so the roster never starts empty. */
export type Household = readonly [HudAgent, ...HudAgent[]];

/** Status words written for people glancing at the HUD, not for logs. */
export const agentStatusLabels: Record<AgentStatus, string> = {
  working: "Working",
  blocked: "Needs you",
  complete: "Done",
};

/**
 * Synthetic residents that let the POC show every agent status before any real
 * agent data reaches the web app. The HUD labels them as sample data.
 */
export const sampleAgents: Household = [
  {
    id: "pip",
    name: "Pip",
    status: "working",
    critter: "frog",
    task: "Tidying up the README",
  },
  {
    id: "clover",
    name: "Clover",
    status: "blocked",
    critter: "rabbit",
    task: "Waiting on your review",
  },
  {
    id: "bramble",
    name: "Bramble",
    status: "complete",
    critter: "bear",
    task: "Finished the test sweep",
  },
];
