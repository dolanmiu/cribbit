import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { CribSnapshot } from "../../../../crib/cribSnapshot";
import { sampleCrib } from "../../../../crib/sampleCrib.test-utils";
import { MergeOnAccept } from "./MergeOnAccept";

/** The setting over a crib that keeps what's written to it, as the stored crib would. */
const Stored = ({
  isOwner,
  write,
}: {
  readonly isOwner: boolean;
  readonly write: (on: boolean) => Promise<void>;
}) => {
  const [crib, setCrib] = useState<CribSnapshot>(sampleCrib());

  return (
    <MergeOnAccept
      crib={crib}
      isOwner={isOwner}
      setMergeOnAccept={async (on) => {
        await write(on);
        setCrib((current) => ({ ...current, mergeOnAccept: on }));
      }}
    />
  );
};

const renderSetting = (
  isOwner = true,
  write = vi.fn<(on: boolean) => Promise<void>>(async () => {}),
) => {
  render(<Stored isOwner={isOwner} write={write} />);

  return { write, user: userEvent.setup() };
};

const box = () =>
  screen.getByRole("checkbox", { name: "Merge a task's pull request when its work is accepted" });

describe("MergeOnAccept", () => {
  it("lets the owner have accepted work's pull request merged, off until they do", async () => {
    const { write, user } = renderSetting();

    expect(box()).not.toBeChecked();
    expect(
      screen.getByText(
        "Accepted work's pull request is left open, for someone to merge on GitHub.",
      ),
    ).toBeInTheDocument();

    await user.click(box());

    expect(write).toHaveBeenCalledWith(true);
    await waitFor(() => expect(box()).toBeChecked());
    expect(screen.getByText(/^The computer that opened it merges it with gh/)).toBeInTheDocument();
  });

  it("shows a player the setting, and leaves it to the owner", () => {
    renderSetting(false);

    expect(box()).toBeDisabled();
    expect(screen.getByText("Only the crib's owner can change this.")).toBeInTheDocument();
  });

  it("says when the change didn't save", async () => {
    const { user } = renderSetting(
      true,
      vi.fn(async () => Promise.reject(new Error("permission-denied"))),
    );

    await user.click(box());

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't change whether accepted work is merged. Try again.",
    );
    expect(box()).not.toBeChecked();
  });
});
