import type { ViewDraft } from "../viewSpec";
import { dayFrom } from "./sampleDates.test-utils";

/** A board service's answer: lists and cards apart, tied by an id. */
export const boardAnswers = (now: Date) => ({
  lists: [
    { id: "l1", name: "To do" },
    { id: "l2", name: "In hand" },
    { id: "l3", name: "Waiting on others" },
    { id: "l4", name: "Done" },
  ],
  cards: [
    {
      name: "Renew the car insurance",
      desc: "Three quotes, then ask before paying.",
      idList: "l1",
      due: dayFrom(now, 3),
      labels: [{ name: "Money", color: "green" }],
      members: ["Dana"],
    },
    {
      name: "Book the summer cottage",
      desc: "",
      idList: "l1",
      due: null,
      labels: [{ name: "Family", color: "purple" }],
      members: ["Dana", "Sam"],
    },
    {
      name: "Replace the kitchen tap",
      desc: "Measure the hole first.",
      idList: "l1",
      due: null,
      labels: [{ name: "House", color: "blue" }],
      members: [],
    },
    {
      name: "Quarterly VAT return",
      desc: "Pip has the receipts sorted to the end of last month.",
      idList: "l2",
      due: dayFrom(now, 1),
      labels: [
        { name: "Money", color: "green" },
        { name: "Urgent", color: "red" },
      ],
      members: ["Sam"],
    },
    {
      name: "Relist the unsold lamps",
      desc: "Six left. Drop the price by a tenth.",
      idList: "l2",
      due: dayFrom(now, 5),
      labels: [{ name: "Shop", color: "yellow" }],
      members: ["Dana"],
    },
    {
      name: "Planning permission for the shed",
      desc: "Sent. The council says eight weeks.",
      idList: "l3",
      due: dayFrom(now, 24),
      labels: [{ name: "House", color: "blue" }],
      members: ["Sam"],
    },
    {
      name: "Refund from the airline",
      desc: "",
      idList: "l3",
      due: dayFrom(now, -2),
      labels: [{ name: "Money", color: "green" }],
      members: ["Dana"],
    },
    {
      name: "New passport photos",
      desc: "",
      idList: "l4",
      due: null,
      labels: [{ name: "Family", color: "purple" }],
      members: ["Sam"],
    },
  ],
});

export const boardSpec: ViewDraft = {
  title: "Household board",
  everyMinutes: 10,
  sources: {
    lists: { plugin: "Trello", tool: "get_lists", arguments: { board: "Household" } },
    cards: { plugin: "Trello", tool: "get_cards", arguments: { board: "Household" } },
  },
  blocks: [
    {
      kind: "board",
      data: `(
  $tones := { "yellow": "amber", "orange": "amber", "purple": "violet" };
  {
    "columns": lists.(
      $list := id;
      {
        "title": name,
        "cards": $$.cards[idList = $list].{
          "title": name,
          "detail": desc,
          "due": due,
          "labels": labels.{
            "text": name,
            "tone": $lookup($tones, color) ? $lookup($tones, color) : color
          },
          "people": members
        }
      }
    )
  }
)`,
    },
  ],
};
