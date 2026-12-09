/**
 * Pure game logic for the 6 exercises + Cognitive Age Test, kept separate
 * from UI so it doesn't care whether it's rendered on web or native.
 *
 * Placeholder for Этап 1 (foundation only) — the actual logic ports
 * (Shopping List, Find the Odd One, Story & Recall, Number Chain,
 * Matching Pairs, The Route, Cognitive Age Test scoring) happen in Этап 2
 * per STORE_RELEASE_PLAN.md, in that order (simple mechanics first).
 */
/**
 * IDs must match the `exercise_id` values already written to the
 * `sessions` table by the web app (index.html `GAMES` array) — changing
 * these would orphan existing session history for anyone who used the web
 * app before switching to the native build.
 */
export const EXERCISE_IDS = ['shopping', 'odd', 'yesterday', 'chain', 'pairs', 'route'] as const;

export type ExerciseId = (typeof EXERCISE_IDS)[number];

export interface ExerciseMeta {
  id: ExerciseId;
  title: string;
  domain: string;
  /** Design-token color key ('teal' | 'mint'), matching web's alternating pattern. */
  colorToken: 'teal' | 'mint';
  desc: string;
}

/** Ported 1:1 from web's `GAMES` array (id, title, domain, color, desc). */
export const EXERCISES: ExerciseMeta[] = [
  { id: 'shopping', title: 'Shopping List', domain: 'Working Memory', colorToken: 'teal', desc: 'Study a list, then recall the items from memory.' },
  { id: 'odd', title: 'Find the Odd One', domain: 'Attention & Speed', colorToken: 'mint', desc: 'Spot the one item that is different from the rest.' },
  { id: 'yesterday', title: 'Story & Recall', domain: 'Episodic Memory', colorToken: 'teal', desc: 'Read a short story, then answer questions about it.' },
  { id: 'chain', title: 'Number Chain', domain: 'Working Memory + Processing', colorToken: 'mint', desc: 'See digits one by one, then type them in reverse.' },
  { id: 'pairs', title: 'Matching Pairs', domain: 'Visual Memory', colorToken: 'teal', desc: 'Flip cards face-up to find all matching pairs.' },
  { id: 'route', title: 'The Route', domain: 'Executive Function', colorToken: 'mint', desc: 'Plan a route on a map while following the rules.' },
];

/** Shopping List item pool — ported 1:1 from web's `ITEMS` (also used by the Cognitive Age Test's recall round). */
export interface ShoppingItem {
  id: string;
  l: string;
}
export const ITEMS: ShoppingItem[] = [
  { id: 'milk', l: 'Milk' }, { id: 'bread', l: 'Bread' },
  { id: 'eggs', l: 'Eggs' }, { id: 'butter', l: 'Butter' },
  { id: 'apples', l: 'Apples' }, { id: 'tomato', l: 'Tomatoes' },
  { id: 'cheese', l: 'Cheese' }, { id: 'chicken', l: 'Chicken' },
  { id: 'carrots', l: 'Carrots' }, { id: 'potato', l: 'Potatoes' },
  { id: 'onions', l: 'Onions' }, { id: 'yogurt', l: 'Yogurt' },
  { id: 'coffee', l: 'Coffee' }, { id: 'tea', l: 'Tea' },
  { id: 'sugar', l: 'Sugar' }, { id: 'flour', l: 'Flour' },
  { id: 'rice', l: 'Rice' }, { id: 'pasta', l: 'Pasta' },
  { id: 'fish', l: 'Fish' }, { id: 'lemons', l: 'Lemons' },
  { id: 'berry', l: 'Strawberries' }, { id: 'banana', l: 'Bananas' },
  { id: 'orange', l: 'Oranges' }, { id: 'grapes', l: 'Grapes' },
];

/** Fisher-ish shuffle (sort-by-random), ported 1:1 from web's `shuffle`. */
export function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

