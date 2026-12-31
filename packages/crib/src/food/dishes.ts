import type { DishKind, GroceryKind } from "@punktown/models";

/** How a dish is got ready before it's cooked: chopped on a counter, or mixed in the mixer. */
export type Prep = "chop" | "mix";

/** What a dish is cooked on or in. */
export type Cooker = "hob" | "oven" | "microwave";

/** One dish a critter can make, from what's in the larder. */
export type DishSpec = {
  readonly name: string;
  /**
   * What goes in it, one grocery from each list: the first is what the recipe
   * says, the rest what will do instead. A critter takes whichever the crib
   * has most of.
   */
  readonly needs: readonly (readonly GroceryKind[])[];
  /** How it's got ready, if it is. */
  readonly prep: Prep | null;
  /** What it's cooked on, and for how many meadow minutes, if it's cooked at all. */
  readonly cook: { readonly on: Cooker; readonly minutes: number } | null;
};

const dish = (
  name: string,
  needs: readonly (readonly GroceryKind[])[],
  prep: Prep | null,
  cook: DishSpec["cook"],
): DishSpec => ({ name, needs, prep, cook });

const on = (cooker: Cooker, minutes: number): DishSpec["cook"] => {
  return { on: cooker, minutes };
};

/**
 * Every dish a critter knows how to make. A crib with groceries and a kitchen
 * finds its critters cooking whichever of these it has the food and the
 * pieces for, rather than snacking on berries.
 */
