// Ready-to-buy packs for a dish: the dish itself in pack form (ragi dosa -> ragi dosa MIX, not ragi flour).
// Flow: research a kind with the existing product research -> candidates wait in the Packs tab -> the owner types the
// label (per 100 g) and approves -> parents see approved packs on matching recipe pages.
// The Poshan Score of a pack is exact-only: it needs a label the owner entered; otherwise "pending".

import { researchProducts } from '../product-intelligence.js';
import { scoreAllBands, REFERENCE_BAND, SCORE_VERSION } from './score2.js';

// order matters: the first kind whose `dish` pattern matches the recipe name wins (specific before general).
export const READY_KINDS = [
  { kind: 'ragi_dosa_mix', label: 'Ragi dosa mix', query: 'ragi dosa mix instant', dish: /ragi.*(dosa|dosai|adai)|(dosa|dosai).*ragi/i, product: /ragi.*(dosa|dosai)|(dosa|dosai).*ragi/i },
  { kind: 'dosa_batter', label: 'Idli / dosa batter', query: 'idli dosa batter ready to use', dish: /idli.*dosa.*batter|dosa.*batter/i, product: /batter/i },
  { kind: 'dosa_mix', label: 'Instant dosa mix', query: 'instant dosa mix', dish: /dosa|dosai|uttapam|uthappam/i, product: /dosa|dosai|uttapam/i },
  { kind: 'idli_mix', label: 'Instant idli mix', query: 'instant idli mix', dish: /idli|idly/i, product: /idli|idly/i },
  { kind: 'upma_mix', label: 'Instant upma mix', query: 'instant upma mix', dish: /upma|uppittu/i, product: /upma/i },
  { kind: 'poha_mix', label: 'Ready poha mix', query: 'ready to cook poha mix', dish: /poha|pohe/i, product: /poha/i },
  { kind: 'khichdi_mix', label: 'Khichdi / pongal mix', query: 'khichdi pongal ready to cook mix', dish: /khichdi|khichuri|pongal/i, product: /khichdi|pongal/i },
  { kind: 'sambar_mix', label: 'Instant sambar mix', query: 'instant sambar mix', dish: /sambar|sambhar/i, product: /sambar|sambhar/i },
  { kind: 'rasam_mix', label: 'Instant rasam mix', query: 'instant rasam mix', dish: /rasam/i, product: /rasam/i },
  { kind: 'dhokla_mix', label: 'Instant dhokla mix', query: 'instant dhokla mix', dish: /dhokla|khaman/i, product: /dhokla|khaman/i },
  { kind: 'chilla_mix', label: 'Chilla mix', query: 'besan oats chilla mix', dish: /chilla|cheela|pudla/i, product: /chilla|cheela|pudla/i },
  { kind: 'pancake_mix', label: 'Pancake mix', query: 'whole wheat millet pancake mix', dish: /pancake/i, product: /pancake/i },
  { kind: 'cake_mix', label: 'Healthy cake mix', query: 'millet whole wheat cake mix no maida', dish: /cupcake|brownie|muffin|\bcake\b/i, product: /cake|brownie|muffin/i },
  { kind: 'millet_pasta', label: 'Millet / whole wheat pasta', query: 'millet whole wheat pasta', dish: /pasta|macaroni/i, product: /pasta|macaroni/i },
  { kind: 'noodles', label: 'Millet noodles', query: 'millet atta noodles', dish: /noodles|hakka/i, product: /noodle/i },
  { kind: 'paratha', label: 'Ready paratha', query: 'whole wheat paratha ready to cook frozen', dish: /paratha|parantha/i, product: /paratha|parantha/i },
  { kind: 'chapati', label: 'Ready chapati / roti', query: 'whole wheat chapati roti ready to cook', dish: /chapati|chapathi|roti|phulka/i, product: /chapati|chapathi|roti|phulka/i },
  { kind: 'khakhra', label: 'Khakhra / thepla', query: 'khakhra thepla whole wheat', dish: /khakhra|thepla/i, product: /khakhra|thepla/i },
  { kind: 'cutlet', label: 'Veg cutlet / tikki', query: 'frozen veg cutlet tikki', dish: /cutlet|tikki|patty|kebab/i, product: /cutlet|tikki|patty|kebab/i },
  { kind: 'pulao_mix', label: 'Ready pulao / biryani', query: 'veg pulao biryani ready to cook mix', dish: /pulao|pulav|biryani|briyani/i, product: /pulao|pulav|biryani|briyani/i },
  { kind: 'kheer_mix', label: 'Instant kheer / payasam mix', query: 'instant kheer payasam mix', dish: /kheer|payasam|payasa/i, product: /kheer|payasam|payasa/i },
  { kind: 'halwa_mix', label: 'Instant halwa mix', query: 'instant halwa mix', dish: /halwa|sheera|kesari/i, product: /halwa|sheera|kesari/i },
  { kind: 'popcorn_makhana', label: 'Roasted makhana / popcorn', query: 'roasted makhana popcorn snack', dish: /popcorn|makhana/i, product: /popcorn|makhana/i },
];

