extends Node3D

const PORT := 2456
const MAX_PLAYERS := 8
const PLAYER_SCENE := preload("res://scenes/player.tscn")
const WORLD_HALF_SIZE := 120.0

var avatars: Dictionary = {}
var pending_inputs: Dictionary = {}
var snapshot_clock := 0.0
var world_clock := 0.0
var status_label: Label
var address_input: LineEdit
var lobby_panel: PanelContainer
var world_label: Label
var interact_message: Label

func _ready() -> void:
	_build_world()
	_build_lobby()
	multiplayer.peer_connected.connect(_on_peer_connected)
	multiplayer.peer_disconnected.connect(_on_peer_disconnected)
	multiplayer.connected_to_server.connect(_on_connected_to_server)
	multiplayer.connection_failed.connect(_on_connection_failed)
	multiplayer.server_disconnected.connect(_on_server_disconnected)
	_spawn_avatar(1)
	_set_status("Offline · host a session or join a friend's address")

func _physics_process(delta: float) -> void:
	world_clock += delta
	_update_world_lighting(delta)
	if multiplayer.multiplayer_peer == null:
		return
	if multiplayer.is_server():
		for raw_id in avatars.keys():
			var peer_id := int(raw_id)
			var avatar: GrovePlayer = avatars[peer_id]
			var command: Dictionary = pending_inputs.get(peer_id, {})
			if peer_id == 1:
				command = _read_local_input()
			avatar.simulate(command.get("axis", Vector2.ZERO), command.get("jump", false), command.get("sprint", false), delta)
		snapshot_clock += delta
		if snapshot_clock >= 0.05:
			snapshot_clock = 0.0
			var snapshot: Array = []
			for raw_id in avatars.keys():
				var peer_id := int(raw_id)
				var avatar: GrovePlayer = avatars[peer_id]
				snapshot.append({"id": peer_id, "p": avatar.global_position, "r": avatar.rotation.y})
			rpc("receive_snapshot", snapshot)
	else:
		var local_axis := Input.get_vector("move_left", "move_right", "move_forward", "move_back")
		var jump_now := Input.is_action_just_pressed("jump")
		var sprint_now := Input.is_action_pressed("sprint")
		var local_id := multiplayer.get_unique_id()
		if avatars.has(local_id):
			(avatars[local_id] as GrovePlayer).simulate(local_axis, jump_now, sprint_now, delta)
		rpc_id(1, "submit_input", local_axis, jump_now, sprint_now)
		for raw_id in avatars.keys():
			var peer_id := int(raw_id)
			if peer_id != local_id:
				(avatars[peer_id] as GrovePlayer).interpolate_remote(delta)

func _read_local_input() -> Dictionary:
	return {
		"axis": Input.get_vector("move_left", "move_right", "move_forward", "move_back"),
		"jump": Input.is_action_just_pressed("jump"),
		"sprint": Input.is_action_pressed("sprint")
	}

func host_session() -> void:
	var enet := ENetMultiplayerPeer.new()
	var error := enet.create_server(PORT, MAX_PLAYERS - 1)
	if error != OK:
		_set_status("Could not host. ENet error: %s" % error)
		return
	multiplayer.multiplayer_peer = enet
	lobby_panel.hide()
	_set_status("Hosting · port %d · share your public IP with friends" % PORT)

func join_session() -> void:
	var host_address := address_input.text.strip_edges()
	if host_address.is_empty():
		_set_status("Enter the host's IP address first")
		return
	var enet := ENetMultiplayerPeer.new()
	var error := enet.create_client(host_address, PORT)
	if error != OK:
		_set_status("Could not connect. ENet error: %s" % error)
		return
	multiplayer.multiplayer_peer = enet
	_set_status("Connecting to %s:%d…" % [host_address, PORT])

func _on_connected_to_server() -> void:
	lobby_panel.hide()
	_set_status("Connected · loading shared grove")
	rpc_id(1, "request_roster")

func _on_connection_failed() -> void:
	multiplayer.multiplayer_peer = null
	_set_status("Connection failed · check the host address, port and firewall")

func _on_server_disconnected() -> void:
	_set_status("Host disconnected · session ended")
	multiplayer.multiplayer_peer = null
	for peer_id in avatars.keys():
		_remove_avatar(int(peer_id))
	lobby_panel.show()

func _on_peer_connected(peer_id: int) -> void:
	if not multiplayer.is_server():
		return
	for existing_id in avatars.keys():
		rpc_id(peer_id, "spawn_avatar", int(existing_id))
	_spawn_avatar(peer_id)
	rpc("spawn_avatar", peer_id)
	_set_status("Player %d joined · %d / %d connected" % [peer_id, avatars.size(), MAX_PLAYERS])

func _on_peer_disconnected(peer_id: int) -> void:
	_remove_avatar(peer_id)
	if multiplayer.is_server():
		rpc("despawn_avatar", peer_id)
		_set_status("Player left · %d connected" % avatars.size())