/* ───────────────────────────────────────────────────────────────
   FIND THE ODD ONE — grid sets. `icon`/`color` select either a flat
   Icon (colour-discrimination pairs: circle/square/heart/fish/note)
   or a hand-painted Illustration (ODD_ILLUSTRATED, shape pairs) —
   ported 1:1 from web's `mkOddSet`/`ODD_SETS`.
─────────────────────────────────────────────────────────────── */
export interface OddItem {
  icon: string;
  color: string;
  /** Relative size (default 1). Used so the odd item never differs by colour alone (colour-blind users). */
  scale?: number;
}
export interface OddSet {
  items: OddItem[];
  odd: OddItem;
  hint: string;
}

function mkOddSet(baseIcon: string, baseColor: string, oddIcon: string, oddColor: string, hint: string, oddScale?: number): OddSet {
  const odd: OddItem = { icon: oddIcon, color: oddColor, ...(oddScale ? { scale: oddScale } : {}) };
  const base: OddItem = { icon: baseIcon, color: baseColor };
  const items: OddItem[] = [];
  for (let i = 0; i < 9; i++) items.push(i === 4 ? odd : base);
  return { items, odd, hint };
}

/** Colors referenced match `@clive/design-system` tokens 1:1 (duplicated as literals to keep this package UI-agnostic). */
const C = {
  error: '#C56A62',
  info: '#6B92C7',
  teal: '#6D8A73',
  mint: '#C5A26C',
  navy: '#214A57',
  success: '#5E8F66',
};

export const ODD_SETS: OddSet[] = [
  mkOddSet('apples', C.error, 'orange', C.mint, 'Find the orange'),
  // Accessibility: every set differs by shape or size too, never by colour alone.
  mkOddSet('circle', C.info, 'square', C.error, 'Find the red square'),
  mkOddSet('dog', C.teal, 'cat', C.teal, 'Find the cat'),
  mkOddSet('star', C.mint, 'moon', C.navy, 'Find the moon'),
  mkOddSet('car', C.navy, 'plane', C.teal, 'Find the plane'),
  mkOddSet('pizza', C.mint, 'burger', C.error, 'Find the burger'),
  mkOddSet('heart', C.info, 'heart', C.success, 'Find the small green heart', 0.6),
  mkOddSet('tree', C.teal, 'palmtree', C.mint, 'Find the palm tree'),
  mkOddSet('sun', C.mint, 'cloud', C.info, 'Find the cloud'),
  mkOddSet('fish', C.teal, 'fish', C.mint, 'Find the small gold fish', 0.6),
  mkOddSet('note', C.navy, 'note', C.mint, 'Find the small gold note', 0.6),
  mkOddSet('square', C.info, 'circle', C.mint, 'Find the gold circle'),
];

/** Icon names in ODD_SETS that depict a distinct real-world object — render via `Illustration`, not `Icon`. */
export const ODD_ILLUSTRATED = new Set([
  'apples', 'orange', 'dog', 'cat', 'star', 'moon', 'car', 'plane', 'pizza', 'burger', 'tree', 'palmtree', 'sun', 'cloud',
]);

/* ───────────────────────────────────────────────────────────────
   STORY & RECALL — ported 1:1 from web's `STORIES`.
─────────────────────────────────────────────────────────────── */
export interface StoryQuestion {
  q: string;
  opts: string[];
  c: number;
}
export interface Story {
  story: string;
  qs: StoryQuestion[];
}

