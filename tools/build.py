#!/usr/bin/env python3
"""Bramble & Bloom - generates every behavior/resource pack JSON file from one data table,
so identifiers, textures, loot tables and lang keys can never drift apart.

Usage:  python3 tools/build.py          (writes JSON into packs/, then validates)
        python3 tools/build.py --package (also builds dist/Bramble_and_Bloom.mcaddon)
"""
import json, os, sys, shutil, zipfile, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BP = os.path.join(ROOT, "packs", "BrambleAndBloom_BP")
RP = os.path.join(ROOT, "packs", "BrambleAndBloom_RP")
NS = "bramble"
VERSION = [1, 1, 2]
MIN_ENGINE = [1, 26, 60]          # Minecraft Bedrock 26.60 (latest stable at build time)
BLOCK_FMT = "1.26.60"             # validated against bedrock-samples json_schemas/server/block/1.26.60
ITEM_FMT = "1.26.50"
SERVER_VER = "2.11.0"             # @minecraft/server stable in 26.60
SERVER_UI_VER = "2.3.0"           # @minecraft/server-ui stable in 26.60

UUID = {  # fixed so updates replace the old pack instead of installing a second copy
    "bp_header": "6f3b1e2a-8c4d-4b7e-9a51-2d0c7e9b4f11",
    "bp_data": "a2c94f6e-1b3d-4e8a-b7c2-5f0d9e3a6b22",
    "bp_script": "c7e81d3b-4a2f-4c9e-8d16-9b5a2e7f0c33",
    "rp_header": "3d9a7c5e-2f1b-4e6d-a8c3-7b0e4f9d1a44",
    "rp_res": "e8b2f4a6-9c1d-4a7e-b5f3-0d6c8a2e9b55",
}

def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")

# ----------------------------------------------------------------------------------------------
# Data table
# ----------------------------------------------------------------------------------------------
FARM_SOIL = ["minecraft:farmland"]
WILD_SOIL = ["minecraft:grass_block", "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:podzol",
             "minecraft:dirt_with_roots", "minecraft:moss_block", "minecraft:mycelium"]

# name, display, stage heights (px), soil, map colour, loot per stage group
CROPS = {
    "thyme": dict(display="Wild Thyme", heights=[4, 6, 9, 11], color="#7d8f5a",
                  young=[("thyme_seeds", 1, 1)], mature=[("thyme_sprig", 2, 3), ("thyme_seeds", 1, 2)]),
    "wild_garlic": dict(display="Wild Garlic", heights=[5, 8, 11, 15], color="#4f8a3a",
                        young=[("garlic_bulb", 1, 1)], mature=[("garlic_bulb", 2, 4)]),
    "saffron_crocus": dict(display="Saffron Crocus", heights=[5, 8, 12, 15], color="#8a5fb4",
                           young=[("saffron_corm", 1, 1)], mature=[("saffron_threads", 1, 2), ("saffron_corm", 1, 2)]),
    "bramble": dict(display="Bramble", heights=[7, 10, 14, 16], color="#3d6b2f",
                    young=[("blackberries", 1, 1)], mature=[("blackberries", 2, 3)], bush=True),
    "chamomile": dict(display="Chamomile", heights=[4, 7, 10, 12], color="#d8dca0",
                      young=[("chamomile_flowers", 1, 1)], mature=[("chamomile_flowers", 2, 4)]),
    "ginger": dict(display="Ginger", heights=[5, 8, 12, 15], color="#6f9a3e",
                   young=[("ginger_root", 1, 1)], mature=[("ginger_root", 2, 4)]),
    "cloudberry": dict(display="Cloudberry", heights=[4, 6, 8, 11], color="#e8902c",
                       young=[("cloudberries", 1, 1)], mature=[("cloudberries", 2, 3)], bush=True,
                       extra_soil=["minecraft:snow"]),
    "sea_fennel": dict(display="Sea Fennel", heights=[4, 7, 9, 14], color="#7fa596",
                       young=[("sea_fennel", 1, 1)], mature=[("sea_fennel", 2, 3)],
                       extra_soil=["minecraft:sand", "minecraft:red_sand", "minecraft:gravel"]),
}
SAND = ["minecraft:sand", "minecraft:red_sand", "minecraft:gravel"]

