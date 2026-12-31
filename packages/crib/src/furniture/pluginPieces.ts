import type { PluginPiece } from "@punktown/models";

/**
 * Words in a plugin's name or address that say where its tools belong, the
 * most telling first: "Google Calendar" is a calendar before it's Google.
 */
const telling: readonly { readonly piece: PluginPiece; readonly words: RegExp }[] = [
  { piece: "calendar", words: /calendar|cal\.com|calendly|booking|reservation/i },
  {
    piece: "letterbox",
    words:
      /mail|outlook|inbox|slack|discord|teams|telegram|whatsapp|messages?\b|messaging|messenger|sms|twilio/i,
  },
  {
    piece: "kanban-board",
    words: /linear|jira|asana|trello|todoist|clickup|monday|ticktick|basecamp|tasks?\b/i,
  },
  { piece: "whiteboard", words: /figma|miro|excalidraw|canva|whiteboard|draw/i },
  {
    piece: "filing-cabinet",
    words:
      /notion|drive|docs|sheets|dropbox|box\.com|onedrive|sharepoint|evernote|obsidian|airtable|confluence|files?\b|notes?\b/i,
  },
  {
    piece: "workbench",
    words:
      /github|gitlab|vercel|sentry|cloudflare|supabase|zapier|make\.com|n8n|ifttt|postgres|database/i,
  },
  { piece: "bookshelf", words: /search|wiki|research|exa\b|tavily|perplexity|news|library|book/i },
];

/**
 * Where a plugin's tools most likely belong, by its name and then its address,
 * for whoever adds it to start from. One that says nothing goes to the
 * letterbox, where everything else from outside the crib comes and goes, and
 * which every work yard has.
 */
export const likelyPieceFor = (plugin: {
  readonly name: string;
  readonly url: string;
}): PluginPiece => {
  const saidBy = (words: string): PluginPiece | undefined =>
    telling.find((each) => each.words.test(words))?.piece;

  return saidBy(plugin.name) ?? saidBy(plugin.url) ?? "letterbox";
};
