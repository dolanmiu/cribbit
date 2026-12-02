/**
 * Merges Tailwind class names so later utilities win over conflicting earlier ones.
 *
 * shadcn components import this through the `utils` alias in `components.json`, so it
 * must stay at this path for `npx shadcn add` to generate working imports.
 */
export { cn } from "cn";
