extends Node
class_name GroveDedicatedAccounts

signal peer_authenticated(peer_id: int, user_id: String)
signal peer_data_loaded(peer_id: int, data: Dictionary)
signal peer_auth_failed(peer_id: int, message: String)

const SUPABASE_URL := "https://xgpmbwifqufseshnzaen.supabase.co"
const SUPABASE_KEY := "sb_publishable_xheHOvcw6FPNNsOIdZYdOQ_Zrte06BO"
var sessions: Dictionary = {}

func verify_peer(peer_id: int, token: String) -> void:
	if peer_id <= 1 or token.length() < 100 or token.length() > 8192:
		peer_auth_failed.emit(peer_id, "Invalid account session token.")
		return
	if sessions.has(peer_id) and str(sessions[peer_id].get("token", "")) == token:
		return
	var req := HTTPRequest.new()
	req.timeout = 15.0
	add_child(req)
	req.request_completed.connect(func(result: int, code: int, headers: PackedStringArray, body: PackedByteArray) -> void:
		req.queue_free()
		if result != HTTPRequest.RESULT_SUCCESS or code != 200:
			peer_auth_failed.emit(peer_id, "Account token could not be verified by the game server.")
			return
		var parsed: Variant = JSON.parse_string(body.get_string_from_utf8())
		if not parsed is Dictionary or str(parsed.get("id", "")).is_empty():
			peer_auth_failed.emit(peer_id, "Supabase returned an invalid account identity.")
			return
		var user_id := str(parsed.get("id", ""))
		sessions[peer_id] = {"user_id": user_id, "token": token}
		peer_authenticated.emit(peer_id, user_id)
		_load_character(peer_id)
	)
	var headers := PackedStringArray(["apikey: " + SUPABASE_KEY, "Authorization: Bearer " + token, "Content-Type: application/json"])
	var error := req.request(SUPABASE_URL + "/auth/v1/user", headers, HTTPClient.METHOD_GET)
	if error != OK:
		req.queue_free()
		peer_auth_failed.emit(peer_id, "Could not contact the account service.")

func _load_character(peer_id: int) -> void:
	_request_peer(peer_id, "rest/v1/rpg_characters?select=name,level,xp,health,position_x,position_z,quest_state&limit=1", HTTPClient.METHOD_GET, null, "load_character")

func _load_quest(peer_id: int, data: Dictionary) -> void:
	var pending: Dictionary = data.duplicate(true)
	_pending_data[peer_id] = pending
	_request_peer(peer_id, "rest/v1/rpg_quest_progress?select=progress,status&quest_key=eq.clear_the_grove&limit=1", HTTPClient.METHOD_GET, null, "load_quest")

var _pending_data: Dictionary = {}

func _load_inventory(peer_id: int) -> void:
	_request_peer(peer_id, "rest/v1/rpg_inventory?select=item_key,quantity,metadata", HTTPClient.METHOD_GET, null, "load_inventory")

