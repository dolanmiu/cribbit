/** The page an invite link opens, which asks the visitor to join the crib. */
export const joinPath = "/join";

/** What an invite code is made of: URL-safe base64, as `newInviteCode` writes it. */
const codePattern = /^[A-Za-z0-9_-]{16,128}$/;

/**
 * How long a new link stays open: a week, which is as long as the rules
 * allow, less a few minutes so a computer whose clock runs a little fast
 * isn't refused.
 */
export const inviteLastsMs = 7 * 86_400_000 - 5 * 60_000;

/**
 * A fresh, unguessable code. It is the invite's whole secret: anyone signed
 * in who has it can read the invite and join, so it carries 128 random bits.
 */
export const newInviteCode = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
};

/** The link to send, on whatever site the owner is using now. */
export const inviteLink = (code: string, origin: string): string => {
  return `${origin}${joinPath}/${code}`;
};

/** The code an invite link's path carries, or `null` for any other page. */
export const inviteCodeIn = (pathname: string): string | null => {
  const [, page, code, ...rest] = pathname.replace(/\/+$/, "").split("/");

  return `/${page}` === joinPath && rest.length === 0 && codePattern.test(code ?? "") ? code : null;
};

/** Whether a code is shaped like one `newInviteCode` writes, before anything is read with it. */
export const isInviteCode = (code: string): boolean => {
  return codePattern.test(code);
};
