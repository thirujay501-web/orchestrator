extends Node3D

const PORT := 2456
const MAX_PLAYERS := 8
const PLAYER_SCENE := preload("res://scenes/player.tscn")
const WORLD_HALF_SIZE := 180.0
const ENEMY_MAX_HEALTH := 3
const QUEST_KILLS := 3

var avatars: Dictionary = {}
var pending_inputs: Dictionary = {}
var enemies: Dictionary = {}
var attack_cooldowns: Dictionary = {}
var player_xp: Dictionary = {}
var player_kills: Dictionary = {}
var player_health: Dictionary = {}
var enemy_attack_timers: Dictionary = {}
var health_label: Label
var snapshot_clock := 0.0
var world_clock := 0.0
var autosave_clock := 0.0
var account_email_input: LineEdit
var account_password_input: LineEdit
var account_status_label: Label
var restored_character: Dictionary = {}
var class_select: OptionButton
var class_hud_select: OptionButton
var class_label: Label
var class_by_peer: Dictionary = {}
var class_resource: Dictionary = {}
var skill_cooldowns: Dictionary = {}
var marked_enemies: Dictionary = {}
var guard_until: Dictionary = {}
var story_flags: Dictionary = {"wyrm_oath": false, "dawn_vow": false, "grave_secret": false, "spirit_bond": false, "death_oath": false, "ninja_path": false, "pirate_crew": false, "tech_path": false, "dragon_slayer": false, "dragon_rider": false, "guardian_oath": false, "drowned_hollow_unlocked": false, "hollow_regent_defeated": false}
var story_flags_by_peer: Dictionary = {}
var ability_clock := 0.0
var dedicated_mode := false
var region_by_peer: Dictionary = {}
var guild_by_peer: Dictionary = {}
var guild_rosters: Dictionary = {"mossfall_wardens": []}
var guild_label: Label
var world_event_clock := 0.0
var world_event_active := false
var boss_phase_two := false
var inventory_by_peer: Dictionary = {}
var equipment_by_peer: Dictionary = {}
var gold_by_peer: Dictionary = {}
var inventory_label: Label
var skill_label: Label
var inventory_panel: PanelContainer
var enemy_clock := 0.0
var status_label: Label
var address_input: LineEdit
var lobby_panel: PanelContainer
var hud_layer: CanvasLayer
var quest_label: Label
var hint_label: Label
var quest_active := false
var quest_complete := false

func _ready() -> void:
	_build_world()
	_build_lobby()
	Matchmaker.session_found.connect(_on_match_found)
	Matchmaker.join_ticket_ready.connect(_on_join_ticket_ready)
	Matchmaker.matchmaking_status.connect(_on_matchmaking_status)
	DedicatedAccounts.peer_data_loaded.connect(_on_remote_character_loaded)
	DedicatedAccounts.peer_auth_failed.connect(_on_remote_auth_failed)
	if OS.get_cmdline_user_args().has("--dedicated"):
		_start_dedicated_server()
	multiplayer.peer_connected.connect(_on_peer_connected)
	multiplayer.peer_disconnected.connect(_on_peer_disconnected)
	multiplayer.connected_to_server.connect(_on_connected_to_server)
	multiplayer.connection_failed.connect(_on_connection_failed)
	multiplayer.server_disconnected.connect(_on_server_disconnected)
	_set_status("Offline · host a session or join a friend's address")
	_update_quest_ui()
	CloudSave.auth_status_changed.connect(_on_auth_status_changed)
	CloudSave.character_loaded.connect(_on_character_loaded)
	CloudSave.inventory_loaded.connect(_on_inventory_loaded)
	CloudSave.save_status_changed.connect(_on_save_status_changed)

func _physics_process(delta: float) -> void:
	world_clock += delta
	_update_world_lighting()
	if multiplayer.multiplayer_peer == null:
		return
	autosave_clock += delta
	if autosave_clock >= 30.0:
		autosave_clock = 0.0
		_save_local_character()
	if multiplayer.is_server():
		ability_clock += delta
		if ability_clock >= 1.0:
			ability_clock = 0.0
			for resource_id in class_resource.keys():
				class_resource[resource_id] = min(100.0, float(class_resource[resource_id]) + 5.0)
				if int(resource_id) == 1:
					_update_class_ui()
				elif int(resource_id) > 1:
					rpc_id(int(resource_id), "receive_resource", int(class_resource[resource_id]))
		for raw_id in avatars.keys():
			var peer_id := int(raw_id)
			var avatar: GrovePlayer = avatars[peer_id]
			var command: Dictionary = pending_inputs.get(peer_id, {})
			if peer_id == 1:
				command = _read_local_input()
			avatar.simulate(command.get("axis", Vector2.ZERO), command.get("jump", false), command.get("sprint", false), delta)
		_simulate_enemies(delta)
		world_event_clock += delta
		if world_event_clock >= 180.0 and not world_event_active:
			_start_world_event()
		enemy_clock += delta
		if enemy_clock >= 0.1:
			enemy_clock = 0.0
			_broadcast_enemy_state()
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

	for slot in range(4):
		if Input.is_action_just_pressed("ability_%d" % (slot + 1)):
			if multiplayer.is_server():
				_server_use_skill(1, slot)
			else:
				rpc_id(1, "request_skill", slot)
	if Input.is_action_just_pressed("inventory"):
		_toggle_inventory()
	if Input.is_action_just_pressed("craft"):
		if multiplayer.is_server():
			_server_craft(1)
		else:
			rpc_id(1, "request_craft")
	if Input.is_action_just_pressed("use_tonic"):
		if multiplayer.is_server():
			_server_use_tonic(1)
		else:
			rpc_id(1, "request_use_tonic")
	if Input.is_action_just_pressed("attack"):
		if multiplayer.is_server():
			_server_attack(1)
		else:
			rpc_id(1, "request_attack")
	if Input.is_action_just_pressed("interact"):
		if multiplayer.is_server():
			_server_interact(1)
		else:
			rpc_id(1, "request_interact")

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
	_spawn_avatar(1)
	_server_select_class(1, _pending_class_id)
	_start_server_world()
	lobby_panel.hide()
	hud_layer.show()
	_set_status("Hosting · UDP %d · share your reachable IP" % PORT)

func join_session() -> void:
	var host_address := address_input.text.strip_edges()
	if host_address.is_empty():
		_set_status("Enter the host IP address first")
		return
	Matchmaker.joining_session_id = ""
	_join_address(host_address, PORT)

func _join_address(host_address: String, port: int) -> void:
	var enet := ENetMultiplayerPeer.new()
	var error := enet.create_client(host_address, port)
	if error != OK:
		_set_status("Could not connect. ENet error: %s" % error)
		return
	multiplayer.multiplayer_peer = enet
	_set_status("Connecting to %s:%d…" % [host_address, port])

func _on_connected_to_server() -> void:
	lobby_panel.hide()
	hud_layer.show()
	_set_status("Connected · loading shared grove")
	rpc_id(1, "request_roster")
	rpc_id(1, "request_class_change", _pending_class_id)
	_request_account_join_ticket()

func _on_connection_failed() -> void:
	multiplayer.multiplayer_peer = null
	_set_status("Connection failed · check host address, port and firewall")

func _on_server_disconnected() -> void:
	_set_status("Host disconnected · session ended")
	multiplayer.multiplayer_peer = null
	for peer_id in avatars.keys():
		_remove_avatar(int(peer_id))
	lobby_panel.show()
	hud_layer.hide()

func _on_peer_connected(peer_id: int) -> void:
	if not multiplayer.is_server():
		return
	for existing_id in avatars.keys():
		rpc_id(peer_id, "spawn_avatar", int(existing_id))
		rpc_id(peer_id, "sync_class_change", int(existing_id), str(class_by_peer.get(existing_id, "warrior")))
	_spawn_avatar(peer_id)
	rpc("spawn_avatar", peer_id)
	_send_enemy_roster(peer_id)
	Matchmaker.set_player_count(avatars.size())
	_set_status("Player %d joined · %d / %d connected" % [peer_id, avatars.size(), MAX_PLAYERS])

func _on_peer_disconnected(peer_id: int) -> void:
	if multiplayer.is_server():
		_save_peer_character(peer_id)
	_remove_avatar(peer_id)
	if multiplayer.is_server():
		rpc("despawn_avatar", peer_id)
		attack_cooldowns.erase(peer_id)
		player_xp.erase(peer_id)
		player_kills.erase(peer_id)
		DedicatedAccounts.forget_peer(peer_id)
		player_health.erase(peer_id)
		class_by_peer.erase(peer_id)
		story_flags_by_peer.erase(peer_id)
		class_resource.erase(peer_id)
		skill_cooldowns.erase(peer_id)
		guard_until.erase(peer_id)
		inventory_by_peer.erase(peer_id)
		equipment_by_peer.erase(peer_id)
		gold_by_peer.erase(peer_id)
		var guild_id := str(guild_by_peer.get(peer_id, ""))
		if not guild_id.is_empty() and guild_rosters.has(guild_id):
			var roster: Array = guild_rosters[guild_id]
			roster.erase(peer_id)
			guild_rosters[guild_id] = roster
		guild_by_peer.erase(peer_id)
		Matchmaker.set_player_count(avatars.size())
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
	if not player_xp.has(peer_id):
		player_xp[peer_id] = 0
	if not player_kills.has(peer_id):
		player_kills[peer_id] = 0
	if not player_health.has(peer_id):
		player_health[peer_id] = 100
	if not class_by_peer.has(peer_id):
		class_by_peer[peer_id] = "warrior"
	if not story_flags_by_peer.has(peer_id):
		story_flags_by_peer[peer_id] = {"wyrm_oath": false, "dawn_vow": false, "grave_secret": false, "spirit_bond": false, "death_oath": false, "ninja_path": false, "pirate_crew": false, "tech_path": false, "dragon_slayer": false, "dragon_rider": false, "guardian_oath": false, "drowned_hollow_unlocked": false, "hollow_regent_defeated": false}
	class_resource[peer_id] = 100.0
	inventory_by_peer[peer_id] = {"moss_bark": 0, "iron_shard": 0, "healing_tonic": 2}
	equipment_by_peer[peer_id] = {"weapon": "training_blade", "armor": "trail_leathers"}
	gold_by_peer[peer_id] = 100
	avatar.set_class_visual(str(class_by_peer[peer_id]))
	if peer_id == multiplayer.get_unique_id() and not restored_character.is_empty():
		_apply_character_save(restored_character)

func _remove_avatar(peer_id: int) -> void:
	if avatars.has(peer_id):
		var avatar: GrovePlayer = avatars[peer_id]
		avatar.queue_free()
		avatars.erase(peer_id)
	pending_inputs.erase(peer_id)

