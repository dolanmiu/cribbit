import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { type ReviewedTask, ReviewPrompt } from "./ReviewPrompt";

import "@testing-library/jest-dom/vitest";

const finished: ReviewedTask = {
  title: "Fix the flaky clock test",
  finished: true,
  report: "Gave the clock test a fixed clock.\n\nThe whole suite passes now.",
};

const renderPrompt = (
  task: ReviewedTask = finished,
  onReview = vi.fn(async () => {}),
  more = 0,
) => {
  const user = userEvent.setup();

  render(<ReviewPrompt critterName="Pip" more={more} onReview={onReview} task={task} />);

  return { user, onReview };
};

describe("ReviewPrompt", () => {
  it("shows the work and what its agent said, and accepts it", async () => {
    const { user, onReview } = renderPrompt(finished, undefined, 2);

    expect(screen.getByRole("heading", { name: "Pip finished" })).toBeInTheDocument();
    expect(screen.getByText("Fix the flaky clock test")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "What its agent said" })).toHaveTextContent(
      "The whole suite passes now.",
    );
    expect(screen.getByText("2 more to look over")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Looks good" }));

    expect(onReview).toHaveBeenCalledWith("accepted", null);
  });

  it("says when accepting the work merges its pull request too", async () => {
    const { user } = renderPrompt({ ...finished, merges: true });

    expect(screen.getByText("“Looks good” merges its pull request too.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send back" }));

    expect(screen.queryByText(/merges its pull request/)).not.toBeInTheDocument();
  });

  it("says nothing of merging where accepting merges nothing", () => {
    renderPrompt();

    expect(screen.queryByText(/merges its pull request/)).not.toBeInTheDocument();
  });

  it("says what the work cost, where its runner could tell", () => {
    renderPrompt({ ...finished, spent: "12 min, 48k tokens, and $0.84" });

    expect(screen.getByText("It took 12 min, 48k tokens, and $0.84.")).toBeInTheDocument();
  });

  it("sends work back only once it says what's left to do", async () => {
    const { user, onReview } = renderPrompt();

    await user.click(screen.getByRole("button", { name: "Send back" }));

    const send = screen.getByRole("button", { name: "Send back" });

    expect(send).toBeDisabled();

    await user.type(
      screen.getByRole("textbox", { name: "What's left to do?" }),
      "Cover Windows too",
    );
    await user.click(send);

    expect(onReview).toHaveBeenCalledWith("returned", "Cover Windows too");
  });

  it("lets work that stopped short be tried again as it was asked, or let go", async () => {
    const stopped: ReviewedTask = {
      ...finished,
      finished: false,
      report: "Stopped before it finished.",
    };
    const { user, onReview } = renderPrompt(stopped);

    expect(screen.getByRole("heading", { name: "Pip didn't finish" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Let it go" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(onReview).toHaveBeenCalledWith("returned", "Fix the flaky clock test");
  });

  it("goes back to the verdicts when sending back is called off", async () => {
    const { user, onReview } = renderPrompt();

    await user.click(screen.getByRole("button", { name: "Send back" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByRole("button", { name: "Looks good" })).toBeInTheDocument();
    expect(onReview).not.toHaveBeenCalled();
  });

  it("says so when a verdict doesn't arrive, and lets it be given again", async () => {
    const { user } = renderPrompt(
      finished,
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );

    await user.click(screen.getByRole("button", { name: "Looks good" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't reach Pip.");
    expect(screen.getByRole("button", { name: "Looks good" })).toBeEnabled();
  });
});
