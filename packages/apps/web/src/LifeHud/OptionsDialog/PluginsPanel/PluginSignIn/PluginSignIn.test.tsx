import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { StoredPlugin } from "@punktown/crib/firestore";

import type { PluginSignInsHere, PluginStanding } from "../../../../checkouts/thisComputer";
import { PluginsPanel } from "../PluginsPanel";

const notion: StoredPlugin = {
  id: "p1",
  name: "Notion",
  url: "https://mcp.notion.com/mcp",
  piece: "filing-cabinet",
  addedAtMs: 0,
};
const docs: StoredPlugin = {
  id: "p2",
  name: "Docs",
  url: "https://docs.example.com/mcp",
  piece: "bookshelf",
  addedAtMs: 0,
};

/** This computer's sign-ins, standing as `standings` says for each address. */
const signInsHere = (standings: Readonly<Record<string, PluginStanding>>) => {
  let finish: (error?: Error) => void = () => {};

  return {
    finish: (error?: Error) => finish(error),
    signIns: {
      standing: vi.fn<PluginSignInsHere["standing"]>(async (url) => standings[url] ?? "needsNone"),
      signIn: vi.fn<PluginSignInsHere["signIn"]>(
        () =>
          new Promise((resolve, reject) => {
            finish = (error) => (error === undefined ? resolve() : reject(error));
          }),
      ),
      signOut: vi.fn<PluginSignInsHere["signOut"]>(async () => {}),
    },
  };
};

const renderPanel = (signIns: PluginSignInsHere) => {
  render(
    <PluginsPanel
      furniture={[]}
      onAdd={vi.fn(async () => {})}
      onRemove={vi.fn()}
      servers={[notion, docs]}
      signIns={signIns}
    />,
  );

  return { user: userEvent.setup() };
};

describe("PluginSignIn, in the desktop app", () => {
  it("signs this computer in to a plugin that needs it, through the browser", async () => {
    const here = signInsHere({ [notion.url]: "needsSignIn" });
    const { user } = renderPanel(here.signIns);

    expect(await screen.findByText("Needs no sign-in")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Sign in to Notion" }));

    expect(here.signIns.signIn).toHaveBeenCalledWith(notion.url);
    expect(screen.getByRole("button", { name: "Sign in to Notion" })).toHaveTextContent(
      "Finish in your browser…",
    );

    here.finish();

    expect(await screen.findByText("Signed in here")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out of Notion" }));

    expect(here.signIns.signOut).toHaveBeenCalledWith(notion.url);
    expect(await screen.findByRole("button", { name: "Sign in to Notion" })).toBeEnabled();
  });

  it("says why a sign-in didn't go through, and offers it again", async () => {
    const here = signInsHere({ [notion.url]: "needsSignIn" });
    const { user } = renderPanel(here.signIns);

    await user.click(await screen.findByRole("button", { name: "Sign in to Notion" }));
    here.finish(new Error("The plugin turned signing in down: access_denied."));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The plugin turned signing in down: access_denied.",
    );
    expect(screen.getByRole("button", { name: "Sign in to Notion" })).toBeEnabled();
  });

  it("tells signing in here apart from a terminal's command", async () => {
    renderPanel(signInsHere({}).signIns);

    expect(await screen.findAllByText("Needs no sign-in")).toHaveLength(2);
    expect(screen.queryByText("Given to agents")).not.toBeInTheDocument();
    expect(
      screen.getByText(/Sign in to one that needs it here, in your browser/),
    ).toBeInTheDocument();
  });
});