func _spawn_avatar(peer_id: int) -> void:
	if avatars.has(peer_id):
		return
	var avatar := PLAYER_SCENE.instantiate() as GrovePlayer
	avatar.name = "Player_%d" % peer_id
	var offset := Vector3(float((peer_id - 1) % 4) * 2.5, 0.0, float((peer_id - 1) / 4) * 2.5)
	avatar.position = Vector3(0, 0.1, 8) + offset
	add_child(avatar)
	avatar.configure_local(peer_id == multiplayer.get_unique_id())
	avatars[peer_id] = avatar
	pending_inputs[peer_id] = {"axis": Vector2.ZERO, "jump": false, "sprint": false}

func _remove_avatar(peer_id: int) -> void:
	if avatars.has(peer_id):
		var avatar: GrovePlayer = avatars[peer_id]
		avatar.queue_free()
		avatars.erase(peer_id)
	pending_inputs.erase(peer_id)

@rpc("any_peer", "call_remote", "reliable")
func request_roster() -> void:
	if not multiplayer.is_server():
		return
	var sender := multiplayer.get_remote_sender_id()
	for raw_id in avatars.keys():
		rpc_id(sender, "spawn_avatar", int(raw_id))

@rpc("any_peer", "call_remote", "unreliable")
func submit_input(axis: Vector2, wants_jump: bool, wants_sprint: bool) -> void:
	if not multiplayer.is_server():
		return
	var sender := multiplayer.get_remote_sender_id()
	if not avatars.has(sender):
		return
	var safe_axis := axis.limit_length(1.0)
	pending_inputs[sender] = {"axis": safe_axis, "jump": wants_jump, "sprint": wants_sprint}

@rpc("authority", "call_remote", "reliable")
func spawn_avatar(peer_id: int) -> void:
	_spawn_avatar(peer_id)

@rpc("authority", "call_remote", "reliable")
func despawn_avatar(peer_id: int) -> void:
	_remove_avatar(peer_id)

@rpc("authority", "call_remote", "unreliable")
func receive_snapshot(snapshot: Array) -> void:
	for entry in snapshot:
		var peer_id: int = entry.get("id", -1)
		if peer_id == multiplayer.get_unique_id() or not avatars.has(peer_id):
			continue
		var avatar: GrovePlayer = avatars[peer_id]
		avatar.set_remote_target(entry.get("p", Vector3.ZERO), entry.get("r", 0.0))

func _build_world() -> void:
	var environment := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.035, 0.09, 0.14)
	sky_material.sky_horizon_color = Color(0.42, 0.39, 0.34)
	sky_material.ground_bottom_color = Color(0.045, 0.065, 0.055)
	sky_material.ground_horizon_color = Color(0.25, 0.27, 0.22)
	sky.sky_material = sky_material
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.48, 0.55, 0.62)
	env.ambient_light_energy = 0.65
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.fog_enabled = true
	env.fog_light_color = Color(0.34, 0.39, 0.39)
	env.fog_density = 0.006
	environment.environment = env
	add_child(environment)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -28, 0)
	sun.light_energy = 1.15
	sun.shadow_enabled = true
	add_child(sun)

	var floor_body := StaticBody3D.new()
	floor_body.name = "ForestFloor"
	var floor_mesh := MeshInstance3D.new()
	var ground := PlaneMesh.new()
	ground.size = Vector2(WORLD_HALF_SIZE * 2.0, WORLD_HALF_SIZE * 2.0)
	floor_mesh.mesh = ground
	var ground_material := StandardMaterial3D.new()
	ground_material.albedo_color = Color(0.12, 0.19, 0.15)
	ground_material.roughness = 1.0
	floor_mesh.material_override = ground_material
	floor_body.add_child(floor_mesh)
	var ground_shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(WORLD_HALF_SIZE * 2.0, 1.0, WORLD_HALF_SIZE * 2.0)
	ground_shape.shape = box
	ground_shape.position.y = -0.55
	floor_body.add_child(ground_shape)
	floor_body.position.y = -0.5
	add_child(floor_body)

	_add_landmark(Vector3(0, 0, -18), "Wayfarer's Shrine", Color(0.55, 0.65, 0.62), Vector3(2.0, 3.2, 2.0))
	_add_landmark(Vector3(30, 0, 24), "Mossfall Outpost", Color(0.55, 0.39, 0.25), Vector3(5.0, 2.6, 4.0))
	_add_landmark(Vector3(-36, 0, -42), "The Old Watchtower", Color(0.38, 0.46, 0.53), Vector3(3.0, 7.0, 3.0))
	_add_trees()
	_add_label("THE SUNKEN GROVE  ·  REGION 01", Vector3(0, 8, -30), 32, Color(0.84, 0.79, 0.62))
	_add_label("WAYFARER'S SHRINE", Vector3(0, 4.4, -18), 18, Color(0.78, 0.88, 0.78))
	_add_label("MOSSFALL OUTPOST", Vector3(30, 4.0, 24), 18, Color(0.9, 0.75, 0.55))
	_add_label("OLD WATCHTOWER", Vector3(-36, 8.0, -42), 18, Color(0.7, 0.8, 0.9))

