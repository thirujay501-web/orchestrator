extends Node

signal session_found(host: String, port: int, message: String)
signal matchmaking_status(message: String)

var endpoint := ""
var session_id := ""
var player_count := 0
var heartbeat_timer: Timer

func _ready() -> void:
	endpoint = str(ProjectSettings.get_setting("sunken_grove/matchmaker_url", "http://127.0.0.1:8080")).trim_suffix("/")
	if OS.get_cmdline_user_args().has("--dedicated"):
		call_deferred("register_dedicated_server")

func find_session() -> void:
	if endpoint.is_empty():
		matchmaking_status.emit("Matchmaking URL is not configured.")
		return
	var req := HTTPRequest.new()
	req.timeout = 10.0
	add_child(req)
	req.request_completed.connect(func(result: int, code: int, headers: PackedStringArray, body: PackedByteArray) -> void:
		req.queue_free()
		if result != HTTPRequest.RESULT_SUCCESS or code != 200:
			matchmaking_status.emit("No public co-op session is available right now.")
			return
		var parsed: Variant = JSON.parse_string(body.get_string_from_utf8())
		if not parsed is Dictionary:
			matchmaking_status.emit("Matchmaker returned an invalid response.")
			return
		session_found.emit(str(parsed.get("host", "")), int(parsed.get("port", 2456)), "Found a public co-op world.")
	)
	var error := req.request(endpoint + "/sessions/find", PackedStringArray(["Accept: application/json"]), HTTPClient.METHOD_GET)
	if error != OK:
		req.queue_free()
		matchmaking_status.emit("Could not contact the matchmaking service.")

func set_player_count(value: int) -> void:
	player_count = clampi(value, 0, 8)

func register_dedicated_server() -> void:
	var secret := OS.get_environment("MATCHMAKER_SECRET")
	var public_host := OS.get_environment("PUBLIC_HOST")
	var server_endpoint := OS.get_environment("MATCHMAKER_URL").trim_suffix("/")
	if server_endpoint.is_empty() or secret.is_empty() or public_host.is_empty():
		push_warning("Dedicated server matchmaking is disabled: set MATCHMAKER_URL, MATCHMAKER_SECRET and PUBLIC_HOST.")
		return
	endpoint = server_endpoint
	_post_server("/sessions/register", secret, {"host": public_host, "port": 2456, "capacity": 7, "region": OS.get_environment("SERVER_REGION") if not OS.get_environment("SERVER_REGION").is_empty() else "ca-central"}, true)

func _post_server(path: String, secret: String, payload: Dictionary, registering: bool) -> void:
	var req := HTTPRequest.new()
	req.timeout = 10.0
	add_child(req)
	req.request_completed.connect(func(result: int, code: int, headers: PackedStringArray, body: PackedByteArray) -> void:
		req.queue_free()
		if result != HTTPRequest.RESULT_SUCCESS or code < 200 or code >= 300:
			push_warning("Matchmaker request failed: HTTP %d" % code)
			return
		if registering:
			var parsed: Variant = JSON.parse_string(body.get_string_from_utf8())
			if parsed is Dictionary:
				session_id = str(parsed.get("id", ""))
				if not session_id.is_empty():
					_start_heartbeat(secret)
	)
	var headers := PackedStringArray(["Content-Type: application/json", "Authorization: Bearer " + secret])
	var error := req.request(endpoint + path, headers, HTTPClient.METHOD_POST, JSON.stringify(payload))
	if error != OK:
		req.queue_free()
		push_warning("Could not start matchmaker request.")

func _start_heartbeat(secret: String) -> void:
	if heartbeat_timer == null:
		heartbeat_timer = Timer.new()
		heartbeat_timer.wait_time = 20.0
		heartbeat_timer.timeout.connect(func() -> void:
			if not session_id.is_empty():
				_post_server("/sessions/" + session_id + "/heartbeat", secret, {"players": player_count}, false)
		)
		add_child(heartbeat_timer)
	heartbeat_timer.start()
	matchmaking_status.emit("Dedicated server registered with matchmaking.")