func _start_server_world() -> void:
	if enemies.is_empty():
		_spawn_enemy(101, "Grove Stalker", Vector3(8, 0, -8), 3)
		_spawn_enemy(102, "Mossfang", Vector3(-14, 0, -20), 3)
		_spawn_enemy(103, "Hollow Sentinel", Vector3(24, 0, -32), 5)
		_spawn_enemy(104, "Hollow Regent", Vector3(82, 0, 70), 24)
		_spawn_enemy(201, "Cinderfang", Vector3(124, 0, -55), 6)
		_spawn_enemy(202, "Basalt Brute", Vector3(139, 0, -74), 8)
		_spawn_enemy(301, "Salt Wraith", Vector3(-124, 0, 118), 6)
		_spawn_enemy(302, "Drowned Marauder", Vector3(-140, 0, 132), 8)
	quest_active = true
	quest_complete = false
	_update_quest_ui()

func _spawn_enemy(enemy_id: int, enemy_name: String, at: Vector3, health: int) -> void:
	var root := Node3D.new()
	root.name = "Enemy_%d" % enemy_id
	root.position = at
	var body := MeshInstance3D.new()
	var mesh := CapsuleMesh.new()
	mesh.radius = 1.8 if enemy_id in [104, 105] else 0.65
	mesh.height = 5.2 if enemy_id in [104, 105] else 2.1
	body.mesh = mesh
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.55, 0.18, 0.035) if enemy_id == 105 else (Color(0.16, 0.035, 0.055) if enemy_id == 104 else (Color(0.45, 0.19, 0.16) if enemy_id != 103 else Color(0.34, 0.28, 0.48)))
	material.roughness = 0.78
	body.material_override = material
	body.position.y = 1.05
	root.add_child(body)
	var marker := Label3D.new()
	marker.text = "%s · %d HP" % [enemy_name, health]
	marker.position.y = 5.5 if enemy_id in [104, 105] else 2.5
	marker.font_size = 20
	marker.modulate = Color(0.96, 0.76, 0.62)
	marker.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	marker.no_depth_test = true
	root.add_child(marker)
	add_child(root)
	enemies[enemy_id] = {"node": root, "name": enemy_name, "hp": health, "max_hp": health, "marker": marker, "respawn": 0.0}


func _simulate_enemies(delta: float) -> void:
	for raw_id in enemies.keys():
		var enemy_id := int(raw_id)
		var enemy: Dictionary = enemies[enemy_id]
		if int(enemy.hp) <= 0:
			continue
		var node: Node3D = enemy.node
		var closest_peer := -1
		var closest_distance := 22.0 if enemy_id == 104 else (30.0 if enemy_id == 105 else 18.0)
		for player_key in avatars.keys():
			var peer_id := int(player_key)
			var avatar: GrovePlayer = avatars[peer_id]
			var distance := node.global_position.distance_to(avatar.global_position)
			if distance < closest_distance:
				closest_distance = distance
				closest_peer = peer_id
		if closest_peer == -1:
			continue
		var target: GrovePlayer = avatars[closest_peer]
		var offset := target.global_position - node.global_position
		if closest_distance > 1.65:
			var direction := Vector3(offset.x, 0.0, offset.z).normalized()
			node.position += direction * (3.8 if enemy_id == 104 and boss_phase_two else (3.0 if enemy_id in [104, 105] else 2.1)) * delta
			node.look_at(Vector3(target.global_position.x, node.global_position.y, target.global_position.z))
		else:
			var now := Time.get_ticks_msec() / 1000.0
			var timer_key := str(enemy_id) + ":" + str(closest_peer)
			if now - float(enemy_attack_timers.get(timer_key, 0.0)) >= 1.5:
				enemy_attack_timers[timer_key] = now
				var incoming := 30 if enemy_id == 104 and boss_phase_two else (22 if enemy_id in [104, 105] else 15)
				var gear: Dictionary = equipment_by_peer.get(closest_peer, {})
				var armor: Dictionary = ClassData.ARMOR.get(str(gear.get("armor", "trail_leathers")), {})
				incoming = max(1, incoming - int(armor.get("defense", 0)))
				if float(guard_until.get(closest_peer, 0.0)) > now:
					incoming = 5
				player_health[closest_peer] = max(0, int(player_health.get(closest_peer, 100)) - incoming)
				var hp := int(player_health[closest_peer])
				var message := "A " + str(enemy.name) + " hit you · " + str(hp) + " / 100 health"
				if closest_peer == multiplayer.get_unique_id():
					_set_hint(message)
					_update_health_ui(hp)
				else:
					rpc_id(closest_peer, "receive_hint", message)
					rpc_id(closest_peer, "receive_health", hp)
				if hp <= 0:
					player_health[closest_peer] = 100
					target.global_position = Vector3(0, 0.1, 8)
					if closest_peer == multiplayer.get_unique_id():
						_set_hint("You fell in battle · returned to the shrine")
						_update_health_ui(100)
					else:
						rpc_id(closest_peer, "receive_hint", "You fell in battle · returned to the shrine")
						rpc_id(closest_peer, "receive_health", 100)

func _update_health_ui(value: int) -> void:
	if is_instance_valid(health_label):
		health_label.text = "VITALITY · " + str(value) + " / 100"

func _server_attack(peer_id: int) -> void:
	if not multiplayer.is_server() or not avatars.has(peer_id) or not _peer_is_authorized(peer_id):
		return
	var now := Time.get_ticks_msec() / 1000.0
	if now - float(attack_cooldowns.get(peer_id, 0.0)) < 0.65:
		return
	attack_cooldowns[peer_id] = now
	var attacker: GrovePlayer = avatars[peer_id]
	var class_data: Dictionary = ClassData.get_class(str(class_by_peer.get(peer_id, "warrior")))
	var equipped: Dictionary = equipment_by_peer.get(peer_id, {"weapon": "training_blade"})
	var weapon_data: Dictionary = ClassData.WEAPONS.get(str(equipped.get("weapon", "training_blade")), {})
	var weapon_bonus := int(weapon_data.get("power", 0))
	var attack_damage := max(1, int(round(float(class_data.get("power", 1.0)) * (1.0 + float(weapon_bonus) * 0.04) * 2.0)))
	var best_id := -1
	var best_distance := 3.8
	for raw_id in enemies.keys():
		var enemy_id := int(raw_id)
		var enemy: Dictionary = enemies[enemy_id]
		if int(enemy.hp) <= 0:
			continue
		var target: Node3D = enemy.node
		var offset: Vector3 = target.global_position - attacker.global_position
		var distance := offset.length()
		if distance > best_distance:
			continue
		var facing := Vector3(sin(attacker.rotation.y), 0.0, cos(attacker.rotation.y))
		if distance > 0.01 and facing.dot(offset.normalized()) < 0.15:
			continue
		best_distance = distance
		best_id = enemy_id
	if best_id == -1:
		_send_hint(peer_id, "No enemy in range · move closer and face your target")
		return
	var mark_key := "%d:%d" % [peer_id, best_id]
	if float(marked_enemies.get(mark_key, 0.0)) > now:
		attack_damage = int(ceil(float(attack_damage) * 1.5))
		marked_enemies.erase(mark_key)
	_trigger_attack_animation(peer_id)
	var enemy: Dictionary = enemies[best_id]
	enemy.hp = max(0, int(enemy.hp) - attack_damage)
	_check_boss_phase(best_id, int(enemy.hp))
	enemy.marker.text = "Hollow Regent · PHASE II · %d HP" % enemy.hp if best_id == 104 and boss_phase_two else "%s · %d HP" % [enemy.name, enemy.hp]
	enemies[best_id] = enemy
	if int(enemy.hp) == 0:
		enemy.node.visible = false
		enemy.respawn = -1.0 if best_id == 105 else 18.0
		enemies[best_id] = enemy
		if best_id == 105:
			var event_flags: Dictionary = story_flags_by_peer.get(peer_id, {})
			event_flags["dragon_slayer"] = true
			event_flags["dragon_rider"] = true
			story_flags_by_peer[peer_id] = event_flags
			world_event_active = false
			world_event_clock = 0.0
			for participant in avatars.keys():
				_send_hint(int(participant), "WORLD EVENT COMPLETE · the Emberfall Blight Warden has fallen")
			_reward_guild_event(peer_id)
		player_xp[peer_id] = int(player_xp.get(peer_id, 0)) + (200 if best_id == 105 else (250 if best_id == 104 else (50 if best_id == 103 else 25)))
		if best_id == 104:
			var flags: Dictionary = story_flags_by_peer.get(peer_id, {})
			flags["grave_secret"] = true
			flags["spirit_bond"] = true
			flags["death_oath"] = true
			flags["hollow_regent_defeated"] = true
			story_flags_by_peer[peer_id] = flags
		if best_id in [101, 102, 103]:
			player_kills[peer_id] = mini(QUEST_KILLS, int(player_kills.get(peer_id, 0)) + 1)
		gold_by_peer[peer_id] = int(gold_by_peer.get(peer_id, 0)) + (75 if best_id == 105 else (35 if best_id == 104 else 12))
		var drops: Dictionary = inventory_by_peer.get(peer_id, {})
		drops["moss_bark"] = int(drops.get("moss_bark", 0)) + (3 if best_id in [104, 105] else 1)
		drops["iron_shard"] = int(drops.get("iron_shard", 0)) + (2 if best_id == 104 else 1)
		inventory_by_peer[peer_id] = drops
		_broadcast_inventory(peer_id)
		_send_hint(peer_id, "%s defeated · +%d XP" % [enemy.name, 200 if best_id == 105 else (250 if best_id == 104 else (50 if best_id == 103 else 25))])
		if int(player_kills[peer_id]) >= QUEST_KILLS:
			_send_hint(peer_id, "Quest complete: clear the grove · return to the shrine")
		_broadcast_player_progress(peer_id)
		rpc("enemy_defeated", best_id)
	rpc("enemy_health_changed", best_id, int(enemy.hp), int(enemy.max_hp))
	_update_quest_ui()

