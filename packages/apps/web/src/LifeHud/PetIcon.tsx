import type { PetSpecies } from "@punktown/models";

import { HudIcon } from "./HudIcon";

/** A cat's face, pointed ears and whiskers, and a dog's, with its ears flopped. */
const faces: Readonly<Record<PetSpecies, readonly string[]>> = {
  cat: [
    "M5 10.5v-6l4 3a8 8 0 0 1 6 0l4-3v6a7 7 0 1 1-14 0Z",
    "M9.5 11h.01M14.5 11h.01",
    "M12 13.5v1M12 14.5c-.6.8-1.6.8-2.2.2M12 14.5c.6.8 1.6.8 2.2.2",
    "M3.5 13h3M3.8 15.2l2.7-.7M20.5 13h-3M20.2 15.2l-2.7-.7",
  ],
  dog: [
    "M7 8.5c1.4-2 3-3 5-3s3.6 1 5 3c.8 1.2 1.2 3 1.2 5 0 3.6-2.8 6-6.2 6s-6.2-2.4-6.2-6c0-2 .4-3.8 1.2-5Z",
    "M7 8.5C5 7.4 3.2 8.4 3.3 11c.1 2 1 3.6 2.6 4.2M17 8.5c2-1.1 3.8-.1 3.7 2.5-.1 2-1 3.6-2.6 4.2",
    "M10 11.5h.01M14 11.5h.01",
    "M11 14.5h2l-1 1.2Z",
    "M12 15.7v1",
  ],
};

/** A cat or a dog, as the pet shop and a pet's card draw it, in the HUD's one stroke recipe. */
export const PetIcon = ({ species }: { readonly species: PetSpecies }) => {
  return (
    <HudIcon>
      {faces[species].map((path) => (
        <path d={path} key={path} />
      ))}
    </HudIcon>
  );
};
