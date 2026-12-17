extends Node
class_name GroveDedicatedAccounts

signal peer_authenticated(peer_id: int, user_id: String)
signal peer_data_loaded(peer_id: int, data: Dictionary)
signal peer_auth_failed(peer_id: int, message: String)

var sessions: Dictionary = {}
var matchmaker_url := ""
var matchmaker_secret := ""

func _ready() -> void:
	matchmaker_url = OS.get_environment("MATCHMAKER_URL").trim_suffix("/")
	matchmaker_secret = OS.get_environment("MATCHMAKER_SECRET")

func verify_ticket(peer_id: int, ticket: String, session_id: String) -> void:
	if peer_id <= 1 or ticket.length() < 24 or ticket.length() > 128 or session_id.is_empty():
		peer_auth_failed.emit(peer_id, "Invalid one-time account ticket.")
		return
	if matchmaker_url.is_empty() or matchmaker_secret.is_empty():
		peer_auth_failed.emit(peer_id, "Dedicated account gateway is not configured.")
		return
	_gateway_request(peer_id, "/sessions/" + session_id + "/tickets/consume", {"ticket": ticket, "peer_id": peer_id}, "consume", session_id)

func _load_peer(peer_id: int) -> void:
	if not sessions.has(peer_id):
		return
	var session_id := str(sessions[peer_id].get("session_id", ""))
	_gateway_request(peer_id, "/sessions/" + session_id + "/accounts/" + str(peer_id) + "/load", {}, "load", session_id)

func _gateway_request(peer_id: int, path: String, payload: Dictionary, action: String, session_id: String) -> void:
	var req := HTTPRequest.new()
	req.timeout = 20.0
	add_child(req)
	req.request_completed.connect(func(result: int, code: int, headers: PackedStringArray, body: PackedByteArray) -> void:
		req.queue_free()
		if result != HTTPRequest.RESULT_SUCCESS or code < 200 or code >= 300:
			var message := "Account gateway request failed (HTTP %d)." % code
			if body.size() > 0:
				var error_data: Variant = JSON.parse_string(body.get_string_from_utf8())
				if error_data is Dictionary:
					message = str(error_data.get("error", message))
			peer_auth_failed.emit(peer_id, message)
			return
		var parsed: Variant = JSON.parse_string(body.get_string_from_utf8()) if body.size() > 0 else {}
		if not parsed is Dictionary:
			peer_auth_failed.emit(peer_id, "Account gateway returned invalid data.")
			return
		match action:
			"consume":
				var user_id := str(parsed.get("user_id", ""))
				if user_id.is_empty():
					peer_auth_failed.emit(peer_id, "Join ticket did not resolve to an account.")
					return
				sessions[peer_id] = {"user_id": user_id, "session_id": session_id}
				peer_authenticated.emit(peer_id, user_id)
				_load_peer(peer_id)
			"load":
				var character: Dictionary = parsed.get("character", {})
				var quest: Dictionary = parsed.get("quest_progress", {"kills": 0})
				character["kills"] = int(quest.get("kills", 0))
				character["inventory"] = parsed.get("inventory", {})
				peer_data_loaded.emit(peer_id, character)
			"save":
				pass
	)
	var headers := PackedStringArray(["Authorization: Bearer " + matchmaker_secret, "Content-Type: application/json"])
	var error := req.request(matchmaker_url + path, headers, HTTPClient.METHOD_POST, JSON.stringify(payload))
	if error != OK:
		req.queue_free()
		peer_auth_failed.emit(peer_id, "Could not contact the dedicated account gateway.")

func save_peer(peer_id: int, character: Dictionary, quest_progress: Dictionary, inventory: Dictionary) -> void:
	if not sessions.has(peer_id):
		return
	var session_id := str(sessions[peer_id].get("session_id", ""))
	var payload := {"character": character, "quest_progress": quest_progress, "inventory": inventory}
	_gateway_request(peer_id, "/sessions/" + session_id + "/accounts/" + str(peer_id) + "/save", payload, "save", session_id)

func forget_peer(peer_id: int) -> void:
	if sessions.has(peer_id):
		var session_id := str(sessions[peer_id].get("session_id", ""))
		_gateway_request(peer_id, "/sessions/" + session_id + "/accounts/" + str(peer_id) + "/leave", {}, "leave", session_id)
	sessions.erase(peer_id)
