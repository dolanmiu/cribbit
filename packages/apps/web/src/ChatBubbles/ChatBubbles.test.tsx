import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { StoredChat } from "@cribbit/crib";

import { ChatBubbles } from "./ChatBubbles";

const critters = [
  { id: "pip", name: "Pip" },
  { id: "clover", name: "Clover" },
];

const chat = (lines: readonly string[]): StoredChat => {
  return {
    id: "clover_pip",
    critters: ["pip", "clover"],
    lines,
    over: false,
    updatedAtMs: Date.now(),
  };
};

describe("ChatBubbles", () => {
  it("shows the last line over whoever said it, and a thought over whoever speaks next", () => {
    const bubbles = new Map<string, HTMLElement>();

    render(
      <ChatBubbles
        bubbles={bubbles}
        chats={[chat(["Morning!", "Hello, Pip."])]}
        critters={critters}
      />,
    );

    const said = within(screen.getByRole("list", { name: "What the critters are saying" }));

    expect(said.getByText("Hello, Pip.")).toHaveTextContent("Clover: Hello, Pip.");
    expect(said.getByText("Pip is thinking what to say")).toBeInTheDocument();
    expect(said.queryByText("Morning!")).not.toBeInTheDocument();
    expect([...bubbles.keys()].sort()).toEqual(["clover", "pip"]);
  });

  it("lets the meadow go of a bubble once it comes down", () => {
    const bubbles = new Map<string, HTMLElement>();
    const { rerender } = render(
      <ChatBubbles bubbles={bubbles} chats={[chat(["Morning!"])]} critters={critters} />,
    );

    rerender(<ChatBubbles bubbles={bubbles} chats={[]} critters={critters} />);

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(bubbles.size).toBe(0);
  });
});