export const STORIES: Story[] = [
  { story: "Margaret went to the market on Tuesday morning. She bought fresh bread, a bunch of carrots, and a small jar of honey. On her way home she met her neighbour George, who told her about a new café on Baker Street called 'The Blue Cup'. It serves homemade cake every day.",
    qs: [
      { q: 'What day did Margaret go to the market?', opts: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], c: 1 },
      { q: 'What is the café called?', opts: ['The Red Cup', 'The Green Cup', 'The Blue Cup', 'The Gold Cup'], c: 2 },
      { q: 'Which street is the café on?', opts: ['King Street', 'Baker Street', 'Church Road', 'Market Lane'], c: 1 },
      { q: 'What did Margaret buy?', opts: ['Milk, eggs, bread', 'Bread, carrots, honey', 'Apples, honey, flour', 'Carrots, butter, tea'], c: 1 },
    ] },
  { story: 'Robert had a busy Wednesday. In the morning he called his daughter Emma, who lives in Edinburgh. She said she had just started a new job at a library. In the afternoon Robert walked in the park and saw a family of ducks near the pond. He got home at half past four.',
    qs: [
      { q: 'What day was it?', opts: ['Tuesday', 'Wednesday', 'Thursday', 'Friday'], c: 1 },
      { q: 'Where does Emma live?', opts: ['London', 'Dublin', 'Edinburgh', 'Glasgow'], c: 2 },
      { q: "What is Emma's new job?", opts: ['Teacher', 'Doctor', 'Library worker', 'Nurse'], c: 2 },
      { q: 'What did Robert see in the park?', opts: ['Swans', 'Ducks', 'Geese', 'Dogs'], c: 1 },
    ] },
  { story: "Dorothy received a letter on Friday from her old friend Helen. Helen said she was visiting in two weeks and would arrive by train at 3pm. She asked Dorothy to pick her up from Central Station, and mentioned she was bringing a gift — an Italian recipe book with 100 recipes.",
    qs: [
      { q: 'What day did Dorothy get the letter?', opts: ['Thursday', 'Friday', 'Saturday', 'Sunday'], c: 1 },
      { q: 'How is Helen travelling?', opts: ['By car', 'By bus', 'By plane', 'By train'], c: 3 },
      { q: 'What time does Helen arrive?', opts: ['1pm', '2pm', '3pm', '4pm'], c: 2 },
      { q: 'What gift is Helen bringing?', opts: ['A French recipe book', 'An Italian recipe book', 'A painting', 'Chocolates'], c: 1 },
    ] },
  { story: 'Walter spent Saturday morning in the garden. His grandson Tom came to visit at 11 o\'clock and helped him pick tomatoes. Tom had brought a blue kite with him, and after lunch the two of them flew it in the field behind the house.',
    qs: [
      { q: 'What day was it?', opts: ['Friday', 'Saturday', 'Sunday', 'Monday'], c: 1 },
      { q: 'What time did Tom arrive?', opts: ["9 o'clock", "10 o'clock", "11 o'clock", 'Noon'], c: 2 },
      { q: 'What did they pick in the garden?', opts: ['Carrots', 'Tomatoes', 'Beans', 'Strawberries'], c: 1 },
      { q: 'What colour was the kite?', opts: ['Red', 'Green', 'Yellow', 'Blue'], c: 3 },
    ] },
  { story: 'Susan had a dentist appointment on Monday at half past two with Dr. Patel. In the waiting room she was given ticket number fourteen. Afterwards, on the way home, she stopped and bought herself a new toothbrush.',
    qs: [
      { q: "What day was Susan's appointment?", opts: ['Sunday', 'Monday', 'Tuesday', 'Wednesday'], c: 1 },
      { q: 'Who was the dentist?', opts: ['Dr. Khan', 'Dr. Patel', 'Dr. Lewis', 'Dr. Adams'], c: 1 },
      { q: "What was Susan's waiting room number?", opts: ['Four', 'Fourteen', 'Forty', 'Twelve'], c: 1 },
      { q: 'What did Susan buy afterwards?', opts: ['Toothpaste', 'A toothbrush', 'Mouthwash', 'Floss'], c: 1 },
    ] },
  { story: 'Frank went to the church fete on Sunday. The event raised three hundred and forty pounds for the roof fund. Frank tried his luck at the tombola and won a bottle of elderflower cordial.',
    qs: [
      { q: 'What day was the fete?', opts: ['Saturday', 'Sunday', 'Monday', 'Friday'], c: 1 },
      { q: 'How much money was raised?', opts: ['£240', '£340', '£430', '£140'], c: 1 },
      { q: 'What did the money raise funds for?', opts: ['A new hall', 'The roof fund', 'A charity trip', 'New chairs'], c: 1 },
      { q: 'What did Frank win?', opts: ['A jar of honey', 'A box of chocolates', 'A bottle of elderflower cordial', 'A tea set'], c: 2 },
    ] },
  { story: "On Thursday, Barbara's grandchildren Lily and Sam came round after school. Together they baked an apple pie, and in the evening they all watched a film called 'The Lighthouse Keeper'.",
    qs: [
      { q: 'What day did the grandchildren visit?', opts: ['Wednesday', 'Thursday', 'Friday', 'Saturday'], c: 1 },
      { q: "What are the grandchildren's names?", opts: ['Lily and Sam', 'Amy and Sam', 'Lily and Ben', 'Rosie and Sam'], c: 0 },
      { q: 'What did they bake?', opts: ['A chocolate cake', 'An apple pie', 'Bread rolls', 'Scones'], c: 1 },
      { q: 'What was the film called?', opts: ['The Old Windmill', 'The Lighthouse Keeper', 'The Village Bell', 'The River Path'], c: 1 },
    ] },
  { story: 'Harold took his dog Biscuit to the vet on Tuesday. The appointment was with Dr. Chen, and it cost forty-five pounds. Biscuit was given some ear drops to use twice a day.',
    qs: [
      { q: 'What day was the vet appointment?', opts: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], c: 1 },
      { q: "What is the dog's name?", opts: ['Buster', 'Biscuit', 'Bramble', 'Barley'], c: 1 },
      { q: 'Who was the vet?', opts: ['Dr. Chen', 'Dr. Ahmed', 'Dr. Wells', 'Dr. Ross'], c: 0 },
      { q: 'How much did the appointment cost?', opts: ['£35', '£40', '£45', '£55'], c: 2 },
    ] },
  { story: 'Nancy had a hair appointment on Friday at ten in the morning. She saw a new stylist named Priya for the first time, and while she waited she was given a cup of tea.',
    qs: [
      { q: "What day was Nancy's appointment?", opts: ['Thursday', 'Friday', 'Saturday', 'Sunday'], c: 1 },
      { q: 'What time was the appointment?', opts: ['9am', '10am', '11am', 'Noon'], c: 1 },
      { q: "What was the new stylist's name?", opts: ['Priya', 'Maya', 'Anita', 'Sonia'], c: 0 },
      { q: 'What was Nancy given while she waited?', opts: ['A biscuit', 'A magazine', 'A cup of tea', 'A glass of water'], c: 2 },
    ] },
  { story: 'Arthur went to the post office on Wednesday to mail a parcel to his sister in Bristol. It cost eight pounds fifty to send, and he had to queue behind six other people.',
    qs: [
      { q: 'What day did Arthur go to the post office?', opts: ['Tuesday', 'Wednesday', 'Thursday', 'Friday'], c: 1 },
      { q: 'Which city was the parcel sent to?', opts: ['Bath', 'Bristol', 'Birmingham', 'Brighton'], c: 1 },
      { q: 'How much did it cost to send?', opts: ['£6.50', '£7.50', '£8.50', '£9.50'], c: 2 },
      { q: 'How many people did Arthur queue behind?', opts: ['Four', 'Five', 'Six', 'Seven'], c: 2 },
    ] },
  { story: 'Patricia visited the farmers market on Saturday, where she bought a punnet of strawberries and a jar of jam for four pounds. She ran into her friend Joan there, and they chatted for a while by the flower stall.',
    qs: [
      { q: 'What day was the farmers market?', opts: ['Friday', 'Saturday', 'Sunday', 'Monday'], c: 1 },
      { q: 'What fruit did Patricia buy?', opts: ['Raspberries', 'Blueberries', 'Strawberries', 'Cherries'], c: 2 },
      { q: 'How much was the jar of jam?', opts: ['£3', '£4', '£5', '£6'], c: 1 },
      { q: 'Who did Patricia meet at the market?', opts: ['Joan', 'Helen', 'Susan', 'Nancy'], c: 0 },
    ] },
  { story: "On Sunday, Eleanor walked to the lake with her neighbour's dog, Max. She saw three swans on the water, and the whole walk lasted about forty minutes.",
    qs: [
      { q: 'What day did Eleanor go for the walk?', opts: ['Saturday', 'Sunday', 'Monday', 'Tuesday'], c: 1 },
      { q: "What is the neighbour's dog called?", opts: ['Max', 'Rex', 'Duke', 'Buddy'], c: 0 },
      { q: 'How many swans did Eleanor see?', opts: ['Two', 'Three', 'Four', 'Five'], c: 1 },
      { q: 'About how long did the walk last?', opts: ['Twenty minutes', 'Thirty minutes', 'Forty minutes', 'An hour'], c: 2 },
    ] },
];

