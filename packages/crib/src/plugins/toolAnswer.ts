/** A part of what a tool answered: text, or a file it holds as text. */
type Part = {
  readonly type: string;
  readonly text?: string;
  readonly resource?: { readonly text?: string };
};

/** What a plugin's tool answered, as MCP has it. */
export type ToolResult = {
  readonly content?: readonly Part[];
  readonly structuredContent?: unknown;
  readonly isError?: boolean;
};

const textIn = ({ text, resource }: Part): string | undefined => text ?? resource?.text;

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

/** Everything a tool said, as text, such as why it couldn't do what was asked. */
export const wordsIn = ({ content = [] }: ToolResult): string => {
  return content
    .map(textIn)
    .filter((text) => text !== undefined)
    .join("\n")
    .trim();
};

/**
 * What a tool answered as data, for a view's recipe to pick through. Tools
 * differ in where they put it: some answer with data as such, most write it
 * out as JSON, a few send one item to a part, and the rest just say it.
 */
export const dataIn = (result: ToolResult): unknown => {
  if (result.structuredContent !== undefined && result.structuredContent !== null) {
    return result.structuredContent;
  }

  const parts = (result.content ?? []).map(textIn).filter((text) => text !== undefined);
  const data = parts.map(parsed);

  if (data.length === 1) {
    return data[0];
  }

  return data.every((each) => typeof each === "object") ? data : parts.join("\n");
};
