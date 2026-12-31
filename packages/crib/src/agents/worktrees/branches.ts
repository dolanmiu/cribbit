/** How much of a task's title a branch keeps, so branch names stay readable. */
const titleLength = 40;

/** A task's title as a branch name: its words, lower-cased and joined by dashes. */
const slugOf = (title: string): string => {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, titleLength)
    .replace(/^-+|-+$/g, "");

  return slug.length > 0 ? slug : "task";
};

/**
 * The branch a task done apart is worked on, and delivered from as a pull
 * request: named for its title, so it reads well on GitHub, and its id, so
 * every try at it, and the merge once it's accepted, find the same branch.
 */
export const branchOf = ({ id, title }: { readonly id: string; readonly title: string }): string =>
  `punktown/${slugOf(title)}-${id.slice(0, 8)}`;
