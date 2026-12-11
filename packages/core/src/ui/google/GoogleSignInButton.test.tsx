import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { GoogleSignInButton } from "./GoogleSignInButton";

import "@testing-library/jest-dom/vitest";

describe("GoogleSignInButton", () => {
  it("says only Google's words, with the G left out of its name", () => {
    render(<GoogleSignInButton onClick={() => {}} />);

    expect(screen.getByRole("button")).toHaveAccessibleName("Continue with Google");
  });

  it("starts signing in when pressed", () => {
    const onClick = vi.fn();
    render(<GoogleSignInButton onClick={onClick} />);

    fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("can't be pressed while disabled, or with nothing to start", () => {
    const { rerender } = render(<GoogleSignInButton disabled onClick={() => {}} />);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();

    rerender(<GoogleSignInButton />);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeDisabled();
  });
});