/* ───────────────────────────────────────────────────────────────
   MATCHING PAIRS — ported 1:1 from web's `PAIR_POOL` (`e` = illustration id).
─────────────────────────────────────────────────────────────── */
export interface PairCard {
  id: string;
  e: string;
}
export const PAIR_POOL: PairCard[] = [
  { id: 'a', e: 'flower' }, { id: 'b', e: 'butterfly' }, { id: 'c', e: 'moon' }, { id: 'd', e: 'star' },
  { id: 'e', e: 'rainbow' }, { id: 'f', e: 'turtle' }, { id: 'g', e: 'mushroom' }, { id: 'h', e: 'drum' },
  { id: 'i', e: 'fox' }, { id: 'j', e: 'leaf' }, { id: 'k', e: 'dolphin' }, { id: 'l', e: 'tent' },
  { id: 'm', e: 'cat' }, { id: 'n', e: 'dog' }, { id: 'o', e: 'fish' }, { id: 'p', e: 'sun' },
  { id: 'q', e: 'cloud' }, { id: 'r', e: 'palmtree' },
];

/* ───────────────────────────────────────────────────────────────
   THE ROUTE — ported 1:1 from web's `TASKS` (`l` = illustration id for the map pin).
─────────────────────────────────────────────────────────────── */
export interface RouteNode {
  id: string;
  l: string;
  n: string;
  x: number;
  y: number;
}
export interface RouteTask {
  instructions: string[];
  nodes: RouteNode[];
  edges: [string, string][];
  correct: string[];
  forbidden: string[];
}

