/** Whether a value read from JSON has fields to look at. */
export const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The JSON object an agent said, whatever it said around it, or `null` if
 * there's none to read: agents asked for JSON alone still like to explain it.
 */
export const jsonIn = (said: string): Readonly<Record<string, unknown>> | null => {
  try {
    const read: unknown = JSON.parse(said.slice(said.indexOf("{"), said.lastIndexOf("}") + 1));

    return isRecord(read) ? read : null;
  } catch {
    return null;
  }
};
