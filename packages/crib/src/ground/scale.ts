/**
 * How big critters stand beside the buildings, and everything of theirs with
 * them: desks, furniture, pets and what they carry. Each is modelled, and
 * measured in the catalogue, at a size that suits it alone, and stands in the
 * meadow at this share of that, so the widest of them goes in at a door, the
 * tallest doesn't lose its ears to the frame, and a home fits under its roof.
 * Everything of the household's keeps to the one scale, so whatever fitted
 * together as it was modelled still does.
 */
export const householdScale = 0.6;

/** Something's measurements as it's modelled, made the size it stands in the meadow. */
export const toScale = <Measured extends Readonly<Record<string, number>>>(
  modelled: Measured,
): { readonly [Name in keyof Measured]: number } => {
  return Object.fromEntries(
    Object.entries(modelled).map(([name, size]) => [name, size * householdScale]),
  ) as { [Name in keyof Measured]: number };
};