func _add_trees() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 271828
	for index in range(110):
		var x := rng.randf_range(-WORLD_HALF_SIZE + 8, WORLD_HALF_SIZE - 8)
		var z := rng.randf_range(-WORLD_HALF_SIZE + 8, WORLD_HALF_SIZE - 8)
		if Vector2(x, z).length() < 15.0:
			continue
		var tree := Node3D.new()
		tree.position = Vector3(x, 0, z)
		var trunk := MeshInstance3D.new()
		var trunk_mesh := CylinderMesh.new()
		trunk_mesh.top_radius = 0.22
		trunk_mesh.bottom_radius = 0.38
		trunk_mesh.height = rng.randf_range(2.8, 4.6)
		trunk.mesh = trunk_mesh
		trunk.position.y = trunk_mesh.height * 0.5
		var bark := StandardMaterial3D.new()
		bark.albedo_color = Color(0.22, 0.16, 0.12)
		trunk.material_override = bark
		tree.add_child(trunk)
		var crown := MeshInstance3D.new()
		var crown_mesh := SphereMesh.new()
		crown_mesh.radius = rng.randf_range(1.5, 2.5)
		crown_mesh.height = crown_mesh.radius * 1.8
		crown.mesh = crown_mesh
		crown.position.y = trunk_mesh.height + 0.8
		var leaves := StandardMaterial3D.new()
		leaves.albedo_color = Color(0.12 + rng.randf() * 0.08, 0.22 + rng.randf() * 0.12, 0.18)
		crown.material_override = leaves
		tree.add_child(crown)
		add_child(tree)

func _add_landmark(at: Vector3, title: String, tint: Color, scale: Vector3) -> void:
	var structure := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = scale
	structure.mesh = mesh
	structure.position = at + Vector3(0, scale.y * 0.5, 0)
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.92
	structure.material_override = material
	add_child(structure)
	var marker := OmniLight3D.new()
	marker.position = at + Vector3(0, scale.y + 1.5, 0)
	marker.light_color = tint.lightened(0.3)
	marker.light_energy = 0.6
	marker.omni_range = 9.0
	add_child(marker)

func _add_label(text_value: String, at: Vector3, font_size: int, tint: Color) -> void:
	var label := Label3D.new()
	label.text = text_value
	label.position = at
	label.font_size = font_size
	label.modulate = tint
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.no_depth_test = true
	add_child(label)

func _update_world_lighting(delta: float) -> void:
	var sun := get_node_or_null("DirectionalLight3D") as DirectionalLight3D
	if sun:
		sun.rotation_degrees.x = -42.0 + sin(world_clock * 0.025) * 8.0
		sun.light_energy = 0.95 + (sin(world_clock * 0.025) + 1.0) * 0.18

func _build_lobby() -> void:
	var layer := CanvasLayer.new()
	layer.name = "LobbyUI"
	add_child(layer)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	layer.add_child(root)
	var panel := PanelContainer.new()
	panel.position = Vector2(24, 24)
	panel.custom_minimum_size = Vector2(350, 0)
	root.add_child(panel)
	lobby_panel = panel
	var stack := VBoxContainer.new()
	stack.add_theme_constant_override("separation", 10)
	panel.add_child(stack)
	var title := Label.new()
	title.text = "LEGENDS OF THE SUNKEN GROVE"
	title.add_theme_font_size_override("font_size", 19)
	stack.add_child(title)
	var subtitle := Label.new()
	subtitle.text = "A shared world begins at the edge of the forest."
	subtitle.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stack.add_child(subtitle)
	var host_button := Button.new()
	host_button.text = "Host co-op world"
	host_button.pressed.connect(host_session)
	stack.add_child(host_button)
	address_input = LineEdit.new()
	address_input.placeholder_text = "Host IP address"
	address_input.text = "127.0.0.1"
	stack.add_child(address_input)
	var join_button := Button.new()
	join_button.text = "Join friend's world"
	join_button.pressed.connect(join_session)
	stack.add_child(join_button)
	status_label = Label.new()
	status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stack.add_child(status_label)
	var controls := Label.new()
	controls.text = "WASD move · Space jump · Shift sprint · E interact"
	stack.add_child(controls)
	var hint := Label.new()
	hint.text = "Host must allow UDP port 2456. This prototype supports up to 8 peers."
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stack.add_child(hint)

func _set_status(message: String) -> void:
	if is_instance_valid(status_label):
		status_label.text = message
