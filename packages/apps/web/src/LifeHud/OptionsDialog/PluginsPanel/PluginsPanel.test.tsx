import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { StoredPlugin } from "@cribbit/crib/firestore";

import { PluginsPanel } from "./PluginsPanel";

const linear = { name: "Linear", url: "https://mcp.linear.app/mcp" };
const stored: StoredPlugin = { ...linear, id: "p1", addedAtMs: 0 };

const renderPanel = (
  servers: readonly StoredPlugin[] = [],
  onAdd = vi.fn(async (): Promise<void> => {}),
) => {
  const onRemove = vi.fn();
  render(<PluginsPanel onAdd={onAdd} onRemove={onRemove} servers={servers} />);
  return { onAdd, onRemove, user: userEvent.setup() };
};

describe("PluginsPanel", () => {
  it("adds a server under the name the player gives it and clears the form", async () => {
    const { onAdd, user } = renderPanel();
    const address = screen.getByRole("textbox", { name: "Server address" });
    const name = screen.getByRole("textbox", { name: "Name (optional)" });

    await user.type(address, "  https://mcp.linear.app/mcp  ");
    await user.type(name, "Linear");
    await user.click(screen.getByRole("button", { name: "Add server" }));

    expect(onAdd).toHaveBeenCalledWith(linear);
    await waitFor(() => expect(address).toHaveValue(""));
    expect(name).toHaveValue("");
  });

  it("assumes HTTPS for a bare address and names the server after its host", async () => {
    const { onAdd, user } = renderPanel();

    await user.type(screen.getByRole("textbox", { name: "Server address" }), "mcp.notion.com/mcp");
    await user.click(screen.getByRole("button", { name: "Add server" }));

    expect(onAdd).toHaveBeenCalledWith({
      name: "mcp.notion.com",
      url: "https://mcp.notion.com/mcp",
    });
  });

  it("allows plain HTTP only for a server on the player's own machine", async () => {
    const { onAdd, user } = renderPanel();

    await user.type(
      screen.getByRole("textbox", { name: "Server address" }),
      "http://localhost:3000/mcp",
    );
    await user.click(screen.getByRole("button", { name: "Add server" }));

    expect(onAdd).toHaveBeenCalledWith({
      name: "localhost",
      url: "http://localhost:3000/mcp",
    });
  });

  it.each([
    ["", "Enter the server's address."],
    ["not a web address", "That doesn't look like a web address."],
    ["http://mcp.example.com/mcp", "Use a secure address that starts with https://"],
    [
      "https://me:secret@mcp.example.com/mcp",
      "Leave sign-in details out of the address. You'll sign in when you connect.",
    ],
    ["https://mcp.linear.app/mcp", "That server is already in your list."],
  ])("refuses %j and says why", async (address, message) => {
    const { onAdd, user } = renderPanel([stored]);
    const input = screen.getByRole("textbox", { name: "Server address" });

    if (address !== "") {
      await user.type(input, address);
    }
    await user.click(screen.getByRole("button", { name: "Add server" }));

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(message);
  });

  it("clears the error once a valid address is added", async () => {
    const { user } = renderPanel();
    const input = screen.getByRole("textbox", { name: "Server address" });

    await user.click(screen.getByRole("button", { name: "Add server" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();

    await user.type(input, "https://mcp.sentry.dev/mcp");
    await user.click(screen.getByRole("button", { name: "Add server" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("explains the empty list before any server is added", () => {
    renderPanel();

    expect(screen.getByText("No servers yet")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("lists each server as given to the agents and removes the one asked for", async () => {
    const { onRemove, user } = renderPanel([stored]);
    const list = screen.getByRole("list", { name: "Your servers" });

    expect(list).toHaveTextContent("Linear");
    expect(list).toHaveTextContent("https://mcp.linear.app/mcp");
    expect(list).toHaveTextContent("Given to agents");

    await user.click(screen.getByRole("button", { name: "Remove Linear" }));

    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("keeps the address when the server doesn't save, and says so", async () => {
    const { user } = renderPanel(
      [],
      vi.fn(async () => Promise.reject(new Error("offline"))),
    );
    const address = screen.getByRole("textbox", { name: "Server address" });

    await user.type(address, "https://mcp.linear.app/mcp");
    await user.click(screen.getByRole("button", { name: "Add server" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That server didn't save. Try again.",
    );
    expect(address).toHaveValue("https://mcp.linear.app/mcp");
  });
});
