import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useState } from "react";

import type { BlockData } from "@punktown/crib/views";

import { Tag } from "../Tag/Tag";
import { isAmount, written } from "../words";

import "./tableBlock.css";

type Table = BlockData<"table">;
type Row = Table["rows"][number];
type Order = { readonly key: string; readonly down: boolean };

/** Rows drawn at once; more come as they're asked for, so a long table opens at once. */
const pageOfRows = 50;

/** Fewer rows than this are quicker to read than to search. */
const worthSearching = 8;

const compare = (one: Row[string] | undefined, other: Row[string] | undefined): number => {
  if (typeof one === "number" && typeof other === "number") {
    return one - other;
  }

  return String(one ?? "").localeCompare(String(other ?? ""), undefined, { numeric: true });
};

const arrange = (rows: readonly Row[], order: Order | undefined): readonly Row[] => {
  return order
    ? [...rows].sort(
        (one, other) => compare(one[order.key], other[order.key]) * (order.down ? -1 : 1),
      )
    : rows;
};

/** Rows and columns, for anything a database or a spreadsheet would hold. */
export const TableBlock = ({ data, currency }: { data: Table; currency?: string }) => {
  const [order, setOrder] = useState<Order>();
  const [sought, setSought] = useState("");
  const [shown, setShown] = useState(pageOfRows);
  const words = sought.trim().toLowerCase();
  const found = data.rows.filter((row) =>
    Object.values(row).some((value) => String(value).toLowerCase().includes(words)),
  );
  const rows = arrange(found, order);

  return (
    <div className="view-table">
      {data.rows.length >= worthSearching && (
        <div className="view-table__bar">
          <label className="view-search">
            <Search aria-hidden size={15} />
            <input
              aria-label="Find in this table"
              onChange={(event) => setSought(event.target.value)}
              placeholder="Find"
              type="search"
              value={sought}
            />
          </label>
          <p aria-live="polite">
            {words ? `${rows.length} of ${data.rows.length}` : `${data.rows.length} rows`}
          </p>
        </div>
      )}
      <div className="view-table__scroll">
        <table>
          <thead>
            <tr>
              {data.columns.map((column) => {
                const isOrder = order?.key === column.key;

                return (
                  <th
                    aria-sort={isOrder ? (order.down ? "descending" : "ascending") : "none"}
                    data-amount={isAmount(column.format) || undefined}
                    key={column.key}
                    scope="col"
                  >
                    <button
                      onClick={() => setOrder({ key: column.key, down: isOrder && !order.down })}
                      type="button"
                    >
                      {column.title}
                      {isOrder &&
                        (order.down ? (
                          <ArrowDown aria-hidden size={13} />
                        ) : (
                          <ArrowUp aria-hidden size={13} />
                        ))}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, shown).map((row, index) => (
              // Rows come with no id of their own, and are only ever read.
              <tr key={index}>
                {data.columns.map(({ key, format, tones }) => (
                  <td data-amount={isAmount(format) || undefined} key={key}>
                    {format === "tag" && row[key] ? (
                      <Tag tone={tones?.[String(row[key])]}>{String(row[key])}</Tag>
                    ) : (
                      written(row[key], format, currency)
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && (
        <p className="view-nothing">{words ? "Nothing matches that." : "No rows."}</p>
      )}
      {rows.length > shown && (
        <button className="view-button" onClick={() => setShown(shown + pageOfRows)} type="button">
          Show {Math.min(pageOfRows, rows.length - shown)} more
        </button>
      )}
    </div>
  );
};
