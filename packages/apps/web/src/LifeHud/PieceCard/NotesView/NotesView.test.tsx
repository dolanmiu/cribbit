import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { copySheetAgainTitle, fileCopyTitle, type Sheet } from "@cribbit/crib";
import { taskReviewDefaults } from "@cribbit/models";

import { sampleCrib } from "../../../crib/sampleCrib.test-utils";
import { NotesView } from "./NotesView";

const note = (id: string, changes: Partial<Sheet> = {}): Sheet => ({
  id,
  furnitureId: "cabinet",
  title: id,
  text: "",
  keptIn: null,
  critterId: "pip",
  writtenAtMs: 1,
  ...changes,
});

const pip = { id: "pip", name: "Pip" };

const show = (sheets: Sheet[], onQueue = vi.fn(async () => {}), tasks = sampleCrib().tasks) => {
  render(
    <NotesView
      askers={[pip]}
      crib={{ ...sampleCrib(), sheets, tasks }}
      furnitureId="cabinet"
      onQueue={onQueue}
    />,
  );

  return onQueue;
};

describe("NotesView", () => {
  it("lists a cabinet's notes by title, each opening to what it says", () => {
    show([
      note("b", { title: "Releasing", text: "Tag it,\nthen let CI publish." }),
      note("a", { title: "Onboarding" }),
      note("c", { furnitureId: "elsewhere", title: "Not here" }),
    ]);

    const notes = within(screen.getByRole("list", { name: "Notes" })).getAllByRole("listitem");

    expect(notes).toHaveLength(2);
    expect(notes[0]).toHaveTextContent(/^Onboarding$/);
    expect(notes[1]).toHaveTextContent(/^Releasing/);
    expect(notes[1]).toHaveTextContent("Tag it, then let CI publish.");
  });

  it("says a copied note's source, and asks a critter to copy it again", () => {
    const onQueue = show([
      note("roadmap", {
        title: "Roadmap",
        keptIn: {
          where: "https://www.notion.so/Roadmap",
          wiring: "Notion: the Roadmap page",
          everyMinutes: 0,
          critterId: "pip",
        },
      }),
    ]);

    expect(screen.getByRole("link", { name: "www.notion.so" })).toHaveAttribute(
      "href",
      "https://www.notion.so/Roadmap",
    );
    expect(screen.getByText("Copied by Pip, when asked")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ask Pip to copy it again" }));

    expect(onQueue).toHaveBeenCalledWith("pip", copySheetAgainTitle("roadmap"));
  });

  it("asks a critter to file a copy of a page by its address, then says who's on it", async () => {
    const onQueue = show([]);

    expect(screen.getByText("Nothing filed yet.")).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("textbox", {
        name: "File a copy of a page kept elsewhere, such as in Notion",
      }),
      { target: { value: "https://www.notion.so/Releasing" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Ask Pip to file a copy" }));

    expect(onQueue).toHaveBeenCalledWith(
      "pip",
      fileCopyTitle("cabinet", "https://www.notion.so/Releasing"),
    );
  });

  it("says who's filing a copy while the task is still to do", () => {
    show(
      [],
      vi.fn(async () => {}),
      [
        {
          id: "t1",
          critterId: "pip",
          title: fileCopyTitle("cabinet", "https://www.notion.so/Releasing"),
          state: "queued",
          order: 1,
          updatedAtMs: 1,
          ...taskReviewDefaults,
        },
      ],
    );

    expect(screen.getByText("Pip is on it.")).toBeInTheDocument();
  });
});