func _server_interact(peer_id: int) -> void:
	if not multiplayer.is_server() or not avatars.has(peer_id) or not _peer_is_authorized(peer_id):
		return
	var avatar: GrovePlayer = avatars[peer_id]
	if avatar.global_position.distance_to(Vector3(-36, 0, -42)) < 8.0:
		avatar.global_position = Vector3(120, 0.1, -60)
		region_by_peer[peer_id] = "Emberfall Highlands"
		_send_hint(peer_id, "Region discovered · Emberfall Highlands")
		return
	if avatar.global_position.distance_to(Vector3(120, 0, -30)) < 8.0:
		avatar.global_position = Vector3(-120, 0.1, 120)
		region_by_peer[peer_id] = "Ashen Coast"
		_send_hint(peer_id, "Region discovered · Ashen Coast")
		return
	if avatar.global_position.distance_to(Vector3(-120, 0, 80)) < 8.0:
		avatar.global_position = Vector3(0, 0.1, 8)
		region_by_peer[peer_id] = "Sunken Grove"
		_send_hint(peer_id, "Returned to the Sunken Grove")
		return
	if avatar.global_position.distance_to(Vector3(-58, 0, -66)) < 9.0:
		var dungeon_flags: Dictionary = story_flags_by_peer.get(peer_id, {})
		if not bool(dungeon_flags.get("drowned_hollow_unlocked", false)):
			_send_hint(peer_id, "Drowned Hollow is sealed · defeat the three Grove guardians and return to the Wayfarer's Shrine.")
			return
		avatar.global_position = Vector3(55, 0.1, 70)
		_send_hint(peer_id, "Entered the Drowned Hollow · follow the rune-lit causeway to the Hollow Regent")
		return
	if avatar.global_position.distance_to(Vector3(55, 0, 70)) < 9.0:
		avatar.global_position = Vector3(-58, 0.1, -55)
		_send_hint(peer_id, "Returned to the Sunken Grove")
		return
	if avatar.global_position.distance_to(Vector3(-135, 0, 95)) < 8.0:
		var pirate_flags: Dictionary = story_flags_by_peer.get(peer_id, {})
		pirate_flags["pirate_crew"] = true
		story_flags_by_peer[peer_id] = pirate_flags
		_broadcast_inventory(peer_id)
		_send_hint(peer_id, "Tidewatcher Neris: The coast has room for one more free captain. Pirate path unlocked.")
		return
	if avatar.global_position.distance_to(Vector3(30, 0, 24)) < 7.0:
		var flags: Dictionary = story_flags_by_peer.get(peer_id, {})
		flags["dawn_vow"] = true
		flags["guardian_oath"] = true
		story_flags_by_peer[peer_id] = flags
		_join_guild(peer_id)
		_broadcast_inventory(peer_id)
		_send_hint(peer_id, "Elder Mara: The old watch still stands. Prove your courage. Paladin path unlocked.")
		return
	if avatar.global_position.distance_to(Vector3(26, 0, 30)) < 7.0:
		var flags: Dictionary = story_flags_by_peer.get(peer_id, {})
		flags["wyrm_oath"] = true
		flags["ninja_path"] = true
		story_flags_by_peer[peer_id] = flags
		_broadcast_inventory(peer_id)
		_send_hint(peer_id, "Scout Ilyra: Follow the ember marks beyond the watchtower. Dragon Lord path unlocked.")
		return
	if avatar.global_position.distance_to(Vector3(36, 0, 27)) < 7.0:
		var smith_flags: Dictionary = story_flags_by_peer.get(peer_id, {})
		smith_flags["tech_path"] = true
		story_flags_by_peer[peer_id] = smith_flags
		_server_shop_purchase(peer_id)
		return
	if avatar.global_position.distance_to(Vector3(0, 0, -18)) > 7.0:
		_send_hint(peer_id, "Find the Wayfarer's Shrine to turn in your quest")
		return
	if int(player_kills.get(peer_id, 0)) >= QUEST_KILLS:
		player_xp[peer_id] = int(player_xp.get(peer_id, 0)) + 100
		var shrine_flags: Dictionary = story_flags_by_peer.get(peer_id, {})
		shrine_flags["drowned_hollow_unlocked"] = true
		story_flags_by_peer[peer_id] = shrine_flags
		player_kills[peer_id] = 0
		_broadcast_inventory(peer_id)
		if peer_id == multiplayer.get_unique_id():
			quest_complete = false
		_broadcast_player_progress(peer_id)
		_send_hint(peer_id, "Shrine blessing received · +100 bonus XP · the grove stirs again")
	else:
		_send_hint(peer_id, "Quest: defeat the three corrupted guardians, then return here")
	_update_quest_ui()

func _broadcast_enemy_state() -> void:
	var state: Array = []
	for raw_id in enemies.keys():
		var enemy_id := int(raw_id)
		var enemy: Dictionary = enemies[enemy_id]
		if int(enemy.hp) <= 0 and enemy_id != 105:
			enemy.respawn = max(0.0, float(enemy.respawn) - 0.1)
			if enemy.respawn <= 0.0:
				enemy.hp = int(enemy.max_hp)
				enemy.node.visible = true
				if enemy_id == 104:
					boss_phase_two = false
				enemy.marker.text = "%s · %d HP" % [enemy.name, enemy.hp]
				enemies[enemy_id] = enemy
				rpc("enemy_respawned", enemy_id, int(enemy.hp))
		state.append({"id": enemy_id, "hp": int(enemy.hp), "max": int(enemy.max_hp), "p": enemy.node.position, "visible": enemy.node.visible})
	rpc("enemy_state", state)

func _send_enemy_roster(peer_id: int) -> void:
	var state: Array = []
	for raw_id in enemies.keys():
		var enemy_id := int(raw_id)
		var enemy: Dictionary = enemies[enemy_id]
		state.append({"id": enemy_id, "name": enemy.name, "hp": int(enemy.hp), "max": int(enemy.max_hp), "p": enemy.node.position})
	rpc_id(peer_id, "receive_enemy_roster", state)

func _send_hint(peer_id: int, message: String) -> void:
	if peer_id == multiplayer.get_unique_id():
		_set_hint(message)
	else:
		rpc_id(peer_id, "receive_hint", message)

func _set_hint(message: String) -> void:
	if is_instance_valid(hint_label):
		hint_label.text = message

func _broadcast_player_progress(peer_id: int) -> void:
	var data := {"xp": int(player_xp.get(peer_id, 0)), "kills": int(player_kills.get(peer_id, 0)), "complete": int(player_kills.get(peer_id, 0)) >= QUEST_KILLS}
	if peer_id == multiplayer.get_unique_id():
		_receive_progress(data)
	else:
		rpc_id(peer_id, "receive_progress", data)
	_save_peer_character(peer_id)

@rpc("authority", "call_remote", "reliable")
func receive_progress(data: Dictionary) -> void:
	_receive_progress(data)

func _receive_progress(data: Dictionary) -> void:
	var local_id := multiplayer.get_unique_id()
	player_xp[local_id] = int(data.get("xp", 0))
	player_kills[local_id] = int(data.get("kills", 0))
	quest_complete = bool(data.get("complete", false))
	_update_quest_ui()
	_save_local_character()

func _update_quest_ui() -> void:
	if not is_instance_valid(quest_label):
		return
	var local_id := multiplayer.get_unique_id()
	var xp := int(player_xp.get(local_id, 0))
	var flags: Dictionary = story_flags_by_peer.get(local_id, {})
	if bool(flags.get("hollow_regent_defeated", false)):
		quest_label.text = "XP %d · CHAPTER I COMPLETE · Hollow Regent defeated" % xp
	elif bool(flags.get("drowned_hollow_unlocked", false)):
		quest_label.text = "XP %d · CHAPTER I · Enter Drowned Hollow and defeat the Hollow Regent [E]" % xp
	elif quest_complete:
		quest_label.text = "XP %d · QUEST COMPLETE · Return to the shrine [E]" % xp
	else:
		quest_label.text = "XP %d · QUEST · Clear the grove · %d / %d" % [xp, min(QUEST_KILLS, int(player_kills.get(local_id, 0))), QUEST_KILLS]

@rpc("any_peer", "call_remote", "reliable")
func request_roster() -> void:
	if not multiplayer.is_server():
		return
	var sender := multiplayer.get_remote_sender_id()
	for raw_id in avatars.keys():
		rpc_id(sender, "spawn_avatar", int(raw_id))
	_send_enemy_roster(sender)

@rpc("any_peer", "call_remote", "unreliable")
func submit_input(axis: Vector2, wants_jump: bool, wants_sprint: bool) -> void:
	if not multiplayer.is_server():
		return
	var sender := multiplayer.get_remote_sender_id()
	if not avatars.has(sender) or not _peer_is_authorized(sender):
		return
	pending_inputs[sender] = {"axis": axis.limit_length(1.0), "jump": wants_jump, "sprint": wants_sprint}

@rpc("any_peer", "call_remote", "reliable")
func request_attack() -> void:
	if multiplayer.is_server():
		_server_attack(multiplayer.get_remote_sender_id())

@rpc("any_peer", "call_remote", "reliable")
func request_interact() -> void:
	if multiplayer.is_server():
		_server_interact(multiplayer.get_remote_sender_id())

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
		(avatars[peer_id] as GrovePlayer).set_remote_target(entry.get("p", Vector3.ZERO), entry.get("r", 0.0))

@rpc("authority", "call_remote", "reliable")
func receive_enemy_roster(state: Array) -> void:
	for entry in state:
		var enemy_id: int = int(entry.get("id", -1))
		if not enemies.has(enemy_id):
			_spawn_enemy(enemy_id, str(entry.get("name", "Grove Guardian")), entry.get("p", Vector3.ZERO), int(entry.get("max", 1)))
		var enemy: Dictionary = enemies[enemy_id]
		enemy.hp = int(entry.hp)
		enemy.node.visible = enemy.hp > 0
		enemy.marker.text = "%s · %d HP" % [enemy.name, enemy.hp]
		enemies[enemy_id] = enemy

@rpc("authority", "call_remote", "unreliable")
func enemy_state(state: Array) -> void:
	for entry in state:
		var enemy_id: int = entry.id
		if enemies.has(enemy_id):
			var enemy: Dictionary = enemies[enemy_id]
			enemy.hp = int(entry.hp)
			enemy.node.position = entry.get("p", enemy.node.position)
			enemy.node.visible = entry.get("visible", enemy.hp > 0)
			enemy.marker.text = "%s · %d HP" % [enemy.name, enemy.hp]
			enemy.node.visible = enemy.hp > 0
			enemies[enemy_id] = enemy

@rpc("authority", "call_remote", "reliable")
func enemy_health_changed(enemy_id: int, hp: int, max_hp: int) -> void:
	if enemies.has(enemy_id):
		var enemy: Dictionary = enemies[enemy_id]
		enemy.hp = hp
		enemy.marker.text = "%s · %d HP" % [enemy.name, hp]
		enemies[enemy_id] = enemy

@rpc("authority", "call_remote", "reliable")
func enemy_defeated(enemy_id: int) -> void:
	if enemies.has(enemy_id):
		var enemy: Dictionary = enemies[enemy_id]
		enemy.hp = 0
		enemy.node.visible = false
		enemies[enemy_id] = enemy

@rpc("authority", "call_remote", "reliable")
func enemy_respawned(enemy_id: int, hp: int) -> void:
	if enemies.has(enemy_id):
		var enemy: Dictionary = enemies[enemy_id]
		enemy.hp = hp
		enemy.node.visible = true
		enemy.marker.text = "%s · %d HP" % [enemy.name, hp]
		enemies[enemy_id] = enemy

@rpc("authority", "call_remote", "reliable")
func receive_hint(message: String) -> void:
	_set_hint(message)

@rpc("authority", "call_remote", "reliable")
func receive_health(value: int) -> void:
	var local_id := multiplayer.get_unique_id()
	player_health[local_id] = value
	_update_health_ui(value)
	_save_local_character()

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
	sun.name = "DirectionalLight3D"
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
	_build_grove_landmarks()
	_build_mossfall_settlement()
	_build_sunken_cave()
	_build_expansion_regions()
	_add_label("THE SUNKEN GROVE  ·  REGION 01", Vector3(0, 8, -30), 32, Color(0.84, 0.79, 0.62))
	_add_label("WAYFARER'S SHRINE", Vector3(0, 4.4, -18), 18, Color(0.78, 0.88, 0.78))
	_add_label("MOSSFALL OUTPOST", Vector3(30, 4.0, 24), 18, Color(0.9, 0.75, 0.55))
	_add_label("OLD WATCHTOWER", Vector3(-36, 8.0, -42), 18, Color(0.7, 0.8, 0.9))

