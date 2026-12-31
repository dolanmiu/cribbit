/**
 * Where the web app lives for everyone else, for links that leave this window:
 * an invite to send a friend, or the page that signs the desktop app in.
 *
 * In a browser that's the page's own origin. The desktop app's window has an
 * address only it can open (`tauri://localhost`), so its build names the web
 * app's in `VITE_PUNKTOWN_WEB_URL` instead.
 */
export const webAddress = (origin: string = window.location.origin): string => {
  const named: unknown = import.meta.env.VITE_PUNKTOWN_WEB_URL;

  return typeof named === "string" && named.trim().length > 0
    ? named.trim().replace(/\/+$/, "")
    : origin;
};
