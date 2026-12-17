extends Node
class_name GroveClassCatalog

# Original class implementations using DragonFable's class breadth and role diversity
# as inspiration. No DragonFable code, skill text, art, or character assets are used.

const CLASSES := {
	"warrior": {
		"name": "Warrior", "role": "Vanguard", "unlock": 1, "health": 125, "power": 1.0, "speed": 1.0, "resource": "Resolve",
		"lore": "A disciplined frontline fighter built around combos, guard breaks and endurance.",
		"skills": [
			{"name": "Crescent Cut", "cost": 0, "cooldown": 2, "power": 1.35, "kind": "strike", "description": "A fast sweeping blade attack."},
			{"name": "Iron Guard", "cost": 20, "cooldown": 8, "power": 0.0, "kind": "guard", "description": "Reduce incoming damage for a short time."},
			{"name": "Rising Breaker", "cost": 35, "cooldown": 12, "power": 2.2, "kind": "strike", "description": "A heavy stagger attack."},
			{"name": "Warrior's Resolve", "cost": 50, "cooldown": 24, "power": 0.0, "kind": "heal", "description": "Recover vitality and cleanse stagger."}
		]
	},
	"mage": {
		"name": "Mage", "role": "Elementalist", "unlock": 1, "health": 90, "power": 1.25, "speed": 1.0, "resource": "Aether",
		"lore": "A ranged spellcaster who combines elemental bursts with control magic.",
		"skills": [
			{"name": "Ember Lance", "cost": 15, "cooldown": 3, "power": 1.6, "kind": "magic", "description": "Launch a focused fire bolt."},
			{"name": "Rime Bind", "cost": 25, "cooldown": 9, "power": 0.9, "kind": "root", "description": "Damage and briefly slow a target."},
			{"name": "Storm Arc", "cost": 40, "cooldown": 14, "power": 2.0, "kind": "magic", "description": "Unleash a crackling lightning burst."},
			{"name": "Aether Well", "cost": 0, "cooldown": 22, "power": 0.0, "kind": "resource", "description": "Restore aether over time."}
		]
	},
	"rogue": {
		"name": "Rogue", "role": "Skirmisher", "unlock": 1, "health": 95, "power": 1.1, "speed": 1.18, "resource": "Focus",
		"lore": "A mobile duelist who relies on evasion, precision and chained strikes.",
		"skills": [
			{"name": "Twin Fang", "cost": 10, "cooldown": 2, "power": 1.5, "kind": "strike", "description": "A rapid two-part attack."},
			{"name": "Veilstep", "cost": 20, "cooldown": 10, "power": 0.0, "kind": "evade", "description": "Briefly evade attacks and reposition."},
			{"name": "Venom Mark", "cost": 25, "cooldown": 12, "power": 1.2, "kind": "dot", "description": "Mark a foe with lingering poison."},
			{"name": "Executioner's Rhythm", "cost": 45, "cooldown": 22, "power": 2.5, "kind": "strike", "description": "A high-risk finishing flurry."}
		]
	},
	"dragon_lord": {
		"name": "Dragon Lord", "role": "Draconic Champion", "unlock": 5, "health": 115, "power": 1.2, "speed": 1.0, "resource": "Dragonfire",
		"lore": "A bonded champion who channels draconic force into escalating attacks.",
		"skills": [
			{"name": "Scale Rend", "cost": 15, "cooldown": 3, "power": 1.7, "kind": "strike", "description": "A forceful draconic weapon strike."},
			{"name": "Wyrm's Aegis", "cost": 25, "cooldown": 10, "power": 0.0, "kind": "guard", "description": "Wrap yourself in hardened scales."},
			{"name": "Dragonfire Surge", "cost": 40, "cooldown": 14, "power": 2.3, "kind": "magic", "description": "Unleash a cone of primal flame."},
			{"name": "Heart of the Wyrm", "cost": 60, "cooldown": 26, "power": 3.0, "kind": "strike", "description": "Spend stored Dragonfire on a devastating blow."}
		]
	},
	"paladin": {
		"name": "Paladin", "role": "Warden", "unlock": 8, "health": 120, "power": 0.95, "speed": 0.98, "resource": "Conviction",
		"lore": "A radiant protector who sustains allies and punishes corrupted creatures.",
		"skills": [
			{"name": "Dawnbrand", "cost": 15, "cooldown": 3, "power": 1.4, "kind": "magic", "description": "Strike with focused radiant force."},
			{"name": "Sanctuary", "cost": 25, "cooldown": 12, "power": 0.0, "kind": "heal", "description": "Restore vitality to yourself."},
			{"name": "Oathwall", "cost": 35, "cooldown": 16, "power": 0.0, "kind": "guard", "description": "Raise a protective ward."},
			{"name": "Judgement", "cost": 55, "cooldown": 25, "power": 2.6, "kind": "magic", "description": "Smite a corrupted target."}
		]
	},
	"necromancer": {
		"name": "Necromancer", "role": "Soul Binder", "unlock": 10, "health": 100, "power": 1.15, "speed": 0.96, "resource": "Grave",
		"lore": "A forbidden scholar who binds echoes and wears down enemies over time.",
		"skills": [
			{"name": "Grave Bolt", "cost": 15, "cooldown": 3, "power": 1.45, "kind": "magic", "description": "A shard of condensed grave energy."},
			{"name": "Wraithbound", "cost": 25, "cooldown": 14, "power": 1.0, "kind": "summon", "description": "Call a brief spectral ally."},
			{"name": "Withering Seal", "cost": 35, "cooldown": 12, "power": 1.0, "kind": "dot", "description": "Sap an enemy's strength."},
			{"name": "Pale Harvest", "cost": 55, "cooldown": 24, "power": 2.4, "kind": "drain", "description": "Damage a foe and reclaim vitality."}
		]
	},
	"ranger": {
		"name": "Ranger", "role": "Pathfinder", "unlock": 5, "health": 105, "power": 1.05, "speed": 1.12, "resource": "Instinct",
		"lore": "A trail hunter who controls distance with precise shots and snares.",
		"skills": [
			{"name": "Piercing Shot", "cost": 10, "cooldown": 2, "power": 1.55, "kind": "ranged", "description": "A precise long-range shot."},
			{"name": "Bramble Snare", "cost": 20, "cooldown": 10, "power": 0.8, "kind": "root", "description": "Trap a target in thorny roots."},
			{"name": "Hunter's Mark", "cost": 25, "cooldown": 12, "power": 0.0, "kind": "mark", "description": "Expose a target's weak point."},
			{"name": "Storm of Arrows", "cost": 50, "cooldown": 24, "power": 2.5, "kind": "ranged", "description": "Rain arrows over a wide area."}
		]
	},
	"soulweaver": {
		"name": "Soulweaver", "role": "Spirit Channeler", "unlock": 12, "health": 100, "power": 1.1, "speed": 1.0, "resource": "Resonance",
		"lore": "A mystic who links spirit and steel to convert aggression into survival.",
		"skills": [
			{"name": "Soul Thread", "cost": 15, "cooldown": 3, "power": 1.5, "kind": "magic", "description": "A tethering strike of spirit energy."},
			{"name": "Echo Guard", "cost": 25, "cooldown": 10, "power": 0.0, "kind": "guard", "description": "A spirit echo absorbs a portion of damage."},
			{"name": "Life Resonance", "cost": 35, "cooldown": 14, "power": 1.2, "kind": "drain", "description": "Damage and restore a portion of vitality."},
			{"name": "Astral Convergence", "cost": 55, "cooldown": 26, "power": 2.7, "kind": "magic", "description": "Unite with a spirit echo for a burst."}
		]
	},
	"deathknight": {
		"name": "DeathKnight", "role": "Grave Vanguard", "unlock": 14, "health": 120, "power": 1.18, "speed": 0.94, "resource": "Dread",
		"lore": "A fallen champion who turns wounds and fear into relentless force.",
		"skills": [
			{"name":"Gravecleaver","cost":15,"cooldown":3,"power":1.65,"kind":"strike","description":"A heavy blow charged with grave energy."},
			{"name":"Dread Mantle","cost":25,"cooldown":12,"power":0.0,"kind":"guard","description":"Harden yourself against incoming attacks."},
			{"name":"Siphon Wound","cost":35,"cooldown":14,"power":1.25,"kind":"drain","description":"Steal vitality from a marked foe."},
			{"name":"Last Oath","cost":55,"cooldown":26,"power":2.8,"kind":"strike","description":"A desperate execution strike."}
		]
	},
	"ninja": {
		"name": "Ninja", "role": "Shadow Striker", "unlock": 6, "health": 90, "power": 1.12, "speed": 1.22, "resource": "Ki",
		"lore": "A swift infiltrator who vanishes between precise strikes.",
		"skills": [
			{"name":"Silent Draw","cost":10,"cooldown":2,"power":1.55,"kind":"strike","description":"A quick opening cut."},
			{"name":"Smoke Veil","cost":20,"cooldown":10,"power":0.0,"kind":"evade","description":"Vanish and reposition behind danger."},
			{"name":"Needle Fan","cost":30,"cooldown":12,"power":1.45,"kind":"ranged","description":"A fan of razor-sharp projectiles."},
			{"name":"Moonless Step","cost":45,"cooldown":22,"power":2.5,"kind":"strike","description":"A rapid shadow-chain finisher."}
		]
	},
	"pirate": {
		"name": "Pirate", "role": "Corsair", "unlock": 6, "health": 105, "power": 1.08, "speed": 1.06, "resource": "Momentum",
		"lore": "A daring close-range fighter who mixes feints, powder and opportunism.",
		"skills": [
			{"name":"Cutlass Rush","cost":10,"cooldown":3,"power":1.5,"kind":"strike","description":"A driving cutlass assault."},
			{"name":"Powder Flash","cost":20,"cooldown":10,"power":1.1,"kind":"ranged","description":"A close-range burst that disrupts a foe."},
			{"name":"Dirty Feint","cost":25,"cooldown":12,"power":0.0,"kind":"guard","description":"Avoid a counter and prepare a riposte."},
			{"name":"Broadside","cost":50,"cooldown":24,"power":2.6,"kind":"ranged","description":"A powerful powder volley."}
		]
	},
	"technomancer": {
		"name": "Technomancer", "role": "Arcane Engineer", "unlock": 8, "health": 100, "power": 1.12, "speed": 1.0, "resource": "Charge",
		"lore": "A battlefield inventor who turns crafted devices into arcane weapons.",
		"skills": [
			{"name":"Spark Driver","cost":15,"cooldown":3,"power":1.55,"kind":"magic","description":"Fire a focused arcane bolt."},
			{"name":"Aegis Drone","cost":25,"cooldown":12,"power":0.0,"kind":"guard","description":"Deploy a short-lived defensive device."},
			{"name":"Pulse Mine","cost":35,"cooldown":14,"power":1.7,"kind":"ranged","description":"Detonate a charged mine near a target."},
			{"name":"Overclock","cost":0,"cooldown":24,"power":0.0,"kind":"resource","description":"Restore charge and accelerate your next cycle."}
		]
	},
	"dragonslayer": {
		"name": "DragonSlayer", "role": "Wyrm Hunter", "unlock": 10, "health": 110, "power": 1.2, "speed": 1.02, "resource": "Resolve",
		"lore": "A specialist trained to read colossal foes and strike their exposed weaknesses.",
		"skills": [
			{"name":"Scale Splitter","cost":15,"cooldown":3,"power":1.7,"kind":"strike","description":"A precise blow against plated enemies."},
			{"name":"Wyrm Read","cost":20,"cooldown":10,"power":0.0,"kind":"mark","description":"Expose a target's vulnerable point."},
			{"name":"Trophy Guard","cost":30,"cooldown":12,"power":0.0,"kind":"guard","description":"Brace against a monster's retaliation."},
			{"name":"Heartseeker","cost":55,"cooldown":24,"power":2.8,"kind":"strike","description":"A focused finishing strike."}
		]
	},
	"guardian": {
		"name": "Guardian", "role": "Bulwark", "unlock": 8, "health": 130, "power": 0.95, "speed": 0.92, "resource": "Vigil",
		"lore": "A sworn defender who anchors a party and absorbs punishing blows.",
		"skills": [
			{"name":"Sentinel Bash","cost":10,"cooldown":3,"power":1.35,"kind":"strike","description":"A shield-led stagger."},
			{"name":"Aegis Wall","cost":20,"cooldown":10,"power":0.0,"kind":"guard","description":"Reduce incoming damage."},
			{"name":"Vigil Mend","cost":35,"cooldown":16,"power":0.0,"kind":"heal","description":"Restore your vitality."},
			{"name":"Oathbreaker","cost":50,"cooldown":24,"power":2.4,"kind":"strike","description":"A heavy counterattack."}
		]
	},
	"dragonrider": {
		"name": "DragonRider", "role": "Sky Lancer", "unlock": 12, "health": 110, "power": 1.16, "speed": 1.12, "resource": "Flight",
		"lore": "A swift aerial champion who channels a bonded drake's momentum.",
		"skills": [
			{"name":"Dive Lance","cost":15,"cooldown":3,"power":1.65,"kind":"strike","description":"A high-speed diving thrust."},
			{"name":"Wing Guard","cost":25,"cooldown":10,"power":0.0,"kind":"guard","description":"Deflect a blow with a sweeping guard."},
			{"name":"Drakefire Bolt","cost":35,"cooldown":12,"power":1.7,"kind":"magic","description":"A focused drakefire projectile."},
			{"name":"Skyfall","cost":55,"cooldown":25,"power":2.8,"kind":"strike","description":"A devastating descending assault."}
		]
	}
}