func _build_grove_landmarks() -> void:
	var old_stone := _region_material(Color(0.25, 0.31, 0.29))
	var moss_stone := _region_material(Color(0.19, 0.27, 0.22))
	var water := _region_material(Color(0.055, 0.24, 0.22), true)
	var wood := _region_material(Color(0.25, 0.17, 0.12))
	# A shallow creek and a timber crossing give the central forest a readable route.
	_add_region_block(Vector3(68, -0.015, 8), Vector3(5, 0.05, 76), water, false)
	_add_region_block(Vector3(68, 0.45, 8), Vector3(9, 0.8, 5), wood, true)
	for x in [64.5, 71.5]:
		for z in [6.0, 10.0]:
			_add_region_block(Vector3(x, 0.0, z), Vector3(0.55, 1.2, 0.55), wood, true)
	_add_label("OLD ROOTBRIDGE", Vector3(68, 3.0, 1), 13, Color(0.68, 0.83, 0.7))
	# A moss-covered standing-stone ring marks an optional exploration landmark.
	for index in range(8):
		var angle := TAU * float(index) / 8.0
		var stone_position := Vector3(-76 + cos(angle) * 8.0, 1.4, -18 + sin(angle) * 8.0)
		_add_region_block(stone_position, Vector3(1.5, 2.8 + float(index % 3) * 0.5, 1.2), old_stone, true)
	_add_region_block(Vector3(-76, 0.3, -18), Vector3(8, 0.5, 8), moss_stone, false)
	_add_label("THE MOSSEN CIRCLE", Vector3(-76, 6.5, -30), 16, Color(0.69, 0.83, 0.68))
	# An ancient hollow tree and a ruined woodland watch post create a distant skyline.
	_add_region_block(Vector3(-82, 3.0, -88), Vector3(5.5, 6.0, 5.5), wood, true)
	_add_region_block(Vector3(-82, 7.0, -88), Vector3(8.5, 2.0, 8.5), moss_stone, false)
	_add_label("THE HOLLOWHEART", Vector3(-82, 11, -88), 17, Color(0.71, 0.84, 0.68))
	for ruin in [
		{"p": Vector3(72, 1.8, -102), "s": Vector3(15, 3.6, 1.2)},
		{"p": Vector3(65, 2.4, -109), "s": Vector3(1.2, 4.8, 12)},
		{"p": Vector3(80, 1.2, -109), "s": Vector3(1.2, 2.4, 12)}
	]:
		_add_region_block(ruin.p, ruin.s, old_stone, true)
	_add_label("THE OVERGROWN WAYSTATION", Vector3(72, 6.5, -116), 15, Color(0.72, 0.79, 0.68))


func _add_trees() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 271828
	for index in range(190):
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

func _update_world_lighting() -> void:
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
	panel.custom_minimum_size = Vector2(360, 0)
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
	var account_title := Label.new()
	account_title.text = "ORCHESTRATOR ACCOUNT · CLOUD SAVES"
	stack.add_child(account_title)
	account_email_input = LineEdit.new()
	account_email_input.placeholder_text = "Email address"
	account_email_input.text = ""
	stack.add_child(account_email_input)
	account_password_input = LineEdit.new()
	account_password_input.placeholder_text = "Password (8+ characters)"
	account_password_input.secret = true
	stack.add_child(account_password_input)
	var auth_row := HBoxContainer.new()
	stack.add_child(auth_row)
	var sign_in_button := Button.new()
	sign_in_button.text = "Sign in"
	sign_in_button.pressed.connect(_sign_in_account)
	auth_row.add_child(sign_in_button)
	var sign_up_button := Button.new()
	sign_up_button.text = "Create account"
	sign_up_button.pressed.connect(_create_account)
	auth_row.add_child(sign_up_button)
	var sign_out_button := Button.new()
	sign_out_button.text = "Sign out"
	sign_out_button.pressed.connect(_sign_out_account)
	auth_row.add_child(sign_out_button)
	account_status_label = Label.new()
	account_status_label.text = "Sign in to enable cloud character saves. Offline/LAN play remains available."
	account_status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stack.add_child(account_status_label)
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
	var find_button := Button.new()
	find_button.text = "Find public co-op world"
	find_button.pressed.connect(Matchmaker.find_session)
	stack.add_child(find_button)
	status_label = Label.new()
	status_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stack.add_child(status_label)
	hud_layer = CanvasLayer.new()
	hud_layer.name = "GameHUD"
	hud_layer.visible = false
	add_child(hud_layer)
	var hud_panel := PanelContainer.new()
	hud_panel.position = Vector2(24, 24)
	hud_panel.custom_minimum_size = Vector2(380, 0)
	hud_layer.add_child(hud_panel)
	var hud_stack := VBoxContainer.new()
	hud_panel.add_child(hud_stack)
	health_label = Label.new()
	health_label.text = "VITALITY · 100 / 100"
	hud_stack.add_child(health_label)
	quest_label = Label.new()
	quest_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud_stack.add_child(quest_label)
	guild_label = Label.new()
	guild_label.text = "GUILD · unaffiliated"
	hud_stack.add_child(guild_label)
	skill_label = Label.new()
	skill_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud_stack.add_child(skill_label)
	class_hud_select = OptionButton.new()
	for class_id in ["warrior", "mage", "rogue", "dragon_lord", "paladin", "necromancer", "ranger", "soulweaver", "deathknight", "ninja", "pirate", "technomancer", "dragonslayer", "guardian", "dragonrider"]:
		var class_data: Dictionary = ClassData.get_class(class_id)
		class_hud_select.add_item("%s · Lv %d" % [class_data.name, int(class_data.unlock)])
		class_hud_select.set_item_metadata(class_hud_select.item_count - 1, class_id)
	hud_stack.add_child(class_hud_select)
	var change_class_button := Button.new()
	change_class_button.text = "Change class (trainer unlocks apply)"
	change_class_button.pressed.connect(_apply_selected_class)
	hud_stack.add_child(change_class_button)
	hint_label = Label.new()
	hint_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud_stack.add_child(hint_label)
	inventory_panel = PanelContainer.new()
	inventory_panel.position = Vector2(24, 170)
	inventory_panel.custom_minimum_size = Vector2(330, 0)
	inventory_panel.visible = false
	hud_layer.add_child(inventory_panel)
	inventory_label = Label.new()
	inventory_label.text = "INVENTORY"
	inventory_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	inventory_panel.add_child(inventory_label)
	var class_title := Label.new()
	class_title.text = "CHOOSE YOUR CLASS"
	stack.add_child(class_title)
	class_select = OptionButton.new()
	for class_id in ["warrior", "mage", "rogue", "dragon_lord", "paladin", "necromancer", "ranger", "soulweaver", "deathknight", "ninja", "pirate", "technomancer", "dragonslayer", "guardian", "dragonrider"]:
		var class_data: Dictionary = ClassData.get_class(class_id)
		class_select.add_item("%s · %s · Lv %d%s" % [class_data.name, class_data.role, int(class_data.unlock), " · story" if int(class_data.unlock) > 1 else ""])
		class_select.set_item_metadata(class_select.item_count - 1, class_id)
	stack.add_child(class_select)
	var apply_class := Button.new()
	apply_class.text = "Apply class"
	apply_class.pressed.connect(_apply_selected_class)
	stack.add_child(apply_class)
	class_label = Label.new()
	class_label.text = "Warrior · Vanguard · 1 / 4 abilities"
	stack.add_child(class_label)
	var controls := Label.new()
	controls.text = "WASD move · Space jump · Shift sprint · F attack · 1–4 skills · Q tonic · E interact · I inventory · C craft"
	stack.add_child(controls)
	var hint := Label.new()
	hint.text = "Host allows UDP 2456 · up to 8 peers · test build only"
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	stack.add_child(hint)

func _set_status(message: String) -> void:
	if is_instance_valid(status_label):
		status_label.text = message


func _sign_in_account() -> void:
	CloudSave.sign_in(account_email_input.text, account_password_input.text)

func _create_account() -> void:
	CloudSave.sign_up(account_email_input.text, account_password_input.text)

func _sign_out_account() -> void:
	CloudSave.sign_out()

func _on_auth_status_changed(ready: bool, message: String) -> void:
	if is_instance_valid(account_status_label):
		account_status_label.text = message
	if ready:
		_request_account_join_ticket()

func _on_save_status_changed(ok: bool, message: String) -> void:
	if is_instance_valid(account_status_label):
		account_status_label.text = message

func _on_character_loaded(data: Dictionary) -> void:
	restored_character = data.duplicate(true)
	var local_id := multiplayer.get_unique_id() if multiplayer.multiplayer_peer != null else 1
	_apply_character_save(restored_character)

func _apply_character_save(data: Dictionary) -> void:
	if multiplayer.multiplayer_peer != null and not multiplayer.is_server():
		if is_instance_valid(account_status_label):
			account_status_label.text = "Account signed in. Guest cloud saves activate after dedicated-server account verification."
		return
	var local_id := multiplayer.get_unique_id() if multiplayer.multiplayer_peer != null else 1
	if avatars.has(local_id):
		var avatar: GrovePlayer = avatars[local_id]
		avatar.global_position = Vector3(float(data.get("position_x", 0.0)), 0.1, float(data.get("position_z", 8.0)))
	player_xp[local_id] = (int(data.get("level", 1)) - 1) * 100 + int(data.get("xp", 0))
	player_health[local_id] = int(data.get("health", 100))
	player_kills[local_id] = clampi(int(data.get("kills", 0)), 0, QUEST_KILLS)
	quest_complete = str(data.get("quest_state", "available")) == "complete"
	_update_health_ui(int(player_health[local_id]))
	_update_quest_ui()

func _save_local_character() -> void:
	if multiplayer.multiplayer_peer != null and not multiplayer.is_server():
		return
	if multiplayer.multiplayer_peer != null and multiplayer.is_server():
		for raw_peer in avatars.keys():
			_save_peer_character(int(raw_peer))
		return
	if CloudSave.user_id.is_empty():
		return
	var local_id := 1
	if not avatars.has(local_id):
		return
	var avatar: GrovePlayer = avatars[local_id]
	var xp := int(player_xp.get(local_id, 0))
	CloudSave.save_character("Wanderer", clampi(int(xp / 100) + 1, 1, 1000), xp, int(player_health.get(local_id, 100)), avatar.global_position, int(player_kills.get(local_id, 0)))
	CloudSave.save_inventory(inventory_by_peer.get(local_id, {}), equipment_by_peer.get(local_id, {}), int(gold_by_peer.get(local_id, 100)), str(class_by_peer.get(local_id, "warrior")), story_flags_by_peer.get(local_id, story_flags), str(guild_by_peer.get(local_id, "")))

