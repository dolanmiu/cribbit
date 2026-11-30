import "@testing-library/jest-dom/vitest";
import { WorkspaceScene } from "../index";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@react-three/fiber", () => ({
  Canvas: () => null,
}));

describe("WorkspaceScene", () => {
  it("renders an accessible workspace scene container", () => {
    render(<WorkspaceScene />);

    expect(screen.getByLabelText("Interactive 3D workspace")).toBeInTheDocument();
  });
});