# items: id -> spec
ITEMS = {
    # discoveries / seeds
    "thyme_sprig": dict(name="Thyme Sprig", cat="nature", compost=30),
    "thyme_seeds": dict(name="Thyme Seeds", cat="nature", group="minecraft:itemGroup.name.seed", place="thyme", on=FARM_SOIL, compost=30),
    "garlic_bulb": dict(name="Garlic Bulb", cat="nature", group="minecraft:itemGroup.name.crop", place="wild_garlic", on=FARM_SOIL,
                        food=dict(nutrition=2, saturation_modifier=0.6), compost=65),
    "saffron_corm": dict(name="Saffron Corm", cat="nature", group="minecraft:itemGroup.name.seed", place="saffron_crocus", on=FARM_SOIL, compost=30),
    "saffron_threads": dict(name="Saffron Threads", cat="items", compost=30),
    "blackberries": dict(name="Blackberries", cat="nature", group="minecraft:itemGroup.name.crop", place="bramble",
                         on=FARM_SOIL + WILD_SOIL, food=dict(nutrition=2, saturation_modifier=0.4), compost=30),
    "chanterelle": dict(name="Chanterelle", cat="nature", group="minecraft:itemGroup.name.mushroom", place="chanterelle", replace=True, compost=65),
    "glowcap": dict(name="Glowcap", cat="nature", group="minecraft:itemGroup.name.mushroom", place="glowcap", replace=True, compost=65),
    "chamomile_flowers": dict(name="Chamomile Flowers", cat="nature", group="minecraft:itemGroup.name.crop", place="chamomile", on=FARM_SOIL, compost=65),
    "ginger_root": dict(name="Ginger Root", cat="nature", group="minecraft:itemGroup.name.crop", place="ginger", on=FARM_SOIL, compost=65),
    "cloudberries": dict(name="Cloudberries", cat="nature", group="minecraft:itemGroup.name.crop", place="cloudberry",
                         on=FARM_SOIL + WILD_SOIL, food=dict(nutrition=3, saturation_modifier=0.4), compost=30),
    "sea_fennel": dict(name="Sea Fennel", cat="nature", group="minecraft:itemGroup.name.crop", place="sea_fennel", on=FARM_SOIL + SAND, compost=30),
    # products
    "chamomile_tea": dict(name="Chamomile Tea", cat="items", stack=16, drink=True,
                          food=dict(nutrition=3, saturation_modifier=0.5, can_always_eat=True, using_converts_to="minecraft:glass_bottle"),
                          effects=dict(effects=[["regeneration", 4, 0]], cure=["nausea", "blindness", "darkness", "slowness", "weakness", "mining_fatigue", "hunger"])),
    "ginger_tea": dict(name="Ginger Tea", cat="items", stack=16, drink=True,
                       food=dict(nutrition=3, saturation_modifier=0.5, can_always_eat=True, using_converts_to="minecraft:glass_bottle"),
                       effects=dict(effects=[["fire_resistance", 90, 0]])),
    "pickled_sea_fennel": dict(name="Pickled Sea Fennel", cat="items", stack=16,
                               food=dict(nutrition=4, saturation_modifier=0.6, can_always_eat=True, using_converts_to="minecraft:glass_bottle"),
                               effects=dict(effects=[["water_breathing", 90, 0]])),
    "cloudberry_tart": dict(name="Cloudberry Tart", cat="items", food=dict(nutrition=5, saturation_modifier=0.6),
                            effects=dict(effects=[["haste", 60, 0]])),
    "foragers_salad": dict(name="Forager's Salad", cat="items", stack=1,
                           food=dict(nutrition=10, saturation_modifier=0.9, using_converts_to="minecraft:bowl"),
                           effects=dict(effects=[["health_boost", 120, 0]])),
    "ginger_snaps": dict(name="Ginger Snaps", cat="items", food=dict(nutrition=2, saturation_modifier=0.2)),
    "copper_watering_can": dict(name="Copper Watering Can", cat="equipment", watering=True),
    "thyme_honey_tea": dict(name="Thyme Honey Tea", cat="items", stack=16, drink=True,
                            food=dict(nutrition=4, saturation_modifier=0.6, can_always_eat=True, using_converts_to="minecraft:glass_bottle"),
                            effects=dict(effects=[["regeneration", 10, 0]], cure=["poison"])),
    "glowcap_tonic": dict(name="Glowcap Tonic", cat="items", stack=16, drink=True,
                          food=dict(nutrition=1, saturation_modifier=0.2, can_always_eat=True, using_converts_to="minecraft:glass_bottle"),
                          effects=dict(effects=[["night_vision", 180, 0]])),
    "blackberry_jam": dict(name="Blackberry Jam", cat="items", stack=16, drink=True,
                           food=dict(nutrition=6, saturation_modifier=0.3, can_always_eat=True, using_converts_to="minecraft:glass_bottle"),
                           effects=dict(effects=[["speed", 30, 0]])),
    "chanterelle_stew": dict(name="Chanterelle Stew", cat="items", stack=1,
                             food=dict(nutrition=8, saturation_modifier=0.8, using_converts_to="minecraft:bowl"),
                             effects=dict(effects=[["absorption", 60, 0]])),
    "garlic_bread": dict(name="Garlic Bread", cat="items", food=dict(nutrition=7, saturation_modifier=0.7),
                         effects=dict(effects=[["resistance", 45, 0]])),
    "herb_roasted_potato": dict(name="Herb-Roasted Potato", cat="items", food=dict(nutrition=7, saturation_modifier=0.8)),
    "bramble_pie": dict(name="Bramble Pie", cat="items", food=dict(nutrition=8, saturation_modifier=0.4)),
    # farming tools
    "bloom_meal": dict(name="Bloom Meal", cat="items", custom={"bramble:bloom_meal": {"radius": 1}}),
    "iron_sickle": dict(name="Iron Sickle", cat="equipment", group="minecraft:itemGroup.name.hoe", sickle=True),
    "foragers_almanac": dict(name="Forager's Almanac", cat="items", stack=1, custom={"bramble:almanac": {}}),
}

# ----------------------------------------------------------------------------------------------
def loot_table(entries):
    pools = []
    for item, lo, hi in entries:
        e = {"type": "item", "name": f"{NS}:{item}", "weight": 1}
        if (lo, hi) != (1, 1):
            e["functions"] = [{"function": "set_count", "count": {"min": lo, "max": hi}}]
        pools.append({"rolls": 1, "entries": [e]})
    return {"pools": pools}

def mi(texture, method="alpha_test_single_sided"):
    # mirrors Mojang's own data-driven plant (bedrock-samples behavior_pack/blocks/red_shrub.block.json)
    return {"*": {"texture": texture, "render_method": method, "ambient_occlusion": 0.0}}

def crop_block(cid, c):
    soil = FARM_SOIL + WILD_SOIL + c.get("extra_soil", [])  # wild plants survive on soil; seeds go on farmland
    perms = []
    for s, h in enumerate(c["heights"]):
        comp = {
            "minecraft:material_instances": mi(f"{NS}_{cid}_stage_{s}"),
            "minecraft:selection_box": {"origin": [-6, 0, -6], "size": [12, h, 12]},
        }
        comp["minecraft:loot"] = f"loot_tables/blocks/{cid}_{'mature' if (s == 3) else 'young'}.json"
        perms.append({"condition": f"q.block_state('{NS}:growth') == {s}", "components": comp})
    return {
        "format_version": BLOCK_FMT,
        "minecraft:block": {
            "description": {
                "identifier": f"{NS}:{cid}",
                "menu_category": {"category": "none", "is_hidden_in_commands": False},
                "states": {f"{NS}:growth": {"values": {"min": 0, "max": 3}}},
            },
            "components": {
                "minecraft:geometry": {"identifier": "minecraft:geometry.cross"},
                "minecraft:movable": {"movement_type": "popped"},
                "minecraft:material_instances": mi(f"{NS}_{cid}_stage_0"),
                "minecraft:collision_box": False,
                "minecraft:selection_box": {"origin": [-6, 0, -6], "size": [12, 6, 12]},
                "minecraft:destructible_by_mining": {"seconds_to_destroy": 0},
                "minecraft:destructible_by_explosion": {"explosion_resistance": 0},
                "minecraft:light_dampening": 0,
                "minecraft:flammable": {"catch_chance_modifier": 60, "destroy_chance_modifier": 100},
                "minecraft:map_color": c["color"],
                "minecraft:loot": f"loot_tables/blocks/{cid}_young.json",
                "minecraft:placement_filter": {"conditions": [{"allowed_faces": ["up"], "block_filter": soil}]},
                "minecraft:liquid_detection": {"detection_rules": [{"liquid_type": "water", "can_contain_liquid": False, "on_liquid_touches": "popped"}]},
                f"{NS}:crop": {"chance": 0.2 if not c.get("bush") else 0.16, "bush": bool(c.get("bush"))},
            },
            "permutations": perms,
        },
    }

