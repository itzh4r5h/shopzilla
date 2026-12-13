import {
  Apple, Armchair, Baby, Backpack, Banana, Bath, Bed, Beef, Beer, Bike, Bird, Book, Briefcase, Brush, CakeSlice,
  Camera, Candy, Car, Carrot, Cat, Cherry, Citrus, Coffee, CookingPot, Cookie, Cpu, Croissant, CupSoda, Dog, Drill,
  Droplets, Dumbbell, Egg, Fish, Flower2, Footprints, Gamepad2, Gem, Gift, Glasses, Grape, Guitar, Hammer, HardDrive,
  Headphones, HeartPulse, IceCreamCone, Keyboard, Lamp, Laptop, Leaf, Lightbulb, Luggage, Microwave, Milk, Monitor,
  Mouse, Music, Package, Palette, PawPrint, Pill, Pizza, Plug, Popcorn, Printer, Puzzle, Rabbit, Refrigerator, Salad,
  Sandwich, Scissors, Shirt, ShowerHead, Smartphone, Sofa, Soup, Sparkles, SprayCan, Sprout, Tent, ToyBrick, Trophy,
  Tv, Umbrella, Volleyball, Watch, Wheat, Wine, Wrench,
} from "lucide-react";

/**
 * Category icons: the Lucide names an admin can pick for `category.icon`
 * (api-guide §10, at most 30 characters). Kebab-case, as Lucide names them.
 */
export const CATEGORY_ICONS = {
  apple: Apple, armchair: Armchair, baby: Baby, backpack: Backpack, banana: Banana, bath: Bath, bed: Bed,
  beef: Beef, beer: Beer, bike: Bike, bird: Bird, book: Book, briefcase: Briefcase, brush: Brush,
  "cake-slice": CakeSlice, camera: Camera, candy: Candy, car: Car, carrot: Carrot, cat: Cat, cherry: Cherry,
  citrus: Citrus, coffee: Coffee, "cooking-pot": CookingPot, cookie: Cookie, cpu: Cpu, croissant: Croissant,
  "cup-soda": CupSoda, dog: Dog, drill: Drill, droplets: Droplets, dumbbell: Dumbbell, egg: Egg, fish: Fish,
  "flower-2": Flower2, footprints: Footprints, "gamepad-2": Gamepad2, gem: Gem, gift: Gift, glasses: Glasses,
  grape: Grape, guitar: Guitar, hammer: Hammer, "hard-drive": HardDrive, headphones: Headphones,
  "heart-pulse": HeartPulse, "ice-cream-cone": IceCreamCone, keyboard: Keyboard, lamp: Lamp, laptop: Laptop,
  leaf: Leaf, lightbulb: Lightbulb, luggage: Luggage, microwave: Microwave, milk: Milk, monitor: Monitor,
  mouse: Mouse, music: Music, package: Package, palette: Palette, "paw-print": PawPrint, pill: Pill, pizza: Pizza,
  plug: Plug, popcorn: Popcorn, printer: Printer, puzzle: Puzzle, rabbit: Rabbit, refrigerator: Refrigerator,
  salad: Salad, sandwich: Sandwich, scissors: Scissors, shirt: Shirt, "shower-head": ShowerHead,
  smartphone: Smartphone, sofa: Sofa, soup: Soup, sparkles: Sparkles, "spray-can": SprayCan, sprout: Sprout,
  tent: Tent, "toy-brick": ToyBrick, trophy: Trophy, tv: Tv, umbrella: Umbrella, volleyball: Volleyball,
  watch: Watch, wheat: Wheat, wine: Wine, wrench: Wrench,
};

export const categoryIcon = (name) => CATEGORY_ICONS[name] ?? Package;

/**
 * Extra words the icon search matches, so an admin can type the category
 * ("electronics", "clothes") rather than the icon's own name.
 */
export const ICON_KEYWORDS = {
  apple: "fruit food grocery", armchair: "furniture chair seat home", baby: "kids child infant toddler",
  backpack: "bag school travel", banana: "fruit food grocery", bath: "bathroom home", bed: "bedroom furniture mattress home",
  beef: "meat food grocery", beer: "drink alcohol beverage", bike: "bicycle cycle sport", bird: "pet animal",
  book: "books reading stationery education", briefcase: "office work bag", brush: "paint art craft",
  "cake-slice": "bakery dessert food sweet", camera: "photo electronics", candy: "sweets chocolate snack",
  car: "auto vehicle automotive", carrot: "vegetable food grocery", cat: "pet animal", cherry: "fruit food",
  citrus: "fruit lemon orange", coffee: "tea drink beverage cafe", "cooking-pot": "kitchen cookware utensils",
  cookie: "biscuit snack bakery", cpu: "computer electronics components hardware", croissant: "bakery bread breakfast",
  "cup-soda": "drink beverage cold", dog: "pet animal", drill: "tools hardware diy", droplets: "water liquid oil",
  dumbbell: "fitness gym sport exercise", egg: "dairy food breakfast", fish: "seafood food pet",
  "flower-2": "plant garden gift", footprints: "shoes footwear", "gamepad-2": "games gaming console",
  gem: "jewellery jewelry ring", gift: "present", glasses: "eyewear spectacles", grape: "fruit food",
  guitar: "music instrument", hammer: "tools hardware diy", "hard-drive": "storage computer electronics",
  headphones: "audio music electronics", "heart-pulse": "health medical care", "ice-cream-cone": "dessert frozen sweet",
  keyboard: "computer accessories electronics", lamp: "light home decor", laptop: "computer electronics",
  leaf: "organic plant nature", lightbulb: "light electrical", luggage: "travel bag suitcase",
  microwave: "kitchen appliance", milk: "dairy drink grocery", monitor: "screen computer electronics",
  mouse: "computer accessories", music: "audio songs", package: "box general other", palette: "art paint craft",
  "paw-print": "pet animal supplies", pill: "medicine pharmacy health", pizza: "food fast", plug: "electrical power",
  popcorn: "snack movie", printer: "office print", puzzle: "toys games", rabbit: "pet animal",
  refrigerator: "fridge kitchen appliance", salad: "food vegetable healthy", sandwich: "food snack",
  scissors: "craft stationery", shirt: "clothes clothing fashion apparel tshirt", "shower-head": "bathroom",
  smartphone: "phone mobile electronics", sofa: "furniture couch home", soup: "food meal", sparkles: "beauty cosmetics new",
  "spray-can": "cleaning household", sprout: "garden plant seed", tent: "camping outdoor", "toy-brick": "toys kids lego",
  trophy: "sports award", tv: "television electronics", umbrella: "rain accessories", volleyball: "sports ball",
  watch: "watches accessories time", wheat: "grain flour grocery", wine: "drink alcohol beverage", wrench: "tools hardware repair",
};
