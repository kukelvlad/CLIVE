import type { ImageSourcePropType } from 'react-native';

/**
 * Static require() map for every illustration copied from the web app's
 * `assets/illustrations/` (webp, hand-painted style). Metro only supports
 * `require()` with a literal string, so dynamic `require(`.../${name}.webp`)`
 * like web used isn't possible here — this map is the native equivalent of
 * web's `Illustration` component resolving `/assets/illustrations/icons/{name}.webp`.
 */
export const ILLUSTRATIONS: Record<string, ImageSourcePropType> = {
  achievement_sprig: require('../../assets/illustrations/achievement_sprig.webp'),
  dashboard_coastal_path: require('../../assets/illustrations/dashboard_coastal_path.webp'),
  hero_still_life: require('../../assets/illustrations/hero_still_life.webp'),
  leaf_symbol: require('../../assets/illustrations/leaf_symbol.webp'),

  apples: require('../../assets/illustrations/icons/apples.webp'),
  banana: require('../../assets/illustrations/icons/banana.webp'),
  berry: require('../../assets/illustrations/icons/berry.webp'),
  bread: require('../../assets/illustrations/icons/bread.webp'),
  burger: require('../../assets/illustrations/icons/burger.webp'),
  butter: require('../../assets/illustrations/icons/butter.webp'),
  butterfly: require('../../assets/illustrations/icons/butterfly.webp'),
  car: require('../../assets/illustrations/icons/car.webp'),
  carrots: require('../../assets/illustrations/icons/carrots.webp'),
  cart: require('../../assets/illustrations/icons/cart.webp'),
  cat: require('../../assets/illustrations/icons/cat.webp'),
  cheese: require('../../assets/illustrations/icons/cheese.webp'),
  chicken: require('../../assets/illustrations/icons/chicken.webp'),
  cloud: require('../../assets/illustrations/icons/cloud.webp'),
  coffee: require('../../assets/illustrations/icons/coffee.webp'),
  compass: require('../../assets/illustrations/icons/compass.webp'),
  dog: require('../../assets/illustrations/icons/dog.webp'),
  dolphin: require('../../assets/illustrations/icons/dolphin.webp'),
  drum: require('../../assets/illustrations/icons/drum.webp'),
  eggs: require('../../assets/illustrations/icons/eggs.webp'),
  fish: require('../../assets/illustrations/icons/fish.webp'),
  flashlight: require('../../assets/illustrations/icons/flashlight.webp'),
  flour: require('../../assets/illustrations/icons/flour.webp'),
  flower: require('../../assets/illustrations/icons/flower.webp'),
  fox: require('../../assets/illustrations/icons/fox.webp'),
  grapes: require('../../assets/illustrations/icons/grapes.webp'),
  home: require('../../assets/illustrations/icons/home.webp'),
  leaf: require('../../assets/illustrations/icons/leaf.webp'),
  lemons: require('../../assets/illustrations/icons/lemons.webp'),
  milk: require('../../assets/illustrations/icons/milk.webp'),
  mind: require('../../assets/illustrations/icons/mind.webp'),
  moon: require('../../assets/illustrations/icons/moon.webp'),
  mushroom: require('../../assets/illustrations/icons/mushroom.webp'),
  notebook: require('../../assets/illustrations/icons/notebook.webp'),
  numbers: require('../../assets/illustrations/icons/numbers.webp'),
  onions: require('../../assets/illustrations/icons/onions.webp'),
  orange: require('../../assets/illustrations/icons/orange.webp'),
  palette: require('../../assets/illustrations/icons/palette.webp'),
  palmtree: require('../../assets/illustrations/icons/palmtree.webp'),
  pasta: require('../../assets/illustrations/icons/pasta.webp'),
  pharmacy: require('../../assets/illustrations/icons/pharmacy.webp'),
  pizza: require('../../assets/illustrations/icons/pizza.webp'),
  plane: require('../../assets/illustrations/icons/plane.webp'),
  postoffice: require('../../assets/illustrations/icons/postoffice.webp'),
  potato: require('../../assets/illustrations/icons/potato.webp'),
  rainbow: require('../../assets/illustrations/icons/rainbow.webp'),
  rice: require('../../assets/illustrations/icons/rice.webp'),
  school: require('../../assets/illustrations/icons/school.webp'),
  star: require('../../assets/illustrations/icons/star.webp'),
  sugar: require('../../assets/illustrations/icons/sugar.webp'),
  sun: require('../../assets/illustrations/icons/sun.webp'),
  tea: require('../../assets/illustrations/icons/tea.webp'),
  tent: require('../../assets/illustrations/icons/tent.webp'),
  tomato: require('../../assets/illustrations/icons/tomato.webp'),
  tree: require('../../assets/illustrations/icons/tree.webp'),
  turtle: require('../../assets/illustrations/icons/turtle.webp'),
  yogurt: require('../../assets/illustrations/icons/yogurt.webp'),
};

/** Category icon per exercise, matching web's `GAMES[].e` (illustration id, not the flat Icon set). */
export const EXERCISE_ICON: Record<string, string> = {
  shopping: 'cart',
  odd: 'flashlight',
  yesterday: 'notebook',
  chain: 'numbers',
  pairs: 'palette',
  route: 'compass',
};

/** Illustration for an exercise id (`shopping`, `odd`, …) — used on the dashboard and in Insights. */
export function exerciseIcon(exerciseId: string): ImageSourcePropType {
  return ILLUSTRATIONS[EXERCISE_ICON[exerciseId] ?? 'leaf_symbol'];
}
