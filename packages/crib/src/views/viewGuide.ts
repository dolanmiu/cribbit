import { type FurnitureKind, viewSettings } from "@punktown/models";

import { furnitureSpecs } from "../furniture/catalogue";
import { blockData, type BlockKind, blockKinds } from "./blockData";
import { shapeOf } from "./shapeOf";
import { chartForms, type ViewDraft } from "./viewSpec";

/** What each kind of block is for, so an agent picks the one that suits the data. */
const suits: Readonly<Record<BlockKind, string>> = {
  calendar: "Events, by week, month or as an agenda. Set opens to week, month or agenda.",
  board: "Cards in columns, such as a Trello board or tasks by status.",
  table: "Rows and columns, such as a database, orders or invoices. People can sort and search it.",
  chat: "Messages, newest at the bottom, with older ones fetched as people scroll up.",
  departures: "Trains, buses or flights, with times, platforms and delays.",
  weather: "The weather now, and by the hour and the day.",
  figures: "A few headline numbers, with how each has changed.",
  chart: `Amounts on one scale. Set form to ${chartForms.join(", ")}, and format to money, percent or number.`,
  list: "A plain list, for whatever suits nothing else.",
};

/** A whole view, small enough to read at a glance, for an agent to go by. */
export const exampleView: ViewDraft = {
  title: "Family calendar",
  everyMinutes: 15,
  glance: {
    hook: "today",
    data: `(
  $names := calendar.items[$substring(start.dateTime ? start.dateTime : start.date, 0, 10) = $today].summary;
  $count($names) = 0 ? "Nothing on today" : $join($names, ", ")
)`,
  },
  sources: {
    calendar: {
      plugin: "Google Calendar",
      tool: "list_events",
      arguments: { timeMin: "{{midnight-31}}", timeMax: "{{midnight+62}}" },
    },
  },
  blocks: [
    {
      kind: "calendar",
      opens: "week",
      data: `{
  "events": calendar.items.{
    "title": summary,
    "starts": start.dateTime ? start.dateTime : start.date,
    "ends": end.dateTime ? end.dateTime : end.date,
    "allDay": $exists(start.date),
    "place": location
  }
}`,
    },
  ],
};

const hooksWords = (kind: FurnitureKind): string => {
  const { name, hooks } = furnitureSpecs[kind];

  return hooks.length === 0
    ? `The ${name.toLowerCase()} shows nothing at a glance, so leave glance out.`
    : `The ${name.toLowerCase()} can show something at a glance in the meadow. Give a glance for ${hooks
        .map(({ key, kind: value, hint }) => `${key} (${value}): ${hint}`)
        .join("; ")}. Say something when there's nothing, such as "Nothing on today".`;
};

/**
 * How to build a view, for an agent about to: what a recipe is, what each
 * kind of block draws, and what's asked of one that's read again for months
 * with no agent looking. `kind` is the piece it's for.
 */
export const viewGuide = (kind: FurnitureKind): string => {
  const shapes = blockKinds.map(
    (block) => `## ${block}\n${suits[block]}\n${shapeOf(blockData[block])}`,
  );

  return `# Building a view

A view shows what a plugin holds on a piece of furniture, for everyone in the town. You build it
once, as a recipe: which of the plugins' tools to call (sources), and how to turn what they answer
into blocks. From then on it's read every few minutes with no agent, so the recipe has to work on
answers you haven't seen.

1. Call the plugin's tools yourself first, to see exactly what they answer.
2. Choose the blocks that suit what was asked: a calendar for events, a board for cards, figures and
   charts for sales. One good block beats four thin ones.
3. Call show_view. It reads the view for real, and says what's wrong if it can't be.

# The recipe

- sources: each has a name of yours, a plugin, one of its tools and the arguments to call it with.
  Only tools that read are allowed. Ask for enough to be useful and no more: a view holds
  ${viewSettings.readingLength} characters.
- Arguments may hold {{today}}, {{monday}} and {{month}} (the first of the month) as dates such as
  2026-12-24, and {{midnight}} and {{now}} as moments in UTC. Add days with {{today+7}} or
  {{midnight-31}}. Never write today's date in: the view would show the same week forever.
- blocks: each has a kind, and data, a JSONata expression over the sources by name that gives that
  kind's shape. width is full, two-thirds, half or third, and title names it when there are several.
- Dates in data are 2026-12-24 or 2026-12-24T09:30:00Z. $today is the date here, and JSONata's
  $now(), $toMillis() and $fromMillis() help to work others out, in UTC.
- Read fields by the names the service gives them, and don't write any of its data into the recipe.
- everyMinutes: how often to read it. Trains might want 1, a calendar 15, sales 60.
- currency: such as GBP, when any of it is money.
- A chat reads back through older pages. Give older, whatever the service needs to be asked for the
  page before (a cursor or the oldest message's id), and pass it to the tool as "{{older}}": that
  argument is left out when the newest are read.
- ${hooksWords(kind)}

# An example

${JSON.stringify(exampleView, null, 2)}

# What each kind of block draws

A ? marks what may be left out.

${shapes.join("\n\n")}
`;
};
