# Decisions log

* **Target:** Minecraft Bedrock 26.60 (latest stable on 2026-12-05, released 2026-10-27).
  `min_engine_version` 1.26.60; scripts use the stable `@minecraft/server` 2.11.0 and `@minecraft/server-ui` 2.3.0.
  No beta APIs and no experimental toggles.
* **Block format_version 1.26.50, not 1.26.60.** 1.26.60 stops accepting single-object `minecraft:collision_box`
  values and the changelog does not say how boolean values are treated. 1.26.50 keeps the long-documented forms
  (`false` for plants, one box for the mortar) while still loading in 26.60. Items use 1.26.50 too
  (`minecraft:use_modifiers` needs ≥ 1.26.50, `minecraft:block_placer` ≥ 1.26.0).
* **Crops are custom blocks with one `bramble:growth` state (0-3).** Per-stage textures, selection boxes and
  loot tables come from permutations. Growth, bone meal and hand-harvest run in the `bramble:crop` custom component
  (custom components v2, registered in `system.beforeEvents.startup`). Wild plants are the same blocks placed
  at stage 3 by world generation, so a discovery is directly the thing you farm.
* **World generation** uses stable feature rules in `before_surface_pass` (before trees), so the heightmap is the
  ground and not the forest canopy. Glowcaps use `underground_pass` with random cave positions; a placement only
  succeeds on air above stone-type soil.
* **Sickle harvesting** uses `/loot spawn … mine …` through `Dimension.runCommand`, so neighbours drop exactly what
  their own loot tables say (vanilla and custom).
* **Discoveries** are stored per player in a dynamic property and detected from breaking/harvesting the plant or
  from the item appearing in the inventory (a once-per-second scan), so trades and chests count too.
* **Art:** every texture is drawn in code with the Codixel pixel core (`tools/textures`): hue-shifted ramps,
  top-left light, rim light (`P.rimLight`) and a selective outline in the sprite's own darkest ramp colours
  (`P.selout`). Vanilla Bedrock textures (bedrock-samples) were used only as a style and palette reference.
  The mortar is a block model, so instead of an outline its faces get a lit top edge and a dark base edge.
* **Name:** Bramble & Bloom; namespace `bramble`.
* **v1.0.1 world-gen fix (after playtest: no wild plants appeared).** Two errors, both confirmed against the
  official Features documentation shipped in bedrock-samples 1.26.60: scatter features must nest `iterations`
  and `x`/`y`/`z` inside a `distribution` object, and `may_attach_to.min_sides_must_attach` defaults to 4, so
  listing only `bottom` could never succeed. Both are fixed and `tools/build.py` now flags either mistake.
* **v1.1.0 placement fix (after playtest: seeds would not plant).** Validating every block and item against
  Mojang's official JSON schemas (bedrock-samples 1.26.60 `metadata/json_schemas`) flagged the crop blocks:
  integer block states must use the `{"values": {"min", "max"}}` form, `ambient_occlusion` is a number, and
  1.26.60 collision boxes are arrays. Blocks now use format 1.26.60 and pass the schemas with 0 errors
  (`tools/schema_check.py`). Seeds also carry a `bramble:planter` script component as a second planting path
  next to `minecraft:block_placer`; only one of them can ever succeed per click, because the spot is then taken.
* **v1.1.0 expansion:** four more discoveries (chamomile, ginger, cloudberry, sea fennel), six foods, the Copper
  Watering Can (durability doubles as the water gauge, so the vanilla bar shows how full it is), more Mortar recipes.
* **v1.1.1 (from the real in-game content log).** The log proved two earlier assumptions wrong:
  `material_instances.*.ambient_occlusion` must be a number (boolean rejected, which made every plant block fail
  to register, and with it seeds, world generation and the custom components), and `minecraft:scatter_feature`
  rejects a nested `distribution` child even though the bundled docs example shows one. Plant blocks now copy the
  shape of Mojang's own data-driven plant `red_shrub.block.json` (bedrock-samples 1.26.60): object-form cross
  geometry, `alpha_test_single_sided`, `ambient_occlusion: 0.0`, `movable: popped`. Scatter params are top-level
  again. The almanac recipe uses book + wheat with a book unlock (the log rejected the seeds ingredient).
* **v1.1.2:** `minecraft:rooted_dirt` → `minecraft:dirt_with_roots` (content log). Every `minecraft:` block/item id
  in the packs and script is now cross-checked against `@minecraft/vanilla-data` 1.26.60, particles against
  bedrock-samples `resource_pack/particles`, and script sounds against `sound_definitions.json`
  (`ui.toast.challenge_complete` → `random.toast`).
