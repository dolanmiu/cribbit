import { render } from "ink";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("ink", () => ({
  Text: "mock-ink-text",
  render: vi.fn(),
}));

const originalArgv = process.argv;

afterEach(() => {
  process.argv = originalArgv;
  vi.resetModules();
  vi.clearAllMocks();
});

describe("CLI entry point", () => {
  it("renders the default label when no task is provided", async () => {
    process.argv = ["node", "cribbit"];

    await import("./Cli");

    expect(render).toHaveBeenCalledOnce();
    expect(render).toHaveBeenCalledWith(
      expect.objectContaining({
        props: expect.objectContaining({ children: "Cribbit CLI scaffold" }),
      }),
    );
  });

  it("joins task arguments into the rendered label", async () => {
    process.argv = ["node", "cribbit", "review", "workspace"];

    await import("./Cli");

    expect(render).toHaveBeenCalledWith(
      expect.objectContaining({
        props: expect.objectContaining({
          children: "Cribbit CLI scaffold -- review workspace",
        }),
      }),
    );
  });
});
