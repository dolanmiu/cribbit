/** Almanac's red for what waits on someone (`--bad`), which the popup gives "Needs you" too. */
const needsYou = "#b52d24";
const white = "#ffffff";

/**
 * Shows on the toolbar button how many critters are waiting on someone to
 * answer them, and nothing when none are, so a glance at the browser says
 * whether the crib needs anyone without opening it.
 */
export const showWaiting = (count: number): void => {
  void chrome.action.setBadgeBackgroundColor({ color: needsYou });
  void chrome.action.setBadgeTextColor({ color: white });
  void chrome.action.setBadgeText({ text: count === 0 ? "" : String(count) });
};
