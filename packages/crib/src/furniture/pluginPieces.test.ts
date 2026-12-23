import { describe, expect, it } from "vitest";

import { likelyPieceFor } from "./pluginPieces";

const at = (name: string, url = "https://mcp.example.com/mcp") => likelyPieceFor({ name, url });

describe("likelyPieceFor", () => {
  it.each([
    ["Google Calendar", "calendar"],
    ["Gmail", "letterbox"],
    ["Slack", "letterbox"],
    ["Linear", "kanban-board"],
    ["Todoist", "kanban-board"],
    ["Notion", "filing-cabinet"],
    ["Google Drive", "filing-cabinet"],
    ["Figma", "whiteboard"],
    ["GitHub", "workbench"],
    ["Zapier", "workbench"],
    ["Brave Search", "bookshelf"],
  ] as const)("puts %s where its tools belong", (name, piece) => {
    expect(at(name)).toBe(piece);
  });

  it("goes by the address when the name says nothing, and to the letterbox when neither does", () => {
    expect(at("Mine", "https://mcp.notion.com/mcp")).toBe("filing-cabinet");
    expect(at("Mine")).toBe("letterbox");
  });
});