def fungus_block(fid, light, soil, color, sel_h, spread):
    spread = {**spread, "soil": soil}
    comps = {
        "minecraft:geometry": {"identifier": "minecraft:geometry.cross"},
                "minecraft:movable": {"movement_type": "popped"},
        "minecraft:material_instances": mi(f"{NS}_{fid}"),
        "minecraft:collision_box": False,
        "minecraft:selection_box": {"origin": [-5, 0, -5], "size": [10, sel_h, 10]},
        "minecraft:destructible_by_mining": {"seconds_to_destroy": 0},
        "minecraft:destructible_by_explosion": {"explosion_resistance": 0},
        "minecraft:light_dampening": 0,
        "minecraft:map_color": color,
        "minecraft:flower_pottable": {},
        "minecraft:placement_filter": {"conditions": [{"allowed_faces": ["up"], "block_filter": soil}]},
        "minecraft:liquid_detection": {"detection_rules": [{"liquid_type": "water", "can_contain_liquid": False, "on_liquid_touches": "popped"}]},
        f"{NS}:spreading_fungus": spread,
    }
    if light:
        comps["minecraft:light_emission"] = light
    return {"format_version": BLOCK_FMT, "minecraft:block": {
        "description": {"identifier": f"{NS}:{fid}", "menu_category": {"category": "nature", "group": "minecraft:itemGroup.name.mushroom"}},
        "components": comps}}

def mortar_block():
    return {"format_version": BLOCK_FMT, "minecraft:block": {
        "description": {"identifier": f"{NS}:mortar", "menu_category": {"category": "items"}},
        "components": {
            "minecraft:geometry": "geometry.bramble_mortar",
            "minecraft:material_instances": {"*": {"texture": f"{NS}_mortar", "render_method": "opaque"}},
            "minecraft:collision_box": [{"origin": [-5, 0, -5], "size": [10, 6, 10]}],
            "minecraft:selection_box": {"origin": [-5, 0, -5], "size": [10, 6, 10]},
            "minecraft:destructible_by_mining": {"seconds_to_destroy": 1.2},
            "minecraft:destructible_by_explosion": {"explosion_resistance": 6},
            "minecraft:light_dampening": 0,
            "minecraft:map_color": "#8a8f94",
            "minecraft:loot": "loot_tables/blocks/mortar.json",
            f"{NS}:mortar": {},
        }}}

def item_json(iid, s):
    comps = {"minecraft:icon": f"{NS}_{iid}", "minecraft:display_name": {"value": f"item.{NS}:{iid}.name"}}
    if s.get("stack"):
        comps["minecraft:max_stack_size"] = s["stack"]
    if s.get("place") and s.get("on"):
        # scripted planting fallback (see DECISIONS.md); block_placer below stays the primary path
        comps[f"{NS}:planter"] = {"block": f"{NS}:{s['place']}", "soil": s["on"]}
    if s.get("watering"):
        comps.update({"minecraft:max_stack_size": 1, "minecraft:durability": {"max_durability": 33},
                      f"{NS}:watering_can": {"radius": 1}})
    if s.get("place"):
        bp = {"block": f"{NS}:{s['place']}"}
        if s.get("on"):
            bp["use_on"] = s["on"]
        if s.get("replace"):
            bp["replace_block_item"] = True
        comps["minecraft:block_placer"] = bp
    if s.get("food"):
        comps["minecraft:food"] = s["food"]
        comps["minecraft:use_animation"] = "drink" if s.get("drink") else "eat"
        comps["minecraft:use_modifiers"] = {"use_duration": 1.6, "movement_modifier": 0.35}
    if s.get("effects"):
        comps[f"{NS}:food_effects"] = s["effects"]
    if s.get("compost"):
        comps["minecraft:compostable"] = {"composting_chance": s["compost"]}
    if s.get("custom"):
        comps.update(s["custom"])
    if s.get("sickle"):
        comps.update({
            "minecraft:max_stack_size": 1,
            "minecraft:hand_equipped": True,
            "minecraft:damage": 3,
            "minecraft:durability": {"max_durability": 250},
            "minecraft:enchantable": {"slot": "hoe", "value": 14},
            "minecraft:repairable": {"repair_items": [{"items": ["minecraft:iron_ingot"], "repair_amount": "context.other->query.remaining_durability + 0.05 * context.other->query.max_durability"}]},
            "minecraft:tags": {"tags": ["minecraft:is_tool"]},
            f"{NS}:sickle": {"radius": 1},
        })
    desc = {"identifier": f"{NS}:{iid}", "menu_category": {"category": s["cat"]}}
    if s.get("group"):
        desc["menu_category"]["group"] = s["group"]
    return {"format_version": ITEM_FMT, "minecraft:item": {"description": desc, "components": comps}}

# ----------------------------------------------------------------------------------------------
def I(x):
    return x if ":" in x else f"{NS}:{x}"

def shapeless(rid, ingredients, result, count=1):
    ing = []
    for x in ingredients:
        if isinstance(x, dict):
            ing.append(x)
        else:
            n, c = (x if isinstance(x, tuple) else (x, 1))
            e = {"item": I(n)}
            if c > 1:
                e["count"] = c
            ing.append(e)
    unlock = [{"item": e["item"]} for e in ing if "item" in e and e["item"].startswith(NS)] or [{"item": ing[0]["item"]}]
    return {"format_version": "1.20.10", "minecraft:recipe_shapeless": {
        "description": {"identifier": f"{NS}:{rid}"}, "tags": ["crafting_table"],
        "unlock": unlock[:1], "ingredients": ing, "result": {"item": I(result), "count": count}}}

def shaped(rid, pattern, key, result, count=1, unlock=None):
    k = {c: ({"item": I(v)} if isinstance(v, str) else v) for c, v in key.items()}
    return {"format_version": "1.20.10", "minecraft:recipe_shaped": {
        "description": {"identifier": f"{NS}:{rid}"}, "tags": ["crafting_table"],
        "unlock": unlock or [{"context": "AlwaysUnlocked"}],
        "pattern": pattern, "key": k, "result": {"item": I(result), "count": count}}}

