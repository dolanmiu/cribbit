import { vi } from "vitest";

/** A Chrome event: listeners added to it, and a way to fire it as Chrome would. */
const event = <Args extends unknown[]>() => {
  const listeners: ((...args: Args) => unknown)[] = [];

  return {
    addListener: (listener: (...args: Args) => unknown) => {
      listeners.push(listener);
    },
    /** Fires the event, giving back what the last listener returned, as Chrome reads it. */
    send: (...args: Args): unknown => listeners.map((listener) => listener(...args)).at(-1),
  };
};

/** A storage area over `stored`. */
const area = (stored: Map<string, unknown>) => ({
  get: vi.fn(async (key: string) => (stored.has(key) ? { [key]: stored.get(key) } : {})),
  set: vi.fn(async (items: Record<string, unknown>) => {
    Object.entries(items).forEach(([key, value]) => stored.set(key, value));
  }),
  remove: vi.fn(async (key: string) => {
    stored.delete(key);
  }),
});

type Stored = Readonly<Record<string, unknown>>;

/**
 * Just enough of the `chrome` global for the extension's code, in memory, set
 * in place of the real one: storage, the events the background listens to,
 * the toolbar badge, notifications and opening tabs. Unstub it with
 * `vi.unstubAllGlobals`.
 */
export const fakeChrome = ({
  session = {},
  local = {},
}: { session?: Stored; local?: Stored } = {}) => {
  const sessionArea = new Map(Object.entries(session));
  const localArea = new Map(Object.entries(local));
  let badgeText = "";
  const shown = new Map<string, chrome.notifications.NotificationCreateOptions>();
  const chrome = {
    /** What each storage area holds now. */
    stored: {
      session: () => Object.fromEntries(sessionArea),
      local: () => Object.fromEntries(localArea),
    },
    /** The text on the toolbar button now. */
    badge: () => badgeText,
    /** The notifications showing now, by id. */
    shown: () => Object.fromEntries(shown),
    runtime: {
      id: "p".repeat(32),
      getURL: (path: string) => `chrome-extension://${"p".repeat(32)}/${path}`,
      onMessageExternal: event<[unknown, { origin?: string }, (answer: unknown) => void]>(),
    },
    alarms: {
      onAlarm: event<[{ name: string }]>(),
      get: vi.fn(async (): Promise<unknown> => undefined),
      create: vi.fn(async () => {}),
    },
    storage: {
      session: area(sessionArea),
      local: area(localArea),
      onChanged: event<[Record<string, unknown>, string]>(),
    },
    action: {
      setBadgeText: vi.fn(async ({ text }: { text: string }) => {
        badgeText = text;
      }),
      setBadgeBackgroundColor: vi.fn(async () => {}),
      setBadgeTextColor: vi.fn(async () => {}),
      openPopup: vi.fn(async (): Promise<void> => {}),
    },
    notifications: {
      create: vi.fn(async (id: string, options: chrome.notifications.NotificationCreateOptions) => {
        shown.set(id, options);
        return id;
      }),
      clear: vi.fn(async (id: string) => shown.delete(id)),
      onClicked: event<[string]>(),
      onButtonClicked: event<[string, number]>(),
    },
    tabs: {
      create: vi.fn(async () => ({})),
    },
  };

  vi.stubGlobal("chrome", chrome);

  return chrome;
};
