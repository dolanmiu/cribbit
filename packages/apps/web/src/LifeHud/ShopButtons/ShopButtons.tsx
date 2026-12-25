import type { OpenCrib } from "../../crib/cribSnapshot";
import { GroceryShop } from "../GroceryShop/GroceryShop";
import { GroceriesIcon, PetShopIcon } from "../HudIcon";
import { PetShop } from "../PetShop/PetShop";
import { ToolButton } from "../ToolButton/ToolButton";

/** The crib's shops: the grocery shop, and the pet shop. */
export type ShopName = "market" | "pets";

type ShopButtonsProps = {
  readonly meadow: Pick<OpenCrib, "crib" | "orderGroceries" | "buyPetSupplies" | "adoptPet">;
  /** The shop that's open, if one is. */
  readonly shop: ShopName | null;
  readonly onShopChange: (shop: ShopName | null) => void;
};

/**
 * Where the crib shops online: a button for each shop beside the camera's,
 * each opening its shop. Which is open is the tray's to say, since a piece's
 * card can send someone shopping too.
 */
export const ShopButtons = ({ meadow, shop, onShopChange }: ShopButtonsProps) => {
  const openChange = (name: ShopName) => (open: boolean) => onShopChange(open ? name : null);

  return (
    <>
      <ToolButton label="Order groceries" onClick={() => onShopChange("market")}>
        <GroceriesIcon />
      </ToolButton>
      <ToolButton label="Visit the pet shop" onClick={() => onShopChange("pets")}>
        <PetShopIcon />
      </ToolButton>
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