RECIPES = [
    shapeless("thyme_honey_tea", ["minecraft:honey_bottle", ("thyme_sprig", 2)], "thyme_honey_tea"),
    shapeless("glowcap_tonic", ["minecraft:honey_bottle", ("glowcap", 2)], "glowcap_tonic"),
    shapeless("blackberry_jam", ["minecraft:glass_bottle", ("blackberries", 3), "minecraft:sugar"], "blackberry_jam"),
    shapeless("chanterelle_stew", ["minecraft:bowl", ("chanterelle", 2), "garlic_bulb"], "chanterelle_stew"),
    shapeless("garlic_bread", ["minecraft:bread", "garlic_bulb"], "garlic_bread"),
    shapeless("herb_roasted_potato", [("minecraft:baked_potato", 2), "thyme_sprig"], "herb_roasted_potato", 2),
    shapeless("bramble_pie", [("blackberries", 3), "minecraft:sugar", "minecraft:egg"], "bramble_pie"),
    shapeless("bloom_meal", [("minecraft:bone_meal", 2), "saffron_threads"], "bloom_meal", 2),
    shapeless("foragers_almanac", ["minecraft:book", "minecraft:wheat"], "foragers_almanac"),
    shapeless("orange_dye_from_saffron", ["saffron_threads"], "minecraft:orange_dye"),
    shapeless("purple_dye_from_blackberries", [("blackberries", 2)], "minecraft:purple_dye"),
    shapeless("thyme_seeds_from_sprig", ["thyme_sprig"], "thyme_seeds"),
    shapeless("chamomile_tea", ["minecraft:honey_bottle", ("chamomile_flowers", 2)], "chamomile_tea"),
    shapeless("ginger_tea", ["minecraft:honey_bottle", "ginger_root"], "ginger_tea"),
    shapeless("pickled_sea_fennel", ["minecraft:glass_bottle", ("sea_fennel", 2), "garlic_bulb"], "pickled_sea_fennel"),
    shapeless("cloudberry_tart", [("cloudberries", 2), "minecraft:wheat", "minecraft:sugar"], "cloudberry_tart", 2),
    shapeless("foragers_salad", ["minecraft:bowl", "sea_fennel", "thyme_sprig", "chamomile_flowers", "cloudberries", "garlic_bulb"], "foragers_salad"),
    shapeless("ginger_snaps", [("minecraft:wheat", 2), "ginger_root", "minecraft:sugar"], "ginger_snaps", 8),
    shapeless("white_dye_from_chamomile", [("chamomile_flowers", 2)], "minecraft:white_dye"),
    shaped("copper_watering_can", ["#  ", "#B#", " # "], {"#": "minecraft:copper_ingot", "B": "minecraft:bucket"}, "copper_watering_can",
           unlock=[{"item": "minecraft:copper_ingot"}]),
    shaped("iron_sickle", [" ##", "  #", " / "], {"#": "minecraft:iron_ingot", "/": "minecraft:stick"}, "iron_sickle",
           unlock=[{"item": "minecraft:iron_ingot"}]),
    shaped("mortar", ["# #", " # "], {"#": {"tag": "minecraft:stone_crafting_materials"}}, "mortar",
           unlock=[{"item": "minecraft:cobblestone"}]),
]

# ----------------------------------------------------------------------------------------------
# World generation
def patch_feature(fid, block, soil, size, spread):
    """single block (mature wild plant) + a scatter patch that drops it on the ground around a point"""
    single = {"format_version": "1.13.0", "minecraft:single_block_feature": {
        "description": {"identifier": f"{NS}:{fid}_single"},
        "places_block": {"name": f"{NS}:{block}", "states": {f"{NS}:growth": 3}} if block in CROPS else f"{NS}:{block}",
        "enforce_placement_rules": True, "enforce_survivability_rules": True,
        "may_replace": ["minecraft:air", "minecraft:snow_layer"],
        "may_attach_to": {"min_sides_must_attach": 1, "bottom": soil}}}
    scatter = {"format_version": "1.13.0", "minecraft:scatter_feature": {
        "description": {"identifier": f"{NS}:{fid}_patch"},
        "places_feature": f"{NS}:{fid}_single",
        # The in-game parser rejects a nested "distribution" child (content log: "child 'distribution' not
        # valid here"), so the scatter params sit at the top level, as in the Bedrock Wiki 1.13.0 example.
        "project_input_to_floor": True,
        "iterations": size,
        "x": {"distribution": "gaussian", "extent": [-spread, spread]},
        "y": 0,
        "z": {"distribution": "gaussian", "extent": [-spread, spread]}}}
    return single, scatter

def any_tag(*tags):
    return [{"any_of": [{"test": "has_biome_tag", "operator": "==", "value": t} for t in tags]},
            {"test": "has_biome_tag", "operator": "==", "value": "overworld"}]

def surface_rule(rid, feature, biomes, denom):
    return {"format_version": "1.13.0", "minecraft:feature_rules": {
        "description": {"identifier": f"{NS}:{rid}_rule", "places_feature": f"{NS}:{feature}"},
        "conditions": {"placement_pass": "before_surface_pass", "minecraft:biome_filter": biomes},
        "distribution": {"iterations": 1, "scatter_chance": {"numerator": 1, "denominator": denom},
                         "x": {"distribution": "uniform", "extent": [0, 15]},
                         "y": "query.heightmap(variable.worldx, variable.worldz)",
                         "z": {"distribution": "uniform", "extent": [0, 15]}}}}

