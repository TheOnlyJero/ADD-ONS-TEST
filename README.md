# Bramble & Bloom

A small, vanilla-styled farming and foraging add-on for **Minecraft Bedrock 26.60**.
Explore to find six wild plants, record them in your **Forager's Almanac**, bring them home,
grow them, and turn them into food, dyes and better farming tools.

**Download:** [`dist/Bramble_and_Bloom.mcaddon`](dist/Bramble_and_Bloom.mcaddon) (open it to import both packs).
No experimental toggles are needed.

## Wild discoveries

| Plant | Where it grows wild | What you get |
|---|---|---|
| Wild Thyme | Plains, meadows | Thyme Sprigs, Thyme Seeds |
| Wild Garlic | Forests, dark forests | Garlic Bulbs |
| Saffron Crocus | Savannas, windswept hills | Saffron Threads, Saffron Corms |
| Bramble | Forests, taigas, plains | Blackberries |
| Chanterelle | Shaded forest floor (taiga, dark forest, forest) | Chanterelles |
| Glowcap | Floors of dark caves (emits light) | Glowcaps |

The first time you gather each one, it is recorded in the Almanac (title, chime, a little XP).
Find all six to become a **Master Forager**.

## Farming

* **Crops** (thyme, garlic, saffron, bramble) have 4 growth stages. Seeds, bulbs and corms go on farmland;
  blackberries can also be planted on grass or dirt. Hydrated farmland and light 9+ grow fastest.
* **Pick by hand:** use a mature herb or bush with an empty hand to harvest it without uprooting it.
* **Bone meal** works on all new crops.
* **Companion planting:** flowering thyme speeds up any crop (vanilla included) within 2 blocks.
* **Bloom Meal** (2 bone meal + saffron threads → 2): fertilizes a 3x3 patch of crops at once.
* **Iron Sickle:** breaking a mature crop also reaps every mature crop around it and replants the lot
  (works on wheat, carrots, potatoes, beetroot, nether wart and the new crops). Uses durability, respects Unbreaking.
* **Fungi spread:** chanterelles creep across shaded ground; glowcaps spread only in total darkness.
* **Mortar and Pestle:** use an ingredient on it to grind it: saffron → orange dye ×2, chanterelle → yellow dye ×2,
  glowcap → glowstone dust ×2, blackberries → purple dye, thyme → green dye, bone → bone meal ×4.

## Food

| Food | Recipe (shapeless) | Effect |
|---|---|---|
| Thyme Honey Tea | honey bottle + 2 thyme sprigs | Regeneration 10 s, cures Poison |
| Glowcap Tonic | honey bottle + 2 glowcaps | Night Vision 3 min |
| Blackberry Jam | glass bottle + 3 blackberries + sugar | Speed 30 s |
| Chanterelle Stew | bowl + 2 chanterelles + garlic bulb | Absorption 60 s |
| Garlic Bread | bread + garlic bulb | Resistance 45 s |
| Herb-Roasted Potato ×2 | 2 baked potatoes + thyme sprig | Filling |
| Bramble Pie | 3 blackberries + sugar + egg | Filling |

Other recipes: Iron Sickle (` ##`, `  #`, ` / `), Mortar and Pestle (`# #`, ` # ` with cobblestone,
blackstone or cobbled deepslate), Forager's Almanac (book + wheat seeds; every player also gets one on first join),
plus saffron → orange dye and 2 blackberries → purple dye at the crafting table. All new plants are compostable.

## Building from source

```
CODIXEL_CORE=/path/to/codixel/core/pixel.js node tools/textures/extra.js export packs/BrambleAndBloom_RP packs/BrambleAndBloom_BP
python3 tools/build.py --package
```

`tools/build.py` generates every JSON file from one data table, validates cross-references
(textures, loot tables, lang keys, features, recipes, custom components used by scripts) and zips the `.mcaddon`.
See [DECISIONS.md](DECISIONS.md) for design and compatibility notes.
