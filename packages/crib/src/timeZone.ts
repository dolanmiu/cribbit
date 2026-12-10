/**
 * The IANA time zone this computer keeps, which is its owner's when it's the
 * crib owner's: what the meadow's daylight follows for everyone in the crib.
 */
export const ownTimeZone = (): string => {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
};
