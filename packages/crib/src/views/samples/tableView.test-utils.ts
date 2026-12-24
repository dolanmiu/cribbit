import type { ViewDraft } from "../viewSpec";
import { dayFrom } from "./sampleDates.test-utils";

const things = [
  ["Boiler", "Kitchen", "Worcester", 1840, -1460, 730, "Active"],
  ["Washing machine", "Utility", "Bosch", 529, -820, 275, "Active"],
  ["Dishwasher", "Kitchen", "Bosch", 449, -1190, -95, "Expired"],
  ["Laptop, silver", "Study", "Apple", 1599, -410, 685, "Active"],
  ["Bicycle, green", "Garage", "Ribble", 1150, -230, 500, "Active"],
  ["Television", "Living room", "LG", 899, -1500, -405, "Expired"],
  ["Vacuum cleaner", "Hall", "Hoover", 279, -640, 90, "Ending soon"],
  ["Lawn mower", "Shed", "Bosch", 189, -960, 135, "Active"],
  ["Coffee machine", "Kitchen", "Sage", 629, -345, 385, "Active"],
  ["Office chair", "Study", "Herman Miller", 945, -700, 3680, "Active"],
  ["Kettle", "Kitchen", "Russell", 129, -300, 430, "Active"],
  ["Printer", "Study", "Brother", 164, -1100, -5, "Expired"],
  ["Pressure washer", "Garage", "Titan", 210, -150, 580, "Active"],
  ["Fridge freezer", "Kitchen", "Beko", 1099, -700, 30, "Ending soon"],
] as const;

/** A database's answer: the columns' names once, then bare rows. */
export const tableAnswers = (now: Date) => ({
  query: {
    fields: ["name", "room", "maker", "price_pence", "bought_on", "warranty_until", "warranty"],
    rows: things.map(([name, room, maker, price, bought, until, warranty]) => [
      name,
      room,
      maker,
      price * 100,
      dayFrom(now, bought),
      dayFrom(now, until),
      warranty,
    ]),
  },
});

export const tableSpec: ViewDraft = {
  title: "Home inventory",
  everyMinutes: 240,
  currency: "GBP",
  sources: {
    query: {
      plugin: "Postgres",
      tool: "query",
      arguments: { sql: "select * from belongings order by name limit 500" },
    },
  },
  blocks: [
    {
      kind: "table",
      data: `{
  "columns": [
    { "key": "name", "title": "Item" },
    { "key": "room", "title": "Room" },
    { "key": "maker", "title": "Maker" },
    { "key": "price", "title": "Price", "format": "money" },
    { "key": "bought", "title": "Bought", "format": "date" },
    { "key": "until", "title": "Warranty until", "format": "date" },
    { "key": "warranty", "title": "Warranty", "format": "tag",
      "tones": { "Active": "green", "Ending soon": "amber", "Expired": "red" } }
  ],
  "rows": query.rows.{
    "name": $[0],
    "room": $[1],
    "maker": $[2],
    "price": $[3] / 100,
    "bought": $[4],
    "until": $[5],
    "warranty": $[6]
  }
}`,
    },
  ],
};