GRASSY = ["minecraft:grass_block", "minecraft:podzol", "minecraft:dirt", "minecraft:coarse_dirt"]
WORLDGEN = [
    # feature id, block, soil, patch size, spread, biome filter, 1-in-N chunks
    ("wild_thyme", "thyme", ["minecraft:grass_block"], 7, 3, any_tag("plains", "meadow"), 10),
    ("wild_garlic", "wild_garlic", GRASSY, 9, 3, any_tag("roofed", "forest"), 9),
    ("wild_saffron", "saffron_crocus", ["minecraft:grass_block", "minecraft:coarse_dirt"], 6, 3, any_tag("savanna", "extreme_hills"), 9),
    ("wild_bramble", "bramble", GRASSY, 4, 2, any_tag("forest", "taiga", "plains"), 12),
    ("wild_chamomile", "chamomile", ["minecraft:grass_block"], 8, 3, any_tag("flower_forest", "cherry_grove", "birch"), 7),
    ("wild_ginger", "ginger", GRASSY, 5, 2, any_tag("jungle", "bamboo"), 7),
    ("wild_cloudberry", "cloudberry", ["minecraft:grass_block", "minecraft:podzol", "minecraft:snow"], 6, 3, any_tag("frozen", "cold"), 8),
    ("wild_sea_fennel", "sea_fennel", ["minecraft:sand", "minecraft:gravel"], 6, 3, any_tag("beach", "stone_beach"), 5),
    ("wild_chanterelle", "chanterelle", ["minecraft:grass_block", "minecraft:podzol", "minecraft:moss_block"], 6, 2, any_tag("taiga", "roofed", "forest"), 11),
]
CAVE_SOIL = ["minecraft:stone", "minecraft:deepslate", "minecraft:tuff", "minecraft:moss_block", "minecraft:dirt",
             "minecraft:andesite", "minecraft:diorite", "minecraft:granite", "minecraft:calcite", "minecraft:cobbled_deepslate"]

# ----------------------------------------------------------------------------------------------
LANG_UI = """
bramble.welcome=§2[Bramble & Bloom]§r You carry a §6Forager's Almanac§r. Wild herbs, berries and fungi are waiting out there. Find them all!
bramble.discovery.title=§2New Discovery!
bramble.discovery.chat=§2[Almanac]§r Recorded §6%s§r (%s/%s). Open your Forager's Almanac to learn more.
bramble.complete.title=§6Master Forager
bramble.complete.subtitle=Every page of the Almanac is filled
bramble.complete.chat=§6[Almanac]§r You found every wild plant! A pouch of Bloom Meal has been left at your feet.
bramble.mortar.hint=Grind herbs, berries, fungi or bones here
bramble.almanac.title=Forager's Almanac
bramble.almanac.body=Discoveries recorded: §6%s / %s§r. Gather a wild plant to fill in its page.
bramble.almanac.unknown=§8? ? ?
bramble.almanac.back=Back
bramble.almanac.uses=Uses:
bramble.entry.thyme.name=Wild Thyme
bramble.entry.thyme.hint=A low, sweet-smelling herb hides among the grass of open plains and high meadows.
bramble.entry.thyme.page=A hardy little herb with lilac flower spikes. Plant Thyme Seeds on farmland. Once it flowers, thyme quietly speeds up crops growing within two blocks of it. Pick it with an empty hand to harvest sprigs without uprooting it.
bramble.entry.thyme.uses=Thyme Honey Tea (Regeneration, cures Poison), Herb-Roasted Potatoes, green dye in the Mortar.
bramble.entry.garlic.name=Wild Garlic
bramble.entry.garlic.hint=Broad green leaves and starry white flowers carpet the shade of forests and dark oak woods.
bramble.entry.garlic.page=Wild garlic spreads under trees in spring. Plant a Garlic Bulb on farmland to grow more, and pick the mature plant to harvest bulbs while the roots stay put.
bramble.entry.garlic.uses=Garlic Bread (Resistance), Chanterelle Stew. Edible raw, if you are brave.
bramble.entry.saffron.name=Saffron Crocus
bramble.entry.saffron.hint=A violet flower with fiery red threads grows on dry savanna grass and windswept hills.
bramble.entry.saffron.page=Each crocus carries three precious red threads. Plant a Saffron Corm on farmland, then pick the flowers when they open. Breaking a mature crocus also gives back extra corms.
bramble.entry.saffron.uses=Bloom Meal (a stronger fertilizer that feeds a 3x3 patch of crops), orange dye.
bramble.entry.bramble.name=Bramble
bramble.entry.bramble.hint=Thorny, arching bushes heavy with dark fruit grow along forest edges, taigas and plains.
bramble.entry.bramble.page=Blackberries ripen from red to black. Plant blackberries on grass, dirt or farmland. Pick a ripe bush with an empty hand: it keeps growing new fruit.
bramble.entry.bramble.uses=Blackberry Jam (Speed), Bramble Pie, purple dye.
bramble.entry.chanterelle.name=Chanterelle
bramble.entry.chanterelle.hint=Golden, funnel-shaped mushrooms cluster in the shade of taigas and dark forests.
bramble.entry.chanterelle.page=Chanterelles creep slowly across shaded ground, on grass, podzol, moss or mycelium, as long as open sky does not reach them. Plant one under trees and let it spread.
bramble.entry.chanterelle.uses=Chanterelle Stew (Absorption), yellow dye in the Mortar.
bramble.entry.glowcap.name=Glowcap
bramble.entry.glowcap.hint=Something faintly glows on the floors of deep caves, far from the sun.
bramble.entry.glowcap.page=A pale cave mushroom that sheds a soft cyan light. It only spreads in total darkness, on stone, deepslate, tuff, moss or dirt, which makes it a living light for mines.
bramble.entry.glowcap.uses=Glowcap Tonic (Night Vision), glowstone dust in the Mortar.
bramble.entry.chamomile.name=Chamomile
bramble.entry.chamomile.hint=Little white daisies with sunny centres crowd the brightest, most flowery woods.
bramble.entry.chamomile.page=A soothing flower with feathery leaves. Plant the flowers themselves on farmland. Pick them by hand when they bloom and the plant keeps growing.
bramble.entry.chamomile.uses=Chamomile Tea (soothes away Nausea, Blindness, Darkness, Slowness, Weakness, Mining Fatigue and Hunger), Forager's Salad, white dye.
bramble.entry.ginger.name=Ginger
bramble.entry.ginger.hint=Tall reedy stalks hide a spicy root, deep in steamy, overgrown country.
bramble.entry.ginger.page=Ginger grows from its own knobbly root. Plant a root on farmland and wait for the tall leafy stalks: a mature plant gives back several roots.
bramble.entry.ginger.uses=Ginger Tea (Fire Resistance), Ginger Snaps.
bramble.entry.cloudberry.name=Cloudberry
bramble.entry.cloudberry.hint=Amber berries glow like little lanterns where the ground is cold and the snow lingers.
bramble.entry.cloudberry.page=A low plant of the frozen north. It flowers white, then ripens a single golden berry cluster. Pick it with an empty hand and it fruits again.
bramble.entry.cloudberry.uses=Cloudberry Tart (Haste), Forager's Salad. Sweet enough to eat raw.
bramble.entry.sea_fennel.name=Sea Fennel
bramble.entry.sea_fennel.hint=A salty, fleshy herb clings to the sand and gravel where land meets the sea.
bramble.entry.sea_fennel.page=Sea fennel is happy in sand and gravel as well as farmland, so it is easy to grow by the shore. Its yellow umbrellas mean it is ready to pick.
bramble.entry.sea_fennel.uses=Pickled Sea Fennel (Water Breathing), Forager's Salad.
bramble.can.empty=The watering can is empty. Use it while looking at water to fill it.
bramble.can.filled=Watering can filled
""".strip().splitlines()

