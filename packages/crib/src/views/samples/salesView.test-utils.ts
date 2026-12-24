import type { ViewDraft } from "../viewSpec";
import { dayFrom, momentFrom } from "./sampleDates.test-utils";

const stock = [
  ["Brass desk lamp", 38],
  ["Enamel jug, blue", 16.5],
  ["Oak picture frame", 22],
  ["Wool throw", 45],
  ["Terracotta pots, set of 3", 19],
] as const;

/** How many orders came in on each of the last thirty days, oldest first. */
const ordersByDay = [
  2, 1, 3, 2, 0, 4, 5, 2, 1, 2, 3, 2, 5, 6, 3, 2, 0, 3, 4, 6, 7, 3, 2, 4, 3, 5, 8, 6, 4, 3,
] as const;

const buyers = [
  "tin.roof",
  "blue_heron",
  "northgate88",
  "oak.and.ash",
  "river-mill",
  "sunny.lane",
] as const;

/** A shop's answer: single orders with prices as text, and visits a day. */
export const salesAnswers = (now: Date) => {
  const orders = ordersByDay.flatMap((count, day) =>
    Array.from({ length: count }, (_, index) => {
      const [title, price] = stock[(day * 3 + index * 2 + (day % 4)) % stock.length];
      const isRecent = day > 27;

      return {
        orderId: `26-${14_000 + day * 37 + index}`,
        creationDate: momentFrom(now, day - 29, `${String(9 + index).padStart(2, "0")}:12`),
        orderFulfillmentStatus: isRecent ? "NOT_STARTED" : "FULFILLED",
        buyer: { username: buyers[(day + index) % buyers.length] },
        pricingSummary: { total: { value: price.toFixed(2), currency: "GBP" } },
        lineItems: [{ title, quantity: 1 }],
      };
    }),
  );

  return {
    orders: { total: orders.length, orders },
    traffic: {
      records: ordersByDay.map((count, day) => ({
        date: dayFrom(now, day - 29),
        views: 60 + count * 21 + ((day * 13) % 29),
      })),
    },
  };
};

export const salesSpec: ViewDraft = {
  title: "Shop sales",
  everyMinutes: 60,
  currency: "GBP",
  sources: {
    orders: {
      plugin: "eBay",
      tool: "get_orders",
      arguments: { from: "{{today-29}}", to: "{{today}}" },
    },
    traffic: {
      plugin: "eBay",
      tool: "get_traffic_report",
      arguments: { from: "{{today-29}}", to: "{{today}}", dimension: "DAY" },
    },
  },
  blocks: [
    {
      kind: "figures",
      data: `(
  $total := function($these) { $sum([$these.pricingSummary.total.value.$number()]) };
  $middle := traffic.records[15].date;
  $late := orders.orders[$substring(creationDate, 0, 10) >= $middle];
  $early := orders.orders[$substring(creationDate, 0, 10) < $middle];
  $moved := function($to, $from) { $round(($to - $from) / $from * 100) };
  {
    "figures": [
      { "label": "Sales", "value": $total($late), "format": "money",
        "change": $moved($total($late), $total($early)), "against": "the 15 days before" },
      { "label": "Orders", "value": $count($late),
        "change": $moved($count($late), $count($early)), "against": "the 15 days before" },
      { "label": "Average order", "value": $total($late) / $count($late), "format": "money",
        "change": $moved($total($late) / $count($late), $total($early) / $count($early)),
        "against": "the 15 days before" },
      { "label": "To post", "value": $count(orders.orders[orderFulfillmentStatus = "NOT_STARTED"]) }
    ]
  }
)`,
    },
    {
      kind: "chart",
      title: "Sales a day",
      width: "two-thirds",
      form: "columns",
      format: "money",
      data: `{
  "series": [{
    "name": "Sales",
    "points": traffic.records.(
      $day := date;
      {
        "x": $day,
        "y": $sum([$$.orders.orders[$substring(creationDate, 0, 10) = $day]
          .pricingSummary.total.value.$number()])
      }
    )
  }]
}`,
    },
    {
      kind: "chart",
      title: "Best sellers",
      width: "third",
      form: "ranking",
      format: "money",
      data: `(
  $sold := orders.orders{ lineItems[0].title: $sum([pricingSummary.total.value.$number()]) };
  {
    "series": [{
      "name": "Sales",
      "points": $each($sold, function($amount, $item) { { "x": $item, "y": $amount } })^(>y)
    }]
  }
)`,
    },
    {
      kind: "table",
      title: "Orders to post",
      data: `{
  "columns": [
    { "key": "order", "title": "Order" },
    { "key": "item", "title": "Item" },
    { "key": "buyer", "title": "Buyer" },
    { "key": "placed", "title": "Placed", "format": "date" },
    { "key": "paid", "title": "Paid", "format": "money" }
  ],
  "rows": orders.orders[orderFulfillmentStatus = "NOT_STARTED"].{
    "order": orderId,
    "item": lineItems[0].title,
    "buyer": buyer.username,
    "placed": creationDate,
    "paid": $number(pricingSummary.total.value)
  }
}`,
    },
  ],
};
