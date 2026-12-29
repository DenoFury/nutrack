// Simple foods without a barcode: fruit, vegetables, eggs, rice and so on. You can add your own, one line per food:
//   name | kcal | protein | carbs | fat (all per 100 g or 100 ml) | normal size | other names to find it by
// Normal size: "118 medium" is one piece of 118 g, "12 piece x8" starts at 8 pieces, "250 ml glass" is a drink, "150 g" has no pieces.
// Average values from USDA FoodData Central (public domain). Carbs are without fibre, as on European labels.
const FOODS = {
  'Fruit':`
Banana|89|1.1|20.2|0.3|118 medium
Apple|52|0.3|11.4|0.2|182 medium
Orange|47|0.9|9.4|0.1|131 medium
Mandarin|53|0.8|11.5|0.3|76 piece x2|clementine tangerine satsuma
Grapes|69|0.7|17.2|0.2|4.9 piece x15
Strawberries|32|0.7|5.7|0.3|12 piece x8
Blueberries|57|0.7|12.1|0.3|100 g
Raspberries|52|1.2|5.4|0.7|100 g
Blackberries|43|1.4|4.3|0.5|100 g
Kiwi|61|1.1|11.7|0.5|69 piece|kiwifruit
Pear|57|0.4|12.1|0.1|178 medium
Peach|39|0.9|8|0.3|150 medium
Nectarine|44|1.1|8.9|0.3|142 medium
Mango|60|0.8|13.4|0.4|168 half
Pineapple|50|0.5|11.7|0.1|84 slice|ananas
Watermelon|30|0.6|7.2|0.2|286 slice
Melon|34|0.8|7.3|0.2|102 slice|cantaloupe galia
Honeydew melon|36|0.5|8.3|0.1|125 slice
Avocado|160|2|1.8|14.7|68 half
Plum|46|0.7|10|0.3|66 piece
Apricot|48|1.4|9.1|0.4|35 piece x2
Cherries|63|1.1|13.9|0.2|8.2 piece x10
Grapefruit|32|0.6|7|0.1|128 half
Lemon|29|1.1|6.5|0.3|58 piece
Lime|30|0.7|7.7|0.2|67 piece
Fig|74|0.8|16.3|0.3|50 piece
Pomegranate|83|1.7|14.7|1.2|141 half
Persimmon|70|0.6|15|0.2|168 piece|kaki sharon
Papaya|43|0.5|9.1|0.3|157 small
Passion fruit|97|2.2|13|0.7|18 piece x2|maracuja
Lychee|66|0.8|15.2|0.4|9.6 piece x6|litchi
Dates, medjool|277|1.8|68.3|0.2|24 piece x2
Dates, dried|282|2.5|67|0.4|7.1 piece x3
Raisins|299|3.3|74.8|0.3|30 g|sultanas
Cranberries, dried|308|0.2|77.5|1.1|30 g
Coconut|354|3.3|6.2|33.5|30 g
`,
  'Vegetables':`
Tomato|18|0.9|2.7|0.2|123 medium
Cherry tomatoes|18|0.9|2.7|0.2|17 piece x6
Cucumber|15|0.7|3.1|0.1|150 half
Carrot|41|0.9|6.8|0.2|61 medium
Broccoli|34|2.8|4|0.4|150 g
Cauliflower|25|1.9|3|0.3|150 g
Spinach|23|2.9|1.4|0.4|100 g
Lettuce|17|1.2|1.2|0.3|50 g|salad romaine iceberg
Rocket|25|2.6|2.1|0.7|30 g|arugula rucola
Bell pepper, red|26|1|3.9|0.3|119 medium|paprika capsicum
Bell pepper, yellow|27|1|5.4|0.2|119 medium|paprika capsicum
Bell pepper, green|20|0.9|2.9|0.2|119 medium|paprika capsicum
Onion|40|1.1|7.6|0.1|110 medium
Spring onion|32|1.8|4.7|0.2|15 piece x2|scallion
Garlic|149|6.4|31|0.5|3 clove
Leek|61|1.5|12.4|0.3|89 piece
Courgette|17|1.2|2.1|0.3|196 medium|zucchini
Aubergine|25|1|2.9|0.2|274 half|eggplant
Mushrooms|22|3.1|2.3|0.3|18 piece x5|champignons
Green beans|35|1.9|4.7|0.3|150 g
Peas|78|5.2|9.8|0.3|100 g
Sweetcorn|96|3.4|18.6|1.5|103 cob|corn maize
Asparagus|20|2.2|1.8|0.1|16 spear x6
Brussels sprouts|43|3.4|5.1|0.3|19 piece x6
Cabbage|25|1.3|3.3|0.1|100 g
Red cabbage|31|1.4|5.3|0.2|100 g
Kale|35|2.9|0.3|1.5|100 g
Pak choi|13|1.5|1.2|0.2|100 g|bok choy
Celery|14|0.7|1.4|0.2|40 stalk
Beetroot|44|1.7|8|0.2|82 piece|beets
Radishes|16|0.7|1.8|0.1|4.5 piece x6
Fennel|31|1.2|4.2|0.2|100 g
Artichoke|47|3.3|5.1|0.2|100 g
Pumpkin|26|1|6|0.1|150 g
Butternut squash|45|1|9.7|0.1|150 g|pumpkin
Chilli pepper|40|1.9|7.3|0.4|45 piece|chili
Ginger|80|1.8|15.8|0.8|5 g
Gherkin|12|0.5|1.4|0.3|35 piece|pickle pickled cucumber
Olives, green|145|1|0.5|15.3|30 g
Olives, black|116|0.8|4.4|10.9|30 g
Tinned tomatoes|16|0.8|1.6|0.3|200 g|canned chopped
`,
  'Meat and fish':`
Chicken breast, cooked|165|31|0|3.6|150 g|fillet
Chicken breast, raw|120|22.5|0|2.6|150 g|fillet
Chicken thigh, cooked|179|24.8|0|8.2|116 piece
Chicken thigh, raw|121|19.7|0|4.1|150 g
Turkey breast, cooked|147|30.1|0|2.1|150 g|fillet
Beef mince 5% fat, cooked|193|29.2|0|7.6|150 g|ground beef minced meat
Beef mince 5% fat, raw|137|21.4|0|5|150 g|ground beef minced meat
Beef mince 20% fat, cooked|272|27|0|17.4|150 g|ground beef minced meat
Beef mince 20% fat, raw|254|17.2|0|20|150 g|ground beef minced meat
Steak, cooked|178|29.4|0|5.8|150 g|beef sirloin
Steak, raw|131|22.1|0|4.1|150 g|beef sirloin
Pork tenderloin, cooked|143|26.2|0|3.5|150 g
Pork tenderloin, raw|109|21|0|2.2|150 g
Bacon, cooked|468|33.9|1.7|35.1|11.5 slice x2
Salmon, cooked|206|22.1|0|12.4|150 g|fish
Salmon, raw|208|20.4|0|13.4|150 g|fish
Cod, cooked|105|22.8|0|0.9|150 g|white fish
Cod, raw|82|17.8|0|0.7|150 g|white fish
Tuna, tinned in water|86|19.4|0|1|100 g|canned fish
Tuna, raw|109|24.4|0|0.5|150 g|fish
Prawns, cooked|99|24|0.2|0.3|100 g|shrimp
Prawns, raw|85|20.1|0|0.5|100 g|shrimp
Sardines, tinned in oil|208|24.6|0|11.4|80 g|canned fish
`,
  'Eggs and dairy':`
Egg, boiled|155|12.6|1.1|10.6|50 egg
Egg, fried|196|13.6|0.8|14.8|46 egg
Egg, scrambled|149|10|1.6|11|61 egg
Egg, raw|143|12.6|0.7|9.5|50 egg
Egg white|52|10.9|0.7|0.2|33 white
Milk, whole|63|3.2|4.9|3.3|250 ml glass
Milk, semi-skimmed|52|3.4|4.9|2|250 ml glass|low fat 2%
Milk, skimmed|35|3.5|5.1|0.1|250 ml glass|fat free
Yoghurt, plain|61|3.5|4.7|3.3|125 pot|yogurt natural
Yoghurt, low-fat|63|5.3|7|1.6|125 pot|yogurt natural
Greek yoghurt|97|9|4|5|150 g|yogurt
Greek yoghurt, 0% fat|59|10.2|3.6|0.4|150 g|yogurt fat free
Cottage cheese|98|11.1|3.4|4.3|100 g
Cheddar|403|22.9|3.4|33.3|28 slice|cheese
Gouda|356|24.9|2.2|27.4|28 slice|cheese
Mozzarella|299|22.2|2.4|22.1|50 g|cheese
Feta|265|14.2|3.9|21.5|50 g|cheese
Parmesan|392|35.8|3.2|25|10 g|cheese parmigiano
Cream cheese|350|6.2|5.5|34.4|30 g
Ricotta|150|7.5|7.3|10.2|50 g|cheese
Butter|717|0.9|0.1|81.1|5 tsp
Cream|340|2.8|2.8|36.1|30 g|whipping
Sour cream|198|2.4|4.6|19.4|30 g
`,
  'Grains and potatoes':`
Rice, cooked|130|2.7|27.8|0.3|150 g|white
Rice, dry|365|7.1|78.7|0.7|75 g|white raw uncooked
Brown rice, cooked|123|2.7|24|1|150 g
Pasta, cooked|158|5.8|29.1|0.9|200 g|spaghetti macaroni penne
Pasta, dry|371|13|71.5|1.5|100 g|spaghetti macaroni penne raw uncooked
Wholewheat pasta, cooked|149|6|26.2|1.7|200 g|spaghetti
Oats|379|13.2|57.6|6.5|50 g|oatmeal porridge
Bread, white|266|8.9|46.7|3.3|29 slice x2|toast
Bread, wholemeal|252|12.4|36.7|3.5|32 slice x2|whole wheat brown toast
Bread, rye|259|8.5|42.5|3.3|32 slice x2
Wrap|306|8.2|45.9|8|49 piece|tortilla
Bagel|264|10.6|50.8|1.3|105 piece
Croissant|406|8.2|43.2|21|57 piece
Potato, boiled|86|1.7|18.2|0.1|167 medium
Potato, baked|93|2.5|19|0.1|173 medium|jacket
Potato, raw|77|2.1|15.4|0.1|213 medium
Mashed potatoes|113|1.9|15.3|4.2|200 g
Sweet potato, baked|90|2|17.4|0.2|114 medium
French fries|312|3.4|37.6|14.7|150 g|chips potato
Couscous, cooked|112|3.8|21.8|0.2|150 g
Quinoa, cooked|120|4.4|18.5|1.9|150 g
Bulgur, cooked|83|3.1|14.1|0.2|150 g
Egg noodles, cooked|138|4.5|24|2.1|150 g
Cornflakes|384|5.9|85.3|0.9|40 g|cereal
Rice cake|387|8.2|77.3|2.8|9 piece x2
Popcorn, air-popped|387|12.9|63.3|4.5|20 g
Flour|364|10.3|73.6|1|100 g
`,
  'Beans and nuts':`
Almonds|579|21.2|9.1|49.9|28 handful|nuts
Walnuts|654|15.2|7|65.2|28 handful|nuts
Cashews|553|18.2|26.9|43.8|28 handful|nuts
Peanuts|587|24.4|12.9|49.7|28 handful|nuts
Hazelnuts|628|15|7|60.8|28 handful|nuts
Pistachios|560|20.2|16.6|45.3|28 handful|nuts
Pecans|691|9.2|4.3|72|28 handful|nuts
Brazil nuts|659|14.3|4.2|67.1|5 piece x3
Lentils, cooked|116|9|12.2|0.4|150 g|beans
Chickpeas, cooked|164|8.9|19.8|2.6|150 g|garbanzo beans
Kidney beans, cooked|127|8.7|15.4|0.5|150 g
Black beans, cooked|132|8.9|15|0.5|150 g
Baked beans|94|4.8|17|0.4|200 g
Edamame|121|11.9|3.7|5.2|100 g|soy beans
Hummus|237|7.8|9.5|17.8|30 g|houmous
Tofu|144|17.3|0.5|8.7|100 g
Tempeh|192|20.3|7.6|10.8|100 g
Sunflower seeds|584|20.8|11.4|51.5|15 g
Pumpkin seeds|559|30.2|4.7|49|15 g
Chia seeds|486|16.5|7.7|30.7|15 g
Flaxseed|534|18.3|1.6|42.2|10 g|linseed seeds
Sesame seeds|573|17.7|11.6|49.7|10 g
`,
  'Extras':`
Olive oil|884|0|0|100|13.5 tbsp
Sunflower oil|884|0|0|100|13.5 tbsp
Coconut oil|892|0|0|99.1|13.5 tbsp
Peanut butter|598|22.2|17.3|51.4|16 tbsp
Honey|304|0.3|82.2|0|21 tbsp
Jam|278|0.4|67.8|0.1|20 tbsp|marmalade
Sugar|387|0|100|0|4.2 tsp
Mayonnaise|680|1|0.6|74.8|13.8 tbsp|mayo
Ketchup|101|1|27.1|0.1|15 g|tomato sauce
Mustard|60|3.7|1.8|3.3|5 g
Soy sauce|53|8.1|4.1|0.6|15 g
Dark chocolate|598|7.8|35|42.6|20 g
Milk chocolate|535|7.7|56|29.7|20 g
Ice cream, vanilla|207|3.5|22.9|11|100 g
Pizza, cheese|266|11.4|31|9.7|200 g|margherita
`,
  'Drinks':`
Coffee, black|1|0.1|0|0|200 ml cup
Tea|1|0|0.3|0|200 ml cup
Orange juice|47|0.7|10.7|0.2|250 ml glass
Apple juice|48|0.1|11.7|0.1|250 ml glass
Cola|44|0|10.8|0.3|330 ml can|coca coke soft drink soda
Beer|43|0.5|3.6|0|330 ml bottle
Wine, red|85|0.1|2.6|0|150 ml glass
Wine, white|82|0.1|2.6|0|150 ml glass
Soy milk|56|3.4|5.9|1.8|250 ml glass|soya
Almond milk, unsweetened|15|0.4|1.1|1|250 ml glass
`
};