def build():
    for d in ("blocks", "items", "recipes", "loot_tables", "features", "feature_rules"):
        shutil.rmtree(os.path.join(BP, d), ignore_errors=True)
    # manifests --------------------------------------------------------------------------------
    write(os.path.join(BP, "manifest.json"), {
        "format_version": 2,
        "header": {"name": "pack.name", "description": "pack.description", "uuid": UUID["bp_header"],
                   "version": VERSION, "min_engine_version": MIN_ENGINE},
        "modules": [
            {"type": "data", "uuid": UUID["bp_data"], "version": VERSION},
            {"type": "script", "language": "javascript", "uuid": UUID["bp_script"], "version": VERSION, "entry": "scripts/main.js"}],
        "dependencies": [
            {"uuid": UUID["rp_header"], "version": VERSION},
            {"module_name": "@minecraft/server", "version": SERVER_VER},
            {"module_name": "@minecraft/server-ui", "version": SERVER_UI_VER}],
        "metadata": {"authors": ["Bramble & Bloom"], "product_type": "addon"}})
    write(os.path.join(RP, "manifest.json"), {
        "format_version": 2,
        "header": {"name": "pack.name", "description": "pack.description", "uuid": UUID["rp_header"],
                   "version": VERSION, "min_engine_version": MIN_ENGINE},
        "modules": [{"type": "resources", "uuid": UUID["rp_res"], "version": VERSION}],
        "dependencies": [{"uuid": UUID["bp_header"], "version": VERSION}],
        "metadata": {"authors": ["Bramble & Bloom"], "product_type": "addon"}})

    # blocks + loot ----------------------------------------------------------------------------
    terrain = {}
    blocks_rp = {"format_version": "1.21.40"}
    for cid, c in CROPS.items():
        write(os.path.join(BP, "blocks", f"{cid}.json"), crop_block(cid, c))
        write(os.path.join(BP, "loot_tables", "blocks", f"{cid}_young.json"), loot_table(c["young"]))
        write(os.path.join(BP, "loot_tables", "blocks", f"{cid}_mature.json"), loot_table(c["mature"]))
        for s in range(4):
            terrain[f"{NS}_{cid}_stage_{s}"] = {"textures": f"textures/blocks/bramble/{cid}_stage_{s}"}
        blocks_rp[f"{NS}:{cid}"] = {"sound": "sweet_berry_bush" if c.get("bush") else "grass"}
    write(os.path.join(BP, "blocks", "chanterelle.json"), fungus_block("chanterelle", 0,
          ["minecraft:grass_block", "minecraft:podzol", "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:dirt_with_roots", "minecraft:moss_block", "minecraft:mycelium"],
          "#d99a2b", 9, {"mode": "shade", "chance": 0.1, "max_nearby": 5}))
    write(os.path.join(BP, "blocks", "glowcap.json"), fungus_block("glowcap", 6, CAVE_SOIL + ["minecraft:mycelium", "minecraft:podzol", "minecraft:mossy_cobblestone", "minecraft:cobblestone"],
          "#4fd6c8", 13, {"mode": "dark", "chance": 0.08, "max_nearby": 6}))
    write(os.path.join(BP, "blocks", "mortar.json"), mortar_block())
    write(os.path.join(BP, "loot_tables", "blocks", "mortar.json"), {"pools": [{"rolls": 1, "entries": [{"type": "item", "name": f"{NS}:mortar", "weight": 1}]}]})
    for f in ("chanterelle", "glowcap", "mortar"):
        terrain[f"{NS}_{f}"] = {"textures": f"textures/blocks/bramble/{f}"}
    blocks_rp[f"{NS}:chanterelle"] = {"sound": "grass"}
    blocks_rp[f"{NS}:glowcap"] = {"sound": "grass"}
    blocks_rp[f"{NS}:mortar"] = {"sound": "stone"}

    # items ----------------------------------------------------------------------------------
    item_tex = {}
    for iid, s in ITEMS.items():
        write(os.path.join(BP, "items", f"{iid}.json"), item_json(iid, s))
        item_tex[f"{NS}_{iid}"] = {"textures": f"textures/items/bramble/{iid}"}
    # chanterelle / glowcap item icons reuse the block art (vanilla mushrooms do the same)
    item_tex[f"{NS}_chanterelle"] = {"textures": "textures/blocks/bramble/chanterelle"}
    item_tex[f"{NS}_glowcap"] = {"textures": "textures/blocks/bramble/glowcap"}

    for r in RECIPES:
        rid = list(r.values())[1]["description"]["identifier"].split(":")[1]
        write(os.path.join(BP, "recipes", f"{rid}.json"), r)

    # worldgen ------------------------------------------------------------------------------
    for fid, block, soil, size, spread, biomes, denom in WORLDGEN:
        single, scatter = patch_feature(fid, block, soil, size, spread)
        write(os.path.join(BP, "features", f"{fid}_single.json"), single)
        write(os.path.join(BP, "features", f"{fid}_patch.json"), scatter)
        write(os.path.join(BP, "feature_rules", f"{fid}_rule.json"), surface_rule(fid, f"{fid}_patch", biomes, denom))
    write(os.path.join(BP, "features", "cave_glowcap_single.json"), {"format_version": "1.13.0", "minecraft:single_block_feature": {
        "description": {"identifier": f"{NS}:cave_glowcap_single"}, "places_block": f"{NS}:glowcap",
        "enforce_placement_rules": True, "enforce_survivability_rules": True,
        "may_replace": ["minecraft:air"], "may_attach_to": {"min_sides_must_attach": 1, "bottom": CAVE_SOIL}}})
    write(os.path.join(BP, "feature_rules", "cave_glowcap_rule.json"), {"format_version": "1.13.0", "minecraft:feature_rules": {
        "description": {"identifier": f"{NS}:cave_glowcap_rule", "places_feature": f"{NS}:cave_glowcap_single"},
        "conditions": {"placement_pass": "underground_pass",
                       "minecraft:biome_filter": [{"test": "has_biome_tag", "operator": "==", "value": "overworld"}]},
        "distribution": {"iterations": 14, "scatter_chance": {"numerator": 1, "denominator": 3},
                         "x": {"distribution": "uniform", "extent": [0, 15]},
                         "y": {"distribution": "uniform", "extent": [-56, 30]},
                         "z": {"distribution": "uniform", "extent": [0, 15]}}}})

    # resource pack json ----------------------------------------------------------------------
    write(os.path.join(RP, "textures", "terrain_texture.json"), {"resource_pack_name": "bramble_and_bloom", "texture_name": "atlas.terrain", "padding": 8, "num_mip_levels": 4, "texture_data": terrain})
    write(os.path.join(RP, "textures", "item_texture.json"), {"resource_pack_name": "bramble_and_bloom", "texture_name": "atlas.items", "texture_data": item_tex})
    write(os.path.join(RP, "blocks.json"), blocks_rp)
    write(os.path.join(RP, "models", "blocks", "mortar.geo.json"), MORTAR_GEO)

    # languages -----------------------------------------------------------------------------
    lang_rp = [
        "## Bramble & Bloom",
        "pack.name=Bramble & Bloom",
        "pack.description=Forage wild herbs, berries and fungi, then grow and cook them at home.",
    ]
    for cid, c in CROPS.items():
        lang_rp.append(f"tile.{NS}:{cid}.name={c['display']}")
    lang_rp += [f"tile.{NS}:chanterelle.name=Chanterelle", f"tile.{NS}:glowcap.name=Glowcap", f"tile.{NS}:mortar.name=Mortar and Pestle"]
    for iid, s in ITEMS.items():
        lang_rp.append(f"item.{NS}:{iid}.name={s['name']}")
    lang_rp += LANG_UI
    lang_rp.append("")
    for p in (RP, BP):
        os.makedirs(os.path.join(p, "texts"), exist_ok=True)
        write(os.path.join(p, "texts", "languages.json"), ["en_US"])
    with open(os.path.join(RP, "texts", "en_US.lang"), "w", encoding="utf-8") as f:
        f.write("\n".join(lang_rp))
    with open(os.path.join(BP, "texts", "en_US.lang"), "w", encoding="utf-8") as f:
        f.write("pack.name=Bramble & Bloom\npack.description=Forage wild herbs, berries and fungi, then grow and cook them at home.\n")

