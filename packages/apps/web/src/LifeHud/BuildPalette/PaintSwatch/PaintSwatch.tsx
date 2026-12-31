import type { CSSProperties } from "react";

import { ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import type { Paint } from "@punktown/models";

import { paintLooks } from "../../../town/look/paints";

/** One paint, as the wall it gives a house and the roof that comes with it. */
export const PaintSwatch = ({ paint }: { readonly paint: Paint }) => {
  const { label, wall, roof } = paintLooks[paint];

  return (
    <ToggleGroupItem
      aria-label={label}
      className="build-palette__paint"
      style={{ "--wall": wall, "--roof": roof } as CSSProperties}
      title={label}
      value={paint}
    >
      <span aria-hidden="true" className="build-palette__swatch" />
    </ToggleGroupItem>
  );
};
