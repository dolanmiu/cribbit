import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { QueuedTask, StoredHire } from "@punktown/crib";
import { olderTaskDefaults } from "@punktown/models";

import type { CritterHires, InhabitedCrib } from "../../crib/cribSnapshot";
import { sampleCrib, sampleRunner, useSampleCrib } from "../../crib/sampleCrib.test-utils";
import { sampleHire } from "../../crib/sampleHires.test-utils";
import { sampleCritters } from "../../critters/sampleCritters";
import { OrgChart } from "./OrgChart";

type HarnessProps = {
  readonly hires?: readonly StoredHire[];
  readonly tasks?: readonly QueuedTask[];
  /** The critters with an agent of their own, all on a computer that's on. */
  readonly withAgents?: readonly string[];
  readonly onOffer?: CritterHires["offer"];
};

const everyone = sampleCritters.map(({ id }) => id);

/** The household's chart, open at Pip, whose hires land at once. */
const Harness = ({ hires = [], tasks = [], withAgents = everyone, onOffer }: HarnessProps) => {
  const sample = useSampleCrib();
  const [chosen, setChosen] = useState("pip");
  const [first, ...rest] = sampleCrib().critters.map((critter) =>
    withAgents.includes(critter.id)
      ? { ...critter, home: `${critter.id}-home`, runner: "runner-1" }
      : critter,
  );
  const crib: InhabitedCrib = {
    ...sample.crib,
    critters: [first, ...rest],
    runners: [sampleRunner()],
    tasks: [...sample.crib.tasks, ...tasks],
    hires: [...hires, ...sample.crib.hires],
  };

  return (
    <OrgChart
      chosen={chosen}
      crib={crib}
      hires={{ ...sample.hires, ...(onOffer === undefined ? {} : { offer: onOffer }) }}
      household={sampleCritters}
      onChoose={setChosen}
      onOpenChange={vi.fn()}
      open
    />
  );
};

const panel = (name: string) => screen.getByRole("region", { name });

describe("OrgChart", () => {
  it("draws managers over their teams, with whoever has neither underneath", () => {
    render(<Harness hires={[sampleHire("pip", "clover")]} />);

    const web = screen.getByRole("list", { name: "Managers and their teams" });

    expect(
      within(web)
        .getAllByRole("button")
        .map(({ textContent }) => textContent),
    ).toEqual(["PipWorking", "CloverNeeds you"]);
    expect(
      within(screen.getByRole("region", { name: "On their own" })).getByRole("button", {
        name: /Bramble/,
      }),
    ).toBeInTheDocument();
  });

  it("shows where work is going down the web, and what it is, until it's in", () => {
    const part: QueuedTask = {
      ...olderTaskDefaults,
      id: "gas",
      critterId: "clover",
      title: "Read the meter",
      state: "active",
      order: 9,
      updatedAtMs: 0,
      queuedBy: "pip",
      partOf: "job",
    };
    const { rerender } = render(<Harness hires={[sampleHire("pip", "clover")]} tasks={[part]} />);

    expect(screen.getByText("A green line has work going down it now.")).toBeInTheDocument();
    expect(within(panel("Pip")).getByText("Now: Read the meter")).toBeInTheDocument();

    rerender(
      <Harness hires={[sampleHire("pip", "clover")]} tasks={[{ ...part, state: "done" }]} />,
    );
    expect(screen.queryByText("A green line has work going down it now.")).toBeNull();
    expect(screen.queryByText("Now: Read the meter")).toBeNull();
  });

  it("says what the critter picked does, and for whom", () => {
    render(
      <Harness
        hires={[
          sampleHire("pip", "clover", { job: "Look after the bills." }),
          sampleHire("clover", "bramble", { job: "Read the meter." }),
        ]}
      />,
    );

    expect(within(panel("Pip")).getByRole("list", { name: "Manages" })).toHaveTextContent(
      "Clover" + "End" + "Look after the bills.",
    );
    fireEvent.click(screen.getByRole("button", { name: /^Clover/ }));

    const clover = within(panel("Clover"));

    expect(clover.getByRole("list", { name: "Works for" })).toHaveTextContent("Pip");
    expect(clover.getByRole("list", { name: "Manages" })).toHaveTextContent("Read the meter.");
  });

  it("suggests a job, which waits on both of them, and can be taken back", async () => {
    render(<Harness />);
    expect(panel("Pip")).toHaveTextContent("Pip has no manager and no team.");

    fireEvent.change(screen.getByLabelText("Who could work for Pip?"), {
      target: { value: "bramble" },
    });
    fireEvent.change(screen.getByLabelText("What would it do?"), {
      target: { value: "  Read the meter.  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Offer the job" }));

    expect(await screen.findByText("Waiting for Pip and Bramble to decide.")).toBeInTheDocument();
    expect(await screen.findByText("Offered. Pip and Bramble each decide.")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Manages" })).toHaveTextContent("Read the meter.");
    expect(screen.getByText(/A dashed line is an offer/)).toBeInTheDocument();
    // It isn't offered again while they think about it.
    expect(screen.queryByRole("option", { name: "Bramble" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Take back: Bramble working for Pip" }));
    await waitFor(() =>
      expect(screen.queryByRole("list", { name: "Manages" })).not.toBeInTheDocument(),
    );
  });

  it("gives the words back when an offer didn't save", async () => {
    render(<Harness onOffer={async () => Promise.reject(new Error("offline"))} />);

    const job = screen.getByLabelText("What would it do?");

    fireEvent.change(job, { target: { value: "Read the meter." } });
    fireEvent.click(screen.getByRole("button", { name: "Offer the job" }));

    expect(await screen.findByText("That offer didn't save. Try again.")).toBeInTheDocument();
    expect(job).toHaveValue("Read the meter.");
  });

  it("says why a job was turned down, and who an offer waits for", () => {
    render(
      <Harness
        hires={[
          sampleHire("pip", "clover", {
            hiredAnswer: { agrees: false, why: "I've enough on." },
          }),
          sampleHire("pip", "bramble", { hiredAnswer: null }),
        ]}
        withAgents={["pip", "clover"]}
      />,
    );

    expect(screen.getByText("Clover said no: I've enough on.")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Waiting for Bramble to decide. Bramble is asleep until its computer is on.",
      ),
    ).toBeInTheDocument();
  });

  it("says why nobody can be taken on", () => {
    const { rerender } = render(<Harness withAgents={["clover"]} />);

    expect(panel("Pip")).toHaveTextContent("Pip has no agent, so it can't take on a team.");
    rerender(<Harness withAgents={["pip"]} />);
    expect(panel("Pip")).toHaveTextContent("Pip is the only one with an agent.");
    rerender(<Harness hires={[sampleHire("clover", "pip")]} withAgents={["pip", "clover"]} />);
    expect(panel("Pip")).toHaveTextContent("Everyone who could work for Pip does already");
  });
});
