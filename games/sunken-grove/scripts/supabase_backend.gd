extends Node
class_name SupabaseBackend

signal auth_status_changed(ready: bool, message: String)
signal character_loaded(data: Dictionary)
signal save_status_changed(ok: bool, message: String)
signal inventory_loaded(data: Dictionary)

const SUPABASE_URL := "https://xgpmbwifqufseshnzaen.supabase.co"
const SUPABASE_KEY := "sb_publishable_xheHOvcw6FPNNsOIdZYdOQ_Zrte06BO"
const SESSION_PATH := "user://sunken_grove_session.cfg"

var access_token := ""
var refresh_token := ""
var user_id := ""
var _character_id := ""
var _display_name := "Wanderer"
var _pending_character: Dictionary = {}
var refresh_timer: Timer

func _ready() -> void:
	refresh_timer = Timer.new()
	refresh_timer.one_shot = true
	refresh_timer.timeout.connect(_refresh_access_token)
	add_child(refresh_timer)
	_restore_session()

func sign_up(email: String, password: String) -> void:
	if email.strip_edges().is_empty() or password.length() < 8:
		auth_status_changed.emit(false, "Enter a valid email and a password of at least 8 characters.")
		return
	_send("auth/v1/signup", HTTPClient.METHOD_POST, {"email": email.strip_edges(), "password": password}, false, "signup")

func sign_in(email: String, password: String) -> void:
	if email.strip_edges().is_empty() or password.is_empty():
		auth_status_changed.emit(false, "Enter your email and password.")
		return
	_send("auth/v1/token?grant_type=password", HTTPClient.METHOD_POST, {"email": email.strip_edges(), "password": password}, false, "signin")

func sign_out() -> void:
	if not access_token.is_empty():
		_send("auth/v1/logout", HTTPClient.METHOD_POST, {}, true, "logout")
	_clear_session()
	auth_status_changed.emit(false, "Signed out. Local co-op remains available.")

func load_character() -> void:
	if user_id.is_empty() or access_token.is_empty():
		return
	_send("rest/v1/rpg_characters?select=id,name,level,xp,health,position_x,position_z,quest_state,stalker_defeated&limit=1", HTTPClient.METHOD_GET, null, true, "load_character")

func save_character(name: String, level: int, total_xp: int, health: int, position: Vector3, kills: int) -> void:
	if user_id.is_empty() or access_token.is_empty():
		return
	var safe_level := clampi(level, 1, 1000)
	var safe_xp := clampi(total_xp % 100, 0, 99)
	var payload := {
		"user_id": user_id,
		"name": name.strip_edges().substr(0, 18) if not name.strip_edges().is_empty() else "Wanderer",
		"level": safe_level,
		"xp": safe_xp,
		"health": clampi(health, 0, 100),
		"position_x": clampf(position.x, -10000.0, 10000.0),
		"position_z": clampf(position.z, -10000.0, 10000.0),
		"quest_state": "complete" if kills >= 3 else "active",
		"stalker_defeated": kills >= 3
	}
	_send("rest/v1/rpg_characters?on_conflict=user_id", HTTPClient.METHOD_POST, payload, true, "save_character", ["Prefer: resolution=merge-duplicates,return=representation"])
	var quest_payload := {"user_id": user_id, "quest_key": "clear_the_grove", "status": "complete" if kills >= 3 else "active", "progress": {"kills": clampi(kills, 0, 3)}}
	_send("rest/v1/rpg_quest_progress?on_conflict=user_id,quest_key", HTTPClient.METHOD_POST, quest_payload, true, "save_quest", ["Prefer: resolution=merge-duplicates,return=minimal"])

func _refresh_access_token() -> void:
	if not refresh_token.is_empty():
		_send("auth/v1/token?grant_type=refresh_token", HTTPClient.METHOD_POST, {"refresh_token": refresh_token}, false, "refresh")

func _schedule_refresh(expires_in: int) -> void:
	if is_instance_valid(refresh_timer):
		refresh_timer.start(float(maxi(60, expires_in - 120)))

func _restore_session() -> void:
	var config := ConfigFile.new()
	if config.load(SESSION_PATH) != OK:
		return
	refresh_token = str(config.get_value("auth", "refresh_token", ""))
	if not refresh_token.is_empty():
		_send("auth/v1/token?grant_type=refresh_token", HTTPClient.METHOD_POST, {"refresh_token": refresh_token}, false, "refresh")

func _send(path: String, method: int, payload: Variant, authenticated: bool, action: String, extra_headers: Array = []) -> void:
	var request_node := HTTPRequest.new()
	request_node.timeout = 20.0
	add_child(request_node)
	var headers := PackedStringArray(["apikey: " + SUPABASE_KEY, "Content-Type: application/json"])
	if authenticated and not access_token.is_empty():
		headers.append("Authorization: Bearer " + access_token)
	for header in extra_headers:
		headers.append(str(header))
	var body := "" if payload == null else JSON.stringify(payload)
	var callback := func(result: int, response_code: int, response_headers: PackedStringArray, response_body: PackedByteArray) -> void:
		_on_request_completed(result, response_code, response_body, request_node, action)
	request_node.request_completed.connect(callback)
	var error := request_node.request(SUPABASE_URL + "/" + path, headers, method, body)
	if error != OK:
		request_node.queue_free()
		var message := "Could not start cloud request (%s)." % error
		if action.begins_with("save"):
			save_status_changed.emit(false, message)
		else:
			auth_status_changed.emit(false, message)

