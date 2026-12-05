import { useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";

import { agentStatusLabels, type Household } from "../sampleAgents";
import { CritterPortrait } from "./CritterPortrait/CritterPortrait";

/**
 * The household strip: who is home, with the selected agent's current task
 * beside the portraits, the way a life-sim keeps its active character in view.
 */
export function AgentRoster({ agents }: { agents: Household }) {
  const [activeAgent, setActiveAgent] = useState(agents[0]);
  const activeStatus = agentStatusLabels[activeAgent.status];

  function handleValueChange(value: string[]) {
    const nextAgent = agents.find((agent) => agent.id === value[0]);

    // Pressing the selected portrait again would empty the group; keep someone in view.
    if (nextAgent) {
      setActiveAgent(nextAgent);
    }
  }

  return (
    <div className="life-hud__household">
      <ToggleGroup
        aria-label="Agents"
        className="agent-roster"
        onValueChange={handleValueChange}
        value={[activeAgent.id]}
      >
        {agents.map((agent) => {
          const status = agentStatusLabels[agent.status];

          return (
            <Tooltip key={agent.id}>
              <TooltipTrigger
                render={
                  <ToggleGroupItem
                    aria-label={`${agent.name}, ${status.toLowerCase()}`}
                    className="agent-portrait"
                    data-critter={agent.critter}
                    data-status={agent.status}
                    value={agent.id}
                  />
                }
              >
                <CritterPortrait critter={agent.critter} />
                <span aria-hidden="true" className="agent-portrait__status" />
              </TooltipTrigger>
              <TooltipContent>
                {agent.name} · {status}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </ToggleGroup>

      <div className="agent-caption">
        <p className="agent-caption__name">
          {activeAgent.name}
          <span className="agent-caption__status" data-status={activeAgent.status}>
            {activeStatus}
          </span>
        </p>
        <p className="agent-caption__task">{activeAgent.task}</p>
      </div>
    </div>
  );
}
