import { Bath, Gamepad2, Sofa, Users, Utensils, X, Zap } from "lucide-react";
import { type CSSProperties, useState } from "react";

import { Tag } from "../../src/ui/views/Tag/Tag";

const tabs = ["Now", "Tasks", "Schedule", "Memory"] as const;

const needs = [
  { name: "Hunger", level: 34, Icon: Utensils },
  { name: "Energy", level: 82, Icon: Zap },
  { name: "Fun", level: 78, Icon: Gamepad2 },
  { name: "Social", level: 67, Icon: Users },
  { name: "Hygiene", level: 52, Icon: Bath },
  { name: "Comfort", level: 88, Icon: Sofa },
] as const;

const panels: Readonly<Record<(typeof tabs)[number], readonly (readonly [string, string])[]>> = {
  Now: [],
  Tasks: [
    ["Post the two lamps", "Next"],
    ["Chase the airline refund", "Waiting on you"],
    ["Sort last month’s receipts", "Done 08:40"],
  ],
  Schedule: [
    ["Check the post and the board", "Every weekday, 08:30"],
    ["Plan the week", "Mondays, 09:00"],
  ],
  Memory: [
    ["Dana prefers trains after ten", "Learned 3 Dec"],
    ["Never pay a bill without asking", "From you"],
  ],
};

/** A critter's card in the kit's style: what it's doing, what it wants, and what it needs. */
export const CritterCard = ({ onClose }: { onClose: () => void }) => {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Now");
  const [answer, setAnswer] = useState<string>();

  return (
    <section aria-label="Bramble" className="critter">
      <header>
        <h2>Bramble</h2>
        <Tag tone="blue">To look over</Tag>
        <button aria-label="Close" onClick={onClose} type="button">
          <X aria-hidden size={16} />
        </button>
      </header>
      <div aria-label="About Bramble" className="view-segments" role="group">
        {tabs.map((one) => (
          <button aria-pressed={one === tab} key={one} onClick={() => setTab(one)} type="button">
            {one}
          </button>
        ))}
      </div>
      {tab === "Now" ? (
        <>
          <div className="critter__work">
            <b>Relisted the unsold lamps</b>
            <p>Six lamps are back up at a tenth less. Two already have watchers.</p>
            {answer ? (
              <p className="critter__answer">{answer}</p>
            ) : (
              <div>
                <button
                  className="view-button"
                  data-main
                  onClick={() => setAnswer("Accepted. Bramble earned 10 acorns.")}
                  type="button"
                >
                  Accept
                </button>
                <button
                  className="view-button"
                  onClick={() => setAnswer("Sent back to Bramble.")}
                  type="button"
                >
                  Send back
                </button>
              </div>
            )}
          </div>
          <dl className="critter__needs">
            {needs.map(({ name, level, Icon }) => (
              <div key={name}>
                <dt>
                  <Icon aria-hidden size={15} strokeWidth={1.8} />
                  {name}
                </dt>
                <dd
                  aria-label={`${level} out of 100`}
                  data-low={level < 40 || undefined}
                  style={{ "--level": `${level}%` } as CSSProperties}
                />
              </div>
            ))}
          </dl>
        </>
      ) : (
        <ul className="critter__list">
          {panels[tab].map(([title, detail]) => (
            <li key={title}>
              {title}
              <small>{detail}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