export const TASKS: RouteTask[] = [
  { instructions: ['Start at Home', 'Go to the Pharmacy first', 'Then visit the Market', 'Return Home', 'Do NOT pass through the Park'],
    nodes: [{ id: 'home', l: 'home', n: 'Home', x: 0, y: 2 }, { id: 'pharmacy', l: 'pharmacy', n: 'Pharmacy', x: 2, y: 0 }, { id: 'market', l: 'cart', n: 'Market', x: 2, y: 2 }, { id: 'park', l: 'tree', n: 'Park', x: 0, y: 0 }, { id: 'bakery', l: 'bread', n: 'Bakery', x: 1, y: 1 }],
    edges: [['home', 'park'], ['home', 'bakery'], ['home', 'market'], ['park', 'pharmacy'], ['bakery', 'pharmacy'], ['bakery', 'market'], ['market', 'pharmacy']],
    correct: ['home', 'pharmacy', 'market', 'home'], forbidden: ['park'] },
  { instructions: ['Start at the Library', 'Visit the Post Office', 'Then go to the Café', 'Finish at the Park', 'Do NOT go through the School'],
    nodes: [{ id: 'library', l: 'notebook', n: 'Library', x: 0, y: 1 }, { id: 'postoffice', l: 'postoffice', n: 'Post Office', x: 2, y: 0 }, { id: 'cafe', l: 'coffee', n: 'Café', x: 2, y: 2 }, { id: 'park', l: 'tree', n: 'Park', x: 4, y: 1 }, { id: 'school', l: 'school', n: 'School', x: 1, y: 0 }],
    edges: [['library', 'school'], ['library', 'cafe'], ['school', 'postoffice'], ['postoffice', 'park'], ['postoffice', 'cafe'], ['cafe', 'park']],
    correct: ['library', 'postoffice', 'cafe', 'park'], forbidden: ['school'] },
  { instructions: ['Start at Home', 'Go to the Post Office first', 'Then visit the Bakery', 'Return Home', 'Do NOT pass through the Pharmacy'],
    nodes: [{ id: 'home', l: 'home', n: 'Home', x: 0, y: 2 }, { id: 'postoffice', l: 'postoffice', n: 'Post Office', x: 2, y: 0 }, { id: 'bakery', l: 'bread', n: 'Bakery', x: 2, y: 2 }, { id: 'pharmacy', l: 'pharmacy', n: 'Pharmacy', x: 0, y: 0 }, { id: 'library', l: 'notebook', n: 'Library', x: 1, y: 1 }],
    edges: [['home', 'pharmacy'], ['home', 'library'], ['home', 'bakery'], ['pharmacy', 'postoffice'], ['library', 'postoffice'], ['library', 'bakery'], ['bakery', 'postoffice']],
    correct: ['home', 'postoffice', 'bakery', 'home'], forbidden: ['pharmacy'] },
  { instructions: ['Start at the Library', 'Visit the Café', 'Then go to the Market', 'Finish at the Park', 'Do NOT go through the Pharmacy'],
    nodes: [{ id: 'library', l: 'notebook', n: 'Library', x: 0, y: 1 }, { id: 'cafe', l: 'coffee', n: 'Café', x: 2, y: 0 }, { id: 'market', l: 'cart', n: 'Market', x: 2, y: 2 }, { id: 'park', l: 'tree', n: 'Park', x: 4, y: 1 }, { id: 'pharmacy', l: 'pharmacy', n: 'Pharmacy', x: 1, y: 0 }],
    edges: [['library', 'pharmacy'], ['library', 'cafe'], ['pharmacy', 'market'], ['cafe', 'market'], ['cafe', 'park'], ['market', 'park']],
    correct: ['library', 'cafe', 'market', 'park'], forbidden: ['pharmacy'] },
  { instructions: ['Start at Home', 'Go to the School first', 'Then visit the Bakery', 'Return Home', 'Do NOT pass through the Park'],
    nodes: [{ id: 'home', l: 'home', n: 'Home', x: 0, y: 2 }, { id: 'school', l: 'school', n: 'School', x: 2, y: 0 }, { id: 'bakery', l: 'bread', n: 'Bakery', x: 2, y: 2 }, { id: 'park', l: 'tree', n: 'Park', x: 0, y: 0 }, { id: 'postoffice', l: 'postoffice', n: 'Post Office', x: 1, y: 1 }],
    edges: [['home', 'park'], ['home', 'postoffice'], ['home', 'bakery'], ['park', 'school'], ['postoffice', 'school'], ['postoffice', 'bakery'], ['bakery', 'school']],
    correct: ['home', 'school', 'bakery', 'home'], forbidden: ['park'] },
  { instructions: ['Start at the Café', 'Visit the Post Office', 'Then go to the Library', 'Finish at the School', 'Do NOT go through the Market'],
    nodes: [{ id: 'cafe', l: 'coffee', n: 'Café', x: 0, y: 1 }, { id: 'postoffice', l: 'postoffice', n: 'Post Office', x: 2, y: 0 }, { id: 'library', l: 'notebook', n: 'Library', x: 2, y: 2 }, { id: 'school', l: 'school', n: 'School', x: 4, y: 1 }, { id: 'market', l: 'cart', n: 'Market', x: 1, y: 0 }],
    edges: [['cafe', 'market'], ['cafe', 'postoffice'], ['market', 'library'], ['postoffice', 'library'], ['postoffice', 'school'], ['library', 'school']],
    correct: ['cafe', 'postoffice', 'library', 'school'], forbidden: ['market'] },
  { instructions: ['Start at Home', 'Go to the Pharmacy first', 'Then visit the Library', 'Then the Bakery', 'Return Home', 'Do NOT pass through the School'],
    nodes: [{ id: 'home', l: 'home', n: 'Home', x: 0, y: 2 }, { id: 'pharmacy', l: 'pharmacy', n: 'Pharmacy', x: 2, y: 0 }, { id: 'library', l: 'notebook', n: 'Library', x: 4, y: 0 }, { id: 'bakery', l: 'bread', n: 'Bakery', x: 2, y: 2 }, { id: 'school', l: 'school', n: 'School', x: 0, y: 0 }],
    edges: [['home', 'school'], ['home', 'pharmacy'], ['home', 'bakery'], ['school', 'pharmacy'], ['pharmacy', 'library'], ['library', 'bakery'], ['bakery', 'pharmacy']],
    correct: ['home', 'pharmacy', 'library', 'bakery', 'home'], forbidden: ['school'] },
  { instructions: ['Start at the Market', 'Visit the Café', 'Return to the Market', 'Do NOT go through the Post Office'],
    nodes: [{ id: 'market', l: 'cart', n: 'Market', x: 0, y: 1 }, { id: 'cafe', l: 'coffee', n: 'Café', x: 2, y: 1 }, { id: 'postoffice', l: 'postoffice', n: 'Post Office', x: 1, y: 0 }, { id: 'park', l: 'tree', n: 'Park', x: 1, y: 2 }],
    edges: [['market', 'postoffice'], ['market', 'park'], ['postoffice', 'cafe'], ['park', 'cafe']],
    correct: ['market', 'cafe', 'market'], forbidden: ['postoffice'] },
  // Level 2 routes (5 stops) — same map shape as the Home → Pharmacy → Library → Bakery task.
  { instructions: ['Start at Home', 'Go to the Market first', 'Then visit the Park', 'Then the Café', 'Return Home', 'Do NOT pass through the Post Office'],
    nodes: [{ id: 'home', l: 'home', n: 'Home', x: 0, y: 2 }, { id: 'market', l: 'cart', n: 'Market', x: 2, y: 0 }, { id: 'park', l: 'tree', n: 'Park', x: 4, y: 0 }, { id: 'cafe', l: 'coffee', n: 'Café', x: 2, y: 2 }, { id: 'postoffice', l: 'postoffice', n: 'Post Office', x: 0, y: 0 }],
    edges: [['home', 'postoffice'], ['home', 'market'], ['home', 'cafe'], ['postoffice', 'market'], ['market', 'park'], ['park', 'cafe'], ['cafe', 'market']],
    correct: ['home', 'market', 'park', 'cafe', 'home'], forbidden: ['postoffice'] },
  { instructions: ['Start at the Café', 'Go to the School first', 'Then visit the Park', 'Then the Market', 'Return to the Café', 'Do NOT pass through the Pharmacy'],
    nodes: [{ id: 'cafe', l: 'coffee', n: 'Café', x: 0, y: 2 }, { id: 'school', l: 'school', n: 'School', x: 2, y: 0 }, { id: 'park', l: 'tree', n: 'Park', x: 4, y: 0 }, { id: 'market', l: 'cart', n: 'Market', x: 2, y: 2 }, { id: 'pharmacy', l: 'pharmacy', n: 'Pharmacy', x: 0, y: 0 }],
    edges: [['cafe', 'pharmacy'], ['cafe', 'school'], ['cafe', 'market'], ['pharmacy', 'school'], ['school', 'park'], ['park', 'market'], ['market', 'school']],
    correct: ['cafe', 'school', 'park', 'market', 'cafe'], forbidden: ['pharmacy'] },
];

