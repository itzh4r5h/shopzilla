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
