/**
 * Paths worked out without Node's `path`, which `@punktown/crib` can't use in
 * a browser's window. A path made under another keeps that one's separator,
 * so a report names a folder as its own computer would.
 */

/** Whether `path` starts at the top of a drive rather than from somewhere. */
export const isAbsolutePath = (path: string): boolean => /^(?:[a-zA-Z]:)?[\\/]/.test(path);

/** `parts`, from `base`, joined with the separator `base` uses. */
export const within = (base: string, ...parts: readonly string[]): string => {
  const separator = base.includes("\\") && !base.includes("/") ? "\\" : "/";
  const trimmed = parts
    .map((part) => part.replace(/^(?:\.[\\/])+/, "").replace(/^[\\/]+|[\\/]+$/g, ""))
    .filter((part) => part.length > 0 && part !== ".");

  return [base.replace(/[\\/]+$/, ""), ...trimmed].join(separator);
};