// ---- the Products page: packaged kids' foods that are not a dish of their own ----
// Same research, label reading and exact scoring as the ready packs; `category` groups them on the page; `infantOk` marks plain
// foods that may be offered from 6 months (the age guide still checks sugar and salt on the label).
const READY_CATEGORY = {
  ragi_dosa_mix: 'Ready mixes', dosa_batter: 'Ready mixes', dosa_mix: 'Ready mixes', idli_mix: 'Ready mixes', upma_mix: 'Ready mixes', poha_mix: 'Ready mixes',
  khichdi_mix: 'Ready mixes', sambar_mix: 'Ready mixes', rasam_mix: 'Ready mixes', dhokla_mix: 'Ready mixes', chilla_mix: 'Ready mixes', pancake_mix: 'Ready mixes',
  cake_mix: 'Ready mixes', halwa_mix: 'Ready mixes', kheer_mix: 'Ready mixes', pulao_mix: 'Ready mixes',
  millet_pasta: 'Noodles and pasta', noodles: 'Noodles and pasta', paratha: 'Ready to cook', chapati: 'Ready to cook', khakhra: 'Ready to cook', cutlet: 'Ready to cook',
  popcorn_makhana: 'Snacks',
};
export const CATALOGUE_KINDS = [
  { kind: 'rolled_oats', label: 'Rolled oats', category: 'Breakfast and cereals', query: 'rolled oats no added sugar', product: /\boats?\b/i, infantOk: true },
  { kind: 'muesli', label: 'Muesli and granola', category: 'Breakfast and cereals', query: 'muesli granola kids no added sugar', product: /muesli|granola/i },
  { kind: 'breakfast_cereal', label: 'Breakfast cereal', category: 'Breakfast and cereals', query: 'kids breakfast cereal flakes', product: /cereal|flakes|chocos|loops|pops|puffs|wheat biscuits/i },
  { kind: 'millet_porridge', label: 'Millet porridge mix', category: 'Breakfast and cereals', query: 'millet ragi porridge mix kids', product: /porridge|millet|ragi/i, infantOk: true },
  { kind: 'ragi_flour', label: 'Ragi flour', category: 'Atta, flours and grains', query: 'ragi flour finger millet', product: /ragi|finger millet|nachni/i, infantOk: true },
  { kind: 'whole_wheat_atta', label: 'Whole wheat atta', category: 'Atta, flours and grains', query: 'whole wheat atta chakki', product: /atta/i },
  { kind: 'multigrain_atta', label: 'Multigrain atta', category: 'Atta, flours and grains', query: 'multigrain atta', product: /multi ?grain/i },
  { kind: 'millet_flours', label: 'Millet flours', category: 'Atta, flours and grains', query: 'jowar bajra millet flour', product: /jowar|bajra|sorghum|millet/i, infantOk: true },
  { kind: 'dalia', label: 'Dalia / broken wheat', category: 'Atta, flours and grains', query: 'dalia broken wheat', product: /dalia|daliya|broken wheat/i, infantOk: true },
  { kind: 'brown_rice', label: 'Brown, red and black rice', category: 'Atta, flours and grains', query: 'brown rice red rice black rice', product: /brown rice|red rice|black rice/i },
  { kind: 'baby_cereal', label: 'Baby cereal', category: 'Baby foods', query: 'baby cereal 6 months no added sugar', product: /cereal|porridge|ragi|rice|oats|nutri|stage/i, infantOk: true },
  { kind: 'instant_noodles', label: 'Instant noodles', category: 'Noodles and pasta', query: 'instant noodles kids atta', product: /noodle/i },
  { kind: 'peanut_butter', label: 'Peanut butter', category: 'Spreads and sauces', query: 'peanut butter unsweetened', product: /peanut butter/i },
  { kind: 'nut_butter', label: 'Nut and seed butters', category: 'Spreads and sauces', query: 'almond nut seed butter', product: /almond butter|nut butter|seed butter|cashew butter/i },
  { kind: 'choco_spread', label: 'Chocolate spread', category: 'Spreads and sauces', query: 'chocolate spread hazelnut kids', product: /spread|choco/i },
  { kind: 'jam', label: 'Jam and fruit spreads', category: 'Spreads and sauces', query: 'jam fruit spread no added sugar', product: /\bjam\b|fruit spread|marmalade/i },
  { kind: 'mayonnaise', label: 'Mayonnaise', category: 'Spreads and sauces', query: 'veg mayonnaise kids', product: /mayo/i },
  { kind: 'ketchup', label: 'Ketchup and sauces', category: 'Spreads and sauces', query: 'tomato ketchup sauce kids', product: /ketchup|sauce|mayonnaise/i },
  { kind: 'kids_biscuits', label: 'Kids biscuits', category: 'Biscuits and bakery', query: 'biscuits for kids no maida', product: /biscuit|cookie|cracker/i },
  { kind: 'millet_cookies', label: 'Millet cookies', category: 'Biscuits and bakery', query: 'millet ragi cookies healthy', product: /cookie|biscuit|rusk/i },
  { kind: 'rusk_toast', label: 'Rusk and toast', category: 'Biscuits and bakery', query: 'rusk toast whole wheat', product: /rusk|toast/i },
  { kind: 'whole_wheat_bread', label: 'Whole wheat bread', category: 'Biscuits and bakery', query: 'whole wheat bread multigrain', product: /bread|\bbun\b|\bpav\b/i },
  { kind: 'chips', label: 'Chips and crisps', category: 'Snacks', query: 'baked chips healthy snack kids', product: /chips|crisps|nachos|puffs|chakli|murukku/i },
  { kind: 'namkeen', label: 'Namkeen and mixture', category: 'Snacks', query: 'namkeen mixture bhujia', product: /namkeen|mixture|bhujia|\bsev\b|chivda/i },
  { kind: 'roasted_snacks', label: 'Roasted snacks', category: 'Snacks', query: 'roasted chana peanuts seeds snack', product: /roasted|chana|peanuts|seeds|makhana/i },
  { kind: 'snack_bars', label: 'Energy and protein bars', category: 'Snacks', query: 'energy bar protein bar kids', product: /\bbars?\b|ladoo|bites/i },
  { kind: 'dried_fruit', label: 'Dried fruit and fruit snacks', category: 'Snacks', query: 'dried fruit dates raisins fruit snack', product: /dates|raisin|anjeer|apricot|dried|fruit (bar|roll|snack|leather)/i },
  { kind: 'health_drink', label: 'Health drink powder', category: 'Drinks', query: 'health drink powder for kids malt', product: /horlicks|bournvita|boost|complan|pediasure|health drink|malt|protein powder/i },
  { kind: 'fruit_juice', label: 'Fruit juice', category: 'Drinks', query: 'fruit juice kids no added sugar', product: /juice|nectar|\bdrink\b/i },
  { kind: 'flavoured_milk', label: 'Flavoured milk and shakes', category: 'Dairy', query: 'flavoured milk lassi shake kids', product: /milk|lassi|shake|buttermilk/i },
  { kind: 'yoghurt', label: 'Yoghurt and curd', category: 'Dairy', query: 'yoghurt curd kids', product: /yogh?urt|curd|dahi/i },
  { kind: 'cheese', label: 'Cheese', category: 'Dairy', query: 'cheese slices spread kids', product: /cheese/i },
  { kind: 'paneer', label: 'Paneer', category: 'Dairy', query: 'paneer packaged fresh', product: /paneer/i },
  { kind: 'instant_soup', label: 'Instant soups', category: 'Soups', query: 'instant soup mix kids vegetable', product: /soup/i },
];
// Kinds a parent can choose when scanning a pack. They are for scoring packs sent in (the right serving size), not for the research rotation.
// `words` are what people call the food, so a search for "toffee" or "custard" finds it.
const K = (kind, label, category, words, extra = {}) => ({ kind, label, category, words, scanOnly: true, query: '', product: /$^/, ...extra });
export const MORE_KINDS = [
  K('custard_powder', 'Custard powder', 'Desserts and baking', 'custard vanilla custard pudding powder'),
  K('dessert_mix', 'Jelly, pudding and dessert mix', 'Desserts and baking', 'jelly crystals pudding blancmange dessert mix flan'),
  K('corn_flour', 'Corn flour and starch', 'Desserts and baking', 'cornflour cornstarch arrowroot starch thickener'),
  K('cake_pastry', 'Cakes, muffins and pastries', 'Desserts and baking', 'cake cupcake muffin brownie pastry swiss roll doughnut'),
  K('sweets_mithai', 'Indian sweets', 'Sweets and confectionery', 'mithai laddoo laddu barfi gulab jamun halwa jalebi rasgulla soan papdi peda sweets'),
  K('chocolate', 'Chocolate', 'Sweets and confectionery', 'chocolate cocoa dairy milk bar kitkat candy bar'),
  K('candy_toffee', 'Candy, toffee and chewing gum', 'Sweets and confectionery', 'candy toffee lollipop mint gum bubble gum jelly sweets eclairs'),
  K('ice_cream', 'Ice cream and frozen desserts', 'Sweets and confectionery', 'ice cream kulfi popsicle ice lolly frozen dessert'),
  K('semolina', 'Suji, rava and sooji', 'Atta, flours and grains', 'suji rava sooji semolina upma rava'),
  K('besan', 'Besan and pulse flours', 'Atta, flours and grains', 'besan gram flour chickpea flour sattu'),
  K('white_rice', 'Rice (white, basmati)', 'Atta, flours and grains', 'rice basmati sona masoori raw rice'),
  K('dal_pulses', 'Dals, pulses and legumes', 'Atta, flours and grains', 'dal toor moong masoor chana rajma lentils chickpeas beans legumes'),
  K('poha_flakes', 'Poha, puffed rice and flakes', 'Atta, flours and grains', 'poha flattened rice puffed rice murmura rice flakes'),
  K('vermicelli_pasta', 'Pasta, macaroni and vermicelli (dry)', 'Noodles and pasta', 'pasta macaroni spaghetti vermicelli semiya sevai penne fusilli'),
  K('nuts_seeds', 'Nuts and seeds', 'Snacks', 'almonds badam cashew kaju walnut pistachio peanuts sunflower pumpkin chia flax seeds nuts'),
  K('papad', 'Papad and fryums', 'Snacks', 'papad papadum fryums appalam'),
  K('sweeteners', 'Sugar, jaggery and honey', 'Spreads and sauces', 'sugar jaggery gur honey syrup sweetener'),
  K('pickle_chutney', 'Pickles and chutneys', 'Spreads and sauces', 'pickle achar chutney'),
  K('dips_dressings', 'Dips and salad dressings', 'Spreads and sauces', 'dip dressing hummus salsa'),
  K('tomato_puree', 'Tomato puree and pasta sauce', 'Spreads and sauces', 'tomato puree paste passata pasta sauce'),
  K('coconut_milk', 'Coconut milk and cream', 'Spreads and sauces', 'coconut milk cream powder'),
  K('soft_drink', 'Soft drinks and soda', 'Drinks', 'cola soda aerated carbonated soft drink sparkling pepsi coke coca-cola diet coke sprite fanta'),
  K('chyawanprash', 'Chyawanprash', 'Spreads and sauces', 'chyawanprash chyawanprakash chavanprash chawanprash herbal jam dabur zandu baidyanath ayurvedic immunity'),
  K('drink_mix', 'Drink mixes, squash and glucose', 'Drinks', 'squash syrup rasna tang glucon-d glucose ors electrolyte drink mix sharbat'),
  K('plain_milk', 'Packaged milk', 'Dairy', 'milk toned full cream tetra pack uht'),
  K('milk_powder', 'Milk powder and creamer', 'Dairy', 'milk powder dairy whitener creamer'),
  K('condensed_milk', 'Condensed milk', 'Dairy', 'condensed milk milkmaid sweetened'),
  K('plant_milk', 'Soy, almond and oat milk', 'Dairy', 'soy milk almond milk oat milk plant based milk'),
  K('butter', 'Butter and margarine', 'Dairy', 'butter margarine table butter'),
  K('tofu_soya', 'Tofu and soya chunks', 'Dairy', 'tofu soya chunks nuggets meal maker'),
  K('frozen_snacks', 'Frozen snacks', 'Frozen and ready meals', 'frozen nuggets french fries tikki samosa spring roll paratha frozen'),
  K('ready_meals', 'Ready-to-eat meals', 'Frozen and ready meals', 'ready to eat heat and eat meal biryani curry dal makhani rajma ready meal'),
  K('baby_puree', 'Baby food purees', 'Baby foods', 'baby puree fruit puree pouch infant food', { infantOk: true }),
];
export const ALL_KINDS = [...READY_KINDS.map((k) => ({ ...k, category: READY_CATEGORY[k.kind] || 'Ready mixes' })), ...CATALOGUE_KINDS, ...MORE_KINDS];
export const kindByKey = (k) => ALL_KINDS.find((x) => x.kind === k) || null;
export const kindForDish = (name) => READY_KINDS.find((k) => k.dish.test(String(name || '').split('|')[0])) || null;

