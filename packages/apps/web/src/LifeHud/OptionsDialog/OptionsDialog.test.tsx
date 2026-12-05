import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { OptionsDialog } from "./OptionsDialog";

async function openOptions() {
  const user = userEvent.setup();
  render(<OptionsDialog />);
  await user.click(screen.getByRole("button", { name: "Options" }));
  return { dialog: await screen.findByRole("dialog", { name: "Options" }), user };
}

describe("OptionsDialog", () => {
  it("opens on the Plugins page with every other page in the rail", async () => {
    const { dialog } = await openOptions();
    const tabs = within(dialog).getAllByRole("tab");

    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Plugins",
      "Account",
      "LLM Models",
      "Appearance",
      "Privacy",
    ]);
    expect(within(dialog).getByRole("tab", { name: "Plugins" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(within(dialog).getByRole("heading", { name: "Plugins" })).toBeInTheDocument();
  });

  it("says plainly that the other pages are not ready", async () => {
    const { dialog, user } = await openOptions();

    await user.click(within(dialog).getByRole("tab", { name: "LLM Models" }));

    const page = within(dialog).getByRole("tabpanel");
    expect(within(page).getByRole("heading", { name: "LLM Models" })).toBeInTheDocument();
    expect(page).toHaveTextContent("Choose which models your critters think with");
    expect(page).toHaveTextContent("Not ready yet");
  });

  it("keeps added servers across pages and after closing", async () => {
    const { dialog, user } = await openOptions();

    await user.type(
      within(dialog).getByRole("textbox", { name: "Server address" }),
      "https://mcp.linear.app/mcp",
    );
    await user.click(within(dialog).getByRole("button", { name: "Add server" }));
    await user.click(within(dialog).getByRole("tab", { name: "Privacy" }));
    await user.click(within(dialog).getByRole("tab", { name: "Plugins" }));

    expect(within(dialog).getByRole("list", { name: "Your servers" })).toHaveTextContent(
      "mcp.linear.app",
    );

    await user.click(within(dialog).getByRole("button", { name: "Close options" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Options" }));
    const reopened = await screen.findByRole("dialog", { name: "Options" });
    await user.click(within(reopened).getByRole("button", { name: "Remove mcp.linear.app" }));

    expect(within(reopened).getByText("No servers yet")).toBeInTheDocument();
  });
});