# Mortar & pestle model (atlas: side 16x6 at 0,0 / top 10x10 at 0,6 / pestle 6x10 at 10,6)
def face(u, v, w, h):
    return {"uv": [u, v], "uv_size": [w, h]}
MORTAR_GEO = {"format_version": "1.12.0", "minecraft:geometry": [{
    "description": {"identifier": "geometry.bramble_mortar", "texture_width": 16, "texture_height": 16,
                    "visible_bounds_width": 2, "visible_bounds_height": 2, "visible_bounds_offset": [0, 0.5, 0]},
    "bones": [
        {"name": "bowl", "pivot": [0, 0, 0], "cubes": [
            {"origin": [-5, 0, -5], "size": [10, 6, 10], "uv": {
                "north": face(0, 0, 10, 6), "south": face(6, 0, 10, 6), "east": face(3, 0, 10, 6), "west": face(1, 0, 10, 6),
                "up": face(0, 6, 10, 10), "down": face(0, 6, 10, 10)}}]},
        {"name": "pestle", "parent": "bowl", "pivot": [0, 4, 0], "rotation": [0, 0, -22], "cubes": [
            {"origin": [-1, 4, -1], "size": [2, 8, 2], "uv": {
                "north": face(10, 6, 2, 8), "south": face(12, 6, 2, 8), "east": face(11, 6, 2, 8), "west": face(13, 6, 2, 8),
                "up": face(10, 6, 2, 2), "down": face(12, 14, 2, 2)}}]}]}]}

