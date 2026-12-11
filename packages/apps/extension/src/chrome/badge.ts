/**
 * The darkened terracotta DESIGN.md gives "Needs you" text: the One-Cue colour,
 * deep enough that the count on it reads in warm paper.
 */
const needsYou = "#84483f";
const warmPaper = "#fff9e8";

/**
 * Shows on the toolbar button how many critters are waiting on someone to
 * answer them, and nothing when none are, so a glance at the browser says
 * whether the crib needs anyone without opening it.
 */
export const showWaiting = (count: number): void => {
  void chrome.action.setBadgeBackgroundColor({ color: needsYou });
  void chrome.action.setBadgeTextColor({ color: warmPaper });
  void chrome.action.setBadgeText({ text: count === 0 ? "" : String(count) });
};
