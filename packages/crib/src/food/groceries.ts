import type { GroceryKind } from "@punktown/models";

/** Where a grocery is kept: in a fridge, in a freezer, or on a pantry's shelves. */
export type Keeping = "chilled" | "frozen" | "dry";

/** The grocery shop's aisles, which group what it sells the way a shop does. */
export type GroceryAisle = "fruit-veg" | "dairy" | "meat-fish" | "bakery" | "cupboard" | "frozen";

/** One grocery as the shop sells it and the larder keeps it. */
export type GrocerySpec = {
  readonly name: string;
  readonly aisle: GroceryAisle;
  readonly keeping: Keeping;
  /** How it comes, enough for one dish, as the shop's label says: "a punnet", "half a dozen". */
  readonly pack: string;
};

const fruitVeg = (name: string, keeping: Keeping, pack: string): GrocerySpec => {
  return { name, aisle: "fruit-veg", keeping, pack };
};

const shelf = (aisle: GroceryAisle, keeping: Keeping) => {
  return (name: string, pack: string): GrocerySpec => ({ name, aisle, keeping, pack });
};

const dairy = shelf("dairy", "chilled");
const meatFish = shelf("meat-fish", "chilled");
const bakery = shelf("bakery", "dry");
const cupboard = shelf("cupboard", "dry");
const frozen = shelf("frozen", "frozen");

/**
 * Everything the grocery shop sells, as every runner and player reads it:
 * the shop shows it, the larder keeps it where it belongs, and a critter
 * cooking finds it there. Each one comes in a pack enough for one dish.
 */
export const grocerySpecs: Readonly<Record<GroceryKind, GrocerySpec>> = {
  apple: fruitVeg("Apples", "dry", "a couple"),
  banana: fruitVeg("Bananas", "dry", "a bunch"),
  orange: fruitVeg("Oranges", "dry", "a couple"),
  lemon: fruitVeg("Lemons", "chilled", "a pair"),
  strawberries: fruitVeg("Strawberries", "chilled", "a punnet"),
  blueberries: fruitVeg("Blueberries", "chilled", "a punnet"),
  avocado: fruitVeg("Avocados", "dry", "a ripe pair"),
  tomato: fruitVeg("Tomatoes", "chilled", "on the vine"),
  cucumber: fruitVeg("Cucumber", "chilled", "a whole one"),
  lettuce: fruitVeg("Lettuce", "chilled", "a head"),
  spinach: fruitVeg("Spinach", "chilled", "a bag"),
  carrot: fruitVeg("Carrots", "chilled", "a bunch"),
  broccoli: fruitVeg("Broccoli", "chilled", "a head"),
  pepper: fruitVeg("Peppers", "chilled", "a pair"),
  mushroom: fruitVeg("Mushrooms", "chilled", "a punnet"),
  potato: fruitVeg("Potatoes", "dry", "a bag"),
  onion: fruitVeg("Onions", "dry", "a net"),
  garlic: fruitVeg("Garlic", "dry", "a bulb"),
  pumpkin: fruitVeg("Pumpkin", "dry", "a small one"),
  milk: dairy("Milk", "a pint"),
  butter: dairy("Butter", "a block"),
  cheese: dairy("Cheese", "a wedge"),
  yoghurt: dairy("Yoghurt", "a pot"),
  eggs: dairy("Eggs", "half a dozen"),
  cream: dairy("Cream", "a carton"),
  tofu: dairy("Tofu", "a block"),
  chicken: meatFish("Chicken", "a tray"),
  mince: meatFish("Mince", "a pack"),
  sausages: meatFish("Sausages", "a string of six"),
  bacon: meatFish("Bacon", "a few rashers"),
  ham: meatFish("Ham", "a few slices"),
  salmon: meatFish("Salmon", "a fillet"),
  bread: bakery("Bread", "a loaf"),
  bagels: bakery("Bagels", "a bag of four"),
  croissants: bakery("Croissants", "a bag of four"),
  tortillas: bakery("Tortillas", "a pack"),
  muffins: bakery("Muffins", "a couple"),
  pasta: cupboard("Pasta", "a bag"),
  rice: cupboard("Rice", "a bag"),
  noodles: cupboard("Noodles", "a nest or two"),
  flour: cupboard("Flour", "a bag"),
  sugar: cupboard("Sugar", "a bag"),
  oats: cupboard("Oats", "a box"),
  cereal: cupboard("Cereal", "a box"),
  "tinned-tomatoes": cupboard("Tinned tomatoes", "a tin"),
  "baked-beans": cupboard("Baked beans", "a tin"),
  chickpeas: cupboard("Chickpeas", "a tin"),
  lentils: cupboard("Lentils", "a bag"),
  "stock-cubes": cupboard("Stock cubes", "a box"),
  "curry-paste": cupboard("Curry paste", "a jar"),
  honey: cupboard("Honey", "a jar"),
  jam: cupboard("Jam", "a jar"),
  "peanut-butter": cupboard("Peanut butter", "a jar"),
  chocolate: cupboard("Chocolate", "a bar"),
  peas: frozen("Peas", "a bag"),
  sweetcorn: frozen("Sweetcorn", "a bag"),
  chips: frozen("Chips", "a bag"),
  "fish-fingers": frozen("Fish fingers", "a box"),
  pizza: frozen("Pizza", "a whole one"),
  dumplings: frozen("Dumplings", "a bag"),
  "frozen-berries": frozen("Frozen berries", "a bag"),
  "ice-cream": frozen("Ice cream", "a tub"),
  waffles: frozen("Waffles", "a box"),
};

/** The shop's aisles in the order it shows them, as a shop's are laid out. */
export const groceryAisles: readonly { readonly aisle: GroceryAisle; readonly label: string }[] = [
  { aisle: "fruit-veg", label: "Fruit & veg" },
  { aisle: "dairy", label: "Dairy & eggs" },
  { aisle: "meat-fish", label: "Meat & fish" },
  { aisle: "bakery", label: "Bakery" },
  { aisle: "cupboard", label: "Cupboard" },
  { aisle: "frozen", label: "Frozen" },
];
