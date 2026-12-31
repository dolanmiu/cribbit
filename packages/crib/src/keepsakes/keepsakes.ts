import { type KeepsakePlace, limits } from "@punktown/models";

/** A web address players can open: `http` or `https` only, as the rules insist. */
const webAddress = /^https?:\/\/\S+$/;

/** A file's full path: from the root, a home folder, or a Windows drive. */
const fullPath = /^(\/|~[/\\]|[A-Za-z]:[/\\])/;

/**
 * Where a keepsake at `where` is kept, or `null` when it's neither a web
 * address nor a file's full path. A relative path is refused, since nobody
 * reading it later knows where it was relative to.
 */
export const keepsakePlace = (where: string): KeepsakePlace | null => {
  return webAddress.test(where) ? "web" : fullPath.test(where) ? "file" : null;
};

/** Why a keepsake can't be left as given, said so an agent can put it right, or `null`. */
export const keepsakeProblem = (title: string, where: string): string | null => {
  if (title.trim() === "" || title.length > limits.title) {
    return `Say what it is in a line, in up to ${limits.title} characters.`;
  }
  if (where.length > limits.url) {
    return `Keep where it is to ${limits.url} characters.`;
  }
  return keepsakePlace(where) === null
    ? "Say where it is: a web address starting https://, or the file's full path."
    : null;
};
