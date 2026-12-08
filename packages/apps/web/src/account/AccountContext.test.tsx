import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useSignedIn } from "./AccountContext";

const Reader = () => {
  useSignedIn();
  return null;
};

describe("useSignedIn", () => {
  it("refuses to run outside a signed-in meadow", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<Reader />)).toThrow("useSignedIn needs an AccountProvider");
  });
});
