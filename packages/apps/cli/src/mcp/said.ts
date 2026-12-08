/** A tool's reply in a line of text, marked as an error when the agent has something to put right. */
export const said = (text: string, isError = false) => {
  return { content: [{ type: "text" as const, text }], isError };
};