export const dishSpecs: Readonly<Record<DishKind, DishSpec>> = {
  "scrambled-eggs": dish(
    "Scrambled eggs on toast",
    [["eggs"], ["butter", "milk", "cream"], ["bread", "bagels", "muffins"]],
    "mix",
    on("hob", 4),
  ),
  omelette: dish(
    "An omelette",
    [["eggs"], ["cheese", "ham", "mushroom", "spinach", "pepper"]],
    "mix",
    on("hob", 5),
  ),
  pancakes: dish(
    "Pancakes",
    [["flour"], ["eggs"], ["milk"], ["honey", "jam", "lemon", "blueberries", "banana"]],
    "mix",
    on("hob", 6),
  ),
  porridge: dish(
    "Porridge",
    [["oats"], ["milk"], ["honey", "banana", "blueberries", "strawberries", "jam"]],
    null,
    on("microwave", 3),
  ),
  bolognese: dish(
    "Spaghetti bolognese",
    [
      ["pasta"],
      ["mince", "lentils", "mushroom"],
      ["tinned-tomatoes", "tomato"],
      ["onion", "garlic"],
    ],
    "chop",
    on("hob", 10),
  ),
  "tomato-soup": dish(
    "Tomato soup",
    [["tomato", "tinned-tomatoes"], ["onion", "garlic"], ["stock-cubes"], ["bread", "bagels"]],
    "chop",
    on("hob", 8),
  ),
  "pumpkin-soup": dish(
    "Pumpkin soup",
    [["pumpkin"], ["onion", "carrot"], ["stock-cubes", "cream"]],
    "chop",
    on("hob", 9),
  ),
  "roast-chicken": dish(
    "Roast chicken and veg",
    [["chicken"], ["potato"], ["carrot", "broccoli", "pumpkin", "pepper"]],
    "chop",
    on("oven", 14),
  ),
  "baked-salmon": dish(
    "Baked salmon",
    [["salmon"], ["lemon"], ["potato", "rice", "broccoli", "spinach"]],
    "chop",
    on("oven", 10),
  ),
  curry: dish(
    "A curry",
    [["chicken", "chickpeas", "tofu", "lentils"], ["curry-paste"], ["rice"], ["onion", "garlic"]],
    "chop",
    on("hob", 12),
  ),
  "stir-fry": dish(
    "Stir-fried noodles",
    [["noodles"], ["pepper", "broccoli", "carrot", "mushroom"], ["chicken", "tofu", "eggs"]],
    "chop",
    on("hob", 6),
  ),
  "fried-rice": dish(
    "Fried rice",
    [["rice"], ["eggs"], ["peas", "sweetcorn"], ["ham", "bacon", "chicken", "tofu"]],
    "chop",
    on("hob", 7),
  ),
  "fish-fingers": dish(
    "Fish fingers and chips",
    [["fish-fingers"], ["chips"], ["peas", "baked-beans", "sweetcorn"]],
    null,
    on("oven", 9),
  ),
  pizza: dish("A pizza", [["pizza"]], null, on("oven", 10)),
  dumplings: dish(
    "Dumplings",
    [["dumplings"], ["broccoli", "spinach", "noodles"]],
    null,
    on("hob", 5),
  ),
  "beans-on-toast": dish(
    "Beans on toast",
    [["baked-beans"], ["bread", "bagels", "muffins"]],
    null,
    on("microwave", 3),
  ),
  "jacket-potato": dish(
    "A jacket potato",
    [["potato"], ["cheese", "baked-beans", "butter"]],
    null,
    on("microwave", 7),
  ),
  "bacon-sandwich": dish(
    "A bacon sandwich",
    [
      ["bacon", "sausages"],
      ["bread", "bagels"],
    ],
    null,
    on("hob", 4),
  ),
  "sausage-mash": dish(
    "Sausage and mash",
    [["sausages"], ["potato"], ["butter", "milk", "cream"]],
    "chop",
    on("hob", 10),
  ),
  toastie: dish(
    "A cheese toastie",
    [["bread"], ["cheese"], ["ham", "tomato", "butter"]],
    null,
    on("hob", 4),
  ),
  quesadilla: dish(
    "A quesadilla",
    [["tortillas"], ["cheese"], ["pepper", "chicken", "sweetcorn", "avocado"]],
    "chop",
    on("hob", 5),
  ),
  "lentil-stew": dish(
    "Lentil stew",
    [
      ["lentils", "chickpeas"],
      ["carrot", "onion"],
      ["tinned-tomatoes", "stock-cubes"],
    ],
    "chop",
    on("hob", 12),
  ),
  risotto: dish(
    "Mushroom risotto",
    [["rice"], ["mushroom"], ["stock-cubes"], ["cheese", "butter", "cream"]],
    "chop",
    on("hob", 12),
  ),
  "pasta-bake": dish(
    "A pasta bake",
    [["pasta"], ["cheese"], ["tinned-tomatoes", "cream"]],
    null,
    on("oven", 12),
  ),
  cake: dish(
    "A cake",
    [["flour"], ["sugar"], ["eggs"], ["butter"], ["chocolate", "lemon", "strawberries"]],
    "mix",
    on("oven", 15),
  ),
  waffles: dish(
    "Waffles",
    [["waffles"], ["ice-cream", "frozen-berries", "honey", "jam", "chocolate"]],
    null,
    on("microwave", 2),
  ),
  salad: dish(
    "A salad",
    [
      ["lettuce", "spinach"],
      ["tomato", "cucumber", "avocado"],
      ["cheese", "eggs", "chickpeas", "ham"],
    ],
    "chop",
    null,
  ),
  "fruit-salad": dish(
    "A fruit salad",
    [
      ["apple", "banana", "orange", "strawberries"],
      ["blueberries", "strawberries", "banana", "orange"],
      ["yoghurt", "cream", "ice-cream"],
    ],
    "chop",
    null,
  ),
  smoothie: dish(
    "A smoothie",
    [
      ["frozen-berries", "banana", "strawberries", "blueberries"],
      ["yoghurt", "milk"],
    ],
    "mix",
    null,
  ),
  cereal: dish("A bowl of cereal", [["cereal", "oats"], ["milk"]], null, null),
  sundae: dish(
    "An ice cream sundae",
    [["ice-cream"], ["chocolate", "strawberries", "banana", "honey"]],
    null,
    null,
  ),
};