func _apply_selected_class() -> void:
	var picker: OptionButton = class_hud_select if multiplayer.multiplayer_peer != null else class_select
	if picker == null:
		return
	var class_id := str(picker.get_item_metadata(picker.selected))
	if multiplayer.multiplayer_peer == null:
		if is_instance_valid(class_label):
			class_label.text = "Class selected: %s · host or join to begin" % ClassData.get_class(class_id).name
		_pending_class_id = class_id
		return
	if multiplayer.is_server():
		_server_select_class(1, class_id)
	else:
		rpc_id(1, "request_class_change", class_id)

var _pending_class_id := "warrior"

@rpc("any_peer", "call_remote", "reliable")
func request_class_change(class_id: String) -> void:
	if multiplayer.is_server():
		_server_select_class(multiplayer.get_remote_sender_id(), class_id)

func _server_select_class(peer_id: int, class_id: String) -> void:
	if not avatars.has(peer_id) or not _peer_is_authorized(peer_id) or not ClassData.CLASSES.has(class_id):
		return
	var level := int(player_xp.get(peer_id, 0) / 100) + 1
	if not ClassData.is_unlocked(class_id, level, story_flags_by_peer.get(peer_id, {})):
		_send_hint(peer_id, "That class is still locked · progress its story quest")
		return
	class_by_peer[peer_id] = class_id
	class_resource[peer_id] = 100.0
	(avatars[peer_id] as GrovePlayer).set_class_visual(class_id)
	if peer_id == multiplayer.get_unique_id():
		_select_class_in_picker(class_id)
		_update_class_ui()
	else:
		rpc_id(peer_id, "receive_class_change", class_id)
	rpc("sync_class_change", peer_id, class_id)
	_broadcast_inventory(peer_id)

@rpc("authority", "call_remote", "reliable")
func sync_class_change(peer_id: int, class_id: String) -> void:
	class_by_peer[peer_id] = class_id
	if avatars.has(peer_id):
		(avatars[peer_id] as GrovePlayer).set_class_visual(class_id)
	if peer_id == multiplayer.get_unique_id():
		_select_class_in_picker(class_id)
		_update_class_ui()

@rpc("authority", "call_remote", "reliable")
func receive_class_change(class_id: String) -> void:
	var peer_id := multiplayer.get_unique_id()
	class_by_peer[peer_id] = class_id
	if avatars.has(peer_id):
		(avatars[peer_id] as GrovePlayer).set_class_visual(class_id)
	_select_class_in_picker(class_id)
	_update_class_ui()

func _update_class_ui() -> void:
	var peer_id := multiplayer.get_unique_id()
	var class_id := str(class_by_peer.get(peer_id, _pending_class_id))
	var data: Dictionary = ClassData.get_class(class_id)
	var skills: Array = data.skills
	var skill_names: Array[String] = []
	for index in range(skills.size()):
		skill_names.append("%d:%s" % [index + 1, str(skills[index].name)])
	if is_instance_valid(class_label):
		class_label.text = "%s · %s · Resource %d / 100" % [data.name, data.role, int(class_resource.get(peer_id, 100.0))]
	if is_instance_valid(skill_label):
		skill_label.text = "%s · %s · %s · %s" % [skill_names[0], skill_names[1], skill_names[2], skill_names[3]]

@rpc("any_peer", "call_remote", "reliable")
func request_skill(slot: int) -> void:
	if multiplayer.is_server():
		_server_use_skill(multiplayer.get_remote_sender_id(), slot)

func _server_use_skill(peer_id: int, slot: int) -> void:
	if not multiplayer.is_server() or not avatars.has(peer_id) or not _peer_is_authorized(peer_id) or slot < 0 or slot > 3:
		return
	var class_id := str(class_by_peer.get(peer_id, "warrior"))
	var skill: Dictionary = ClassData.get_skill(class_id, slot)
	var cooldown_key := "%d:%d" % [peer_id, slot]
	var now := Time.get_ticks_msec() / 1000.0
	if now < float(skill_cooldowns.get(cooldown_key, 0.0)):
		return
	var cost := float(skill.get("cost", 0))
	if float(class_resource.get(peer_id, 100.0)) < cost:
		_send_hint(peer_id, "Not enough %s" % ClassData.get_class(class_id).resource)
		return
	class_resource[peer_id] = float(class_resource.get(peer_id, 100.0)) - cost
	skill_cooldowns[cooldown_key] = now + float(skill.get("cooldown", 2))
	var kind := str(skill.get("kind", "strike"))
	var avatar: GrovePlayer = avatars[peer_id]
	if kind == "heal":
		var heal_amount := 30 if class_id != "paladin" else 40
		player_health[peer_id] = min(100, int(player_health.get(peer_id, 100)) + heal_amount)
		_send_hint(peer_id, "%s · restored %d vitality" % [skill.name, heal_amount])
		if peer_id == multiplayer.get_unique_id():
			_update_health_ui(int(player_health[peer_id]))
		else:
			rpc_id(peer_id, "receive_health", int(player_health[peer_id]))
	elif kind == "guard":
		guard_until[peer_id] = now + 5.0
		_send_hint(peer_id, "%s · damage reduced for 5 seconds" % skill.name)
	elif kind == "resource":
		class_resource[peer_id] = min(100.0, float(class_resource[peer_id]) + 35.0)
		_send_hint(peer_id, "%s · resource restored" % skill.name)
	elif kind == "evade":
		var retreat := Vector3(-sin(avatar.rotation.y), 0.0, -cos(avatar.rotation.y))
		avatar.global_position += retreat * 3.0
		guard_until[peer_id] = now + 2.0
		_send_hint(peer_id, "%s · evaded and repositioned" % skill.name)
	else:
		var best_id := -1
		var best_distance := 32.0 if kind in ["magic", "ranged", "root", "dot", "drain", "mark", "summon"] else 5.0
		for raw_id in enemies.keys():
			var enemy: Dictionary = enemies[raw_id]
			if int(enemy.hp) <= 0:
				continue
			var node: Node3D = enemy.node
			var distance := avatar.global_position.distance_to(node.global_position)
			if distance < best_distance:
				best_distance = distance
				best_id = int(raw_id)
		if best_id == -1:
			class_resource[peer_id] = min(100.0, float(class_resource[peer_id]) + cost)
			skill_cooldowns.erase(cooldown_key)
			_send_hint(peer_id, "No target in range for %s" % skill.name)
			return
		_trigger_attack_animation(peer_id)
		var enemy: Dictionary = enemies[best_id]
		var target_node: Node3D = enemy.node
		_spawn_combat_vfx(target_node.global_position, kind)
		rpc("play_skill_vfx", target_node.global_position, kind)
		var multiplier := float(skill.get("power", 1.0))
		if kind == "mark":
			multiplier = 0.0
			marked_enemies["%d:%d" % [peer_id, best_id]] = now + 10.0
			_send_hint(peer_id, "%s · target exposed to your next strike" % skill.name)
		elif kind == "summon":
			multiplier *= 1.2
		var damage := max(1, int(round(multiplier * float(ClassData.get_class(class_id).get("power", 1.0)) * 2.0)))
		enemy.hp = max(0, int(enemy.hp) - damage)
		_check_boss_phase(best_id, int(enemy.hp))
		enemy.marker.text = "%s · %d HP" % [enemy.name, enemy.hp]
		enemies[best_id] = enemy
		if kind in ["drain", "dot"]:
			player_health[peer_id] = min(100, int(player_health.get(peer_id, 100)) + int(damage * 0.35))
		_send_hint(peer_id, "%s · %d damage" % [skill.name, damage])
		if int(enemy.hp) <= 0:
			enemy.node.visible = false
			enemy.respawn = -1.0 if best_id == 105 else 18.0
			enemies[best_id] = enemy
			if best_id == 105:
				var event_flags: Dictionary = story_flags_by_peer.get(peer_id, {})
				event_flags["dragon_slayer"] = true
				event_flags["dragon_rider"] = true
				story_flags_by_peer[peer_id] = event_flags
				world_event_active = false
				world_event_clock = 0.0
				for participant in avatars.keys():
					_send_hint(int(participant), "WORLD EVENT COMPLETE · the Emberfall Blight Warden has fallen")
				_reward_guild_event(peer_id)
			player_xp[peer_id] = int(player_xp.get(peer_id, 0)) + (200 if best_id == 105 else (250 if best_id == 104 else (50 if best_id == 103 else 25)))
			if best_id == 104:
				var unlocks: Dictionary = story_flags_by_peer.get(peer_id, {})
				unlocks["grave_secret"] = true
				unlocks["spirit_bond"] = true
				unlocks["death_oath"] = true
				unlocks["hollow_regent_defeated"] = true
				story_flags_by_peer[peer_id] = unlocks
			if best_id in [101, 102, 103]:
				player_kills[peer_id] = mini(QUEST_KILLS, int(player_kills.get(peer_id, 0)) + 1)
			gold_by_peer[peer_id] = int(gold_by_peer.get(peer_id, 100)) + (75 if best_id == 105 else (35 if best_id == 104 else 12))
			var drops: Dictionary = inventory_by_peer.get(peer_id, {})
			drops["moss_bark"] = int(drops.get("moss_bark", 0)) + 3
			drops["iron_shard"] = int(drops.get("iron_shard", 0)) + 3
			inventory_by_peer[peer_id] = drops
			_broadcast_inventory(peer_id)
			_broadcast_player_progress(peer_id)
			rpc("enemy_defeated", best_id)
		rpc("enemy_health_changed", best_id, int(enemy.hp), int(enemy.max_hp))
	if peer_id == multiplayer.get_unique_id():
		_update_class_ui()
	else:
		rpc_id(peer_id, "receive_resource", int(class_resource[peer_id]))
	_save_peer_character(peer_id)
	_update_class_ui()


func _build_mossfall_settlement() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 7781
	for index in range(5):
		var house := MeshInstance3D.new()
		var body_mesh := BoxMesh.new()
		body_mesh.size = Vector3(5.0, 3.4, 4.5)
		house.mesh = body_mesh
		house.position = Vector3(18.0 + float(index % 3) * 9.0, 1.7, 18.0 + float(index / 3) * 10.0)
		var material := StandardMaterial3D.new()
		material.albedo_color = Color(0.28 + rng.randf() * 0.12, 0.22, 0.16)
		material.roughness = 0.95
		house.material_override = material
		add_child(house)
		var roof := MeshInstance3D.new()
		var roof_mesh := PrismMesh.new()
		roof_mesh.size = Vector3(5.8, 2.1, 5.2)
		roof.mesh = roof_mesh
		roof.position = house.position + Vector3(0, 2.4, 0)
		var roof_material := StandardMaterial3D.new()
		roof_material.albedo_color = Color(0.16, 0.23, 0.19)
		roof.material_override = roof_material
		add_child(roof)
	_add_npc("Elder Mara", Vector3(30, 0, 24), Color(0.78, 0.72, 0.53))
	_add_npc("Scout Ilyra", Vector3(26, 0, 30), Color(0.43, 0.67, 0.49))
	_add_npc("Tovin the Smith", Vector3(36, 0, 27), Color(0.72, 0.43, 0.29))
	_add_label("MOSSFALL · SETTLEMENT", Vector3(30, 8, 12), 24, Color(0.91, 0.77, 0.55))
	var fire := OmniLight3D.new()
	fire.position = Vector3(31, 1.4, 34)
	fire.light_color = Color(1.0, 0.36, 0.12)
	fire.light_energy = 1.4
	fire.omni_range = 10.0
	add_child(fire)
	var fire_mesh := MeshInstance3D.new()
	var flame := SphereMesh.new()
	flame.radius = 0.45
	flame.height = 1.1
	fire_mesh.mesh = flame
	fire_mesh.position = Vector3(31, 0.7, 34)
	var flame_mat := StandardMaterial3D.new()
	flame_mat.albedo_color = Color(1.0, 0.32, 0.08)
	flame_mat.emission_enabled = true
	flame_mat.emission = Color(1.0, 0.16, 0.03)
	fire_mesh.material_override = flame_mat
	add_child(fire_mesh)