/** Route difficulty: level 1 = up to 4 stops, level 2 = 5 stops. */
export function routeTaskLevel(t: RouteTask): number {
  return t.correct.length >= 5 ? 2 : 1;
}

/* ───────────────────────────────────────────────────────────────
   COGNITIVE AGE — illustrative reference curve, ported 1:1 from web's
   `AGE_NORMS`/`computeCognitiveAge`. Not a clinical diagnostic instrument.
─────────────────────────────────────────────────────────────── */
const AGE_NORMS = [
  { age: 57, c: 0.8 }, { age: 62, c: 0.739 }, { age: 67, c: 0.678 },
  { age: 72, c: 0.603 }, { age: 77, c: 0.522 }, { age: 82, c: 0.428 },
];

export function computeCognitiveAge(composite: number): number {
  const norms = AGE_NORMS;
  if (composite >= norms[0].c) {
    const extra = ((composite - norms[0].c) / norms[0].c) * 10;
    return Math.max(50, Math.round(norms[0].age - Math.min(extra, 15)));
  }
  const last = norms[norms.length - 1];
  if (composite <= last.c) {
    const extra = ((last.c - composite) / last.c) * 10;
    return Math.min(95, Math.round(last.age + Math.min(extra, 15)));
  }
  for (let i = 0; i < norms.length - 1; i++) {
    const a = norms[i];
    const b = norms[i + 1];
    if (composite <= a.c && composite >= b.c) {
      const frac = (a.c - composite) / (a.c - b.c);
      return Math.round(a.age + frac * (b.age - a.age));
    }
  }
  return 70;
}
