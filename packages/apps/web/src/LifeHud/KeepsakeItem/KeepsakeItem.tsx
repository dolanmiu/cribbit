import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { keepsakePlace } from "@punktown/crib";
import type { StoredKeepsake } from "@punktown/crib/firestore";

import "./keepsakeItem.css";

/** The site a web keepsake lives on, which says more at a glance than its whole address. */
const siteOf = (where: string): string => {
  try {
    return new URL(where).host;
  } catch {
    return where;
  }
};

/**
 * One keepsake, on a flower's card or with work to look over: what it is, and
 * a way to it. One on the
 * web opens in a new tab; a file lives on the computer its agent ran on, so
 * its path is shown with a way to copy it. An address is only ever a link
 * when it's `http` or `https`, whatever was stored.
 */
export const KeepsakeItem = ({ keepsake }: { readonly keepsake: StoredKeepsake }) => {
  const [copied, setCopied] = useState(false);
  const onWeb = keepsake.place === "web" && keepsakePlace(keepsake.where) === "web";

  return (
    <li className="hud-slip keepsake-item">
      <p className="keepsake-item__title">{keepsake.title}</p>
      {onWeb ? (
        <a
          className="keepsake-item__link"
          href={keepsake.where}
          rel="noopener noreferrer"
          target="_blank"
          title={keepsake.where}
        >
          {`Open on ${siteOf(keepsake.where)}`}
        </a>
      ) : (
        <div className="keepsake-item__file">
          <code className="keepsake-item__path">{keepsake.where}</code>
          <Button
            aria-label={`Copy the path to "${keepsake.title}"`}
            onClick={() => {
              void navigator.clipboard.writeText(keepsake.where).then(
                () => setCopied(true),
                () => setCopied(false),
              );
            }}
            size="sm"
            variant="outline"
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      )}
    </li>
  );
};