# ----------------------------------------------------------------------------------------------
def validate():
    errors = []
    def load(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    # 1) every json parses
    for base in (BP, RP):
        for dp, _, fs in os.walk(base):
            for fn in fs:
                if fn.endswith(".json"):
                    try:
                        load(os.path.join(dp, fn))
                    except Exception as e:
                        errors.append(f"bad json {fn}: {e}")
    blocks = {load(os.path.join(BP, "blocks", f))["minecraft:block"]["description"]["identifier"] for f in os.listdir(os.path.join(BP, "blocks"))}
    items = {load(os.path.join(BP, "items", f))["minecraft:item"]["description"]["identifier"] for f in os.listdir(os.path.join(BP, "items"))}
    known = blocks | items
    terrain = load(os.path.join(RP, "textures", "terrain_texture.json"))["texture_data"]
    itex = load(os.path.join(RP, "textures", "item_texture.json"))["texture_data"]
    lang = open(os.path.join(RP, "texts", "en_US.lang"), encoding="utf-8").read()
    def png(path):
        return os.path.isfile(os.path.join(RP, path + ".png"))
    for k, v in {**terrain, **itex}.items():
        if not png(v["textures"]):
            errors.append(f"missing texture file for {k}: {v['textures']}")
    feats = set()
    for f in os.listdir(os.path.join(BP, "features")):
        d = load(os.path.join(BP, "features", f))
        feats.add(list(d.values())[1]["description"]["identifier"])
    for f in os.listdir(os.path.join(BP, "features")):
        d = list(load(os.path.join(BP, "features", f)).values())[1]
        if "places_feature" in d and d["places_feature"] not in feats:
            errors.append(f"{f}: unknown feature {d['places_feature']}")
        if "places_feature" in d and "minecraft:scatter_feature" in load(os.path.join(BP, "features", f)):
            if "distribution" in d or "iterations" not in d:
                errors.append(f"{f}: scatter params must be top-level (game rejects a 'distribution' child)")
        ma = d.get("may_attach_to")
        if ma is not None:
            sides = [k for k in ma if k not in ("min_sides_must_attach", "auto_rotate")]
            if len(sides) < ma.get("min_sides_must_attach", 4):
                errors.append(f"{f}: may_attach_to lists {len(sides)} side(s) but min_sides_must_attach is {ma.get('min_sides_must_attach', 4)}")
        pb = d.get("places_block")
        if pb:
            n = pb["name"] if isinstance(pb, dict) else pb
            if n not in blocks:
                errors.append(f"{f}: unknown block {n}")
    for f in os.listdir(os.path.join(BP, "feature_rules")):
        d = load(os.path.join(BP, "feature_rules", f))["minecraft:feature_rules"]
        if d["description"]["places_feature"] not in feats:
            errors.append(f"{f}: unknown feature")
    for f in os.listdir(os.path.join(BP, "blocks")):
        b = load(os.path.join(BP, "blocks", f))["minecraft:block"]
        bid = b["description"]["identifier"]
        allc = [b["components"]] + [p["components"] for p in b.get("permutations", [])]
        for c in allc:
            m = c.get("minecraft:material_instances")
            if m:
                for inst in m.values():
                    if inst["texture"] not in terrain:
                        errors.append(f"{bid}: texture key {inst['texture']} not in terrain_texture.json")
            if "minecraft:loot" in c and not os.path.isfile(os.path.join(BP, c["minecraft:loot"])):
                errors.append(f"{bid}: missing loot {c['minecraft:loot']}")
            if ("minecraft:geometry" in c) != ("minecraft:material_instances" in c) and c is b["components"]:
                errors.append(f"{bid}: geometry and material_instances must be paired")
        if f"tile.{bid}.name=" not in lang:
            errors.append(f"missing lang tile.{bid}.name")
    for f in os.listdir(os.path.join(BP, "loot_tables", "blocks")):
        for pool in load(os.path.join(BP, "loot_tables", "blocks", f))["pools"]:
            for e in pool["entries"]:
                if e["name"] not in known:
                    errors.append(f"loot {f}: unknown item {e['name']}")
    for f in os.listdir(os.path.join(BP, "items")):
        it = load(os.path.join(BP, "items", f))["minecraft:item"]
        iid = it["description"]["identifier"]
        c = it["components"]
        if c["minecraft:icon"] not in itex:
            errors.append(f"{iid}: icon {c['minecraft:icon']} not in item_texture.json")
        if f"item.{iid}.name=" not in lang:
            errors.append(f"missing lang item.{iid}.name")
        bpl = c.get("minecraft:block_placer")
        if bpl and bpl["block"] not in blocks:
            errors.append(f"{iid}: block_placer -> unknown {bpl['block']}")
        if bpl and bpl.get("replace_block_item") and bpl["block"] != iid:
            errors.append(f"{iid}: replace_block_item needs matching ids")
    for f in os.listdir(os.path.join(BP, "recipes")):
        r = list(load(os.path.join(BP, "recipes", f)).values())[1]
        refs = [r["result"]["item"]] + [e["item"] for e in r.get("ingredients", []) if "item" in e] + [v["item"] for v in r.get("key", {}).values() if "item" in v]
        for x in refs:
            if x.startswith(NS + ":") and x not in known:
                errors.append(f"recipe {f}: unknown {x}")
    # script references: every bramble:* string in scripts must exist (items/blocks/components/properties)
    comps = set()
    for f in os.listdir(os.path.join(BP, "blocks")):
        comps |= {k for k in load(os.path.join(BP, "blocks", f))["minecraft:block"]["components"] if k.startswith(NS + ":")}
    for f in os.listdir(os.path.join(BP, "items")):
        comps |= {k for k in load(os.path.join(BP, "items", f))["minecraft:item"]["components"] if k.startswith(NS + ":")}
    src = ""
    for dp, _, fs in os.walk(os.path.join(BP, "scripts")):
        for fn in fs:
            src += open(os.path.join(dp, fn), encoding="utf-8").read()
    for c in comps:
        if f'"{c}"' not in src:
            errors.append(f"custom component {c} used in JSON but never registered in scripts")
    for ref in set(re.findall(r'"(bramble:[a-z_]+)"', src)):
        if ref not in known and ref not in comps and ref != f"{NS}:growth" and not ref.startswith(f"{NS}:p_"):
            errors.append(f"script references unknown id {ref}")
    for m in re.findall(r'textures/(?:items|blocks)/bramble/[a-z_]+', src):
        if not png(m):
            errors.append(f"script icon path missing: {m}")
    # vanilla ids: compare against @minecraft/vanilla-data (if installed; path via VANILLA_DATA)
    vd = os.environ.get("VANILLA_DATA")
    if vd and os.path.isdir(vd):
        known_v = set()
        for fn in ("mojang-block.d.ts", "mojang-item.d.ts"):
            known_v |= set(re.findall(r'"(minecraft:[a-z0-9_]+)"', open(os.path.join(vd, fn), encoding="utf-8").read()))
        texts = []
        for d in ("blocks", "items", "recipes", "features", "loot_tables"):
            for dp, _, fs in os.walk(os.path.join(BP, d)):
                for fn in fs:
                    texts.append(json.dumps(load(os.path.join(dp, fn))))
        for m in set(re.findall(r'"(minecraft:[a-z0-9_]+)"', " ".join(texts) + src)):
            if m in known_v:
                continue
            if re.match(r"minecraft:(block|item|recipe_|feature_rules|single_block_feature|scatter_feature|biome_filter|player|inventory|equippable|tags|is_tool|stone_crafting_materials|crop_growth_emitter|villager_happy|water_splash_particle)", m):
                continue
            if any(m == k for t in texts for k in re.findall(r'"(minecraft:[a-z_]+)":', t)):
                continue  # component names
            errors.append(f"unknown vanilla id {m}")
    return errors

def package():
    dist = os.path.join(ROOT, "dist")
    os.makedirs(dist, exist_ok=True)
    out = os.path.join(dist, "Bramble_and_Bloom.mcaddon")
    if os.path.exists(out):
        os.remove(out)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for base in (BP, RP):
            name = os.path.basename(base)
            for dp, _, fs in os.walk(base):
                for fn in sorted(fs):
                    full = os.path.join(dp, fn)
                    z.write(full, os.path.join(name, os.path.relpath(full, base)))
    return out

if __name__ == "__main__":
    build()
    errs = validate()
    for e in errs:
        print("ERROR:", e)
    print(f"validation: {len(errs)} error(s)")
    if errs:
        sys.exit(1)
    if "--package" in sys.argv:
        print("packaged:", package())
