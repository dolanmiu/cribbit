import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredKeepsake } from "@punktown/crib/firestore";

import type { InhabitedCrib } from "../../crib/cribSnapshot";
import { sampleCrib } from "../../crib/sampleCrib.test-utils";
import { FlowerCard } from "./FlowerCard";

const crib = sampleCrib();
const finished = crib.tasks.find(({ state }) => state === "done");
const finisher = crib.critters.find(({ id }) => id === finished?.critterId);

const keepsake = (changes: Partial<StoredKeepsake>): StoredKeepsake => {
  return {
    id: "k1",
    taskId: finished?.id ?? "",
    critterId: finisher?.id ?? "",
    title: "Q3 roadmap in Notion",
    place: "web",
    where: "https://www.notion.so/q3-roadmap",
    leftAtMs: Date.now(),
    ...changes,
  };
};

const show = (keepsakes: readonly StoredKeepsake[], onClose = vi.fn()) => {
  const withKeepsakes: InhabitedCrib = { ...crib, keepsakes };

  render(<FlowerCard crib={withKeepsakes} onClose={onClose} taskId={finished?.id ?? ""} />);

  return screen.getByRole("region", { name: finished?.title });
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("FlowerCard", () => {
  it("names the work, who finished it and when", () => {
    expect(show([])).toHaveTextContent(`${finisher?.name} finished it today.`);
    expect(screen.getByText(`${finisher?.name} left no keepsake for it.`)).toBeInTheDocument();
  });

  it("opens a web keepsake in a new tab, never letting the page reach back", () => {
    show([keepsake({})]);
    const link = screen.getByRole("link", { name: "Open on www.notion.so" });

    expect(link).toHaveAttribute("href", "https://www.notion.so/q3-roadmap");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("never makes a link of an address that isn't the web", () => {
    show([keepsake({ where: "javascript:alert(1)" })]);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows a file's path, with a way to copy it", async () => {
    const writeText = vi.fn(async () => {});

    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    show([keepsake({ place: "file", where: "/home/sam/notes/roadmap.md" })]);

    expect(screen.getByText("/home/sam/notes/roadmap.md")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: 'Copy the path to "Q3 roadmap in Notion"' }),
    );

    expect(writeText).toHaveBeenCalledWith("/home/sam/notes/roadmap.md");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Copy the path/ })).toHaveTextContent("Copied"),
    );
  });

  it("closes", () => {
    const onClose = vi.fn();

    show([], onClose);
    fireEvent.click(screen.getByRole("button", { name: "Close the flower's card" }));

    expect(onClose).toHaveBeenCalled();
  });
});
