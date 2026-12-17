extends CharacterBody3D
class_name GrovePlayer

const WALK_SPEED := 6.0
const SPRINT_SPEED := 9.5
const JUMP_VELOCITY := 8.0
const GRAVITY := 24.0

@onready var camera: Camera3D = $SpringArm3D/Camera3D
@onready var body: MeshInstance3D = $Body

var is_local_player := false
var class_id := "warrior"
var class_speed := 1.0
var remote_target := Vector3.ZERO
var remote_yaw := 0.0
var animation_clock := 0.0
var left_arm: MeshInstance3D
var right_arm: MeshInstance3D
var left_leg: MeshInstance3D
var right_leg: MeshInstance3D
var weapon_visual: MeshInstance3D

func _ready() -> void:
	_build_visual_rig()

func configure_local(active: bool) -> void:
	is_local_player = active
	camera.current = active
	if active:
		camera.make_current()
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.42, 0.63, 0.78) if active else Color(0.72, 0.52, 0.34)
	body.material_override = material

func set_class_visual(next_class_id: String) -> void:
	class_id = next_class_id
	var colors := {"warrior": Color(0.55, 0.62, 0.72), "mage": Color(0.35, 0.58, 0.9), "rogue": Color(0.28, 0.72, 0.56), "dragon_lord": Color(0.82, 0.34, 0.18), "paladin": Color(0.92, 0.78, 0.34), "necromancer": Color(0.48, 0.32, 0.62), "ranger": Color(0.45, 0.62, 0.3), "soulweaver": Color(0.32, 0.72, 0.78), "deathknight": Color(0.22, 0.13, 0.24), "ninja": Color(0.14, 0.2, 0.25), "pirate": Color(0.62, 0.32, 0.2), "technomancer": Color(0.2, 0.68, 0.78), "dragonslayer": Color(0.72, 0.24, 0.16), "guardian": Color(0.68, 0.68, 0.48), "dragonrider": Color(0.84, 0.46, 0.2)}
	var material := StandardMaterial3D.new()
	material.albedo_color = colors.get(class_id, colors["warrior"])
	material.metallic = 0.18
	material.roughness = 0.62
	body.material_override = material
	if is_instance_valid(weapon_visual):
		var weapon_material := StandardMaterial3D.new()
		weapon_material.albedo_color = Color(0.72, 0.78, 0.84) if class_id in ["warrior", "paladin"] else colors.get(class_id, colors["warrior"]).lightened(0.22)
		weapon_material.metallic = 0.62
		weapon_visual.material_override = weapon_material
	var class_data: Dictionary = ClassData.get_class(class_id)
	class_speed = float(class_data.get("speed", 1.0))

func simulate(axis: Vector2, wants_jump: bool, wants_sprint: bool, delta: float) -> void:
	var direction := Vector3(axis.x, 0.0, axis.y)
	if direction.length() > 1.0:
		direction = direction.normalized()
	var speed := (SPRINT_SPEED if wants_sprint and direction.length() > 0.1 else WALK_SPEED) * class_speed
	velocity.x = direction.x * speed
	velocity.z = direction.z * speed
	if is_on_floor() and wants_jump:
		velocity.y = JUMP_VELOCITY
	elif not is_on_floor():
		velocity.y -= GRAVITY * delta
	else:
		velocity.y = 0.0
	if direction.length() > 0.08:
		rotation.y = lerp_angle(rotation.y, atan2(direction.x, direction.z), min(1.0, delta * 12.0))
	move_and_slide()
	_animate_visuals(delta, direction.length())

func set_remote_target(position: Vector3, yaw: float) -> void:
	remote_target = position
	remote_yaw = yaw

func interpolate_remote(delta: float) -> void:
	global_position = global_position.lerp(remote_target, min(1.0, delta * 14.0))
	rotation.y = lerp_angle(rotation.y, remote_yaw, min(1.0, delta * 12.0))
	_animate_visuals(delta, 1.0 if global_position.distance_to(remote_target) > 0.08 else 0.0)


func _build_visual_rig() -> void:
	var head := MeshInstance3D.new()
	var head_mesh := SphereMesh.new()
	head_mesh.radius = 0.29
	head_mesh.height = 0.58
	head.mesh = head_mesh
	head.position = Vector3(0, 1.9, 0)
	add_child(head)
	left_arm = _make_limb(Vector3(-0.53, 1.22, 0), 0.16, 0.78)
	right_arm = _make_limb(Vector3(0.53, 1.22, 0), 0.16, 0.78)
	left_leg = _make_limb(Vector3(-0.23, 0.43, 0), 0.18, 0.78)
	right_leg = _make_limb(Vector3(0.23, 0.43, 0), 0.18, 0.78)
	weapon_visual = MeshInstance3D.new()
	var weapon_mesh := BoxMesh.new()
	weapon_mesh.size = Vector3(0.12, 1.15, 0.08)
	weapon_visual.mesh = weapon_mesh
	weapon_visual.position = Vector3(0.68, 0.98, -0.05)
	add_child(weapon_visual)
	set_class_visual(class_id)

func _make_limb(at: Vector3, radius: float, height: float) -> MeshInstance3D:
	var limb := MeshInstance3D.new()
	var mesh := CapsuleMesh.new()
	mesh.radius = radius
	mesh.height = height
	limb.mesh = mesh
	limb.position = at
	add_child(limb)
	return limb

func _animate_visuals(delta: float, movement: float) -> void:
	animation_clock += delta * (9.0 if movement > 0.1 else 2.0)
	var stride := sin(animation_clock) * clampf(movement, 0.0, 1.0)
	body.position.y = lerpf(body.position.y, 0.9 + absf(stride) * 0.07, minf(1.0, delta * 12.0))
	left_arm.rotation.x = lerpf(left_arm.rotation.x, stride * 0.42, minf(1.0, delta * 12.0))
	right_arm.rotation.x = lerpf(right_arm.rotation.x, -stride * 0.42, minf(1.0, delta * 12.0))
	left_leg.rotation.x = lerpf(left_leg.rotation.x, -stride * 0.55, minf(1.0, delta * 12.0))
	right_leg.rotation.x = lerpf(right_leg.rotation.x, stride * 0.55, minf(1.0, delta * 12.0))

func play_attack_animation() -> void:
	if not is_instance_valid(right_arm):
		return
	var tween := create_tween()
	tween.tween_property(right_arm, "rotation:x", -1.15, 0.12)
	tween.tween_property(right_arm, "rotation:x", 0.0, 0.22)
	tween.parallel().tween_property(weapon_visual, "rotation:z", -0.55, 0.12)
	tween.tween_property(weapon_visual, "rotation:z", 0.0, 0.22)
