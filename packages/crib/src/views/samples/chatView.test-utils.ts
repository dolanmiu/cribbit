import type { ViewDraft } from "../viewSpec";

const said: readonly (readonly [from: string, text: string])[] = [
  ["Nina", "Has anyone got the keys to the allotment shed?"],
  ["Me", "They're on the hook by our back door. Help yourself."],
  ["Marcus", "I watered the beans on the way past."],
  ["Nina", "You're a star. The courgettes have gone mad again."],
  ["Marcus", "I'll take some. I'll take many."],
  ["Me", "Leave two for Mum, she's making the soup."],
  ["Elena", "Is the skip still coming on Thursday?"],
  ["Me", "Yes, between eight and ten. I moved the car."],
  ["Marcus", "Can I put the old door in it?"],
  ["Elena", "As long as the glass is out of it."],
  ["Nina", "I've got spare compost if anybody wants a bag."],
  ["Me", "Two please. I'll bring the barrow round."],
];

/** The same few exchanges over and over, `page` pages back, each older than the last. */
export const chatPage = (now: Date, page: number) => ({
  next_offset: page < 5 ? String(page + 1) : null,
  messages: Array.from({ length: 24 }, (_, index) => {
    const back = page * 24 + index;
    const [name, text] = said[(said.length * 20 - 1 - back) % said.length];

    return {
      message_id: 90_000 - back,
      date: Math.floor(now.getTime() / 1000) - back * back * 40 - back * 620 - 240,
      from: { first_name: name === "Me" ? "Sam" : name, is_self: name === "Me" },
      text,
    };
  }),
});

/** A messaging service's answer: newest first, with times as seconds. */
export const chatAnswers = (now: Date) => ({ history: chatPage(now, 0) });

export const chatSpec: ViewDraft = {
  title: "Allotment group",
  everyMinutes: 2,
  sources: {
    history: {
      plugin: "Telegram",
      tool: "get_history",
      arguments: { chat: "Allotment group", limit: 24, offset: "{{older}}" },
    },
  },
  blocks: [
    {
      kind: "chat",
      data: `{
  "messages": history.messages^(date).{
    "id": message_id,
    "from": from.first_name,
    "text": text,
    "at": $fromMillis(date * 1000),
    "mine": from.is_self
  },
  "older": history.next_offset
}`,
    },
  ],
};
