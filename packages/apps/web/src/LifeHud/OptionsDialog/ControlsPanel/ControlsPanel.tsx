import { Fragment } from "react";

import "./controlsPanel.css";

/** One thing the player can do, by any of several keys, or with the pointer. */
type Control =
  | { readonly keys: readonly string[]; readonly does: string }
  | { readonly pointer: string; readonly does: string };

type ControlGroup = {
  readonly title: string;
  readonly controls: readonly Control[];
};

/**
 * Every way of getting about the meadow and working in it, by mode. It's kept
 * here rather than on the tray, which says only what's happening, and matches
 * the keys in the documentation's tour of the meadow.
 */
const controlGroups: readonly ControlGroup[] = [
  {
    title: "Getting around",
    controls: [
      { pointer: "Drag, or one finger", does: "Turns the view and tilts it" },
      { pointer: "Drag the right button, or two fingers", does: "Slides the meadow about" },
      { pointer: "Scroll, or pinch", does: "Comes closer or draws back" },
      { keys: ["WASD", "Arrow keys"], does: "Slides too, once you've clicked in the meadow" },
      { keys: ["Q", "E"], does: "Turns the view" },
      { keys: ["+", "-"], does: "Comes closer or draws back, a little at a time" },
      { pointer: "Recentre, beside Options", does: "Brings the camera back to the crib" },
      { keys: ["Esc"], does: "Closes a card, or drops what you're holding" },
    ],
  },
  {
    title: "Build",
    controls: [
      { pointer: "Drag the middle button", does: "Turns the view, as dragging draws walls" },
      { keys: ["Shift"], does: "Held while drawing, keeps a wall straight" },
      { keys: ["Ctrl+Z", "⌘Z"], does: "Undoes your latest building" },
      { keys: ["Ctrl+Shift+Z", "⌘⇧Z", "Ctrl+Y"], does: "Does it again" },
    ],
  },
  {
    title: "Buy",
    controls: [
      { keys: ["R"], does: "Turns the piece in hand" },
      { keys: ["Delete", "Backspace"], does: "Puts the piece in hand away" },
    ],
  },
];

/** The keys or the pointer gesture for one control, as key caps or plain words. */
const ControlHow = ({ control }: { control: Control }) => {
  if ("pointer" in control) {
    return control.pointer;
  }

  return control.keys.map((key, index) => (
    <Fragment key={key}>
      {index > 0 && " or "}
      <kbd className="controls-panel__key">{key}</kbd>
    </Fragment>
  ));
};

/**
 * How to get around the meadow and what each key does. The tray used to carry
 * a standing hint about the camera; it lives here now, with the rest.
 */
export const ControlsPanel = () => {
  return (
    <div className="options-panel">
      <header className="options-panel__header">
        <h3 className="options-panel__title">Controls</h3>
        <p className="options-panel__lede">
          How to get around the meadow, and the keys in each mode.
        </p>
      </header>

      {controlGroups.map((group) => (
        <section aria-label={group.title} className="controls-panel__group" key={group.title}>
          <h4 className="controls-panel__heading">{group.title}</h4>
          <dl className="controls-panel__list">
            {group.controls.map((control) => (
              <div className="controls-panel__row" key={control.does}>
                <dt className="controls-panel__how">
                  <ControlHow control={control} />
                </dt>
                <dd className="controls-panel__does">{control.does}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
};