func _add_npc(npc_name: String, at: Vector3, tint: Color) -> void:
	var npc := MeshInstance3D.new()
	var mesh := CapsuleMesh.new()
	mesh.radius = 0.42
	mesh.height = 1.75
	npc.mesh = mesh
	npc.position = at + Vector3(0, 0.9, 0)
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.78
	npc.material_override = material
	add_child(npc)
	_add_label(npc_name, at + Vector3(0, 2.3, 0), 16, Color(0.95, 0.88, 0.72))

func _build_sunken_cave() -> void:
	_add_label("DROWNED HOLLOW · DUNGEON ENTRANCE [E]", Vector3(-58, 5, -66), 18, Color(0.58, 0.78, 0.84))
	var arch := MeshInstance3D.new()
	var arch_mesh := BoxMesh.new()
	arch_mesh.size = Vector3(8.0, 7.0, 2.0)
	arch.mesh = arch_mesh
	arch.position = Vector3(-58, 3.5, -66)
	var stone := StandardMaterial3D.new()
	stone.albedo_color = Color(0.19, 0.23, 0.25)
	stone.roughness = 1.0
	arch.material_override = stone
	add_child(arch)
	var mouth := MeshInstance3D.new()
	var mouth_mesh := BoxMesh.new()
	mouth_mesh.size = Vector3(4.0, 4.4, 1.0)
	mouth.mesh = mouth_mesh
	mouth.position = Vector3(-58, 2.2, -64.8)
	var dark := StandardMaterial3D.new()
	dark.albedo_color = Color(0.008, 0.014, 0.02)
	mouth.material_override = dark
	add_child(mouth)
	var dungeon_floor := MeshInstance3D.new()
	var floor_mesh := PlaneMesh.new()
	floor_mesh.size = Vector2(44, 44)
	dungeon_floor.mesh = floor_mesh
	dungeon_floor.position = Vector3(70, -0.03, 70)
	var floor_mat := StandardMaterial3D.new()
	floor_mat.albedo_color = Color(0.055, 0.065, 0.075)
	dungeon_floor.material_override = floor_mat
	add_child(dungeon_floor)
	for wall_data in [
		{"p": Vector3(48, 4, 70), "s": Vector3(1.2, 8, 44)},
		{"p": Vector3(92, 4, 70), "s": Vector3(1.2, 8, 44)},
		{"p": Vector3(70, 4, 48), "s": Vector3(44, 8, 1.2)},
		{"p": Vector3(70, 4, 92), "s": Vector3(44, 8, 1.2)}
	]:
		_add_dungeon_wall(wall_data.p, wall_data.s, stone)
	for pillar_position in [Vector3(59, 0, 59), Vector3(81, 0, 59), Vector3(59, 0, 81), Vector3(81, 0, 81)]:
		var pillar := StaticBody3D.new()
		var pillar_mesh := CylinderMesh.new()
		pillar_mesh.top_radius = 0.55
		pillar_mesh.bottom_radius = 0.8
		pillar_mesh.height = 8.0
		var pillar_visual := MeshInstance3D.new()
		pillar_visual.mesh = pillar_mesh
		pillar_visual.position.y = 4.0
		pillar_visual.material_override = stone
		pillar.add_child(pillar_visual)
		var pillar_collision := CollisionShape3D.new()
		var pillar_shape := CylinderShape3D.new()
		pillar_shape.radius = 0.8
		pillar_shape.height = 8.0
		pillar_collision.shape = pillar_shape
		pillar_collision.position.y = 4.0
		pillar.add_child(pillar_collision)
		pillar.position = pillar_position
		add_child(pillar)
	for torch_position in [Vector3(52, 3, 52), Vector3(88, 3, 52), Vector3(52, 3, 88), Vector3(88, 3, 88)]:
		var torch := OmniLight3D.new()
		torch.position = torch_position
		torch.light_color = Color(0.28, 0.62, 0.72)
		torch.light_energy = 1.6
		torch.omni_range = 12.0
		add_child(torch)
	_add_label("DROWNED HOLLOW · THE SUNKEN COURT", Vector3(70, 9, 52), 22, Color(0.55, 0.78, 0.84))
	_add_label("THE HOLLOW REGENT", Vector3(82, 8, 64), 25, Color(0.8, 0.36, 0.42))
	_add_label("RETURN TO THE GROVE [E]", Vector3(55, 3.5, 70), 14, Color(0.55, 0.82, 0.78))



func _add_dungeon_wall(at: Vector3, size: Vector3, material: StandardMaterial3D) -> void:
	var wall := StaticBody3D.new()
	wall.position = at
	var visual := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	visual.mesh = mesh
	visual.material_override = material
	wall.add_child(visual)
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	collision.shape = shape
	wall.add_child(collision)
	add_child(wall)

func _toggle_inventory() -> void:
	if is_instance_valid(inventory_panel):
		inventory_panel.visible = not inventory_panel.visible
		_update_inventory_ui()

func _update_inventory_ui() -> void:
	if not is_instance_valid(inventory_label):
		return
	var peer_id := multiplayer.get_unique_id()
	var items: Dictionary = inventory_by_peer.get(peer_id, {})
	var gear: Dictionary = equipment_by_peer.get(peer_id, {})
	var weapon: Dictionary = ClassData.WEAPONS.get(str(gear.get("weapon", "training_blade")), {})
	var armor: Dictionary = ClassData.ARMOR.get(str(gear.get("armor", "trail_leathers")), {})
	inventory_label.text = "INVENTORY · %d GOLD\nMoss bark: %d\nIron shard: %d\nHealing tonics: %d\n\nEQUIPPED\n%s\n%s\n\nVisit Tovin to buy your class weapon.\nPress C near Tovin to craft Mossguard Cuirass (3 bark + 2 iron)." % [int(gold_by_peer.get(peer_id, 0)), int(items.get("moss_bark", 0)), int(items.get("iron_shard", 0)), int(items.get("healing_tonic", 0)), str(weapon.get("name", "Wayfarer Blade")), str(armor.get("name", "Trail Leathers"))]

@rpc("any_peer", "call_remote", "reliable")
func request_craft() -> void:
	if multiplayer.is_server():
		_server_craft(multiplayer.get_remote_sender_id())

func _server_craft(peer_id: int) -> void:
	if not avatars.has(peer_id) or not _peer_is_authorized(peer_id):
		return
	var avatar: GrovePlayer = avatars[peer_id]
	if avatar.global_position.distance_to(Vector3(36, 0, 27)) > 8.0:
		_send_hint(peer_id, "Crafting requires Tovin's settlement forge.")
		return
	var items: Dictionary = inventory_by_peer.get(peer_id, {})
	if str(equipment_by_peer.get(peer_id, {}).get("armor", "")) == "moss_guard":
		_send_hint(peer_id, "Mossguard Cuirass is already equipped.")
		return
	if int(items.get("moss_bark", 0)) < 3 or int(items.get("iron_shard", 0)) < 2:
		_send_hint(peer_id, "Need 3 moss bark and 2 iron shards to craft Mossguard Cuirass.")
		return
	items["moss_bark"] = int(items["moss_bark"]) - 3
	items["iron_shard"] = int(items["iron_shard"]) - 2
	inventory_by_peer[peer_id] = items
	var gear: Dictionary = equipment_by_peer.get(peer_id, {})
	gear["armor"] = "moss_guard"
	equipment_by_peer[peer_id] = gear
	_send_hint(peer_id, "Crafted and equipped Mossguard Cuirass · +5 defense")
	_broadcast_inventory(peer_id)

func _server_shop_purchase(peer_id: int) -> void:
	if not avatars.has(peer_id) or not _peer_is_authorized(peer_id):
		return
	var avatar: GrovePlayer = avatars[peer_id]
	if avatar.global_position.distance_to(Vector3(36, 0, 27)) > 7.0:
		return
	var class_id := str(class_by_peer.get(peer_id, "warrior"))
	var weapon_id := "training_blade"
	for candidate in ClassData.WEAPONS.keys():
		var candidate_data: Dictionary = ClassData.WEAPONS[candidate]
		if str(candidate_data.get("class", "")) == class_id:
			weapon_id = str(candidate)
			break
	var weapon: Dictionary = ClassData.WEAPONS.get(weapon_id, {})
	var price := int(weapon.get("price", 0))
	if str(equipment_by_peer.get(peer_id, {}).get("weapon", "")) == weapon_id:
		_send_hint(peer_id, "That weapon is already equipped.")
		return
	if weapon_id == "training_blade":
		_send_hint(peer_id, "Your Wayfarer Blade is already the Warrior's starting weapon.")
		return
	if int(gold_by_peer.get(peer_id, 0)) < price:
		_send_hint(peer_id, "Tovin: That weapon costs %d gold. Hunt the guardians for salvage." % price)
		return
	gold_by_peer[peer_id] = int(gold_by_peer[peer_id]) - price
	var gear: Dictionary = equipment_by_peer.get(peer_id, {})
	gear["weapon"] = weapon_id
	equipment_by_peer[peer_id] = gear
	_send_hint(peer_id, "Purchased %s · equipped" % weapon.name)
	_broadcast_inventory(peer_id)


func _broadcast_inventory(peer_id: int) -> void:
	var data := {"items": inventory_by_peer.get(peer_id, {}), "equipment": equipment_by_peer.get(peer_id, {}), "gold": int(gold_by_peer.get(peer_id, 100)), "class_id": str(class_by_peer.get(peer_id, "warrior")), "story_flags": story_flags_by_peer.get(peer_id, {}), "guild_id": str(guild_by_peer.get(peer_id, ""))}
	if peer_id == multiplayer.get_unique_id():
		_apply_inventory_data(data)
		_save_local_character()
	else:
		rpc_id(peer_id, "receive_inventory", data)
		_save_peer_character(peer_id)

@rpc("authority", "call_remote", "reliable")
func receive_inventory(data: Dictionary) -> void:
	_apply_inventory_data(data)

