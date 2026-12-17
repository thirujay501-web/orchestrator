#!/usr/bin/env python3
"""Fast repository contract checks for the Sunken Grove Godot project.

This does not replace Godot's parser/import/runtime checks. It catches broken
resource paths and drift between the class catalogue, scenes and project config.
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / "games" / "sunken-grove"
errors: list[str] = []

def require(condition: bool, message: str) -> None:
    if not condition:
        errors.append(message)

project = (GAME / "project.godot").read_text(encoding="utf-8")
catalog = (GAME / "scripts" / "class_catalog.gd").read_text(encoding="utf-8")
main = (GAME / "scripts" / "main.gd").read_text(encoding="utf-8")
player = (GAME / "scripts" / "player.gd").read_text(encoding="utf-8")
backend = (GAME / "scripts" / "supabase_backend.gd").read_text(encoding="utf-8")
matchmaker = (GAME / "matchmaker" / "server.mjs").read_text(encoding="utf-8")

require('run/main_scene="res://scenes/main.tscn"' in project, "main scene is not configured")
for autoload, resource in re.findall(r'^([A-Za-z0-9_]+)="\*res://([^"]+)"$', project, re.M):
    require((GAME / resource).is_file(), f"autoload {autoload} points to missing {resource}")

for source in GAME.rglob("*.gd"):
    content = source.read_text(encoding="utf-8")
    for resource in re.findall(r'(?:preload|load)\("res://([^"]+)"\)', content):
        require((GAME / resource).exists(), f"{source.relative_to(ROOT)} references missing {resource}")

for scene in GAME.rglob("*.tscn"):
    content = scene.read_text(encoding="utf-8")
    for resource in re.findall(r'path="res://([^"]+)"', content):
        require((GAME / resource).exists(), f"{scene.relative_to(ROOT)} references missing {resource}")

class_ids = re.findall(r'^\t"([a-z_]+)": \{\n\t\t"name":', catalog, re.M)
require(len(class_ids) == 15, f"expected 15 playable class definitions, found {len(class_ids)}")
for class_id in class_ids:
    match = re.search(r'^\t"' + re.escape(class_id) + r'": \{(.*?)(?=^\t"[a-z_]+": \{|^\})', catalog, re.M | re.S)
    require(match is not None, f"class block missing: {class_id}")
    if match:
        skills = re.search(r'"skills": \[(.*?)\n\t\t\]', match.group(1), re.S)
        count = len(re.findall(r'\{"name"', skills.group(1))) if skills else 0
        require(count == 4, f"{class_id} should have four skills, found {count}")

for class_id in class_ids:
    require(f'"class": "{class_id}"' in catalog, f"{class_id} has no class weapon entry")

require(main.count("if best_id in [101, 102, 103]:") >= 2, "both melee and skill kills must count only the three Sunken Grove guardians")
require('Vector3(82, 0, 70), 24' in main, "Hollow Regent should be staged inside the boss court")
require('Vector3(55, 0.1, 70)' in main, "dungeon entry spawn should be separated from the boss")
require("func _add_dungeon_wall" in main, "dungeon collision-wall helper is missing")
require("drowned_hollow_unlocked" in main and "hollow_regent_defeated" in main, "first chapter progression flags are missing")
require("Drowned Hollow is sealed" in main, "boss dungeon is not gated behind the guardian quest")
require("func _configure_weapon_silhouette" in player, "class-specific weapon silhouettes are missing")
require("guild_id" in backend and "guild_id" in matchmaker, "guild membership is not included in cloud save round trips")
require((GAME / "ART_BIBLE.md").is_file(), "original art and audio bible is missing")

if errors:
    print("Sunken Grove contract checks FAILED:")
    for error in errors:
        print(f" - {error}")
    sys.exit(1)

print(f"Sunken Grove contract checks passed: {len(class_ids)} classes, scene/autoload resources, quest and dungeon contracts.")