// A realistic serving in grams (millilitres for drinks), by kind of product. The label is per 100 g and is scaled to this.
export const SERVING_G = {
  rolled_oats: 40, muesli: 40, breakfast_cereal: 40, millet_porridge: 40, ragi_flour: 30, whole_wheat_atta: 50, multigrain_atta: 50, millet_flours: 40, dalia: 40, brown_rice: 45,
  baby_cereal: 25, instant_noodles: 70, peanut_butter: 32, nut_butter: 32, choco_spread: 15, jam: 20, chyawanprash: 10, ketchup: 15, mayonnaise: 15, kids_biscuits: 30, millet_cookies: 30, rusk_toast: 20,
  whole_wheat_bread: 50, chips: 30, namkeen: 30, roasted_snacks: 30, snack_bars: 40, dried_fruit: 40, health_drink: 20, fruit_juice: 240, flavoured_milk: 240, yoghurt: 170, cheese: 30, paneer: 60, instant_soup: 15,
  custard_powder: 10, dessert_mix: 20, corn_flour: 10, cake_pastry: 55, sweets_mithai: 40, chocolate: 30, candy_toffee: 15, ice_cream: 85, semolina: 40, besan: 30, white_rice: 45,
  dal_pulses: 40, poha_flakes: 40, vermicelli_pasta: 55, nuts_seeds: 30, papad: 15, sweeteners: 10, pickle_chutney: 15, dips_dressings: 30, tomato_puree: 60, coconut_milk: 60,
  soft_drink: 250, drink_mix: 20, plain_milk: 240, milk_powder: 25, condensed_milk: 20, plant_milk: 240, butter: 14, tofu_soya: 40, frozen_snacks: 80, ready_meals: 140, baby_puree: 80,
  ragi_dosa_mix: 50, dosa_batter: 100, dosa_mix: 50, idli_mix: 50, upma_mix: 60, poha_mix: 60, khichdi_mix: 60, sambar_mix: 20, rasam_mix: 20, dhokla_mix: 50, chilla_mix: 50, pancake_mix: 40, cake_mix: 40,
  millet_pasta: 55, noodles: 70, paratha: 70, chapati: 60, khakhra: 30, cutlet: 60, pulao_mix: 60, kheer_mix: 30, halwa_mix: 30, popcorn_makhana: 30,
};
// Where each default comes from. 'racc' = the US FDA "reference amount customarily consumed" (21 CFR 101.12), a published figure for how much of
// that food is eaten at one time. Every other kind is our own estimate of a typical serving. A serving printed on the pack always wins over both.
// Snacks, sweets and sweet drinks: a smaller part of the child's day than a meal, so one serving may take less of the day's sugar, sodium and
// saturated fat before it fails (15% instead of 30%). Everything else is treated as part of a meal.
export const SNACK_KINDS = new Set(['kids_biscuits', 'millet_cookies', 'rusk_toast', 'chips', 'namkeen', 'roasted_snacks', 'snack_bars', 'dried_fruit', 'popcorn_makhana', 'chocolate', 'candy_toffee',
  'ice_cream', 'cake_pastry', 'sweets_mithai', 'papad', 'choco_spread', 'jam', 'sweeteners', 'condensed_milk', 'soft_drink', 'fruit_juice', 'flavoured_milk', 'drink_mix', 'health_drink',
  'custard_powder', 'dessert_mix', 'cake_mix', 'kheer_mix', 'halwa_mix']);
