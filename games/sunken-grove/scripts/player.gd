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
	var colors := {"warrior": Color(0.55, 0.62, 0.72), "mage": Color(0.35, 0.58, 0.9), "rogue": Color(0.28, 0.72, 0.56), "dragon_lord": Color(0.82, 0.34, 0.18), "paladin": Color(0.92, 0.78, 0.34), "necromancer": Color(0.48, 0.32, 0.62), "ranger": Color(0.45, 0.62, 0.3), "soulweaver": Color(0.32, 0.72, 0.78)}
	var material := StandardMaterial3D.new()
	material.albedo_color = colors.get(class_id, colors["warrior"])
	material.metallic = 0.18
	material.roughness = 0.62
	body.material_override = material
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

func set_remote_target(position: Vector3, yaw: float) -> void:
	remote_target = position
	remote_yaw = yaw

func interpolate_remote(delta: float) -> void:
	global_position = global_position.lerp(remote_target, min(1.0, delta * 14.0))
	rotation.y = lerp_angle(rotation.y, remote_yaw, min(1.0, delta * 12.0))
