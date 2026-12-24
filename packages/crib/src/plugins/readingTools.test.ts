import { describe, expect, it } from "vitest";

import { onlyReads } from "./readingTools";

describe("onlyReads", () => {
  it("believes a plugin that says whether a tool only reads", () => {
    expect(onlyReads("Bank", { name: "statement", annotations: { readOnlyHint: true } })).toBe(
      true,
    );
    expect(onlyReads("Bank", { name: "get_paid", annotations: { readOnlyHint: false } })).toBe(
      false,
    );
    expect(onlyReads("Bank", { name: "get_rid", annotations: { destructiveHint: true } })).toBe(
      false,
    );
  });

  it.each([
    ["Google Calendar", "list_events"],
    ["Google Calendar", "google_calendar_list_events"],
    ["Notion", "notion-search"],
    ["Trello", "getBoardCards"],
    ["Rail", "get_departures"],
  ])("takes %s's %s to only read, by its name", (plugin, name) => {
    expect(onlyReads(plugin, { name })).toBe(true);
  });

  it.each([
    "create_event",
    "execute_sql",
    "get_or_create_page",
    "search_and_replace",
    "updates",
    "",
  ])("doubts %s, which may change something", (name) => {
    expect(onlyReads("Notion", { name })).toBe(false);
  });
});
