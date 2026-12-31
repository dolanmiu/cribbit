import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { type StoredChat, usualFreeWill } from "@punktown/crib";

import { ChatBubbles } from "./ChatBubbles";

const critters = [
  { id: "pip", name: "Pip", meal: null },
  { id: "clover", name: "Clover", meal: null },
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

  it("shows what a critter's thinking as it sets off to do as it chose, for a little while", () => {
    const chose = (atMs: number) => [
      {
        ...usualFreeWill,
        critterId: "clover",
        writtenBy: "ada",
        lately: [{ did: "Having a bath", thought: "Bubbles would be lovely.", atMs }],
      },
    ];
    const at = (atMs: number) => (
      <ChatBubbles bubbles={new Map()} chats={[]} critters={critters} freeWills={chose(atMs)} />
    );
    const { rerender } = render(at(Date.now()));

    expect(screen.getByText("Bubbles would be lovely.")).toHaveTextContent(
      "Clover thinks: Bubbles would be lovely.",
    );

    rerender(at(Date.now() - 60_000));
    expect(screen.queryByText("Bubbles would be lovely.")).not.toBeInTheDocument();
  });

  it("has critters sat at a table together talk over their meal", () => {
    render(
      <ChatBubbles
        bubbles={new Map()}
        chats={[]}
        critters={critters}
        tables={new Map([["table-1", ["pip", "clover"]]])}
      />,
    );

    expect(screen.getByRole("list", { name: "What the critters are saying" })).toHaveTextContent(
      /^(Pip|Clover): ./,
    );
  });

  it("says why a tool didn't work, while its critter is at work", () => {
    const errand = {
      tool: "Google Calendar: List events",
      yard: null,
      spot: { x: 0, z: 5 },
      facing: 0,
      seconds: 0,
      over: true,
      problem: "Sign in again.",
    };
    const pip = { ...critters[0], status: "working" as const, errand };
    const { rerender } = render(
      <ChatBubbles bubbles={new Map()} chats={[chat(["Hi!"])]} critters={[pip, critters[1]]} />,
    );

    expect(screen.getByText("Sign in again.")).toHaveTextContent("Pip: Sign in again.");
    expect(screen.queryByText("Hi!")).not.toBeInTheDocument();

    rerender(
      <ChatBubbles bubbles={new Map()} chats={[]} critters={[{ ...pip, status: "complete" }]} />,
    );

    expect(screen.queryByText("Sign in again.")).not.toBeInTheDocument();
  });

  it("shows what one critter asks another before any chat, with one bubble each", () => {
    const consult = {
      askId: "ask-1",
      from: "pip",
      to: "clover",
      question: "When is the boiler due?",
      answer: null,
      over: false,
      askedAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
    const shown = (answer: string | null) => (
      <ChatBubbles
        bubbles={new Map()}
        chats={[chat(["Morning!", "Hello, Pip."])]}
        consults={[{ ...consult, answer, over: answer !== null }]}
        critters={critters}
      />
    );
    const { rerender } = render(shown(null));

    expect(screen.getByText("When is the boiler due?")).toHaveTextContent("Pip: When is");
    expect(screen.getByText("Clover is thinking what to say")).toBeInTheDocument();
    expect(screen.queryByText("Hello, Pip.")).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);

    rerender(shown("In March."));
    expect(screen.getByText("In March.")).toHaveTextContent("Clover: In March.");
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