func _request_peer(peer_id: int, path: String, method: int, payload: Variant, action: String, extra_headers: Array = []) -> void:
	if not sessions.has(peer_id):
		return
	var req := HTTPRequest.new()
	req.timeout = 15.0
	add_child(req)
	req.request_completed.connect(func(result: int, code: int, headers: PackedStringArray, body: PackedByteArray) -> void:
		req.queue_free()
		if result != HTTPRequest.RESULT_SUCCESS or code < 200 or code >= 300:
			peer_auth_failed.emit(peer_id, "Account data request failed (%d)." % code)
			return
		var parsed: Variant = JSON.parse_string(body.get_string_from_utf8()) if body.size() > 0 else []
		match action:
			"load_character":
				var rows: Array = parsed if parsed is Array else []
				var character: Dictionary = rows[0] if not rows.is_empty() else {"name":"Wanderer","level":1,"xp":0,"health":100,"position_x":0.0,"position_z":8.0,"quest_state":"available"}
				_load_quest(peer_id, character)
			"load_quest":
				var rows: Array = parsed if parsed is Array else []
				var data: Dictionary = _pending_data.get(peer_id, {})
				data["kills"] = 0
				if not rows.is_empty():
					var progress: Dictionary = rows[0].get("progress", {})
					data["kills"] = int(progress.get("kills", 0))
				_pending_data[peer_id] = data
				_load_inventory(peer_id)
			"load_inventory":
				var rows: Array = parsed if parsed is Array else []
				var data: Dictionary = _pending_data.get(peer_id, {})
				var inventory := {"items": {"moss_bark":0,"iron_shard":0,"healing_tonic":2}, "equipment": {"weapon":"training_blade","armor":"trail_leathers"}, "gold":100, "class_id":"warrior", "story_flags":{}}
				for row in rows:
					var item_key := str(row.get("item_key", ""))
					if item_key == "wallet_equipment":
						var metadata: Dictionary = row.get("metadata", {})
						inventory["equipment"] = {"weapon":str(metadata.get("weapon","training_blade")),"armor":str(metadata.get("armor","trail_leathers"))}
						inventory["gold"] = int(metadata.get("gold", row.get("quantity",100)))
						inventory["class_id"] = str(metadata.get("class_id","warrior"))
						inventory["story_flags"] = metadata.get("story_flags", {})
					else:
						inventory["items"][item_key] = int(row.get("quantity",0))
				data["inventory"] = inventory
				peer_data_loaded.emit(peer_id, data)
	)
	var session: Dictionary = sessions[peer_id]
	var headers := PackedStringArray(["apikey: " + SUPABASE_KEY, "Authorization: Bearer " + str(session.token), "Content-Type: application/json"])
	for header in extra_headers:
		headers.append(str(header))
	var body := "" if payload == null else JSON.stringify(payload)
	var error := req.request(SUPABASE_URL + "/" + path, headers, method, body)
	if error != OK:
		req.queue_free()
		peer_auth_failed.emit(peer_id, "Could not start account data request.")

func save_peer(peer_id: int, character: Dictionary, quest_progress: Dictionary, inventory: Dictionary) -> void:
	if not sessions.has(peer_id):
		return
	var user_id := str(sessions[peer_id].user_id)
	var character_row := character.duplicate(true)
	character_row["user_id"] = user_id
	var quest_row := {"user_id":user_id,"quest_key":"clear_the_grove","status":"complete" if int(quest_progress.get("kills",0)) >= 3 else "active","progress":quest_progress}
	_request_peer(peer_id, "rest/v1/rpg_characters?on_conflict=user_id", HTTPClient.METHOD_POST, character_row, "save", ["Prefer: resolution=merge-duplicates,return=minimal"])
	_request_peer(peer_id, "rest/v1/rpg_quest_progress?on_conflict=user_id,quest_key", HTTPClient.METHOD_POST, quest_row, "save", ["Prefer: resolution=merge-duplicates,return=minimal"])
	var rows: Array = []
	var gear: Dictionary = inventory.get("equipment", {})
	var wallet := {"weapon":str(gear.get("weapon","training_blade")),"armor":str(gear.get("armor","trail_leathers")),"class_id":str(inventory.get("class_id","warrior")),"gold":clampi(int(inventory.get("gold",100)),0,2000000000),"story_flags":inventory.get("story_flags",{})}
	rows.append({"user_id":user_id,"item_key":"wallet_equipment","quantity":mini(wallet.gold,9999),"metadata":wallet})
	var items: Dictionary = inventory.get("items", {})
	for item_key in items.keys():
		rows.append({"user_id":user_id,"item_key":str(item_key),"quantity":clampi(int(items[item_key]),0,9999),"metadata":{}})
	_request_peer(peer_id, "rest/v1/rpg_inventory?on_conflict=user_id,item_key", HTTPClient.METHOD_POST, rows, "save", ["Prefer: resolution=merge-duplicates,return=minimal"])

func forget_peer(peer_id: int) -> void:
	sessions.erase(peer_id)
	_pending_data.erase(peer_id)
