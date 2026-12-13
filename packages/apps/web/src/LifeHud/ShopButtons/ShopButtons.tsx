import type { ReactNode } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";

import type { OpenCrib } from "../../crib/cribSnapshot";
import { GroceryShop } from "../GroceryShop/GroceryShop";
import { GroceriesIcon, PetShopIcon } from "../HudIcon";
import { PetShop } from "../PetShop/PetShop";

/** The crib's shops: the grocery shop, and the pet shop. */
export type ShopName = "market" | "pets";

type ShopButtonsProps = {
  readonly meadow: Pick<OpenCrib, "crib" | "orderGroceries" | "buyPetSupplies" | "adoptPet">;
  /** The shop open on the tablet, if one is. */
  readonly shop: ShopName | null;
  readonly onShopChange: (shop: ShopName | null) => void;
};

/** A round button in the tray's corner that opens a shop, named by its tooltip. */
const ShopButton = ({
  label,
  onClick,
  children,
}: {
  readonly label: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) => {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            className="life-hud__round-button"
            onClick={onClick}
            size="icon-lg"
            variant="outline"
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
};

/**
 * Where the crib shops online: a button for each shop beside the camera's,
 * each opening its shop on the tablet. Which is open is the tray's to say,
 * since a piece's card can send someone shopping too.
 */
export const ShopButtons = ({ meadow, shop, onShopChange }: ShopButtonsProps) => {
  const openChange = (name: ShopName) => (open: boolean) => onShopChange(open ? name : null);

  return (
    <>
      <ShopButton label="Order groceries" onClick={() => onShopChange("market")}>
        <GroceriesIcon />
      </ShopButton>
      <ShopButton label="Visit the pet shop" onClick={() => onShopChange("pets")}>
        <PetShopIcon />
      </ShopButton>
      <GroceryShop
        crib={meadow.crib}
        onOpenChange={openChange("market")}
        open={shop === "market"}
        orderGroceries={meadow.orderGroceries}
      />
      <PetShop
        adoptPet={meadow.adoptPet}
        buyPetSupplies={meadow.buyPetSupplies}
        crib={meadow.crib}
        onOpenChange={openChange("pets")}
        open={shop === "pets"}
      />
    </>
  );
};