// Spices, masalas and seasoning blends are ingredients, not meals, snacks or ready-to-eat food: they are never scored or listed.
// ("Masala" as a flavour of noodles, oats or chips is fine: the pattern asks for a spice blend, not the flavour word.)
const SPICE_BLEND = /\b(garam|chaat|chat|kitchen king|sabzi|sabji|biryani|pulao|pav bhaji|sambar|sambhar|rasam|tikka|tandoori|curry|chole|chana|rajma|meat|chicken|fish|egg|paneer|kasuri|tea|chai)\s+masala\b|\bmasala\s+(powder|mix|blend|paste)\b|\b(spices?|seasonings?)\b(?!.*\b(oats|noodles|chips|namkeen|popcorn)\b)|\b(rasam|sambar|sambhar|curry|chilli|chili|turmeric|haldi|jeera|cumin|coriander|dhania|pepper)\s+(powder|masala)\b/i;
export const isSpiceProduct = (name) => SPICE_BLEND.test(String(name || ''));
export const SERVING_BASIS = new Set(["kids_biscuits","millet_cookies","breakfast_cereal","chips","namkeen","roasted_snacks","popcorn_makhana","dried_fruit","nuts_seeds","fruit_juice","flavoured_milk","plain_milk","plant_milk","yoghurt","cheese","butter","jam","peanut_butter","nut_butter","dips_dressings","vermicelli_pasta","millet_pasta","white_rice","brown_rice","ice_cream","chocolate","candy_toffee","cake_pastry","whole_wheat_bread","tomato_puree","ready_meals","pancake_mix","snack_bars","rolled_oats","millet_porridge","ketchup","mayonnaise","instant_soup"]);
export const servingFor = (kind) => SERVING_G[kind] || 50;
// The smallest printed serving that is believed: three quarters of a realistic serving of that kind of food.
export const MIN_SERVING_SHARE = 0.75;
// Treats by kind: whatever else they pass, they are held at 40 (Rarely). A treat is fine now and then, not as a regular food.
export const TREAT_KINDS = new Set(['chocolate', 'candy_toffee', 'ice_cream', 'cake_pastry', 'sweets_mithai', 'soft_drink', 'choco_spread', 'condensed_milk', 'dessert_mix']);
// So is any pack that is more than a fifth sugar: added sugar of 22.5 g or more per 100 g (11.25 g per 100 ml for a drink), the UK "high sugar" line,
// whatever kind of food it is sold as. A chocolate breakfast cereal is a sweet, however it is shelved.
export const HIGH_SUGAR_100G = 22.5, HIGH_SUGAR_100ML = 11.25;
const DRINK_KINDS = new Set(['fruit_juice', 'flavoured_milk', 'soft_drink', 'plain_milk', 'plant_milk']);
export const isTreat = (kind, addedSugarPer100) => TREAT_KINDS.has(kind) || (num(addedSugarPer100) != null && num(addedSugarPer100) >= (DRINK_KINDS.has(kind) ? HIGH_SUGAR_100ML : HIGH_SUGAR_100G));

