import type { BlockData } from "@punktown/crib/views";

import { Tag } from "../Tag/Tag";
import { dateOf, shortDate } from "../words";

import "./listBlock.css";

/** Things in a plain list: post, headlines, reminders, or whatever has no shape of its own. */
export const ListBlock = ({ data }: { data: BlockData<"list"> }) => {
  if (data.items.length === 0) {
    return <p className="view-nothing">Nothing to show.</p>;
  }

  return (
    <ul className="view-list">
      {data.items.map((item) => (
        <li key={`${item.at} ${item.title}`}>
          <p>{item.title}</p>
          {item.at && <time>{shortDate(dateOf(item.at))}</time>}
          {item.detail && <p className="view-list__detail">{item.detail}</p>}
          {item.tag && <Tag tone={item.tone}>{item.tag}</Tag>}
        </li>
      ))}
    </ul>
  );
};