func _apply_inventory_data(data: Dictionary) -> void:
	var peer_id := multiplayer.get_unique_id()
	inventory_by_peer[peer_id] = data.get("items", {})
	equipment_by_peer[peer_id] = data.get("equipment", {"weapon": "training_blade", "armor": "trail_leathers"})
	gold_by_peer[peer_id] = int(data.get("gold", 100))
	class_by_peer[peer_id] = str(data.get("class_id", class_by_peer.get(peer_id, "warrior")))
	story_flags = data.get("story_flags", story_flags)
	story_flags_by_peer[peer_id] = story_flags.duplicate(true)
	var saved_guild_id := str(data.get("guild_id", ""))
	if not saved_guild_id.is_empty():
		guild_by_peer[peer_id] = saved_guild_id
		if not guild_rosters.has(saved_guild_id):
			guild_rosters[saved_guild_id] = []
		var saved_roster: Array = guild_rosters[saved_guild_id]
		if not saved_roster.has(peer_id):
			saved_roster.append(peer_id)
	_select_class_in_picker(str(class_by_peer[peer_id]))
	_update_inventory_ui()
	_update_class_ui()

func _on_inventory_loaded(data: Dictionary) -> void:
	_pending_class_id = str(data.get("class_id", "warrior"))
	_apply_inventory_data(data)


func _peer_is_authorized(peer_id: int) -> bool:
	if not dedicated_mode or peer_id == 1:
		return true
	return DedicatedAccounts.sessions.has(peer_id)

func _start_dedicated_server() -> void:
	dedicated_mode = true
	var enet := ENetMultiplayerPeer.new()
	var error := enet.create_server(PORT, MAX_PLAYERS - 1)
	if error != OK:
		push_error("Dedicated server failed to bind UDP %d: %s" % [PORT, error])
		get_tree().quit(1)
		return
	multiplayer.multiplayer_peer = enet
	_start_server_world()
	lobby_panel.hide()
	hud_layer.hide()
	print("Sunken Grove dedicated server listening on UDP %d" % PORT)

@rpc("any_peer", "call_remote", "reliable")
func submit_auth_ticket(ticket: String) -> void:
	if not multiplayer.is_server():
		return
	var peer_id := multiplayer.get_remote_sender_id()
	if not avatars.has(peer_id):
		return
	DedicatedAccounts.verify_ticket(peer_id, ticket, Matchmaker.session_id)

func _request_account_join_ticket() -> void:
	if multiplayer.multiplayer_peer == null or multiplayer.is_server() or CloudSave.access_token.is_empty() or Matchmaker.joining_session_id.is_empty():
		return
	Matchmaker.request_join_ticket(CloudSave.access_token)

func _on_join_ticket_ready(ticket: String) -> void:
	if multiplayer.multiplayer_peer != null and not multiplayer.is_server():
		rpc_id(1, "submit_auth_ticket", ticket)

func _on_remote_auth_failed(peer_id: int, message: String) -> void:
	if multiplayer.multiplayer_peer != null and multiplayer.is_server() and peer_id > 1:
		rpc_id(peer_id, "receive_hint", message)

func _on_remote_character_loaded(peer_id: int, data: Dictionary) -> void:
	if not multiplayer.is_server() or not avatars.has(peer_id):
		return
	var avatar: GrovePlayer = avatars[peer_id]
	avatar.global_position = Vector3(float(data.get("position_x", 0.0)), 0.1, float(data.get("position_z", 8.0)))
	player_xp[peer_id] = (int(data.get("level", 1)) - 1) * 100 + int(data.get("xp", 0))
	player_health[peer_id] = int(data.get("health", 100))
	player_kills[peer_id] = clampi(int(data.get("kills", 0)), 0, QUEST_KILLS)
	var inventory_data: Dictionary = data.get("inventory", {})
	inventory_by_peer[peer_id] = inventory_data.get("items", {"moss_bark":0,"iron_shard":0,"healing_tonic":2})
	equipment_by_peer[peer_id] = inventory_data.get("equipment", {"weapon":"training_blade","armor":"trail_leathers"})
	gold_by_peer[peer_id] = int(inventory_data.get("gold", 100))
	var saved_guild_id := str(inventory_data.get("guild_id", ""))
	if not saved_guild_id.is_empty():
		guild_by_peer[peer_id] = saved_guild_id
		if not guild_rosters.has(saved_guild_id):
			guild_rosters[saved_guild_id] = []
		var saved_roster: Array = guild_rosters[saved_guild_id]
		if not saved_roster.has(peer_id):
			saved_roster.append(peer_id)
	var class_id := str(inventory_data.get("class_id", "warrior"))
	var guest_flags: Dictionary = inventory_data.get("story_flags", {})
	var guest_level := int(player_xp.get(peer_id, 0) / 100) + 1
	if not ClassData.CLASSES.has(class_id) or not ClassData.is_unlocked(class_id, guest_level, guest_flags):
		class_id = "warrior"
	class_by_peer[peer_id] = class_id
	story_flags_by_peer[peer_id] = guest_flags.duplicate(true)
	avatar.set_class_visual(str(class_by_peer[peer_id]))
	rpc_id(peer_id, "receive_health", int(player_health[peer_id]))
	rpc_id(peer_id, "receive_progress", {"xp":int(player_xp[peer_id]),"kills":int(player_kills[peer_id]),"complete":int(player_kills[peer_id]) >= QUEST_KILLS})
	rpc_id(peer_id, "receive_class_change", str(class_by_peer[peer_id]))
	rpc("sync_class_change", peer_id, str(class_by_peer[peer_id]))
	_broadcast_inventory(peer_id)
	_send_hint(peer_id, "Account verified · your cloud character is loaded.")

func _save_peer_character(peer_id: int) -> void:
	if not multiplayer.is_server() or not avatars.has(peer_id):
		return
	var avatar: GrovePlayer = avatars[peer_id]
	var xp := int(player_xp.get(peer_id, 0))
	var character := {"name":"Wanderer","level":clampi(int(xp / 100) + 1,1,1000),"xp":clampi(xp % 100,0,99),"health":clampi(int(player_health.get(peer_id,100)),0,100),"position_x":clampf(avatar.global_position.x,-10000.0,10000.0),"position_z":clampf(avatar.global_position.z,-10000.0,10000.0),"quest_state":"complete" if int(player_kills.get(peer_id,0)) >= QUEST_KILLS else "active","stalker_defeated":int(player_kills.get(peer_id,0)) >= QUEST_KILLS}
	var quest := {"kills":clampi(int(player_kills.get(peer_id,0)),0,QUEST_KILLS)}
	var inventory := {"items":inventory_by_peer.get(peer_id,{}),"equipment":equipment_by_peer.get(peer_id,{}),"gold":int(gold_by_peer.get(peer_id,100)),"class_id":str(class_by_peer.get(peer_id,"warrior")),"story_flags":story_flags_by_peer.get(peer_id, {}).duplicate(true),"guild_id":str(guild_by_peer.get(peer_id, ""))}
	if peer_id == 1:
		if not CloudSave.user_id.is_empty():
			CloudSave.save_character("Wanderer",int(character.level),xp,int(character.health),avatar.global_position,int(quest.kills))
			CloudSave.save_inventory(inventory.items,inventory.equipment,int(inventory.gold),str(inventory.class_id),story_flags_by_peer.get(peer_id, {}), str(guild_by_peer.get(peer_id, "")))
	else:
		inventory["guild_id"] = str(guild_by_peer.get(peer_id, ""))
		DedicatedAccounts.save_peer(peer_id,character,quest,inventory)


func _on_match_found(found_session_id: String, host: String, port: int, message: String) -> void:
	Matchmaker.joining_session_id = found_session_id
	_set_status(message + " Connecting…")
	_join_address(host, port)

func _on_matchmaking_status(message: String) -> void:
	_set_status(message)


func _build_expansion_regions() -> void:
	# Emberfall is a broken volcanic shelf: basalt ridges, cooled lava channels,
	# crystal vents and a ruined watch-fort. Keep the portal and enemy lanes open.
	_add_region_patch(Vector3(120, -0.45, -60), Vector2(78, 78), Color(0.19, 0.105, 0.075), "EMBERFALL HIGHLANDS", Color(0.98, 0.46, 0.18))
	_add_label("EMBERFALL PORTAL [E]", Vector3(-36, 5, -42), 18, Color(0.98, 0.65, 0.3))
	_add_label("ASHEN COAST · PORTAL [E]", Vector3(120, 5, -30), 18, Color(0.62, 0.84, 0.9))
	_add_label("RETURN TO THE GROVE [E]", Vector3(-120, 5, 80), 18, Color(0.62, 0.84, 0.9))

	var basalt := _region_material(Color(0.105, 0.085, 0.085))
	var scorched := _region_material(Color(0.28, 0.12, 0.075))
	var ember := _region_material(Color(0.95, 0.22, 0.045), true)
	for ridge in [
		{"p": Vector3(91, 3.2, -76), "s": Vector3(13, 7, 8)},
		{"p": Vector3(151, 3.8, -79), "s": Vector3(15, 8, 9)},
		{"p": Vector3(158, 2.5, -38), "s": Vector3(10, 5, 14)},
		{"p": Vector3(91, 2.4, -38), "s": Vector3(11, 5, 12)}
	]:
		_add_region_block(ridge.p, ridge.s, basalt, true)
	for index in range(5):
		var shard := MeshInstance3D.new()
		var shard_mesh := PrismMesh.new()
		shard_mesh.size = Vector3(1.4, 4.0 + float(index % 3) * 1.4, 1.5)
		shard.mesh = shard_mesh
		shard.position = Vector3(106 + float(index) * 8.0, shard_mesh.size.y * 0.5, -82 + float(index % 2) * 9.0)
		shard.rotation_degrees.z = -8.0 + float(index % 3) * 7.0
		shard.material_override = scorched
		add_child(shard)
	# Thin emissive lava seams read clearly without blocking player movement.
	for seam in [
		{"p": Vector3(119, 0.015, -82), "s": Vector3(43, 0.035, 1.2)},
		{"p": Vector3(143, 0.02, -49), "s": Vector3(1.0, 0.04, 28)},
		{"p": Vector3(103, 0.02, -30), "s": Vector3(25, 0.04, 0.9)}
	]:
		_add_region_block(seam.p, seam.s, ember, false)
	_add_region_block(Vector3(145, 1.2, -15), Vector3(13, 2.4, 9), basalt, true)
	_add_region_block(Vector3(145, 2.65, -15), Vector3(14, 0.6, 10), scorched, false)
	_add_label("CINDERWATCH RUINS", Vector3(145, 5, -22), 15, Color(1.0, 0.62, 0.35))
	for vent_position in [Vector3(105, 0, -52), Vector3(151, 0, -60), Vector3(130, 0, -87)]:
		_add_region_vent(vent_position, Color(1.0, 0.28, 0.08))

	# Ashen Coast: tidal flats, a cold-water inlet, sea stacks, a wreck and a
	# timber landing. The central beach remains open for combat and exploration.
	_add_region_patch(Vector3(-120, -0.44, 120), Vector2(78, 78), Color(0.42, 0.36, 0.28), "ASHEN COAST", Color(0.32, 0.68, 0.78))
	var sand := _region_material(Color(0.52, 0.45, 0.34))
	var cliff := _region_material(Color(0.19, 0.25, 0.28))
	var water := _region_material(Color(0.035, 0.22, 0.28), true)
	var timber := _region_material(Color(0.25, 0.16, 0.11))
	_add_region_block(Vector3(-151, 0.1, 112), Vector3(15, 1.0, 30), sand, false)
	_add_region_block(Vector3(-91, 0.1, 145), Vector3(18, 1.0, 23), sand, false)
	_add_region_block(Vector3(-120, -0.02, 153), Vector3(65, 0.08, 13), water, false)
	for stack in [
		{"p": Vector3(-151, 3.2, 145), "s": Vector3(9, 6.4, 8)},
		{"p": Vector3(-91, 4.0, 105), "s": Vector3(11, 8, 10)},
		{"p": Vector3(-103, 2.4, 85), "s": Vector3(15, 4.8, 8)},
		{"p": Vector3(-151, 2.6, 83), "s": Vector3(12, 5.2, 9)}
	]:
		_add_region_block(stack.p, stack.s, cliff, true)
	# Shipwreck hull and snapped mast.
	_add_region_block(Vector3(-137, 1.0, 139), Vector3(17, 2.0, 5), timber, true)
	_add_region_block(Vector3(-137, 2.6, 139), Vector3(12, 1.2, 4), cliff, false)
	_add_region_block(Vector3(-137, 5.0, 139), Vector3(0.65, 6.0, 0.65), timber, false)
	_add_label("THE WRECK OF THE GREYFIN", Vector3(-137, 8.5, 139), 14, Color(0.75, 0.86, 0.88))
	# Broken pier, with visible supports and a clear walkway.
	_add_region_block(Vector3(-107, 0.7, 132), Vector3(18, 0.8, 4), timber, true)
	for post_x in [-115.0, -109.0, -103.0]:
		_add_region_block(Vector3(post_x, 0.0, 132), Vector3(0.7, 2.0, 0.7), timber, true)
	_add_label("TIDEBREAK LANDING", Vector3(-107, 3.0, 126), 14, Color(0.73, 0.84, 0.86))
	for rock_position in [Vector3(-97, 0, 125), Vector3(-145, 0, 96), Vector3(-128, 0, 91), Vector3(-96, 0, 158)]:
		_add_region_vent(rock_position, Color(0.18, 0.48, 0.56))
	_add_npc("Wyrmkeeper Sera", Vector3(124, 0, -30), Color(0.78, 0.36, 0.19))
	_add_npc("Tidewatcher Neris", Vector3(-135, 0, 95), Color(0.36, 0.65, 0.72))