const num = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };

// Label values per 100 g -> the version 2 Poshan Score (ten metrics, each 1 to 10, out of 100) for every age band.
// Preservatives, additives, hydrogenated fats and the first ingredient come from the ingredient list. Exact-only: all five label values are needed.
export function scorePack(nutrition, ingredients, name = '', kind = '') {
  const n = nutrition || {};
  const need = { protein_g: n.protein_g, fibre_g: n.fibre_g, added_sugars_g: n.added_sugars_g, saturated_fat_g: n.saturated_fat_g, sodium_mg: n.sodium_mg };
  const missing = Object.entries(need).filter(([, v]) => num(v) == null).map(([k]) => k);
  if (missing.length) return { status: 'pending', score: null, missing };
  const list = Array.isArray(ingredients) ? ingredients : String(ingredients || '').split(',').map((x) => x.trim()).filter(Boolean);
  // The label is per 100 g; the score is for one realistic serving of this kind of food.
  // The serving size printed on the pack (a plausible 5 to 400 g) wins; otherwise a typical serving of this kind of food, said to be an estimate.
  // A printed serving that is wildly off for this kind of food (a quarter of a typical serving, or four times it) is usually the prepared quantity
  // or the whole pack misread, so it is not used until the owner has looked at it.
  // A printed serving smaller than three quarters of a realistic one (a 12 g "serving" of breakfast cereal) understates what a child eats, so the
  // realistic minimum is used instead and the page says so.
  const dflt = servingFor(kind), p0 = num(n.serving_g), floor = Math.round(dflt * MIN_SERVING_SHARE);
  const plausible = p0 != null && p0 >= 5 && p0 <= 400 && p0 >= dflt * 0.25 && p0 <= dflt * 4 ? p0 : null;
  const printed = plausible != null && plausible >= floor ? plausible : null;
  const raised = plausible != null && plausible < floor;
  const serving_g = printed || (raised ? floor : dflt), k = serving_g / 100;
  const per = (v) => (num(v) == null ? null : Math.round(num(v) * k * 100) / 100);
  const inputs = { basis: 'meal', snack: SNACK_KINDS.has(kind), treat: isTreat(kind, need.added_sugars_g), serving_g, protein: per(need.protein_g), fibre: per(need.fibre_g), addedSugar: per(need.added_sugars_g), satFat: per(need.saturated_fat_g), sodium: per(need.sodium_mg), ingredients: list, name, flags: n.flags || null };
  const out = scoreAllBands(inputs);
  const ref = out.bands[REFERENCE_BAND];
  return { status: 'exact', score: out.reference, band: ref.tier, detail: { version: SCORE_VERSION, basis: printed ? `per serving of ${serving_g} g (the serving printed on the pack), from the pack label (per 100 g)` : raised ? `per serving of ${serving_g} g (the pack prints ${plausible} g, smaller than a child usually eats, so a realistic minimum is used), from the pack label (per 100 g)` : `per serving of ${serving_g} g (the pack prints no serving, so this is a typical serving of this kind of food: ${SERVING_BASIS.has(kind) ? 'the US FDA reference amount' : 'our estimate'}), from the pack label (per 100 g)`, serving_g, serving_source: printed ? 'pack' : raised ? 'raised' : SERVING_BASIS.has(kind) ? 'reference' : 'estimated', reference_band: REFERENCE_BAND, inputs, bands: out.bands } };
}

const retailerOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, '').split('.')[0]; } catch { return null; } };

// The foods parents search for by name. They are researched before the rest of the catalogue, one every run, so the best-known
// kids' foods are scored first. (Each result still waits in the Packs tab until the owner approves it.)
export const PRIORITY_BRANDS = [
  { key: 'maggi', kind: 'instant_noodles', label: 'Maggi noodles', query: 'Maggi 2-minute masala noodles nutrition information per 100g', match: /maggi/i },
  { key: 'bournvita', kind: 'health_drink', label: 'Bournvita', query: 'Cadbury Bournvita health drink nutrition information per 100g', match: /bournvita/i },
  { key: 'horlicks', kind: 'health_drink', label: 'Horlicks', query: 'Horlicks health drink nutrition information per 100g', match: /horlicks/i },
  { key: 'cerelac', kind: 'baby_cereal', label: 'Cerelac', query: 'Nestle Cerelac baby cereal nutrition information per 100g', match: /cerelac/i },
  { key: 'kurkure', kind: 'chips', label: 'Kurkure', query: 'Kurkure Masala Munch nutrition information per 100g', match: /kurkure/i },
  { key: 'complan', kind: 'health_drink', label: 'Complan', query: 'Complan health drink nutrition information per 100g', match: /complan/i },
  { key: 'boost', kind: 'health_drink', label: 'Boost', query: 'Boost malt health drink nutrition information per 100g', match: /\bboost\b/i },
  { key: 'parle-g', kind: 'kids_biscuits', label: 'Parle-G', query: 'Parle-G biscuits nutrition information per 100g', match: /parle[- ]?g/i },
  { key: 'good-day', kind: 'kids_biscuits', label: 'Britannia Good Day', query: 'Britannia Good Day biscuits nutrition information per 100g', match: /good day/i },
  { key: 'lays', kind: 'chips', label: "Lay's", query: "Lay's India Magic Masala chips nutrition information per 100g", match: /\blay'?s\b/i },
];

// opts: a brand search ({ key, query, match }) instead of the kind's own search
export async function researchKind(env, kindKey, opts = {}) {
  const k = kindByKey(kindKey);
  if (!k) throw new Error('unknown kind');
  const r = await researchProducts(env, { query: opts.query || k.query });
  const matchName = opts.match || k.product;
  let added = 0, kept = 0;
  for (const p of r.products || []) {
    if (!matchName.test(p.name || '')) continue;      // the pack must be the dish itself, not an ingredient or a lookalike
    const url = p.product_url || p.source_urls?.[0];
    if (!url) continue;
    const nutri = p.nutrition || {};
    const label = { protein_g: nutri.protein_g, fibre_g: nutri.fibre_g, sugars_g: nutri.sugars_g, added_sugars_g: nutri.added_sugars_g, saturated_fat_g: nutri.saturated_fat_g, sodium_mg: nutri.sodium_mg };
    const has = Object.values(label).some((v) => num(v) != null);
    const sc = has ? scorePack(label, p.ingredients, p.name, k.kind) : { status: 'pending', score: null };
    const res = await env.DB.prepare(
      `INSERT OR IGNORE INTO kp_ready_products (kind, name, brand, sku, pack_size, product_url, image_url, retailer, ingredients_json, nutrition_json, kidposhan_score, score_status, score_breakdown_json)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(k.kind, p.name, p.brand || null, p.sku || null, p.pack_size || null, url, p.image_url || null, retailerOf(url),
      JSON.stringify(p.ingredients || []), has ? JSON.stringify(label) : null, sc.score, sc.status, sc.detail ? JSON.stringify(sc.detail) : null).run();
    if (res.meta?.changes) added++; else kept++;
  }
  await env.DB.prepare(
    `INSERT INTO kp_ready_research (kind, last_run_at, found) VALUES (?, datetime('now'), ?)
     ON CONFLICT(kind) DO UPDATE SET last_run_at = datetime('now'), found = excluded.found, runs = runs + 1`
  ).bind(opts.key ? 'brand:' + opts.key : k.kind, added).run();
  return { kind: k.kind, query: opts.query || k.query, candidates_seen: (r.products || []).length, added, already_known: kept };
}

// Cron: research the kind that has gone longest without a run (never-run kinds first).
// Kinds that match a PUBLISHED recipe come first (a parent can see those pages now); the rest rotate after them.
export async function neededKinds(env) {
  const { results } = await env.DB.prepare("SELECT name FROM kp_recipes WHERE review_status = 'approved'").all();
  return new Set(results.map((r) => kindForDish(r.name)?.kind).filter(Boolean));
}

export async function researchNextKind(env, { onlyNeeded = false } = {}) {
  const { results } = await env.DB.prepare('SELECT kind, last_run_at FROM kp_ready_research').all();
  const last = new Map(results.map((r) => [r.kind, r.last_run_at]));
  // the best-known brands first, once each
  const brand = PRIORITY_BRANDS.find((b) => !last.has('brand:' + b.key));
  if (brand && !onlyNeeded) return { brand: brand.key, ...(await researchKind(env, brand.kind, { key: brand.key, query: brand.query, match: brand.match })) };
  const needed = await neededKinds(env);
  const pool = onlyNeeded ? READY_KINDS.filter((k) => needed.has(k.kind) && !last.has(k.kind)) : ALL_KINDS.filter((k) => !k.scanOnly);   // dish packs for published recipes first, then the whole Products catalogue in turn
  if (!pool.length) return { skipped: 'every pack type for your published recipes has already been searched' };
  const next = [...pool].sort((a, b) =>
    (needed.has(b.kind) - needed.has(a.kind)) || String(last.get(a.kind) || '').localeCompare(String(last.get(b.kind) || '')))[0];
  return researchKind(env, next.kind);
}

// Same brand + same product with only the multipack / size wording different ("250g x 2", "Pack of 3", "(2 x 400 g)") is one product.
export function packFamilyKey(p) {
  const t = `${p.brand || ''} ${p.name || ''}`.toLowerCase()
    .replace(/\(?\b(pack|combo|set)\s*of\s*\d+\)?/g, ' ')
    .replace(/\b\d+(\.\d+)?\s*(g|gm|gms|grams?|kg|ml|l|ltr|litres?)\b/g, ' ')
    .replace(/\b\d+\s*x\s*\d+\b|\bx\s*\d+\b|\b\d+\s*x\b/g, ' ')
    .replace(/\b(pack|packs|pouch|pouches|box|pcs|pieces?|combo)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  return `${p.kind || ''}|${t}`;
}
// Keep one pack per family: the scored one first, then the earliest approved.
export function dedupePacks(rows) {
  const best = new Map();
  for (const p of rows) {
    const k = packFamilyKey(p), cur = best.get(k);
    const pv = p.score_status === 'exact' ? p.kidposhan_score ?? -1 : -1, cv = cur && cur.score_status === 'exact' ? cur.kidposhan_score ?? -1 : -1;
    if (!cur || pv > cv || (pv === cv && p.id < cur.id)) best.set(k, p);
  }
  return [...best.values()];
}

// ---- parents ----
export async function packsForRecipe(env, recipeId) {
  const r = await env.DB.prepare('SELECT name FROM kp_recipes WHERE id = ?').bind(recipeId).first();
  const k = r && kindForDish(r.name);
  if (!k) return { kind: null, packs: [] };
  const { results: all } = await env.DB.prepare(
    `SELECT id, kind, name, brand, pack_size, image_url, retailer, product_url, kidposhan_score, score_status
       FROM kp_ready_products WHERE kind = ? AND status = 'approved'
      ORDER BY kidposhan_score IS NULL, kidposhan_score DESC, id`
  ).bind(k.kind).all();
  const results = dedupePacks(all).slice(0, 2);          // a recipe page shows the two best packs, not a wall of them
  const band = (v) => (v >= 80 ? 'Good' : v >= 50 ? 'OK' : 'Rarely');
  return {
    kind: k.kind, label: k.label,
    packs: results.map((p) => ({ id: p.id, name: p.name, brand: p.brand, pack_size: p.pack_size, image_url: p.image_url, retailer: p.retailer, url: p.product_url,
      score: p.score_status === 'exact' && p.kidposhan_score != null ? { value: p.kidposhan_score, band: band(p.kidposhan_score) } : null })),
  };
}

// Menu page: approved packs for every dish being shown, one list. A pack that fits several dishes appears once with all of them.
export async function packsForRecipes(env, ids, { limit = 16 } = {}) {
  ids = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 24);
  if (!ids.length) return { items: [] };
  const { results: recipes } = await env.DB.prepare(`SELECT id, name FROM kp_recipes WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
  const dishesByKind = new Map();
  for (const r of recipes) {
    const k = kindForDish(r.name); if (!k) continue;
    if (!dishesByKind.has(k.kind)) dishesByKind.set(k.kind, { label: k.label, dishes: [] });
    dishesByKind.get(k.kind).dishes.push({ id: r.id, name: String(r.name).split('|')[0].replace(/\brecipe\b/ig, '').replace(/\s+/g, ' ').trim() });
  }
  if (!dishesByKind.size) return { items: [] };
  const kinds = [...dishesByKind.keys()];
  const { results: packs } = await env.DB.prepare(
    `SELECT id, kind, name, brand, pack_size, image_url, retailer, product_url, kidposhan_score, score_status FROM kp_ready_products
      WHERE status = 'approved' AND kind IN (${kinds.map(() => '?').join(',')})`
  ).bind(...kinds).all();
  const band = (v) => (v >= 80 ? 'Good' : v >= 50 ? 'OK' : 'Rarely');
  const items = dedupePacks(packs).map((p) => ({ id: p.id, kind: p.kind, label: dishesByKind.get(p.kind).label, name: p.name, brand: p.brand, pack_size: p.pack_size, image_url: p.image_url,
    retailer: p.retailer, url: p.product_url, for: dishesByKind.get(p.kind).dishes,
    score: p.score_status === 'exact' && p.kidposhan_score != null ? { value: p.kidposhan_score, band: band(p.kidposhan_score) } : null }));
  // best scored first; within a dish type keep the packs together so the carousel reads kind by kind
  items.sort((a, b) => (b.score?.value ?? -1) - (a.score?.value ?? -1) || a.id - b.id);
  // at most two packs per kind of dish, so five chapati packs do not fill the shelf
  const perKind = new Map(), capped = [];
  for (const it of items) { const n = perKind.get(it.kind) || 0; if (n < 2) { capped.push(it); perKind.set(it.kind, n + 1); } }
  return { items: capped.slice(0, limit), total: capped.length };
}

// ---- owner ----
export async function listPacks(env, { status = 'candidate', limit = 30, offset = 0 } = {}) {
  if (!['candidate', 'approved', 'rejected'].includes(status)) throw new Error('bad status');
  const { results } = await env.DB.prepare(
    `SELECT * FROM kp_ready_products WHERE status = ? ORDER BY ${status === 'candidate' ? '(review_flags IS NOT NULL) DESC, ' : ''}found_at DESC, id DESC LIMIT ? OFFSET ?`
  ).bind(status, Math.min(limit, 50), offset).all();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM kp_ready_products WHERE status = ?').bind(status).first();
  const { results: counts } = await env.DB.prepare('SELECT status, COUNT(*) AS n FROM kp_ready_products GROUP BY status').all();
  return {
    status, total: n, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])), kinds: ALL_KINDS.map((k) => ({ kind: k.kind, label: k.label, category: k.category })),
    items: results.map((p) => ({ ...p, kind_label: kindByKey(p.kind)?.label || p.kind,
      ingredients: JSON.parse(p.ingredients_json || '[]'), nutrition: JSON.parse(p.nutrition_json || 'null') || {}, score_detail: JSON.parse(p.score_breakdown_json || 'null'),
      ingredients_json: undefined, nutrition_json: undefined, score_breakdown_json: undefined })),
  };
}

