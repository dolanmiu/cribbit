import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";

import { tones } from "@punktown/crib/views";

import { Tag } from "../../src/ui/views/Tag/Tag";

import "./parts.css";

/** The small parts every component is made from. */
export const Parts = () => {
  return (
    <div className="parts">
      <div>
        <h2>Buttons</h2>
        <p>
          <button className="view-button" data-main type="button">
            Main action
          </button>
          <button className="view-button" type="button">
            Other action
          </button>
          <button className="view-link" type="button">
            Quiet action
          </button>
        </p>
      </div>
      <div>
        <h2>Tags</h2>
        <p>
          {tones.map((tone) => (
            <Tag key={tone} tone={tone}>
              {tone.charAt(0).toUpperCase() + tone.slice(1)}
            </Tag>
          ))}
        </p>
      </div>
      <div>
        <h2>States</h2>
        <p>
          <span className="view-status">
            <CircleCheck aria-hidden size={15} /> On time
          </span>
          <span className="view-status" data-state="warn">
            <TriangleAlert aria-hidden size={15} /> Late
          </span>
          <span className="view-status" data-state="bad">
            <CircleX aria-hidden size={15} /> Cancelled
          </span>
        </p>
      </div>
    </div>
  );
};