func _region_material(tint: Color, emissive: bool = false) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 0.94
	if emissive:
		material.emission_enabled = true
		material.emission = tint
		material.emission_energy_multiplier = 1.4
	return material

func _add_region_block(at: Vector3, size: Vector3, material: StandardMaterial3D, solid: bool) -> void:
	if solid:
		var body := StaticBody3D.new()
		body.position = at
		var visual := MeshInstance3D.new()
		var mesh := BoxMesh.new()
		mesh.size = size
		visual.mesh = mesh
		visual.material_override = material
		body.add_child(visual)
		var collision := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = size
		collision.shape = shape
		body.add_child(collision)
		add_child(body)
	else:
		var visual := MeshInstance3D.new()
		var mesh := BoxMesh.new()
		mesh.size = size
		visual.mesh = mesh
		visual.position = at
		visual.material_override = material
		add_child(visual)

func _add_region_vent(at: Vector3, tint: Color) -> void:
	var rock := MeshInstance3D.new()
	var rock_mesh := PrismMesh.new()
	rock_mesh.size = Vector3(2.2, 2.0, 2.0)
	rock.mesh = rock_mesh
	rock.position = at + Vector3(0, 1.0, 0)
	rock.material_override = _region_material(Color(0.16, 0.18, 0.18))
	add_child(rock)
	var glow := OmniLight3D.new()
	glow.position = at + Vector3(0, 1.3, 0)
	glow.light_color = tint
	glow.light_energy = 1.25
	glow.omni_range = 8.0
	add_child(glow)

func _add_region_patch(at: Vector3, size: Vector2, tint: Color, title: String, light_tint: Color) -> void:
	var patch := MeshInstance3D.new()
	var mesh := PlaneMesh.new()
	mesh.size = size
	patch.mesh = mesh
	patch.position = at
	var material := StandardMaterial3D.new()
	material.albedo_color = tint
	material.roughness = 1.0
	patch.material_override = material
	add_child(patch)
	_add_label(title, at + Vector3(0, 8, -size.y * 0.38), 25, light_tint)
	var gate := OmniLight3D.new()
	gate.position = at + Vector3(0, 3, -size.y * 0.38)
	gate.light_color = light_tint
	gate.light_energy = 1.8
	gate.omni_range = 14.0
	add_child(gate)


func _start_world_event() -> void:
	world_event_active = true
	if enemies.has(105):
		var event_enemy: Dictionary = enemies[105]
		event_enemy.hp = int(event_enemy.max_hp)
		event_enemy.node.position = Vector3(120, 0, -95)
		event_enemy.node.visible = true
		event_enemy.respawn = -1.0
		event_enemy.marker.text = "Blight Warden · %d HP" % event_enemy.hp
		enemies[105] = event_enemy
	else:
		_spawn_enemy(105, "Blight Warden", Vector3(120, 0, -95), 30)
	for peer_id in avatars.keys():
		_send_hint(int(peer_id), "WORLD EVENT · Blight Warden awakened in Emberfall Highlands!")


func _join_guild(peer_id: int) -> void:
	var guild_id := "mossfall_wardens"
	if not guild_rosters.has(guild_id):
		guild_rosters[guild_id] = []
	var roster: Array = guild_rosters[guild_id]
	if not roster.has(peer_id):
		roster.append(peer_id)
	guild_rosters[guild_id] = roster
	guild_by_peer[peer_id] = guild_id
	_broadcast_inventory(peer_id)
	_send_hint(peer_id, "Guild joined · Mossfall Wardens · %d members online" % roster.size())
	if peer_id == multiplayer.get_unique_id():
		_update_guild_ui()
	else:
		rpc_id(peer_id, "receive_guild_status", "Mossfall Wardens", roster.size())

func _update_guild_ui() -> void:
	if not is_instance_valid(guild_label):
		return
	var guild_id := str(guild_by_peer.get(multiplayer.get_unique_id(), ""))
	if guild_id.is_empty():
		guild_label.text = "GUILD · unaffiliated"
	else:
		guild_label.text = "GUILD · Mossfall Wardens · %d online" % guild_rosters.get(guild_id, []).size()

@rpc("authority", "call_remote", "reliable")
func receive_guild_status(guild_name: String, online_count: int) -> void:
	if is_instance_valid(guild_label):
		guild_label.text = "GUILD · %s · %d online" % [guild_name, online_count]


func _reward_guild_event(killer_peer: int) -> void:
	var guild_id := str(guild_by_peer.get(killer_peer, ""))
	if guild_id.is_empty():
		return
	var roster: Array = guild_rosters.get(guild_id, [])
	for member_variant in roster:
		var member := int(member_variant)
		if member == killer_peer or not avatars.has(member):
			continue
		player_xp[member] = int(player_xp.get(member, 0)) + 50
		_broadcast_player_progress(member)
		_send_hint(member, "Guild event reward · +50 XP for the Blight Warden's defeat")


func _trigger_attack_animation(peer_id: int) -> void:
	if peer_id == multiplayer.get_unique_id() and avatars.has(peer_id):
		(avatars[peer_id] as GrovePlayer).play_attack_animation()
	rpc("play_combat_animation", peer_id)

@rpc("authority", "call_remote", "reliable")
func play_combat_animation(peer_id: int) -> void:
	if avatars.has(peer_id):
		(avatars[peer_id] as GrovePlayer).play_attack_animation()


@rpc("authority", "call_remote", "unreliable")
func receive_resource(value: int) -> void:
	var peer_id := multiplayer.get_unique_id()
	class_resource[peer_id] = clampf(float(value), 0.0, 100.0)
	_update_class_ui()


func _select_class_in_picker(class_id: String) -> void:
	for picker in [class_select, class_hud_select]:
		if not is_instance_valid(picker):
			continue
		for index in range(picker.item_count):
			if str(picker.get_item_metadata(index)) == class_id:
				picker.select(index)
				break


@rpc("any_peer", "call_remote", "reliable")
func request_use_tonic() -> void:
	if multiplayer.is_server():
		_server_use_tonic(multiplayer.get_remote_sender_id())

func _server_use_tonic(peer_id: int) -> void:
	if not multiplayer.is_server() or not avatars.has(peer_id) or not _peer_is_authorized(peer_id):
		return
	var items: Dictionary = inventory_by_peer.get(peer_id, {})
	var count := int(items.get("healing_tonic", 0))
	if count <= 0:
		_send_hint(peer_id, "No healing tonics remaining.")
		return
	var current := int(player_health.get(peer_id, 100))
	if current >= 100:
		_send_hint(peer_id, "Vitality is already full.")
		return
	items["healing_tonic"] = count - 1
	inventory_by_peer[peer_id] = items
	player_health[peer_id] = min(100, current + 35)
	_send_hint(peer_id, "Healing tonic used · +%d vitality" % (int(player_health[peer_id]) - current))
	if peer_id == multiplayer.get_unique_id():
		_update_health_ui(int(player_health[peer_id]))
	else:
		rpc_id(peer_id, "receive_health", int(player_health[peer_id]))
	_broadcast_inventory(peer_id)
	_save_peer_character(peer_id)


func _check_boss_phase(enemy_id: int, hp: int) -> void:
	if enemy_id != 104 or boss_phase_two or hp > 12:
		return
	boss_phase_two = true
	if enemies.has(104):
		var boss: Dictionary = enemies[104]
		boss.marker.text = "Hollow Regent · PHASE II · %d HP" % hp
		enemies[104] = boss
	for peer_id in avatars.keys():
		_send_hint(int(peer_id), "HOLLOW REGENT · PHASE II · its attacks grow faster and more brutal!")

func _spawn_combat_vfx(at: Vector3, kind: String) -> void:
	var effect := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.55
	mesh.height = 1.1
	effect.mesh = mesh
	effect.global_position = at + Vector3(0, 1.1, 0)
	var material := StandardMaterial3D.new()
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	material.emission_enabled = true
	var tint := Color(0.95, 0.3, 0.12)
	match kind:
		"root": tint = Color(0.35, 0.78, 0.55)
		"drain", "dot", "summon": tint = Color(0.55, 0.25, 0.78)
		"ranged": tint = Color(0.92, 0.75, 0.28)
		"mark": tint = Color(0.95, 0.9, 0.55)
		"magic": tint = Color(0.28, 0.68, 0.98)
	material.albedo_color = tint
	material.emission = tint
	effect.material_override = material
	add_child(effect)
	effect.scale = Vector3(0.25, 0.25, 0.25)
	var tween := create_tween()
	tween.tween_property(effect, "scale", Vector3(2.2, 2.2, 2.2), 0.32)
	tween.tween_callback(effect.queue_free)

@rpc("authority", "call_remote", "unreliable")
func play_skill_vfx(at: Vector3, kind: String) -> void:
	_spawn_combat_vfx(at, kind)