export async function reviewPack(env, id, body) {
  const status = { approve: 'approved', reject: 'rejected', candidate: 'candidate' }[body.action];
  if (!status) throw new Error('action must be approve, reject or candidate');
  const row = await env.DB.prepare('SELECT name, kind, ingredients_json, nutrition_json FROM kp_ready_products WHERE id = ?').bind(id).first();
  if (!row) throw new Error('pack not found');
  const sets = ["status = ?", "reviewed_at = datetime('now')", "review_flags = NULL"], args = [status];
  if (body.kind != null) { if (!kindByKey(body.kind)) throw new Error('unknown kind'); sets.push('kind = ?'); args.push(body.kind); }
  if (body.nutrition && typeof body.nutrition === 'object') {
    const f = ['protein_g', 'fibre_g', 'sugars_g', 'added_sugars_g', 'saturated_fat_g', 'sodium_mg'];
    const label = {};
    for (const key of f) { const v = body.nutrition[key]; if (v === '' || v == null) { label[key] = ''; continue; } const x = num(v); if (x == null || x < 0 || x > 100000) throw new Error(`${key} must be a number`); label[key] = x; }
    try { const old = JSON.parse(row.nutrition_json || 'null') || {}; if (old.flags) label.flags = old.flags; if (old.serving_g) label.serving_g = old.serving_g; } catch { /* ignore */ }   // a checked reading of the ingredient list survives an edit of the numbers
    const sc = scorePack(label, JSON.parse(row.ingredients_json || '[]'), row.name, body.kind || row.kind);
    sets.push('nutrition_json = ?', 'kidposhan_score = ?', 'score_status = ?', 'score_breakdown_json = ?', "label_source = 'owner'");
    args.push(JSON.stringify(label), sc.score, sc.status, sc.detail ? JSON.stringify(sc.detail) : null);
  }
  await env.DB.prepare(`UPDATE kp_ready_products SET ${sets.join(', ')} WHERE id = ?`).bind(...args, id).run();
  const out = await env.DB.prepare('SELECT id, status, kidposhan_score, score_status FROM kp_ready_products WHERE id = ?').bind(id).first();
  return out;
}

// Re-scores every pack that has label values with the current engine (after the scoring method changed). Needs no AI.
export async function rescoreAllPacks(env) {
  const { results } = await env.DB.prepare("SELECT id, kind, name, ingredients_json, nutrition_json FROM kp_ready_products WHERE nutrition_json IS NOT NULL").all();
  let exact = 0, pending = 0;
  for (const p of results) {
    const label = JSON.parse(p.nutrition_json || 'null') || {};
    const sc = scorePack(label, JSON.parse(p.ingredients_json || '[]'), p.name, p.kind);
    await env.DB.prepare('UPDATE kp_ready_products SET kidposhan_score = ?, score_status = ?, score_breakdown_json = ? WHERE id = ?')
      .bind(sc.score, sc.status, sc.detail ? JSON.stringify(sc.detail) : null, p.id).run();
    if (sc.status === 'exact') exact++; else pending++;
  }
  return { rescored: results.length, exact, pending };
}