const WEAPONS := {
	"training_blade": {"name": "Wayfarer Blade", "slot": "weapon", "power": 2, "price": 0, "class": "warrior"},
	"ash_staff": {"name": "Ashwood Staff", "slot": "weapon", "power": 3, "price": 90, "class": "mage"},
	"reed_daggers": {"name": "Reedglass Daggers", "slot": "weapon", "power": 2, "price": 85, "class": "rogue"},
	"scale_glaive": {"name": "Scale-forged Glaive", "slot": "weapon", "power": 4, "price": 180, "class": "dragon_lord"},
	"sunward_mace": {"name": "Sunward Mace", "slot": "weapon", "power": 3, "price": 140, "class": "paladin"},
	"grave_focus": {"name": "Graveglass Focus", "slot": "weapon", "power": 3, "price": 150, "class": "necromancer"},
	"longbow": {"name": "Mosswood Longbow", "slot": "weapon", "power": 3, "price": 125, "class": "ranger"},
	"spirit_blade": {"name": "Resonant Spiritblade", "slot": "weapon", "power": 3, "price": 155, "class": "soulweaver"},
	"grave_sword": {"name": "Gravebound Greatsword", "slot": "weapon", "power": 4, "price": 190, "class": "deathknight"},
	"shadow_katana": {"name": "Duskleaf Katana", "slot": "weapon", "power": 3, "price": 135, "class": "ninja"},
	"corsair_cutlass": {"name": "Corsair Cutlass", "slot": "weapon", "power": 3, "price": 130, "class": "pirate"},
	"arc_driver": {"name": "Arc Driver", "slot": "weapon", "power": 4, "price": 175, "class": "technomancer"},
	"wyrm_bane": {"name": "Wyrmbane Pike", "slot": "weapon", "power": 4, "price": 180, "class": "dragonslayer"},
	"guardian_aegis": {"name": "Guardian Aegis", "slot": "weapon", "power": 3, "price": 160, "class": "guardian"},
	"drake_lance": {"name": "Drakebound Lance", "slot": "weapon", "power": 4, "price": 185, "class": "dragonrider"}
}

