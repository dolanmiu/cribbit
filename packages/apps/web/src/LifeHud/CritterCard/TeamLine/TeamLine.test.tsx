import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { sampleCrib } from "../../../crib/sampleCrib.test-utils";
import { sampleHire } from "../../../crib/sampleHires.test-utils";
import { findCritter } from "../../../critters/critter";
import { sampleCritters } from "../../../critters/sampleCritters";
import { TeamLine } from "./TeamLine";

const show = (hires: Parameters<typeof sampleHire>[], onOpen = vi.fn()) => {
  render(
    <TeamLine
      crib={{ ...sampleCrib(), hires: hires.map((hire) => sampleHire(...hire)) }}
      critter={findCritter(sampleCritters, "clover")}
      onOpen={onOpen}
    />,
  );

  return onOpen;
};

it("says who the critter manages and works for, and opens the chart", () => {
  const onOpen = show([
    ["pip", "clover"],
    ["bramble", "clover"],
  ]);

  expect(screen.getByText("Works for Pip and Bramble.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "See who Clover works with" }));
  expect(onOpen).toHaveBeenCalledOnce();
});

it("says nothing of an offer, or of a critter on its own", () => {
  show([["pip", "clover", { hiredAnswer: null }]]);

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