func _on_request_completed(result: int, response_code: int, body: PackedByteArray, request_node: HTTPRequest, action: String) -> void:
	request_node.queue_free()
	var parsed: Variant = {}
	if body.size() > 0:
		parsed = JSON.parse_string(body.get_string_from_utf8())
	if result != HTTPRequest.RESULT_SUCCESS or response_code < 200 or response_code >= 300:
		var message := "Cloud request failed (HTTP %d)." % response_code
		if parsed is Dictionary:
			message = str(parsed.get("msg", parsed.get("message", parsed.get("error_description", message))))
		if action.begins_with("save"):
			save_status_changed.emit(false, message)
		else:
			auth_status_changed.emit(false, message)
		return
	match action:
		"signup", "signin", "refresh":
			if not parsed is Dictionary or not parsed.has("access_token"):
				auth_status_changed.emit(false, "Account created. Check your email to confirm it, then sign in.")
				return
			_accept_session(parsed)
		"load_character":
			var rows: Array = parsed if parsed is Array else []
			if rows.is_empty():
				_create_default_character()
			else:
				_pending_character = rows[0]
				_character_id = str(_pending_character.get("id", ""))
				_load_quest_progress()
		"create_character":
			var rows: Array = parsed if parsed is Array else []
			if not rows.is_empty():
				_pending_character = rows[0]
				_character_id = str(_pending_character.get("id", ""))
			_load_quest_progress()
			save_status_changed.emit(true, "Character created in cloud.")
		"load_quest":
			var quest_rows: Array = parsed if parsed is Array else []
			if not quest_rows.is_empty():
				var progress: Dictionary = quest_rows[0].get("progress", {})
				_pending_character["kills"] = int(progress.get("kills", 0))
			else:
				_pending_character["kills"] = 0
			_load_inventory()
		"load_inventory":
			var inventory_rows: Array = parsed if parsed is Array else []
			var inventory_data := {"items": {"moss_bark": 0, "iron_shard": 0, "healing_tonic": 2}, "equipment": {"weapon": "training_blade", "armor": "trail_leathers"}, "gold": 100, "class_id": "warrior", "story_flags": {}, "guild_id": ""}
			for row in inventory_rows:
				var item_key := str(row.get("item_key", ""))
				if item_key == "wallet_equipment":
					var metadata: Dictionary = row.get("metadata", {})
					inventory_data["equipment"] = {"weapon": str(metadata.get("weapon", "training_blade")), "armor": str(metadata.get("armor", "trail_leathers"))}
					inventory_data["gold"] = int(metadata.get("gold", row.get("quantity", 100)))
					inventory_data["class_id"] = str(metadata.get("class_id", "warrior"))
					inventory_data["story_flags"] = metadata.get("story_flags", {})
					inventory_data["guild_id"] = str(metadata.get("guild_id", ""))
				else:
					inventory_data["items"][item_key] = int(row.get("quantity", 0))
			inventory_loaded.emit(inventory_data)
			character_loaded.emit(_pending_character)
			auth_status_changed.emit(true, "Cloud character, quest and inventory loaded.")
		"save_character", "save_quest", "save_inventory":
			save_status_changed.emit(true, "Character and quest progress saved to cloud.")
		"logout":
			auth_status_changed.emit(false, "Signed out.")

func _accept_session(data: Dictionary) -> void:
	access_token = str(data.get("access_token", ""))
	refresh_token = str(data.get("refresh_token", refresh_token))
	var user: Dictionary = data.get("user", {})
	user_id = str(user.get("id", ""))
	if access_token.is_empty() or user_id.is_empty():
		auth_status_changed.emit(false, "Authentication response was incomplete.")
		return
	var config := ConfigFile.new()
	config.set_value("auth", "refresh_token", refresh_token)
	config.save(SESSION_PATH)
	_schedule_refresh(int(data.get("expires_in", 3600)))
	auth_status_changed.emit(true, "Signed in · cloud character sync enabled.")
	load_character()

func _load_quest_progress() -> void:
	_send("rest/v1/rpg_quest_progress?select=progress,status&quest_key=eq.clear_the_grove&limit=1", HTTPClient.METHOD_GET, null, true, "load_quest")

func load_inventory() -> void:
	if user_id.is_empty():
		return
	_send("rest/v1/rpg_inventory?select=item_key,quantity,metadata", HTTPClient.METHOD_GET, null, true, "load_inventory")

func save_inventory(items: Dictionary, equipment: Dictionary, gold: int, class_id: String, story_flags: Dictionary, guild_id: String = "") -> void:
	if user_id.is_empty() or access_token.is_empty():
		return
	var wallet := {"weapon": str(equipment.get("weapon", "training_blade")), "armor": str(equipment.get("armor", "trail_leathers")), "class_id": class_id, "gold": clampi(gold, 0, 2000000000), "story_flags": story_flags, "guild_id": guild_id}
	var rows: Array = [{"user_id": user_id, "item_key": "wallet_equipment", "quantity": mini(gold, 9999), "metadata": wallet}]
	for item_key in items.keys():
		rows.append({"user_id": user_id, "item_key": str(item_key), "quantity": clampi(int(items[item_key]), 0, 9999), "metadata": {}})
	_send("rest/v1/rpg_inventory?on_conflict=user_id,item_key", HTTPClient.METHOD_POST, rows, true, "save_inventory", ["Prefer: resolution=merge-duplicates,return=minimal"])

func _create_default_character() -> void:
	var payload := {"user_id": user_id, "name": "Wanderer", "level": 1, "xp": 0, "health": 100, "position_x": 0.0, "position_z": 8.0, "quest_state": "available", "stalker_defeated": false}
	_send("rest/v1/rpg_characters", HTTPClient.METHOD_POST, payload, true, "create_character", ["Prefer: return=representation"])

func _clear_session() -> void:
	if is_instance_valid(refresh_timer):
		refresh_timer.stop()
	access_token = ""
	refresh_token = ""
	user_id = ""
	_character_id = ""
	var config := ConfigFile.new()
	config.save(SESSION_PATH)
