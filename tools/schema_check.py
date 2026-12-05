#!/usr/bin/env python3
"""Validate generated blocks/items against Mojang's official JSON schemas (bedrock-samples metadata/json_schemas).
usage: python3 tools/schema_check.py <path-to-bedrock-samples>/metadata/json_schemas"""
import json, os, sys, urllib.parse
from jsonschema import Draft7Validator
from referencing import Registry, Resource

SCH = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BP = os.path.join(ROOT, "packs", "BrambleAndBloom_BP")

def retrieve(uri):
    path = urllib.parse.unquote(uri.split("#")[0])
    if path.startswith("/"):
        path = path[1:]
    with open(os.path.join(SCH, path), encoding="utf-8") as f:
        return Resource.from_contents(json.load(f))
registry = Registry(retrieve=retrieve)
def validator(rel):
    s = retrieve("/" + rel).contents
    return Draft7Validator(s, registry=registry)

checks = [("blocks", "minecraft:block", "server/block/1.26.60/Blocks.json"),
          ("items", "minecraft:item", "server/item/1.26.50/ItemDocument.json")]
bad = 0
for folder, key, schema in checks:
    v = validator(schema)
    for fn in sorted(os.listdir(os.path.join(BP, folder))):
        doc = json.load(open(os.path.join(BP, folder, fn)))
        inst = doc[key] if key in doc else doc
        for e in v.iter_errors(inst if "minecraft:item" not in schema else inst):
            bad += 1
            print(f"{folder}/{fn}: {'/'.join(map(str, e.absolute_path))}: {e.message[:300]}")
print("schema errors:", bad)
