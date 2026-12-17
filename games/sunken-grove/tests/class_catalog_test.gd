extends SceneTree

func _initialize() -> void:
	call_deferred("_run")

func _run() -> void:
	var catalog := root.get_node_or_null("ClassData")
	if catalog == null:
		push_error("ClassData autoload is missing.")
		quit(1)
		return
	var ids: Array = catalog.class_ids()
	if ids.size() != 15:
		push_error("Expected 15 classes, got %d." % ids.size())
		quit(1)
		return
	for class_id in ids:
		var data: Dictionary = catalog.get_class(str(class_id))
		var skills: Array = data.get("skills", [])
		if skills.size() != 4:
			push_error("%s must define four skills." % class_id)
			quit(1)
			return
	for base_class in ["warrior", "mage", "rogue"]:
		if not catalog.is_unlocked(base_class, 1, {}):
			push_error("Starting class %s should be unlocked." % base_class)
			quit(1)
			return
	if catalog.is_unlocked("dragon_lord", 5, {}):
		push_error("Dragon Lord must require its story oath.")
		quit(1)
		return
	if not catalog.is_unlocked("dragon_lord", 5, {"wyrm_oath": true}):
		push_error("Dragon Lord should unlock after the Wyrm Oath.")
		quit(1)
		return
	print("Class catalogue runtime checks passed.")
	quit(0)