const ARMOR := {
	"trail_leathers": {"name": "Trail Leathers", "slot": "armor", "defense": 2, "price": 0},
	"moss_guard": {"name": "Mossguard Cuirass", "slot": "armor", "defense": 5, "price": 120},
	"watch_armor": {"name": "Watchtower Plate", "slot": "armor", "defense": 8, "price": 240}
}

func get_class(class_id: String) -> Dictionary:
	return CLASSES.get(class_id, CLASSES["warrior"]).duplicate(true)

func is_unlocked(class_id: String, level: int, story_flags: Dictionary = {}) -> bool:
	if not CLASSES.has(class_id):
		return false
	var entry: Dictionary = CLASSES[class_id]
	if level < int(entry.unlock):
		return false
	if class_id == "dragon_lord":
		return bool(story_flags.get("wyrm_oath", false))
	if class_id == "dragonrider":
		return bool(story_flags.get("dragon_rider", false))
	if class_id == "dragonslayer":
		return bool(story_flags.get("dragon_slayer", false))
	if class_id == "guardian":
		return bool(story_flags.get("guardian_oath", false))
	if class_id == "deathknight":
		return bool(story_flags.get("death_oath", false))
	if class_id == "ninja":
		return bool(story_flags.get("ninja_path", false))
	if class_id == "pirate":
		return bool(story_flags.get("pirate_crew", false))
	if class_id == "technomancer":
		return bool(story_flags.get("tech_path", false))
	if class_id == "paladin":
		return bool(story_flags.get("dawn_vow", false))
	if class_id == "necromancer":
		return bool(story_flags.get("grave_secret", false))
	if class_id == "soulweaver":
		return bool(story_flags.get("spirit_bond", false))
	return true

func get_skill(class_id: String, index: int) -> Dictionary:
	var entry := get_class(class_id)
	var skills: Array = entry.skills
	return skills[clampi(index, 0, skills.size() - 1)].duplicate(true)

func class_ids() -> Array:
	return CLASSES.keys()
