extends Node3D




const HALL_X:= 66.0
const HALL_Z:= 34.0
const HALL_H:= 7.4

var player: CharacterBody3D
var anim: AnimationPlayer
var cam: Camera3D
var plane: Node3D

var cam_yaw:= 0.0
var start_yaw:= 0.0
var cam_pitch:= -0.1
var cam_dist:= 4.6

var joy_index:= -1
var joy_origin:= Vector2.ZERO
var joy_vec:= Vector2.ZERO
var look_index:= -1
var look_prev:= Vector2.ZERO

var ui: CanvasLayer
var joy_ring: Control
var act_btn: Control
var act_label: Label
var hint: Label
var board_panel: Panel
var board_rows: VBoxContainer

var near_interact:= ""
var anim_idle:= ""
var anim_walk:= ""
var _dbg:= 0
var booked:= false

var flights:= [
	{"no": "MS 651", "to": "الرياض", "gate": "B4", "time": "08:40", "dur": "2س 10د", "code": "RUH", "dep": 520.0, "seats": 120, "books": []}, 
	{"no": "MS 673", "to": "جدة", "gate": "B7", "time": "10:15", "dur": "2س 20د", "code": "JED", "dep": 615.0, "seats": 120, "books": []}, 
	{"no": "MS 655", "to": "الرياض", "gate": "A2", "time": "13:05", "dur": "2س 10د", "code": "RUH", "dep": 785.0, "seats": 120, "books": []}, 
	{"no": "MS 681", "to": "المدينة", "gate": "C1", "time": "15:30", "dur": "1س 55د", "code": "MED", "dep": 930.0, "seats": 120, "books": []}, 
	{"no": "MS 663", "to": "جدة", "gate": "B2", "time": "18:20", "dur": "2س 20د", "code": "JED", "dep": 1100.0, "seats": 120, "books": []}, 
	{"no": "MS 659", "to": "الدمام", "gate": "A5", "time": "21:10", "dur": "2س 35د", "code": "DMM", "dep": 1270.0, "seats": 120, "books": []}, 
]

func _ready() -> void :
	_make_lights()
	_make_collision()
	_make_shell()
	_make_exterior()
	_make_exterior_detail()
	_make_counters()
	_make_seating()
	_make_board()
	_make_gate_and_apron()
	_make_runway()
	_make_player()
	_make_ui()
	var u:= OS.get_environment("GEMEX_UI")
	if u != "":
		if u == "pass":
			for i in 7:
				_auto_booking()
			var pidx:= -1
			for i in flights.size():
				if flights[i]["books"].size() > 0:
					pidx = i
					break
			if pidx >= 0:
				sel_flight = pidx
			_open_console()
			if pidx >= 0:
				_show_pass(flights[pidx]["books"][0])
		elif u == "console":
			for i in 7:
				_auto_booking()
			_open_console()
		elif u == "add":
			for i in 7:
				_auto_booking()
			_open_console()
			_open_add()
		elif u == "cabin":
			booked = true
			_board()
	if OS.get_environment("GEMEX_FLY") != "":
		for i in 5:
			_auto_booking()
		var fi:= 0
		var best:= 1000000000.0
		for i in flights.size():
			if flights[i]["books"].size() > 0 and float(flights[i]["dep"]) < best:
				best = float(flights[i]["dep"])
				fi = i
		sel_flight = fi
		ap_dep = best
		ap_on = true
		print("GEMEX_AP_PLAN dep=", best, " flight=", flights[fi]["code"], " books=", flights[fi]["books"].size())

	var bd:= get_node_or_null("Board")
	if bd:
		print("GEMEX_BOARD gpos=", (bd as Node3D).global_position, " kids=", bd.get_child_count(), " vis=", (bd as Node3D).visible)
	else:
		print("GEMEX_BOARD missing")
	print("GEMEX_AIRPORT_READY")



func _ar_font() -> Font:
	return load("res://assets/fonts/cairo_ar.woff2")

func _mat_emit(c: Color) -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_color = c
	m.emission_enabled = true
	m.emission = c
	m.emission_energy_multiplier = 1.6
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return m


func _tex(name: String) -> Texture2D:
	var t = load("res://assets/airport/tex/%s.jpg" % name)
	return t

func _mat_floor() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("marble_01_Diffuse")
	m.normal_enabled = true
	m.normal_texture = _tex("marble_01_nor_gl")
	m.roughness_texture = _tex("marble_01_Rough")
	m.uv1_scale = Vector3(9, 5, 1)
	m.albedo_color = Color(1.0, 0.965, 0.9)
	m.roughness = 0.62
	m.metallic = 0.0
	m.metallic_specular = 0.35
	return m

func _mat_floor_border() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("marble_01_Diffuse")
	m.normal_enabled = true
	m.normal_texture = _tex("marble_01_nor_gl")
	m.roughness_texture = _tex("marble_01_Rough")
	m.uv1_scale = Vector3(3.0, 3.0, 1)
	m.albedo_color = Color(0.55, 0.52, 0.49)
	m.roughness = 0.6
	return m

func _mat_runner() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("runner_color")
	m.normal_enabled = true
	m.normal_texture = _tex("runner_nor")
	m.uv1_scale = Vector3(2.0, 9.0, 1)
	m.albedo_color = Color(0.34, 0.16, 0.17)
	m.roughness = 0.95
	return m

func _mat_saudi_floor() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("marble_01_Diffuse")
	m.albedo_color = Color(1.06, 1.0, 0.93)
	m.normal_enabled = true
	m.normal_texture = _tex("marble_01_nor_gl")
	m.roughness_texture = _tex("marble_01_Rough")
	m.uv1_scale = Vector3(9, 9, 1)
	m.roughness = 0.72
	m.metallic_specular = 0.1
	m.metallic = 0.0
	return m

func _mat_wall() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_color = Color(0.64, 0.61, 0.55)
	m.roughness = 0.88
	return m

func _mat_ceil() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("concrete_floor_worn_001_Diffuse")
	m.uv1_scale = Vector3(16, 16, 1)
	m.albedo_color = Color(0.5, 0.48, 0.45)
	m.emission_enabled = true
	m.emission = Color(0.3, 0.285, 0.26)
	m.roughness = 0.3
	m.metallic_specular = 0.35
	m.roughness = 0.95
	return m

func _mat_glass() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_color = Color(0.78, 0.86, 0.88, 0.10)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.roughness = 0.05
	m.metallic = 0.55
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	return m

func _mat(col: Color, rough:= 0.7, metal:= 0.0) -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	m.metallic = metal
	return m

func _box(size: Vector3, pos: Vector3, mat: Material, par: Node3D = null) -> MeshInstance3D:
	var mi:= MeshInstance3D.new()
	var bm:= BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	if par == null:
		add_child(mi)
	else:
		par.add_child(mi)
	return mi

func _plane(size: Vector2, pos: Vector3, mat: Material, up:= true) -> MeshInstance3D:
	var mi:= MeshInstance3D.new()
	var pm:= PlaneMesh.new()
	pm.size = size
	mi.mesh = pm
	mi.material_override = mat
	mi.position = pos
	if not up:
		mi.rotation.x = PI
	add_child(mi)
	return mi

func _aabb(n: Node3D) -> AABB:
	var box:= AABB()
	var first:= true
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var m:= (mi as MeshInstance3D)
		var b: AABB = m.global_transform * m.get_aabb()
		if first:
			box = b
			first = false
		else:
			box = box.merge(b)
	return box

func _fit(n: Node3D, target_h: float) -> void :
	var b:= _aabb(n)
	var k: float = target_h / maxf(b.size.y, 0.001)
	n.scale = Vector3(k, k, k)



func _make_lights() -> void :
	var env:= WorldEnvironment.new()
	var e:= Environment.new()
	e.background_mode = Environment.BG_SKY
	var sky:= Sky.new()
	var pano:= PanoramaSkyMaterial.new()
	pano.panorama = load("res://assets/airport/hdri/sky_2k.hdr")
	pano.energy_multiplier = 1.0
	sky.sky_material = pano
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	e.sky = sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	e.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	e.ambient_light_energy = 0.55
	e.ambient_light_color = Color(0.86, 0.84, 0.79)
	e.tonemap_mode = Environment.TONE_MAPPER_ACES
	e.tonemap_exposure = 0.88
	e.tonemap_white = 1.6
	e.glow_enabled = false
	env.environment = e
	add_child(env)

	var sun:= DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-38, 55, 0)
	sun.light_energy = 0.7
	sun.light_color = Color(1.0, 0.91, 0.8)
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 45.0
	add_child(sun)


	for uz in 4:
		for ux in 4:
			var up:= OmniLight3D.new()
			up.position = Vector3(-18.0 + ux * 12.0, HALL_H - 0.35, -10.5 + uz * 7.0)
			up.light_energy = 1.9
			up.omni_range = 5.2
			up.omni_attenuation = 0.6
			up.light_color = Color(1.0, 0.94, 0.86)
			add_child(up)

	for zi in 5:
		var z:= -12.0 + zi * 6.0
		for xi in 5:
			var x:= -20.0 + xi * 10.0
			var lamp:= OmniLight3D.new()
			lamp.position = Vector3(x, 6.3, z)
			lamp.light_energy = 1.55
			lamp.omni_range = 12.0
			lamp.light_color = Color(1.0, 0.89, 0.75)
			add_child(lamp)
			var panel:= _box(Vector3(3.0, 0.1, 1.4), Vector3(x, HALL_H - 0.06, z), _mat_emit(Color(0.88, 0.83, 0.72)))

func _make_collision() -> void :
	var body:= StaticBody3D.new()
	body.name = "Shell"
	add_child(body)
	var fl:= CollisionShape3D.new()
	var bs:= BoxShape3D.new()
	bs.size = Vector3(HALL_X, 0.6, HALL_Z)
	fl.shape = bs
	fl.position = Vector3(0, -0.3, 0)
	body.add_child(fl)
	var walls:= [
		[Vector3(HALL_X * 0.5 - 6.5, HALL_H, 0.6), Vector3( - (HALL_X * 0.25 + 3.25), HALL_H * 0.5, HALL_Z * 0.5 + 0.3)], 
		[Vector3(HALL_X * 0.5 - 6.5, HALL_H, 0.6), Vector3(HALL_X * 0.25 + 3.25, HALL_H * 0.5, HALL_Z * 0.5 + 0.3)], 
		[Vector3(150.0, 0.6, 62.0), Vector3(0, - 0.3, HALL_Z * 0.5 + 31.0)], 
		[Vector3(HALL_X, HALL_H, 0.6), Vector3(0, HALL_H * 0.5, - HALL_Z * 0.5 - 0.3)], 
		[Vector3(0.6, HALL_H, HALL_Z), Vector3(HALL_X * 0.5 + 0.3, HALL_H * 0.5, 0)], 
		[Vector3(0.6, HALL_H, HALL_Z), Vector3( - HALL_X * 0.5 - 0.3, HALL_H * 0.5, 0)], 
	]
	for w in walls:
		var cs:= CollisionShape3D.new()
		var b2:= BoxShape3D.new()
		b2.size = w[0]
		cs.shape = b2
		cs.position = w[1]
		body.add_child(cs)



func _make_shell() -> void :
	var floor_mi:= _plane(Vector2(HALL_X, HALL_Z), Vector3(0, 0, 0), _mat_floor())
	floor_mi.name = "Floor"
	var ceil_mi:= _plane(Vector2(HALL_X, HALL_Z), Vector3(0, HALL_H, 0), _mat_ceil(), false)
	ceil_mi.name = "Ceiling"

	var wall:= _mat_wall()

	var door_w:= 13.0
	var seg_w:= (HALL_X - door_w) * 0.5
	_box(Vector3(seg_w, HALL_H, 0.4), Vector3( - (door_w * 0.5 + seg_w * 0.5), HALL_H * 0.5, HALL_Z * 0.5), wall)
	_box(Vector3(seg_w, HALL_H, 0.4), Vector3(door_w * 0.5 + seg_w * 0.5, HALL_H * 0.5, HALL_Z * 0.5), wall)
	_box(Vector3(door_w, HALL_H - 5.4, 0.4), Vector3(0, 5.4 + (HALL_H - 5.4) * 0.5, HALL_Z * 0.5), wall)

	var zwin:= - HALL_Z * 0.5
	var alu:= _mat(Color(0.28, 0.29, 0.31), 0.45, 0.55)
	var stone:= _mat(Color(0.52, 0.50, 0.47), 0.8)
	_box(Vector3(HALL_X, 0.85, 0.55), Vector3(0, 0.42, zwin), stone)
	_box(Vector3(HALL_X, 0.18, 0.75), Vector3(0, 0.94, zwin + 0.05), alu)
	_box(Vector3(HALL_X, 0.55, 0.6), Vector3(0, HALL_H - 0.28, zwin), alu)
	var gmat:= _mat_glass()
	for i in 12:
		_box(Vector3(5.05, HALL_H - 1.95, 0.06), Vector3( - HALL_X * 0.5 + 2.75 + i * 5.5, 1.03 + (HALL_H - 1.95) * 0.5, zwin - 0.12), gmat)
	for i in 13:
		_box(Vector3(0.22, HALL_H - 1.0, 0.42), Vector3( - HALL_X * 0.5 + i * 5.5, 1.0 + (HALL_H - 1.0) * 0.5, zwin + 0.06), alu)
	_box(Vector3(HALL_X, 0.16, 0.34), Vector3(0, 3.55, zwin + 0.05), alu)

	_box(Vector3(0.4, HALL_H, HALL_Z), Vector3(HALL_X * 0.5, HALL_H * 0.5, 0), wall)

	_box(Vector3(0.4, HALL_H, HALL_Z), Vector3( - HALL_X * 0.5, HALL_H * 0.5, 0), wall)


	for i in 5:
		var x:= -24.0 + i * 12.0
		_box(Vector3(0.9, HALL_H, 0.9), Vector3(x, HALL_H * 0.5, 0), _mat(Color(0.86, 0.86, 0.84), 0.8))


	_box(Vector3(HALL_X - 6.0, 0.4, 7.0), Vector3(0, HALL_H - 0.32, 3.5), _mat(Color(0.46, 0.47, 0.48), 0.9))
	_plane(Vector2(HALL_X, 2.2), Vector3(0, 0.006, - HALL_Z * 0.5 + 1.1), _mat_floor_border())
	_plane(Vector2(HALL_X, 2.2), Vector3(0, 0.006, HALL_Z * 0.5 - 1.1), _mat_floor_border())
	_plane(Vector2(2.2, HALL_Z - 4.4), Vector3( - HALL_X * 0.5 + 1.1, 0.006, 0), _mat_floor_border())
	_plane(Vector2(2.2, HALL_Z - 4.4), Vector3(HALL_X * 0.5 - 1.1, 0.006, 0), _mat_floor_border())
	_plane(Vector2(5.5, 22.0), Vector3(0, 0.012, 2.0), _mat_runner())




func _dress_down(m: Node3D) -> void :
	var sh:= Shader.new()
	sh.code = "\nshader_type spatial;\nrender_mode cull_disabled;\nuniform vec3 shirt : source_color = vec3(0.33, 0.42, 0.56);\nuniform vec3 trousers : source_color = vec3(0.17, 0.18, 0.22);\nuniform vec3 skin : source_color = vec3(0.72, 0.54, 0.42);\nuniform vec3 hair : source_color = vec3(0.09, 0.07, 0.06);\nuniform vec3 belt : source_color = vec3(0.10, 0.10, 0.12);\nuniform vec3 shoe : source_color = vec3(0.09, 0.09, 0.10);\nuniform float y_min = 0.0;\nuniform float y_max = 1.72;\nvarying float hy;\nvoid vertex() {\n\thy = VERTEX.z;\n}\nvoid fragment() {\n\tfloat y = (hy - y_min) / max(0.001, y_max - y_min);\n\tvec3 c = trousers;\n\tif (y > 0.945) { c = hair; }\n\telse if (y > 0.845) { c = skin; }\n\telse if (y > 0.545) { c = shirt; }\n\telse if (y > 0.495) { c = belt; }\n\telse if (y < 0.045) { c = shoe; }\n\tALBEDO = c;\n\tROUGHNESS = 0.96;\n\tSPECULAR = 0.08;\n}\n"



























	for mi in m.find_children("*", "MeshInstance3D", true, false):
		var mm2:= mi as MeshInstance3D
		var nm:= String(mm2.name).to_lower()
		if nm.contains("visor"):
			mm2.visible = false
			continue
		if mm2.mesh:
			var ab:= mm2.mesh.get_aabb()
			var ys:= PackedFloat32Array()
			for si in mm2.mesh.get_surface_count():
				var arr = mm2.mesh.surface_get_arrays(si)
				var verts: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
				for v in verts:
					ys.append(v.z)
			ys.sort()
			var nn:= ys.size()
			var qs:= ""
			for qi in [0.02, 0.1, 0.25, 0.5, 0.75, 0.9, 0.98]:
				qs += " p" + str(int(qi * 100)) + "=" + str(ys[int(nn * qi)])
			print("GEMEX_QS", qs)
			print("GEMEX_SURF n=", mm2.mesh.get_surface_count(), " override=", mm2.material_override, " mesh_surfs=", mm2.mesh.get_surface_count())
			for si4 in mm2.mesh.get_surface_count():
				var sm4 = mm2.mesh.surface_get_material(si4)
				print("GEMEX_SURFMAT ", si4, " ", (sm4.name if sm4 else "null"), " ovr=", mm2.get_surface_override_material(si4))
			var ymin:= ys[int(nn * 0.02)]
			var ymax:= ys[int(nn * 0.98)]
			print("GEMEX_DRESS ", mm2.name, " n=", nn, " p2=", ymin, " p98=", ymax, " aabb=", ab.position.y, "..", ab.end.y)
			var sk:= mm2.find_parent("Skeleton3D")
			if sk == null:
				sk = mm2.get_node_or_null("../Skeleton3D") as Skeleton3D
			if sk:
				for bi in sk.get_bone_count():
					var bn:= String(sk.get_bone_name(bi)).to_lower()
					if bn.contains("head") or bn.contains("hips") or bn.contains("foot") or bn.contains("spine") or bn.contains("neck") or bn.contains("hand"):
						print("GEMEX_BONE ", sk.get_bone_name(bi), " rest_y=", sk.get_bone_rest(bi).origin.y, " scale=", sk.get_bone_rest(bi).basis.get_scale())
			var sm:= ShaderMaterial.new()
			sm.shader = sh
			sm.set_shader_parameter("y_min", ymin)
			sm.set_shader_parameter("y_max", ymax)
			for si in mm2.mesh.get_surface_count():
				mm2.set_surface_override_material(si, sm)



func _mat_pave() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("concrete_floor_worn_001_Diffuse")
	m.normal_enabled = true
	m.normal_texture = _tex("concrete_floor_worn_001_nor_gl")
	m.roughness_texture = _tex("concrete_floor_worn_001_Rough")
	m.uv1_scale = Vector3(38, 38, 1)
	m.albedo_color = Color(1.55, 1.47, 1.33)
	m.roughness = 1.0
	return m

func _mat_road() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("concrete_floor_worn_001_Diffuse")
	m.normal_enabled = true
	m.normal_texture = _tex("concrete_floor_worn_001_nor_gl")
	m.roughness_texture = _tex("concrete_floor_worn_001_Rough")
	m.uv1_scale = Vector3(26, 8, 1)
	m.albedo_color = Color(0.21, 0.215, 0.225)
	m.roughness = 0.95
	return m

func _make_exterior() -> void :
	var zc:= HALL_Z * 0.5
	var pave:= _mat_pave()
	_plane(Vector2(150, 64), Vector3(0, 0.001, zc + 32.0), pave)
	_box(Vector3(150, 0.2, 0.55), Vector3(0, 0.1, zc + 44.0), _mat(Color(0.74, 0.73, 0.70), 0.9))
	_plane(Vector2(150, 18), Vector3(0, 0.004, zc + 53.2), _mat_road())
	_box(Vector3(150, 0.2, 0.55), Vector3(0, 0.1, zc + 62.4), _mat(Color(0.74, 0.73, 0.70), 0.9))

	var frame:= _mat(Color(0.27, 0.28, 0.30), 0.5, 0.3)
	var gmat:= _mat_glass()
	_box(Vector3(15.4, 0.6, 1.1), Vector3(0, 5.35, zc + 0.3), frame)
	_box(Vector3(0.6, 5.4, 1.1), Vector3( - 7.4, 2.7, zc + 0.3), frame)
	_box(Vector3(0.6, 5.4, 1.1), Vector3(7.4, 2.7, zc + 0.3), frame)
	for sx in [ - 1.0, 1.0]:
		for i in 2:
			_box(Vector3(2.6, 4.9, 0.12), Vector3(sx * (2.15 + i * 2.7), 2.45, zc + 0.1), gmat)
			_box(Vector3(0.14, 5.1, 0.2), Vector3(sx * (0.85 + i * 2.7), 2.55, zc + 0.14), frame)
			_box(Vector3(0.14, 5.1, 0.2), Vector3(sx * (3.45 + i * 2.7), 2.55, zc + 0.14), frame)
	_box(Vector3(13.0, 0.16, 0.24), Vector3(0, 5.05, zc + 0.14), frame)
	_box(Vector3(0.5, 5.1, 1.3), Vector3( - 6.6, 2.55, zc + 0.55), frame)
	_box(Vector3(0.5, 5.1, 1.3), Vector3(6.6, 2.55, zc + 0.55), frame)
	_box(Vector3(13.0, 0.06, 1.4), Vector3(0, 0.03, zc + 0.55), _mat(Color(0.72, 0.71, 0.68), 0.5))
	# light spilling out of the hall through the doors
	for sx3 in [ - 1.0, 1.0]:
		var pl:= OmniLight3D.new()
		pl.position = Vector3(sx3 * 2.5, 3.2, zc - 2.0)
		pl.light_energy = 2.4
		pl.omni_range = 9.0
		pl.light_color = Color(1.0, 0.95, 0.88)
		add_child(pl)
	var doorl:= OmniLight3D.new()
	doorl.position = Vector3(0, 4.6, zc + 1.2)
	doorl.light_energy = 0.8
	doorl.omni_range = 6.0
	doorl.light_color = Color(1.0, 0.96, 0.9)
	add_child(doorl)
	for sx in [ - 1.0, 1.0]:
		_box(Vector3(23.0, 3.6, 0.12), Vector3(sx * 20.0, 3.0, zc + 0.16), gmat)
		for i in 5:
			_box(Vector3(0.16, 3.9, 0.2), Vector3(sx * (9.0 + i * 5.5), 3.0, zc + 0.2), frame)
		_box(Vector3(23.0, 0.9, 0.5), Vector3(sx * 20.0, 1.35, zc + 0.22), _mat(Color(0.58, 0.57, 0.54), 0.85))
		_box(Vector3(23.0, 0.9, 0.5), Vector3(sx * 20.0, 5.0, zc + 0.22), _mat(Color(0.58, 0.57, 0.54), 0.85))
	_box(Vector3(17.4, 1.5, 0.35), Vector3(0, 6.85, zc + 11.5), _mat(Color(0.16, 0.17, 0.19), 0.6, 0.2))
	_box(Vector3(HALL_X, 0.85, 0.6), Vector3(0, HALL_H + 0.42, zc + 0.2), _mat(Color(0.66, 0.65, 0.62), 0.85))
	_box(Vector3(24.0, 4.2, 7.2), Vector3(0, HALL_H + 2.1, zc + 1.6), _mat(Color(0.70, 0.69, 0.66), 0.8))
	_box(Vector3(20.0, 1.5, 0.3), Vector3(0, HALL_H + 3.1, zc + 5.25), gmat)

	var can:= _mat(Color(0.40, 0.41, 0.43), 0.72, 0.18)
	var soffit:= _mat(Color(0.72, 0.71, 0.68), 0.75)
	_box(Vector3(35.0, 0.55, 11.0), Vector3(0, 6.55, zc + 6.0), can)
	_box(Vector3(35.0, 0.3, 0.42), Vector3(0, 6.18, zc + 11.4), can)
	_box(Vector3(35.0, 0.1, 11.0), Vector3(0, 6.25, zc + 6.0), soffit)
	# ribs under the canopy and a lit fascia strip
	for i in 9:
		_box(Vector3(35.0, 0.22, 0.26), Vector3(0, 6.12, zc + 1.4 + i * 1.2), can)
	_box(Vector3(35.0, 0.1, 0.12), Vector3(0, 6.02, zc + 11.3), _mat_emit(Color(1.0, 0.94, 0.84)))
	for sx in [ - 1.0, 1.0]:
		for k in 2:
			_box(Vector3(0.85, 6.4, 0.85), Vector3(sx * 13.5, 3.2, zc + 3.5 + k * 6.2), _mat(Color(0.80, 0.80, 0.78), 0.55))
	for i in 6:
		var lx2:= - 15.0 + i * 6.0
		_box(Vector3(0.55, 0.12, 0.55), Vector3(lx2, 6.14, zc + 4.5), _mat(Color(0.18, 0.18, 0.19), 0.4, 0.6))
		_box(Vector3(0.42, 0.04, 0.42), Vector3(lx2, 6.07, zc + 4.5), _mat_emit(Color(1.0, 0.95, 0.86)))
		var l:= OmniLight3D.new()
		l.position = Vector3(lx2, 6.0, zc + 4.5)
		l.light_energy = 1.7
		l.omni_range = 11.0
		l.light_color = Color(1.0, 0.92, 0.80)
		add_child(l)

	var sv:= SubViewport.new()
	sv.size = Vector2i(1800, 300)
	sv.transparent_bg = true
	sv.disable_3d = true
	sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	add_child(sv)
	var sl:= Label.new()
	sl.text = "مطار القاهرة الدولي"
	sl.add_theme_font_override("font", _ar_font())
	sl.add_theme_font_size_override("font_size", 104)
	sl.add_theme_color_override("font_color", Color(1, 1, 1))
	sl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	sl.size = Vector2(1800, 300)
	sl.position = Vector2.ZERO
	sv.add_child(sl)
	var qm:= QuadMesh.new()
	qm.size = Vector2(17.0, 2.6)
	var q:= MeshInstance3D.new()
	q.mesh = qm
	var qmat:= StandardMaterial3D.new()
	qmat.albedo_texture = sv.get_texture()
	qmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	qmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	qmat.cull_mode = BaseMaterial3D.CULL_DISABLED
	q.material_override = qmat
	q.position = Vector3(0, 6.85, zc + 11.72)
	add_child(q)

	var palm = load("res://assets/models/palm_trio.glb")
	var ptex = load("res://assets/models/palm_tex.png")
	for i in 4:
		var px: float = [ - 30.0, - 15.5, 15.5, 30.0][i]
		var pm: Node3D = palm.instantiate()
		add_child(pm)
		_fit(pm, 5.6)
		var pb:= _aabb(pm)
		pm.position = Vector3(px, - pb.position.y, zc + 19.0 if absf(px) > 20.0 else zc + 23.0)
		var pmat:= StandardMaterial3D.new()
		if ptex:
			pmat.albedo_texture = ptex
		pmat.albedo_color = Color(0.92, 1.05, 0.66)
		pmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
		pmat.alpha_scissor_threshold = 0.35
		pmat.cull_mode = BaseMaterial3D.CULL_DISABLED
		pmat.roughness = 0.9
		for mi in pm.find_children("*", "MeshInstance3D", true, false):
			var mm3:= mi as MeshInstance3D
			if mm3.mesh:
				for si2 in mm3.mesh.get_surface_count():
					mm3.set_surface_override_material(si2, pmat)

	var chair = load("res://assets/airport/props/modern_arm_chair_01/modern_arm_chair_01_1k.gltf")
	for sx in [ - 1.0, 1.0]:
		for i in 4:
			var ci: Node3D = chair.instantiate()
			add_child(ci)
			_fit(ci, 0.86)
			var cb:= _aabb(ci)
			ci.position = Vector3(sx * 19.0 + (i - 1.5) * 1.15, - cb.position.y, zc + 12.0)
			ci.rotation.y = PI

	_box(Vector3(2.2, 1.5, 2.2), Vector3( - 19.0, 0.75, zc + 12.0), _mat(Color(0.36, 0.37, 0.39), 0.8))
	_box(Vector3(2.2, 1.5, 2.2), Vector3(19.0, 0.75, zc + 12.0), _mat(Color(0.36, 0.37, 0.39), 0.8))

func _mat_facade() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("concrete_floor_worn_001_Diffuse")
	m.normal_enabled = true
	m.normal_texture = _tex("concrete_floor_worn_001_nor_gl")
	m.roughness_texture = _tex("concrete_floor_worn_001_Rough")
	m.uv1_scale = Vector3(18, 6, 1)
	m.albedo_color = Color(1.55, 1.50, 1.42)
	m.roughness = 0.85
	return m

func _mat_stone() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("marble_01_Diffuse")
	m.normal_enabled = true
	m.normal_texture = _tex("marble_01_nor_gl")
	m.roughness_texture = _tex("marble_01_Rough")
	m.uv1_scale = Vector3(8, 1.4, 1)
	m.albedo_color = Color(0.78, 0.74, 0.68)
	m.roughness = 0.7
	return m

func _mat_asphalt() -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_texture = _tex("asphalt_color")
	m.normal_enabled = true
	m.normal_texture = _tex("asphalt_nor")
	m.uv1_scale = Vector3(14, 3, 1)
	m.albedo_color = Color(0.80, 0.79, 0.77)
	m.roughness = 0.92
	return m

func _make_exterior_detail() -> void :
	var zc:= HALL_Z * 0.5
	var fac:= _mat_facade()
	var stone:= _mat_stone()
	var alu:= _mat(Color(0.26, 0.27, 0.29), 0.45, 0.6)
	var glass:= _mat_glass()

	for sx in [ - 1.0, 1.0]:
		_box(Vector3(20.0, 5.6, 17.0), Vector3(sx * 44.0, 2.8, zc + 3.0), fac)
		_box(Vector3(20.4, 0.6, 17.4), Vector3(sx * 44.0, 5.9, zc + 3.0), alu)
		_box(Vector3(18.0, 1.5, 0.12), Vector3(sx * 44.0, 4.3, zc + 11.5), glass)
	_box(Vector3(11.0, 2.4, 7.0), Vector3(9.0, HALL_H + 5.4, zc + 2.0), fac)
	_box(Vector3(6.0, 3.2, 4.0), Vector3( - 8.0, HALL_H + 5.8, zc + 3.0), alu)
	_box(Vector3(46.0, 1.25, 0.7), Vector3( - 36.0, 0.62, zc + 0.35), stone)
	_box(Vector3(46.0, 1.25, 0.7), Vector3(36.0, 0.62, zc + 0.35), stone)

	_plane(Vector2(120, 11.0), Vector3(0, 0.008, zc + 39.0), _mat_asphalt())
	_box(Vector3(120, 0.22, 0.6), Vector3(0, 0.11, zc + 33.4), stone)
	_box(Vector3(120, 0.22, 0.6), Vector3(0, 0.11, zc + 44.6), stone)
	for i in 16:
		_box(Vector3(3.4, 0.02, 0.16), Vector3( - 54.0 + i * 7.2, 0.015, zc + 39.0), _mat(Color(0.92, 0.9, 0.86), 0.8))
	_box(Vector3(120, 0.02, 0.14), Vector3(0, 0.015, zc + 33.9), _mat(Color(0.92, 0.9, 0.86), 0.8))
	_box(Vector3(120, 0.02, 0.14), Vector3(0, 0.015, zc + 44.1), _mat(Color(0.92, 0.9, 0.86), 0.8))

	for i in 7:
		var lx:= - 45.0 + i * 15.0
		_box(Vector3(0.22, 8.2, 0.22), Vector3(lx, 4.1, zc + 32.4), alu)
		_box(Vector3(1.7, 0.16, 0.5), Vector3(lx, 8.2, zc + 31.9), alu)
		_box(Vector3(1.2, 0.1, 0.34), Vector3(lx, 8.08, zc + 31.8), _mat_emit(Color(1.0, 0.95, 0.85)))
		var sl:= OmniLight3D.new()
		sl.position = Vector3(lx, 7.9, zc + 31.8)
		sl.light_energy = 0.7
		sl.omni_range = 12.0
		sl.light_color = Color(1.0, 0.93, 0.82)
		add_child(sl)

	# real props from Poly Haven (CC0)
	var bin_scene = load("res://assets/airport/props2/metal_trash_can/metal_trash_can_2k.gltf")
	if bin_scene:
		for i in 4:
			var bi: Node3D = bin_scene.instantiate()
			add_child(bi)
			_fit(bi, 0.95)
			var bb:= _aabb(bi)
			bi.position = Vector3( - 21.0 + i * 14.0, - bb.position.y, zc + 14.0)
	var bar_scene = load("res://assets/airport/props2/concrete_road_barrier/concrete_road_barrier_2k.gltf")
	if bar_scene:
		for i in 6:
			var ba: Node3D = bar_scene.instantiate()
			add_child(ba)
			_fit(ba, 1.05)
			var bab:= _aabb(ba)
			ba.position = Vector3( - 40.0 + i * 16.0, - bab.position.y, zc + 32.9)
	var lamp_scene = load("res://assets/airport/props2/industrial_wall_lamp/industrial_wall_lamp_2k.gltf")
	if lamp_scene:
		for sx4 in [ - 1.0, 1.0]:
			for i in 2:
				var li: Node3D = lamp_scene.instantiate()
				add_child(li)
				_fit(li, 0.55)
				var lib:= _aabb(li)
				li.position = Vector3(sx4 * (5.0 + i * 6.0), 5.75 - lib.position.y, zc + 2.2)
	var flood_scene = load("res://assets/airport/props2/flood_lights/flood_lights_2k.gltf")
	if flood_scene:
		for i in 7:
			var fi: Node3D = flood_scene.instantiate()
			add_child(fi)
			_fit(fi, 0.5)
			fi.position = Vector3( - 45.0 + i * 15.0, 7.85, zc + 31.9)

	for i in 3:
		var pz:= zc + 24.0 + i * 6.0
		_box(Vector3(3.4, 0.9, 3.4), Vector3( - 27.0, 0.45, pz), stone)
		_box(Vector3(3.4, 0.9, 3.4), Vector3(27.0, 0.45, pz), stone)

	var city:= _mat(Color(0.62, 0.60, 0.57), 0.9)
	for i in 9:
		var cx:= - 150.0 + i * 38.0
		var h:= 14.0 + float((i * 7) % 26)
		var w:= 20.0 + float((i * 11) % 18)
		_box(Vector3(w, h, 22.0), Vector3(cx, h * 0.5, 150.0 + float((i * 13) % 40)), city)
		_box(Vector3(w * 0.9, h * 0.55, 0.4), Vector3(cx, h * 0.55, 139.0), _mat(Color(0.30, 0.33, 0.36), 0.4, 0.2))


func _make_runway() -> void :
	var asph:= _mat_asphalt()
	asph.uv1_scale = Vector3(6, 90, 1)
	var strip:= _plane(Vector2(60.0, 1900.0), Vector3(26.0, -0.03, - 60.0 - 950.0), asph)
	strip.name = "Runway"
	var paint:= _mat(Color(0.93, 0.93, 0.9), 0.55)
	var shoulder:= _mat(Color(0.78, 0.78, 0.74), 0.6)
	for sx in [ - 1.0, 1.0]:
		_plane(Vector2(0.9, 1900.0), Vector3(26.0 + sx * 29.0, -0.02, - 60.0 - 950.0), shoulder)
		_plane(Vector2(0.7, 1880.0), Vector3(26.0 + sx * 27.0, -0.01, - 60.0 - 950.0), paint)
	var z: float = - 90.0
	while z > - 1950.0:
		_plane(Vector2(0.8, 26.0), Vector3(26.0, -0.01, z), paint)
		z -= 58.0
	for i in 8:
		var off: float = - 11.0 + i * 3.2
		_plane(Vector2(1.6, 24.0), Vector3(26.0 + off, -0.01, - 70.0), paint)
	var taxi2:= _plane(Vector2(0.5, 120.0), Vector3(26.0, -0.005, - 68.0), _mat(Color(0.88, 0.78, 0.22), 0.85))
	taxi2.name = "TaxiLine"

func _make_counters() -> void :
	var desk_scene = load("res://assets/airport/props/metal_office_desk/metal_office_desk_1k.gltf")
	var screen_mat:= _mat(Color(0.06, 0.07, 0.09), 0.35, 0.2)
	for i in 6:
		var x:= -20.0 + i * 8.0
		var z:= 12.4
		var counter:= _box(Vector3(5.6, 1.15, 1.5), Vector3(x, 0.58, z), _mat(Color(0.2, 0.26, 0.34), 0.5, 0.15))
		counter.name = "Counter%d" % i
		_box(Vector3(5.6, 0.12, 1.6), Vector3(x, 1.18, z), _mat(Color(0.86, 0.86, 0.84), 0.4, 0.1))

		_box(Vector3(0.9, 0.55, 0.06), Vector3(x + 1.6, 1.45, z + 0.2), screen_mat)

		var plate:= Label3D.new()
		plate.text = "%d" % (i + 1)
		plate.font = _ar_font()
		plate.font_size = 128
		plate.pixel_size = 0.006
		plate.modulate = Color(1, 1, 1)
		plate.position = Vector3(x, 2.86, z - 0.42)
		plate.rotation.y = PI
		add_child(plate)
		_box(Vector3(0.9, 0.5, 0.08), Vector3(x, 2.9, z - 0.38), _mat(Color(0.1, 0.12, 0.16), 0.4))

		_box(Vector3(6.2, 2.25, 0.16), Vector3(x, 2.37, z + 0.72), _mat(Color(0.68, 0.66, 0.61), 0.85))
		_box(Vector3(6.2, 0.9, 0.34), Vector3(x, 3.62, z + 0.68), _mat(Color(0.16, 0.21, 0.3), 0.6))


	var desk:= Node3D.new()
	desk.name = "BookingDesk"
	desk.position = Vector3(-24.0, 0, 8.0)
	add_child(desk)
	_box(Vector3(2.4, 1.1, 1.1), Vector3(0, 0.55, 0), _mat(Color(0.16, 0.22, 0.3), 0.5, 0.1), desk)
	_box(Vector3(2.4, 0.1, 1.2), Vector3(0, 1.15, 0), _mat(Color(0.88, 0.88, 0.86), 0.4, 0.1), desk)
	_box(Vector3(0.75, 0.45, 0.05), Vector3(0, 1.42, -0.1), screen_mat, desk)
	_box(Vector3(0.1, 0.22, 0.1), Vector3(0, 1.28, -0.1), _mat(Color(0.12, 0.12, 0.13), 0.6), desk)
	_box(Vector3(1.15, 0.5, 0.08), Vector3(0, 2.0, -0.24), _mat(Color(0.09, 0.12, 0.18), 0.55), desk)
	var kl:= Label3D.new()
	kl.text = "حجز"
	kl.font = _ar_font()
	kl.font_size = 96
	kl.pixel_size = 0.0055
	kl.modulate = Color(1.0, 0.92, 0.62)
	kl.position = Vector3(0, 2.0, -0.29)
	kl.rotation.y = PI
	desk.add_child(kl)

	_box(Vector3(8.4, 0.03, 6.0), Vector3(0.4, 0.016, -2.6), _mat(Color(0.12, 0.16, 0.23), 0.96), desk)
	_box(Vector3(8.4, 0.012, 0.16), Vector3(0.4, 0.032, -5.52), _mat(Color(0.62, 0.52, 0.28), 0.7, 0.2), desk)
	var ch_scene = load("res://assets/airport/props/modern_arm_chair_01/modern_arm_chair_01_1k.gltf")
	if ch_scene:
		for i in 4:
			var ch: Node3D = ch_scene.instantiate()
			desk.add_child(ch)
			ch.position = Vector3(-3.2 + i * 1.5, 0.0, -3.3)
			ch.rotation.y = PI
			var cb:= _aabb(ch)
			ch.position.y = - cb.position.y



func _make_seating() -> void :
	var chair = load("res://assets/airport/props/modern_arm_chair_01/modern_arm_chair_01_1k.gltf")
	if chair == null:
		return
	var row:= 0
	for zr in [-4.0, -8.0]:
		for i in 9:
			var c: Node3D = chair.instantiate()
			add_child(c)
			_fit(c, 0.86)
			var b:= _aabb(c)
			c.position = Vector3(-16.0 + i * 2.1 + row * 0.0, - b.position.y, zr)
			c.rotation.y = PI
			row += 1



func _make_board() -> void :
	var root:= Node3D.new()
	root.name = "Board"
	root.position = Vector3(0, 3.95, 10.4)
	add_child(root)
	_box(Vector3(15.0, 2.7, 0.22), Vector3(0, 0, 0), _mat(Color(0.04, 0.05, 0.07), 0.4), root)
	var fnt:= _ar_font()
	var head:= Label3D.new()
	head.text = "الرحلة        الوجهة       البوابة      الوقت"
	head.font = fnt
	head.font_size = 64
	head.pixel_size = 0.0072
	head.modulate = Color(1.0, 0.82, 0.3)
	head.position = Vector3(0, 1.18, -0.14)
	head.rotation.y = PI
	root.add_child(head)
	var rows:= Node3D.new()
	rows.name = "Rows"
	root.add_child(rows)
	_refresh_board()

func _refresh_board() -> void :
	var root:= get_node_or_null("Board")
	if root == null:
		return
	var rows:= root.get_node_or_null("Rows")
	if rows == null:
		return
	for c in rows.get_children():
		c.queue_free()
	var fnt:= _ar_font()
	var sorted:= flights.duplicate()
	sorted.sort_custom( func(a, b): return float(a["dep"]) < float(b["dep"]))
	var n: int = mini(sorted.size(), 7)
	for i in n:
		var f = sorted[i]
		var l:= Label3D.new()
		l.text = "%s      %s      %s      %s" % [f["no"], f["to"], f["gate"], f["time"]]
		l.font = fnt
		l.font_size = 60
		l.pixel_size = 0.0072
		l.modulate = Color(0.93, 0.95, 1.0)
		l.position = Vector3(0, 0.8 - i * 0.4, -0.14)
		l.rotation.y = PI
		rows.add_child(l)



func _make_gate_and_apron() -> void :
	var apron:= _plane(Vector2(220, 150), Vector3(0, -0.02, - HALL_Z * 0.5 - 72.0), _mat(Color(0.4, 0.4, 0.41), 0.95))
	apron.name = "Apron"
	var taxi:= _plane(Vector2(300, 3.0), Vector3(0, -0.01, - HALL_Z * 0.5 - 52.0), _mat(Color(0.86, 0.8, 0.24), 0.9))
	taxi.name = "TaxiLine"

	var plane_scene = load("res://assets/airport/plane/a320.glb")
	if plane_scene:
		plane = plane_scene.instantiate()
		add_child(plane)
		_fit(plane, 11.8)
		var pb:= _aabb(plane)
		plane.position = Vector3(26.0, - pb.position.y - 0.02, - HALL_Z * 0.5 - 34.0)
		plane.rotation.y = 0.0
		plane.name = "A320"
		print("GEMEX_PLANE size=", pb.size, " pos=", plane.position)


	var gate:= Node3D.new()
	gate.name = "Gate"
	gate.position = Vector3(10.0, 0, - HALL_Z * 0.5 + 0.3)
	add_child(gate)
	# gate board: mounted lit panel, white lettering, flight line under it
	var metal:= _mat(Color(0.17, 0.18, 0.20), 0.42, 0.65)
	_box(Vector3(4.15, 1.95, 0.3), Vector3(0, 4.25, 0.05), metal, gate)
	_box(Vector3(0.14, 1.35, 0.14), Vector3( - 1.55, 5.55, 0.05), metal, gate)
	_box(Vector3(0.14, 1.35, 0.14), Vector3(1.55, 5.55, 0.05), metal, gate)
	_box(Vector3(4.3, 0.12, 0.42), Vector3(0, 5.28, 0.05), metal, gate)
	var bsv:= SubViewport.new()
	bsv.size = Vector2i(1200, 560)
	bsv.transparent_bg = false
	bsv.disable_3d = true
	bsv.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	gate.add_child(bsv)
	var bg:= ColorRect.new()
	bg.color = Color(0.10, 0.145, 0.19)
	bg.size = Vector2(1200, 560)
	bsv.add_child(bg)
	var bl:= Label.new()
	bl.text = "B4"
	bl.add_theme_font_override("font", _ar_font())
	bl.add_theme_font_size_override("font_size", 250)
	bl.add_theme_color_override("font_color", Color(1, 1, 1))
	bl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bl.size = Vector2(1200, 330)
	bl.position = Vector2(0, 20)
	bsv.add_child(bl)
	var bl2:= Label.new()
	bl2.text = "الرياض · MS 651"
	bl2.add_theme_font_override("font", _ar_font())
	bl2.add_theme_font_size_override("font_size", 96)
	bl2.add_theme_color_override("font_color", Color(0.97, 0.98, 1.0))
	bl2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bl2.size = Vector2(1200, 150)
	bl2.position = Vector2(0, 360)
	bsv.add_child(bl2)
	var bq:= QuadMesh.new()
	bq.size = Vector2(3.95, 1.78)
	var bqi:= MeshInstance3D.new()
	bqi.mesh = bq
	var bmat:= StandardMaterial3D.new()
	bmat.albedo_texture = bsv.get_texture()
	bmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	bqi.material_override = bmat
	bqi.position = Vector3(0, 4.25, 0.215)
	gate.add_child(bqi)
	var glight:= OmniLight3D.new()
	glight.position = Vector3(0, 3.3, 1.2)
	glight.light_energy = 0.55
	glight.omni_range = 7.0
	glight.light_color = Color(0.92, 0.95, 1.0)
	gate.add_child(glight)



func _make_player() -> void :
	player = CharacterBody3D.new()
	player.name = "Player"
	player.position = Vector3(0, 0, 44.0)
	add_child(player)

	var col:= CollisionShape3D.new()
	var cap:= CapsuleShape3D.new()
	cap.radius = 0.32
	cap.height = 1.7
	col.shape = cap
	col.position = Vector3(0, 0.85, 0)
	player.add_child(col)

	var model_scene = load("res://assets/airport/char/casual_walker.glb")
	if model_scene:
		var m: Node3D = model_scene.instantiate()
		m.name = "Model"
		player.add_child(m)
		var b0:= _aabb(m)
		print("GEMEX_MODEL_AABB0 size=", b0.size, " pos=", b0.position)
		_fit(m, 1.72)
		var b:= _aabb(m)
		print("GEMEX_MODEL_AABB1 size=", b.size, " scale=", m.scale)
		m.position.y = - b.position.y
		for mi_l in m.find_children("*", "MeshInstance3D", true, false):
			var mmx:= mi_l as MeshInstance3D
			if mmx.mesh:
				for si_l in mmx.mesh.get_surface_count():
					var sm_l = mmx.mesh.surface_get_material(si_l)
					if sm_l is StandardMaterial3D:
						var dm:= (sm_l as StandardMaterial3D).duplicate() as StandardMaterial3D
						dm.albedo_color = dm.albedo_color * Color(1.22, 1.20, 1.18, 1.0)
						dm.roughness = minf(dm.roughness, 0.85)
						mmx.set_surface_override_material(si_l, dm)
		if OS.get_environment("GEMEX_OLDCHAR") != "":
			_dress_down(m)
		if OS.get_environment("GEMEX_NOPLAYER") != "":
			m.visible = false
		if OS.get_environment("GEMEX_FLAT") != "":
			var fm:= StandardMaterial3D.new()
			fm.albedo_color = Color(0.1, 0.9, 0.2)
			fm.cull_mode = BaseMaterial3D.CULL_DISABLED
			for mi2 in m.find_children("*", "MeshInstance3D", true, false):
				var mmi:= mi2 as MeshInstance3D
				if mmi.mesh:
					for si3 in mmi.mesh.get_surface_count():
						mmi.set_surface_override_material(si3, fm)
		for mi in m.find_children("*", "MeshInstance3D", true, false):
			(mi as MeshInstance3D).extra_cull_margin = 8.0
			var mm:= mi as MeshInstance3D
			if OS.get_environment("GEMEX_NOCULL") != "" and mm.mesh:
				for si in mm.mesh.get_surface_count():
					var smat = mm.mesh.surface_get_material(si)
					if smat is StandardMaterial3D:
						(smat as StandardMaterial3D).cull_mode = BaseMaterial3D.CULL_DISABLED
			if OS.get_environment("GEMEX_DBG") != "":
				var bx:= MeshInstance3D.new()
				var bm:= BoxMesh.new()
				bm.size = Vector3(0.4, 0.4, 0.4)
				bx.mesh = bm
				bx.position = Vector3(0, 1.0, 0)
				(mi as Node3D).get_parent().add_child(bx)


		anim = m.find_child("AnimationPlayer", true, false)
		if anim:
			var names:= anim.get_animation_list()
			print("GEMEX_ANIMS ", names)
			for n in names:
				var ln:= String(n).to_lower()
				if ln.begins_with("idle") or ln.begins_with("stand"):
					anim_idle = n
				elif ln.begins_with("walk"):
					anim_walk = n
			if OS.get_environment("GEMEX_NOANIM") == "" and anim_idle != "":
				anim.play(anim_idle)

	cam = Camera3D.new()
	cam.name = "Cam"
	cam.fov = 62.0
	cam.current = true
	add_child(cam)



func _make_ui() -> void :
	ui = CanvasLayer.new()
	ui.layer = 5
	add_child(ui)
	var f = load("res://assets/fonts/cairo_ar.woff2")
	var fv:= FontVariation.new()
	if f:
		fv.base_font = f
		fv.variation_opentype = {"wght": 700}

	joy_ring = Control.new()
	joy_ring.set_script(load("res://hud_icon.gd"))
	joy_ring.set("kind", "joy")
	joy_ring.mouse_filter = Control.MOUSE_FILTER_IGNORE
	joy_ring.visible = false
	ui.add_child(joy_ring)

	act_btn = Panel.new()
	act_btn.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb:= StyleBoxFlat.new()
	sb.bg_color = Color(0.06, 0.07, 0.09, 0.55)
	sb.set_corner_radius_all(28)
	sb.set_border_width_all(2)
	sb.border_color = Color(1, 1, 1, 0.3)
	act_btn.add_theme_stylebox_override("panel", sb)
	ui.add_child(act_btn)
	var al:= Label.new()
	al.name = "Lbl"
	al.text = "اركب"
	act_label = al
	al.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	al.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	al.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if f:
		al.add_theme_font_override("font", fv)
	al.add_theme_font_size_override("font_size", 18)
	al.add_theme_color_override("font_color", Color(1, 1, 1, 0.95))
	act_btn.add_child(al)
	act_btn.visible = false

	hint = Label.new()
	hint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if f:
		hint.add_theme_font_override("font", fv)
	hint.add_theme_font_size_override("font_size", 17)
	hint.add_theme_color_override("font_color", Color(1, 1, 1, 0.95))
	hint.add_theme_color_override("font_outline_color", Color(0, 0, 0, 0.8))
	hint.add_theme_constant_override("outline_size", 6)
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	ui.add_child(hint)

	_make_booking_ui()
	_make_console_ui()
	_layout_ui()

func _layout_ui() -> void :
	var vs:= get_viewport().get_visible_rect().size
	if vs.x < 64 or vs.y < 64:
		return
	act_btn.position = Vector2(vs.x - 150.0, vs.y - 150.0)
	act_btn.size = Vector2(112, 112)
	hint.position = Vector2(0, 26)
	hint.size = Vector2(vs.x, 40)
	_layout_panels()
	_layout_console()



func _process(dt: float) -> void :
	var vs:= get_viewport().get_visible_rect().size
	if act_btn and act_btn.size.x < 10:
		_layout_ui()

	if player == null or cam == null:
		return

	_autoplay(dt)
	if ui_state == "fly":
		_fly_tick(dt)
		_fly_cam(dt)
		_fly_hud_update()
		_shot_tick()
		return
	if ui_state != "cabin":
		_clock_tick(dt)

	if ui_state == "cabin":
		_cabin_tick(dt)
		_update_hint()
		_shot_tick()
		return

	var dir:= Vector3.ZERO
	if joy_vec.length() > 0.12:
		var v:= joy_vec
		dir = (Vector3(v.x, 0, v.y).rotated(Vector3.UP, cam_yaw)).normalized()

	var sp:= 3.4 * clampf(joy_vec.length(), 0.0, 1.0)
	player.velocity.x = dir.x * sp
	player.velocity.z = dir.z * sp
	player.velocity.y = -9.8 * dt
	player.move_and_slide()

	if dir.length() > 0.05:
		var target:= atan2(dir.x, dir.z)
		player.rotation.y = lerp_angle(player.rotation.y, target, 10.0 * dt)
		if anim and anim_walk != "" and anim.current_animation != anim_walk:
			anim.play(anim_walk)
	elif anim and anim_idle != "" and anim.current_animation != anim_idle:
		anim.play(anim_idle)

	var target_pos:= player.position + Vector3(0, 1.55, 0)
	var off:= Vector3(sin(cam_yaw) * cam_dist, 0.6 + cam_pitch * 4.0, cos(cam_yaw) * cam_dist)
	cam.position = target_pos + off
	cam.look_at(target_pos + Vector3(0, -0.1, 0), Vector3.UP)
	var zenv:= OS.get_environment("GEMEX_ZOOM")
	if zenv != "":
		var mnz:= player.get_node_or_null("Model") as Node3D
		var fdir:= Vector3(0, 0, 1)
		if mnz:
			fdir = mnz.global_transform.basis.z.normalized()
		if zenv == "2":
			fdir = - fdir
		var hp:= player.position + Vector3(0, 1.6, 0)
		cam.position = hp + fdir * 1.05
		cam.look_at(hp, Vector3.UP)
	if _dbg < 3:
		_dbg += 1
		var mn:= player.get_node_or_null("Model")
		if mn:
			var gb:= _aabb(mn)
			print("GEMEX_CAM player=", player.position, " cam=", cam.position, " model_gpos=", (mn as Node3D).global_position, " gsize=", gb.size, " gpos=", gb.position, " vis=", (mn as Node3D).visible)

	_update_hint()
	_shot_tick()
	_view_preset()

func _update_hint() -> void :
	if booked:
		hint.text = ""
		act_btn.visible = false
		return
	if ui_state != "walk":
		hint.text = ""
		act_btn.visible = false
		return
	var d:= player.position.distance_to(Vector3(-24.0, 0, 8.0))
	var dg:= player.position.distance_to(Vector3(10.0, 0, -16.7))
	if d < 3.4:
		near_interact = "book"
		hint.text = "اضغط تفتح الكمبيوتر"
		if act_label:
			act_label.text = "الكمبيوتر"
		act_btn.visible = true
	elif _ready_flight() != null and dg < 3.6:
		near_interact = "gate"
		var rf = _ready_flight()
		hint.text = "اضغط تركب — رحلة %s" % str(rf["no"])
		if act_label:
			act_label.text = "اركب"
		act_btn.visible = true
	else:
		near_interact = ""
		hint.text = ""
		act_btn.visible = false



func _input(event: InputEvent) -> void :
	if ui_state == "fly":
		var vs2:= get_viewport().get_visible_rect().size
		if event is InputEventScreenTouch:
			var ft:= event as InputEventScreenTouch
			if ft.pressed and ft.position.x < vs2.x * 0.45:
				joy_index = ft.index
				joy_origin = ft.position
				joy_vec = Vector2.ZERO
			elif ft.pressed:
				look_index = ft.index
				look_prev = ft.position
				fs_throttle = clampf(1.0 - (ft.position.y - vs2.y * 0.30) / (vs2.y * 0.55), 0.0, 1.0)
			else:
				if ft.index == joy_index:
					joy_index = - 1
					joy_vec = Vector2.ZERO
				if ft.index == look_index:
					look_index = - 1
		elif event is InputEventScreenDrag:
			var fd:= event as InputEventScreenDrag
			if fd.index == joy_index:
				var fv:= (fd.position - joy_origin) / 62.0
				if fv.length() > 1.0:
					fv = fv.normalized()
				joy_vec = fv
			elif fd.index == look_index:
				fs_throttle = clampf(1.0 - (fd.position.y - vs2.y * 0.30) / (vs2.y * 0.55), 0.0, 1.0)
		return
	if ui_state != "walk":
		return
	if event is InputEventScreenTouch:
		var t:= event as InputEventScreenTouch
		var vs:= get_viewport().get_visible_rect().size
		if t.pressed:
			if act_btn and act_btn.visible and act_btn.get_global_rect().has_point(t.position):
				_do_action()
				return
			if t.position.x < vs.x * 0.5:
				joy_index = t.index
				joy_origin = t.position
				joy_vec = Vector2.ZERO
				if joy_ring:
					joy_ring.visible = true
					joy_ring.position = joy_origin - Vector2(70, 70)
					joy_ring.size = Vector2(140, 140)
					joy_ring.queue_redraw()
			else:
				look_index = t.index
				look_prev = t.position
		else:
			if t.index == joy_index:
				joy_index = -1
				joy_vec = Vector2.ZERO
				if joy_ring:
					joy_ring.visible = false
			if t.index == look_index:
				look_index = -1
	elif event is InputEventScreenDrag:
		var d:= event as InputEventScreenDrag
		if d.index == joy_index:
			var v:= (d.position - joy_origin) / 62.0
			if v.length() > 1.0:
				v = v.normalized()
			joy_vec = v
			if joy_ring:
				joy_ring.set("knob", v)
				joy_ring.queue_redraw()
		elif d.index == look_index:
			cam_yaw -= (d.position.x - look_prev.x) * 0.006
			look_prev = d.position


var _shot_frames:= 0
var fly_test:= false
var fly_stage:= 0
var ap_on:= false
var ap_stage:= 0
var ap_t:= 0.0
var ap_dep:= 0.0

func _snap(n: String) -> void :
	var img:= get_viewport().get_texture().get_image()
	img.save_png("/tmp/seq_" + n + ".png")
	print("GEMEX_SNAP ", n)

func _autoplay(dt: float) -> void :
	if not ap_on:
		return
	ap_t += dt
	var vs:= get_viewport().get_visible_rect().size
	if ap_stage == 0:
		if ap_t > 1.2:
			clock_min = ap_dep - 45.0
			cam_yaw = 0.0
			player.position = Vector3(10.0, 0.3, -12.2)
			var down:= InputEventScreenTouch.new()
			down.index = 0
			down.position = Vector2(140.0, vs.y - 120.0)
			down.pressed = true
			_input(down)
			ap_stage = 1
			ap_t = 0.0
	elif ap_stage == 1:
		var drag:= InputEventScreenDrag.new()
		drag.index = 0
		drag.position = Vector2(140.0, vs.y - 182.0)
		_input(drag)
		if player.position.distance_to(Vector3(10.0, 0, -16.7)) < 3.2 or ap_t > 6.0:
			joy_vec = Vector2.ZERO
			_snap("1_refused")
			print("GEMEX_AP_REFUSED near=", near_interact, " btn=", act_btn.visible, " hint=", hint.text, " clock=", clock_min, " dep=", ap_dep, " pos=", player.position)
			ap_stage = 2
			ap_t = 0.0
	elif ap_stage == 2:
		if ap_t > 0.2:
			clock_min = ap_dep
			ap_stage = 20
			ap_t = 0.0
	elif ap_stage == 20:
		if ap_t > 0.4:
			_snap("2_offered")
			print("GEMEX_AP_OFFERED near=", near_interact, " btn=", act_btn.visible, " label=", act_label.text, " hint=", hint.text, " clock=", clock_min)
			ap_stage = 3
			ap_t = 0.0
	elif ap_stage == 3:
		if ap_t > 0.4:
			var tap:= InputEventScreenTouch.new()
			tap.index = 1
			tap.position = act_btn.get_global_rect().get_center()
			tap.pressed = true
			_input(tap)
			var up:= InputEventScreenTouch.new()
			up.index = 1
			up.position = tap.position
			up.pressed = false
			_input(up)
			print("GEMEX_AP_TAPPED ui=", ui_state, " at=", tap.position)
			ap_stage = 4
			ap_t = 0.0
	elif ap_stage == 4:
		if ap_t > 1.8:
			_snap("3_cabin")
			print("GEMEX_AP_CABIN ui=", ui_state, " cabin=", (cabin != null))
			ap_stage = 5
			ap_t = 0.0
	elif ap_stage == 5:
		if ui_state == "walk" and ap_t > 0.8:
			_snap("4_landed")
			print("GEMEX_AP_LANDED pos=", player.position, " cam=", cam.position, " saudi=", (saudi.global_position if saudi else Vector3.ZERO), " hint=", hint.text)
			ap_stage = 7
			ap_t = 0.0
	elif ap_stage == 7:
		if ap_t > 2.5:
			_snap("5_settled")
			print("GEMEX_AP_SETTLED pos=", player.position, " cam=", cam.position, " yaw=", cam_yaw)
			ap_stage = 6
			ap_t = 0.0
	elif ap_stage == 6:
		if ap_t > 0.6:
			print("GEMEX_AP_DONE")
			get_tree().quit()
var _walk_done:= false

func _shot_tick() -> void :
	_shot_frames += 1

	if not _walk_done:
		_walk_done = true
		var w:= OS.get_environment("GEMEX_WALK")
		if w != "":
			joy_vec = Vector2(0, -1)
			print("GEMEX_WALK_START pos=", player.position)
	var shot:= OS.get_environment("GEMEX_SHOT")
	if shot == "":
		return
	var wf:= OS.get_environment("GEMEX_SHOT_FRAMES")
	var want:= 20
	if wf != "":
		want = int(wf)
	if _shot_frames == want:
		print("GEMEX_WALK_END pos=", player.position)
		if OS.get_environment("GEMEX_DBG") != "":
			for nd in get_tree().root.find_children("*", "Node3D", true, false):
				if String(nd.name).contains("Model") or String(nd.name).contains("vanguard"):
					print("GEMEX_NODE ", nd.get_path(), " type=", nd.get_class(), " gpos=", (nd as Node3D).global_position, " vis=", (nd as Node3D).is_visible_in_tree())
		var img:= get_viewport().get_texture().get_image()
		img.save_png(shot)
		print("GEMEX_SHOT_SAVED ", img.get_width(), "x", img.get_height())
		get_tree().quit()


var _view_done:= false

func _view_preset() -> void :
	if _view_done:
		return
	_view_done = true
	var v:= OS.get_environment("GEMEX_VIEW")
	if v == "":
		return
	match v:
		"fly":
			_start_flight()
			var sim:= OS.get_environment("GEMEX_FLY_SIM")
			if sim != "":
				_fly_simulate(float(sim))
		"saudi":
			if saudi == null:
				_make_saudi()
				_land()
		"char":
			player.position = Vector3(-22.5, 0, 8.0)
			cam_yaw = 0.6
			cam_dist = 1.9
			cam_pitch = 0.05
		"desk":
			player.position = Vector3(-22.5, 0, 8.0)
			cam_yaw = 0.0
			cam_dist = 4.6
			cam_pitch = -0.02
		"board":
			player.position = Vector3(6.0, 0, 6.2)
			cam_yaw = PI
			cam_dist = 5.0
			cam_pitch = -0.02
		"hall":
			player.position = Vector3(-8.0, 0, 12.0)
			cam_yaw = 0.0
			cam_dist = 5.0
		"top":
			player.position = Vector3(0.0, 0, 0.0)
			cam_yaw = 0.6
			cam_dist = 0.1
			cam_pitch = -1.2
		"eye_front":
			player.position = Vector3(0, 0, 31.0)
			player.rotation.y = PI
			cam_yaw = 0.0
			cam_dist = 3.0
			cam_pitch = - 0.05
		"eye_close":
			player.position = Vector3(0, 0, 24.5)
			player.rotation.y = PI
			cam_yaw = 0.0
			cam_dist = 3.0
			cam_pitch = - 0.02
		"outside":
			player.position = Vector3(0, 0, 52.0)
			cam_yaw = 0.0
			cam_dist = 10.0
			cam_pitch = 0.10
		"entry":
			player.position = Vector3(0, 0, 23.5)
			cam_yaw = 0.0
			cam_dist = 7.5
			cam_pitch = 0.06
		"gate":
			player.position = Vector3(10.0, 0, -9.5)
			cam_yaw = 0.0
			cam_dist = 5.6
			cam_pitch = 0.07
	if v == "top":
		cam.position = Vector3(0.01, 7.15, 6.0)
		cam.look_at(Vector3(0.0, 0.0, 6.0), Vector3.FORWARD)
	print("GEMEX_VIEW_SET ", v, " pos=", player.position)



var book_panel: Panel
var seat_panel: Panel
var pass_panel: Panel
var end_panel: Panel
var book_rows: VBoxContainer
var seat_grid: GridContainer
var ui_state:= "walk"
var sel_flight:= 0
var sel_seat:= ""
var cabin: Node3D
var cabin_t:= 0.0
var fade: ColorRect
var pass_name: Label
var pass_route: Label
var pass_seat: Label
var pass_gate: Label
var pass_time: Label
var pass_code: Label

func _panel(title: String) -> Panel:
	var p:= Panel.new()
	var sb:= StyleBoxFlat.new()
	sb.bg_color = Color(0.045, 0.05, 0.075, 1.0)
	sb.set_corner_radius_all(22)
	sb.set_border_width_all(2)
	sb.border_color = Color(0.95, 0.78, 0.35, 0.55)
	p.add_theme_stylebox_override("panel", sb)
	p.visible = false
	ui.add_child(p)
	if title != "":
		var t:= Label.new()
		t.name = "Title"
		t.text = title
		t.add_theme_font_override("font", _ar_font())
		t.add_theme_font_size_override("font_size", 26)
		t.add_theme_color_override("font_color", Color(0.98, 0.85, 0.48))
		t.position = Vector2(24, 14)
		p.add_child(t)
	return p

func _label(parent: Control, text: String, size: int, col: Color) -> Label:
	var l:= Label.new()
	l.text = text
	l.add_theme_font_override("font", _ar_font())
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	parent.add_child(l)
	return l

func _btn(parent: Control, text: String, size: int) -> Button:
	var b:= Button.new()
	b.text = text
	b.add_theme_font_override("font", _ar_font())
	b.add_theme_font_size_override("font_size", size)
	var sb:= StyleBoxFlat.new()
	sb.bg_color = Color(0.13, 0.16, 0.21, 0.95)
	sb.set_corner_radius_all(14)
	sb.set_border_width_all(1)
	sb.border_color = Color(1, 1, 1, 0.18)
	b.add_theme_stylebox_override("normal", sb)
	var sh:= StyleBoxFlat.new()
	sh.bg_color = Color(0.22, 0.27, 0.34, 1.0)
	sh.set_corner_radius_all(14)
	b.add_theme_stylebox_override("hover", sh)
	b.add_theme_stylebox_override("pressed", sh)
	b.add_theme_color_override("font_color", Color(0.97, 0.97, 0.97))
	parent.add_child(b)
	return b

func _make_booking_ui() -> void :

	pass_panel = _panel("")
	var tt:= _label(pass_panel, "بطاقة الصعود", 24, Color(0.98, 0.85, 0.48))
	tt.name = "Hdr"
	pass_name = _label(pass_panel, "المسافر: أحمد تامر", 19, Color(0.96, 0.96, 0.96))
	pass_route = _label(pass_panel, "", 21, Color(0.96, 0.96, 0.96))
	pass_gate = _label(pass_panel, "", 19, Color(0.96, 0.96, 0.96))
	pass_seat = _label(pass_panel, "", 19, Color(0.96, 0.96, 0.96))
	pass_time = _label(pass_panel, "", 19, Color(0.96, 0.96, 0.96))
	pass_code = _label(pass_panel, "", 17, Color(0.72, 0.76, 0.82))
	var close:= _btn(pass_panel, "تمام", 18)
	close.name = "Close"
	close.pressed.connect(_close_pass)


	end_panel = _panel("")
	var e1:= _label(end_panel, "وصلت الرياض", 34, Color(0.98, 0.85, 0.48))
	e1.name = "E1"
	var e2:= _label(end_panel, "أهلاً بيك في السعودية", 20, Color(0.96, 0.96, 0.96))
	e2.name = "E2"
	var e3:= _btn(end_panel, "نزل من الطيارة", 18)
	e3.name = "E3"
	e3.pressed.connect(_end_flight)

	fade = ColorRect.new()
	fade.color = Color(0, 0, 0, 0)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(fade)

func _show_pass(bk: Dictionary) -> void :
	var f = flights[con_sel]
	ui.move_child(pass_panel, ui.get_child_count() - 1)
	pass_panel.visible = true
	ui_state = "pass"
	pass_name.text = "المسافر: " + str(bk["name"])
	pass_route.text = "القاهرة (CAI) ← " + str(f["to"]) + " (" + str(f["code"]) + ")"
	pass_gate.text = "البوابة: " + str(f["gate"])
	pass_seat.text = "المقعد: " + str(bk["seat"])
	pass_time.text = "وقت الصعود: " + _hhmm(float(f["dep"]) - 30.0) + "   ·   الطلوع: " + str(f["time"])
	pass_code.text = "الرحلة: " + str(f["no"]) + "   ·   رقم الحجز: GMX-4H7K2"

func _layout_panels() -> void :
	var vs:= get_viewport().get_visible_rect().size
	var w:= minf(vs.x * 0.86, 1060.0)
	var h:= vs.y * 0.8
	var x:= (vs.x - w) * 0.5
	var y:= (vs.y - h) * 0.5
	for p in [book_panel, seat_panel, pass_panel, end_panel]:
		if p:
			p.position = Vector2(x, y)
			p.size = Vector2(w, h)
	if book_rows:
		book_rows.position = Vector2(24, 62)
		book_rows.size = Vector2(w - 48, h - 80)
		for i in book_rows.get_child_count():
			var row:= book_rows.get_child(i) as Control
			if row:
				row.custom_minimum_size = Vector2(w - 48, 56)
				var pk:= row.get_node_or_null("Pick") as Button
				if pk:
					pk.position = Vector2(w - 140, 10)
	if seat_grid:
		seat_grid.position = Vector2(30, 70)
		var okb:= seat_panel.get_node_or_null("OK") as Button
		if okb:
			okb.position = Vector2(w - 200, h - 70)
			okb.size = Vector2(170, 50)
		var bb:= seat_panel.get_node_or_null("Back") as Button
		if bb:
			bb.position = Vector2(30, h - 70)
			bb.size = Vector2(120, 50)
	if pass_panel:
		pass_name.position = Vector2(30, 70)
		pass_route.position = Vector2(30, 108)
		pass_gate.position = Vector2(30, 150)
		pass_seat.position = Vector2(360, 150)
		pass_time.position = Vector2(30, 190)
		pass_code.position = Vector2(30, 240)
		var hdr:= pass_panel.get_node_or_null("Hdr") as Label
		if hdr:
			hdr.position = Vector2(30, 22)
		var cl:= pass_panel.get_node_or_null("Close") as Button
		if cl:
			cl.position = Vector2(w - 260, h - 70)
			cl.size = Vector2(230, 50)
	if end_panel:
		var e1:= end_panel.get_node_or_null("E1") as Label
		var e2:= end_panel.get_node_or_null("E2") as Label
		var e3:= end_panel.get_node_or_null("E3") as Button
		if e1:
			e1.position = Vector2(w * 0.5 - 150, h * 0.34)
		if e2:
			e2.position = Vector2(w * 0.5 - 150, h * 0.34 + 56)
		if e3:
			e3.position = Vector2(w * 0.5 - 110, h * 0.34 + 120)
			e3.size = Vector2(220, 54)
	if fade:
		fade.position = Vector2.ZERO
		fade.size = vs





func _close_pass() -> void :
	pass_panel.visible = false
	ui_state = "console"
	con_panel.visible = true
	_refresh_console()

func _ready_flight():
	for f in flights:
		if float(f["dep"]) <= clock_min and f["books"].size() > 0:
			return f
	return null

func _do_action() -> void :
	match near_interact:
		"book":
			_open_console()
		"gate":
			_board()

var fly_flight:= 0

func _board() -> void :
	var rf = _ready_flight()
	if rf != null:
		fly_flight = flights.find(rf)
	_start_flight()

func _make_cabin() -> void :
	cabin = Node3D.new()
	cabin.name = "Cabin"
	cabin.position = Vector3(0, 320.0, 0)
	add_child(cabin)
	var wall:= _mat(Color(0.74, 0.74, 0.72), 0.8)
	var panel:= _mat(Color(0.62, 0.62, 0.61), 0.72)
	var dark:= _mat(Color(0.13, 0.14, 0.17), 0.6)
	var carpet:= _mat(Color(0.24, 0.25, 0.28), 0.97)
	var runner:= _mat(Color(0.12, 0.15, 0.24), 0.95)
	var shell:= _mat(Color(0.13, 0.18, 0.3), 0.8)
	var cushion:= _mat(Color(0.56, 0.59, 0.64), 0.92)
	var head_m:= _mat(Color(0.72, 0.74, 0.78), 0.9)
	var lite:= _mat_emit(Color(0.86, 0.82, 0.72))
	var ceilp:= _mat(Color(0.46, 0.47, 0.5), 0.85)

	_box(Vector3(4.6, 0.12, 26.0), Vector3(0, 0, 0), carpet, cabin)
	_box(Vector3(1.3, 0.03, 24.0), Vector3(0.0, 0.075, 0), runner, cabin)
	_box(Vector3(4.6, 0.1, 26.0), Vector3(0, 2.42, 0), ceilp, cabin)
	_box(Vector3(0.55, 0.05, 22.0), Vector3(0.0, 2.35, 0), lite, cabin)

	var bays:= 8
	for side: int in [-1, 1]:
		var x: float = 2.3 * float(side)
		for i in bays:
			var z:= -9.5 + i * 2.6
			_box(Vector3(0.1, 0.95, 2.6), Vector3(x, 0.55, z), panel, cabin)
			_box(Vector3(0.1, 0.62, 2.6), Vector3(x, 2.04, z), panel, cabin)
			_box(Vector3(0.14, 0.1, 1.55), Vector3(x, 1.05, z), dark, cabin)
			_box(Vector3(0.14, 0.1, 1.55), Vector3(x, 1.62, z), dark, cabin)
			_box(Vector3(0.13, 0.05, 1.7), Vector3(x * 0.99, 1.665, z), _mat(Color(0.3, 0.31, 0.33), 0.7), cabin)
			_box(Vector3(0.13, 0.05, 1.7), Vector3(x * 0.99, 1.005, z), _mat(Color(0.3, 0.31, 0.33), 0.7), cabin)
		var bin:= _box(Vector3(0.62, 0.4, 22.0), Vector3(x - 0.4 * side, 2.02, 0), panel, cabin)
		bin.rotation.z = deg_to_rad(6.0 * side)
		_box(Vector3(0.05, 0.4, 22.0), Vector3(x - 0.72 * side, 2.02, 0), _mat(Color(0.48, 0.48, 0.47), 0.7), cabin)
		_box(Vector3(0.1, 0.04, 21.0), Vector3(x - 0.72 * side, 1.8, 0), lite, cabin)

	for r in 8:
		var z: float = 6.2 - float(r) * 1.02
		for c in 6:
			var x: float = -1.62 + float(c) * 0.56
			if c >= 3:
				x += 0.36
			_box(Vector3(0.44, 0.12, 0.5), Vector3(x, 0.46, z), cushion, cabin)
			var bk:= _box(Vector3(0.42, 0.64, 0.09), Vector3(x, 0.8, z + 0.22), shell, cabin)
			bk.rotation.x = deg_to_rad(-11.0)
			var hr:= _box(Vector3(0.26, 0.14, 0.12), Vector3(x, 1.12, z + 0.3), shell, cabin)
			hr.rotation.x = deg_to_rad(-11.0)
			_box(Vector3(0.3, 0.02, 0.02), Vector3(x, 1.19, z + 0.31), head_m, cabin)
			var tt:= _box(Vector3(0.36, 0.32, 0.015), Vector3(x, 0.88, z + 0.265), _mat(Color(0.26, 0.3, 0.4), 0.85), cabin)
			tt.rotation.x = deg_to_rad(-11.0)
			_box(Vector3(0.05, 0.1, 0.46), Vector3(x - 0.23, 0.58, z), dark, cabin)
			_box(Vector3(0.05, 0.1, 0.46), Vector3(x + 0.23, 0.58, z), dark, cabin)

	_box(Vector3(4.6, 2.4, 0.18), Vector3(0, 1.18, -12.6), wall, cabin)
	_box(Vector3(4.6, 2.4, 0.18), Vector3(0, 1.18, 12.6), wall, cabin)
	_box(Vector3(1.05, 1.95, 0.1), Vector3(0.9, 0.98, -12.5), _mat(Color(0.55, 0.58, 0.62), 0.7), cabin)
	_box(Vector3(0.16, 0.34, 0.06), Vector3(0.9, 1.3, -12.44), dark, cabin)

	for side2: int in [-1, 1]:
		var skx: float = 2.52 * float(side2)
		_box(Vector3(0.05, 1.5, 24.0), Vector3(skx, 1.35, 0), _mat_emit(Color(0.52, 0.7, 0.9)), cabin)
		for ci in 4:
			_box(Vector3(0.06, 0.28, 2.2), Vector3(skx * 0.995, 1.56, -8.0 + ci * 5.4), _mat_emit(Color(0.95, 0.97, 1.0)), cabin)
		for mi2 in 10:
			_box(Vector3(0.09, 1.5, 0.1), Vector3(skx * 0.985, 1.35, -11.7 + mi2 * 2.6), panel, cabin)
	for li in 4:
		var lz: float = 6.0 - float(li) * 3.4
		var lo:= OmniLight3D.new()
		lo.position = Vector3(0, 2.2, lz)
		lo.light_energy = 0.72
		lo.light_color = Color(1.0, 0.95, 0.87)
		lo.omni_range = 13.0
		cabin.add_child(lo)
	for pi in 12:
		if pi % 2 == 0:
			_box(Vector3(3.4, 0.035, 0.22), Vector3(0, 2.345, -11.0 + pi * 2.0), lite, cabin)
		else:
			_box(Vector3(4.2, 0.03, 0.1), Vector3(0, 2.36, -11.0 + pi * 2.0), _mat(Color(0.6, 0.6, 0.58), 0.8), cabin)

	var cp:= Node3D.new()
	cp.name = "CamPoint"
	cp.position = Vector3(0.1, 1.46, 7.6)
	cabin.add_child(cp)
	var la:= Node3D.new()
	la.name = "LookAt"
	la.position = Vector3(-0.02, 1.05, -9.0)
	cabin.add_child(la)
	cabin.visible = false

func _cabin_tick(dt: float) -> void :
	cabin_t += dt
	var cp:= cabin.get_node_or_null("CamPoint") as Node3D
	if cp == null or cam == null:
		return

	var shake:= 0.0
	if cabin_t < 3.0:
		shake = 0.012
	elif cabin_t < 7.0:
		shake = 0.03 * (1.0 - (cabin_t - 3.0) / 4.0)
	cam.position = cp.global_position + Vector3(sin(cabin_t * 31.0) * shake, cos(cabin_t * 27.0) * shake, 0)
	var pitch:= 0.0
	if cabin_t > 3.0 and cabin_t < 9.0:
		pitch = -0.06 * clampf((cabin_t - 3.0) / 3.0, 0.0, 1.0)
	var look:= Vector3(-0.2, 1.05 - pitch * 6.0, -6.0) + cabin.position
	cam.look_at(look, Vector3.UP)
	if cabin_t > 18.0 and ui_state == "cabin":
		_land()

func _end_flight() -> void :
	end_panel.visible = false
	cabin.visible = false
	player.visible = true
	ui_state = "walk"
	player.position = Vector3(10.0, 0, -14.0)
	hint.text = "وصلت السعودية"



var con_panel: Panel
var con_flights: VBoxContainer
var con_books: VBoxContainer
var con_clock: Label
var con_status: Label
var con_sel:= 0
var add_panel: Panel
var add_to:= 0
var add_min:= 540
var add_seats:= 120
var clock_min:= 390.0
var clock_speed:= 30.0
var book_timer:= 4.0
const DEST:= [
	{"to": "الرياض", "code": "RUH", "gate": "B4", "dur": "2س 10د"}, 
	{"to": "جدة", "code": "JED", "gate": "B7", "dur": "2س 20د"}, 
	{"to": "الدمام", "code": "DMM", "gate": "A5", "dur": "2س 35د"}, 
	{"to": "المدينة", "code": "MED", "gate": "C1", "dur": "1س 55د"}, 
]

var pax_names:= ["محمد عبد الله", "سارة حسن", "كريم فؤاد", "نورهان سيد", "أحمد سمير", "منى إبراهيم", "يوسف خالد", "دينا مجدي", "عمرو صلاح", "هبة رمضان", "طارق منير", "شيماء علي"]

func _hhmm(m: float) -> String:
	var t:= int(m) % 1440
	return "%02d:%02d" % [t / 60, t % 60]

func _make_console_ui() -> void :
	con_panel = _panel("كمبيوتر الموظف")
	con_panel.mouse_filter = Control.MOUSE_FILTER_STOP

	var h1:= _label(con_panel, "الرحلات", 19, Color(0.62, 0.7, 0.82))
	h1.name = "H1"
	con_flights = VBoxContainer.new()
	con_flights.add_theme_constant_override("separation", 6)
	con_panel.add_child(con_flights)
	var add:= _btn(con_panel, "أضف رحلة جديدة", 18)
	add.name = "AddF"
	add.pressed.connect(_open_add)

	var h2:= _label(con_panel, "الحجوزات", 19, Color(0.62, 0.7, 0.82))
	h2.name = "H2"
	con_books = VBoxContainer.new()
	con_books.add_theme_constant_override("separation", 4)
	con_panel.add_child(con_books)

	con_clock = _label(con_panel, "06:30", 46, Color(0.98, 0.85, 0.48))
	con_clock.name = "Clock"
	con_status = _label(con_panel, "", 17, Color(0.86, 0.9, 0.96))
	con_status.name = "Status"
	var cl:= _btn(con_panel, "اقفل الكمبيوتر", 17)
	cl.name = "CloseC"
	cl.pressed.connect(_close_console)


	add_panel = _panel("رحلة جديدة")
	add_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	var dl:= _label(add_panel, "الوجهة", 18, Color(0.62, 0.7, 0.82))
	dl.name = "Dst"
	var dest_row:= HBoxContainer.new()
	dest_row.name = "DestRow"
	dest_row.add_theme_constant_override("separation", 8)
	add_panel.add_child(dest_row)
	for i in DEST.size():
		var b:= _btn(dest_row, str(DEST[i]["to"]), 17)
		b.custom_minimum_size = Vector2(102, 44)
		b.pressed.connect(_add_dest.bind(i))
	var tl:= _label(add_panel, "وقت الطلوع", 18, Color(0.62, 0.7, 0.82))
	tl.name = "Tl"
	var trow:= HBoxContainer.new()
	trow.name = "TimeRow"
	trow.add_theme_constant_override("separation", 10)
	add_panel.add_child(trow)
	var minus:= _btn(trow, "- ١٥ د", 17)
	minus.custom_minimum_size = Vector2(100, 44)
	minus.pressed.connect(_add_time.bind(-15))
	var tlbl:= _label(trow, "09:00", 26, Color(0.98, 0.85, 0.48))
	tlbl.name = "TimeLbl"
	tlbl.custom_minimum_size = Vector2(110, 44)
	var plus:= _btn(trow, "+ ١٥ د", 17)
	plus.custom_minimum_size = Vector2(100, 44)
	plus.pressed.connect(_add_time.bind(15))
	var sl:= _label(add_panel, "عدد الكراسي", 18, Color(0.62, 0.7, 0.82))
	sl.name = "Sl"
	var srow:= HBoxContainer.new()
	srow.name = "SeatRow"
	srow.add_theme_constant_override("separation", 10)
	add_panel.add_child(srow)
	var sm:= _btn(srow, "- ٣٠", 17)
	sm.custom_minimum_size = Vector2(100, 44)
	sm.pressed.connect(_add_seats.bind(-30))
	var slbl:= _label(srow, "120", 26, Color(0.98, 0.85, 0.48))
	slbl.name = "SeatLbl"
	slbl.custom_minimum_size = Vector2(110, 44)
	var sp:= _btn(srow, "+ ٣٠", 17)
	sp.custom_minimum_size = Vector2(100, 44)
	sp.pressed.connect(_add_seats.bind(30))
	var okb:= _btn(add_panel, "أضف الرحلة", 19)
	okb.name = "AddOK"
	okb.pressed.connect(_confirm_add)
	var cnc:= _btn(add_panel, "إلغاء", 17)
	cnc.name = "AddCancel"
	cnc.pressed.connect(_close_add)

func _layout_console() -> void :
	if con_panel == null:
		return
	var vs:= get_viewport().get_visible_rect().size
	var w:= minf(vs.x * 0.92, 1140.0)
	var h:= minf(vs.y * 0.88, 500.0)
	var x:= (vs.x - w) * 0.5
	var y:= (vs.y - h) * 0.5
	con_panel.position = Vector2(x, y)
	con_panel.size = Vector2(w, h)
	var h1:= con_panel.get_node_or_null("H1") as Label
	if h1:
		h1.position = Vector2(w - 380, 20)
	var h2:= con_panel.get_node_or_null("H2") as Label
	if h2:
		h2.position = Vector2(w - 760, 20)
	if con_flights:
		con_flights.position = Vector2(w - 390, 52)
		con_flights.size = Vector2(350, h - 130)
	if con_books:
		con_books.position = Vector2(w - 770, 52)
		con_books.size = Vector2(360, h - 80)
	var af:= con_panel.get_node_or_null("AddF") as Button
	if af:
		af.position = Vector2(w - 390, h - 66)
		af.size = Vector2(350, 46)
	var ck:= con_panel.get_node_or_null("Clock") as Label
	if ck:
		ck.position = Vector2(30, 40)
	var st:= con_panel.get_node_or_null("Status") as Label
	if st:
		st.position = Vector2(24, 128)
		st.size = Vector2(w - 800, 90)
		st.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var cl:= con_panel.get_node_or_null("CloseC") as Button
	if cl:
		cl.position = Vector2(30, h - 66)
		cl.size = Vector2(260, 46)
	if add_panel:
		var aw:= minf(con_panel.size.x - 80.0, 760.0)
		var ah:= con_panel.size.y - 80.0
		add_panel.position = con_panel.position + Vector2((con_panel.size.x - aw) * 0.5, (con_panel.size.y - ah) * 0.5)
		add_panel.size = Vector2(aw, ah)
		var dl:= add_panel.get_node_or_null("Dst") as Label
		if dl:
			dl.position = Vector2(24, 56)
		var dr:= add_panel.get_node_or_null("DestRow") as HBoxContainer
		if dr:
			dr.position = Vector2(24, 92)
		var tl:= add_panel.get_node_or_null("Tl") as Label
		if tl:
			tl.position = Vector2(24, 148)
		var tr:= add_panel.get_node_or_null("TimeRow") as HBoxContainer
		if tr:
			tr.position = Vector2(24, 180)
		var sl:= add_panel.get_node_or_null("Sl") as Label
		if sl:
			sl.position = Vector2(24, 240)
		var sr:= add_panel.get_node_or_null("SeatRow") as HBoxContainer
		if sr:
			sr.position = Vector2(24, 272)
		var okb:= add_panel.get_node_or_null("AddOK") as Button
		if okb:
			okb.position = Vector2(aw - 220, ah - 66)
			okb.size = Vector2(180, 50)
		var cn:= add_panel.get_node_or_null("AddCancel") as Button
		if cn:
			cn.position = Vector2(24, ah - 66)
			cn.size = Vector2(140, 50)

func _open_console() -> void :
	ui_state = "console"
	con_panel.visible = true
	act_btn.visible = false
	hint.text = ""
	_refresh_console()

func _close_console() -> void :
	ui_state = "walk"
	con_panel.visible = false
	add_panel.visible = false

func _refresh_console() -> void :
	if con_flights == null:
		return
	con_clock.text = _hhmm(clock_min)
	for c in con_flights.get_children():
		c.queue_free()
	for c in con_books.get_children():
		c.queue_free()
	for i in flights.size():
		var f = flights[i]
		var row:= Panel.new()
		var rsb:= StyleBoxFlat.new()
		rsb.bg_color = Color(0.13, 0.16, 0.21, 0.95) if i != con_sel else Color(0.24, 0.3, 0.38, 0.98)
		rsb.set_corner_radius_all(10)
		row.add_theme_stylebox_override("panel", rsb)
		row.custom_minimum_size = Vector2(340, 46)
		con_flights.add_child(row)
		var nb:= str(f["no"])
		var a:= _label(row, nb, 16, Color(0.98, 0.85, 0.48))
		a.position = Vector2(10, 12)
		var b2:= _label(row, "← " + str(f["to"]), 16, Color(0.95, 0.95, 0.95))
		b2.position = Vector2(88, 12)
		var c2:= _label(row, str(f["time"]), 16, Color(0.8, 0.84, 0.9))
		c2.position = Vector2(190, 12)
		var d2:= _label(row, "%d/%d" % [f["books"].size(), int(f["seats"])], 15, Color(0.62, 0.86, 0.7))
		d2.position = Vector2(258, 13)
		var pick:= _btn(row, "◀", 14)
		pick.position = Vector2(292, 8)
		pick.size = Vector2(34, 30)
		pick.pressed.connect(_sel_con.bind(i))
	var f2 = flights[con_sel]
	for bk in f2["books"]:
		var bb:= _btn(con_books, "%s   ·   مقعد %s" % [bk["name"], bk["seat"]], 15)
		bb.custom_minimum_size = Vector2(340, 34)
		bb.pressed.connect(_show_pass.bind(bk))
	if f2["books"].size() == 0:
		var empty:= _label(con_books, "مفيش حجوزات لسه على الرحلة دي", 15, Color(0.6, 0.64, 0.7))
		con_books.add_child(empty)
	var dep: float = f2["dep"]
	var mins_left:= dep - clock_min
	if mins_left <= 0:
		con_status.text = "رحلة %s جاهزة للطيران — روح بوابة %s" % [str(f2["no"]), str(f2["gate"])]
		con_status.add_theme_color_override("font_color", Color(0.62, 0.92, 0.7))
	elif mins_left < 60:
		con_status.text = "باقي %d دقيقة على رحلة %s — بوابة %s" % [int(mins_left), str(f2["no"]), str(f2["gate"])]
		con_status.add_theme_color_override("font_color", Color(0.98, 0.85, 0.48))
	else:
		con_status.text = "الرحلة الجاية: %s الساعة %s — بوابة %s" % [str(f2["no"]), str(f2["time"]), str(f2["gate"])]
		con_status.add_theme_color_override("font_color", Color(0.8, 0.86, 0.94))

func _sel_con(i: int) -> void :
	con_sel = i
	_refresh_console()

func _open_add() -> void :
	add_panel.visible = true
	if con_flights:
		con_flights.modulate = Color(1, 1, 1, 0.3)
	if con_books:
		con_books.modulate = Color(1, 1, 1, 0.3)
	for nm in ["AddF", "CloseC"]:
		var b:= con_panel.get_node_or_null(nm) as Button
		if b:
			b.modulate = Color(1, 1, 1, 0.35)
	add_min = int(clock_min) + 90
	_refresh_add()

func _close_add() -> void :
	add_panel.visible = false
	if con_flights:
		con_flights.modulate = Color(1, 1, 1, 1)
	if con_books:
		con_books.modulate = Color(1, 1, 1, 1)
	for nm in ["AddF", "CloseC"]:
		var b:= con_panel.get_node_or_null(nm) as Button
		if b:
			b.modulate = Color(1, 1, 1, 1)

func _refresh_add() -> void :
	var tl:= add_panel.get_node_or_null("TimeLbl") as Label
	if tl:
		tl.text = _hhmm(add_min)
	var sl:= add_panel.get_node_or_null("SeatLbl") as Label
	if sl:
		sl.text = str(add_seats)

func _add_dest(i: int) -> void :
	add_to = i
	_refresh_add()

func _add_time(d: int) -> void :
	add_min = (add_min + d) % 1440
	_refresh_add()

func _add_seats(d: int) -> void :
	add_seats = clampi(add_seats + d, 60, 240)
	_refresh_add()

func _confirm_add() -> void :
	var src = DEST[add_to]
	var nf:= {
		"no": "MS %d" % (700 + flights.size() * 7), 
		"to": src["to"], "gate": src["gate"], "code": src["code"], 
		"dur": src["dur"], "time": _hhmm(add_min), "dep": float(add_min), 
		"seats": add_seats, "books": []
	}
	flights.append(nf)
	con_sel = flights.size() - 1
	add_panel.visible = false
	_refresh_console()
	_refresh_board()
	print("GEMEX_FLIGHT_ADDED ", nf["no"], " ", nf["time"])

func _clock_tick(dt: float) -> void :
	clock_min += dt * clock_speed / 60.0
	if clock_min >= 1440.0:
		clock_min -= 1440.0
	book_timer -= dt
	if book_timer <= 0.0:
		book_timer = 5.0 + randf() * 6.0
		_auto_booking()
	if con_panel and con_panel.visible:
		con_clock.text = _hhmm(clock_min)
		con_status.text = con_status.text

func _auto_booking() -> void :

	var cand:= []
	for f in flights:
		if float(f["dep"]) > clock_min and f["books"].size() < int(f["seats"]):
			cand.append(f)
	if cand.is_empty():
		return
	var f = cand[randi() % cand.size()]
	var nm: String = pax_names[randi() % pax_names.size()]
	var seat:= "%d%s" % [12 + (f["books"].size() / 6), ["A", "B", "C", "D", "E", "F"][f["books"].size() % 6]]
	f["books"].append({"name": nm, "seat": seat, "no": str(f["no"])})
	if con_panel and con_panel.visible:
		_refresh_console()



var saudi: Node3D
const SA_POS:= Vector3(2000.0, 0, 0)

func _make_saudi() -> void :
	saudi = Node3D.new()
	saudi.name = "Saudi"
	saudi.position = SA_POS
	add_child(saudi)
	var sand:= _mat(Color(0.87, 0.81, 0.7), 0.85)
	var wood:= _mat(Color(0.42, 0.28, 0.18), 0.75)
	var gold:= _mat_emit(Color(0.95, 0.8, 0.42))
	var dark:= _mat(Color(0.1, 0.1, 0.12), 0.5)

	var fl:= _plane(Vector2(46, 26), Vector3(0, 0, 0), _mat_saudi_floor(), true)
	fl.reparent(saudi, false)
	fl.position = Vector3.ZERO

	_box(Vector3(46, 5.6, 0.5), Vector3(0, 2.8, 13), sand, saudi)
	_box(Vector3(46, 5.6, 0.5), Vector3(0, 2.8, -13), sand, saudi)
	_box(Vector3(0.5, 5.6, 26), Vector3(-23, 2.8, 0), sand, saudi)
	_box(Vector3(0.5, 5.6, 26), Vector3(23, 2.8, 0), sand, saudi)

	_box(Vector3(46, 0.2, 26), Vector3(0, 5.6, 0), _mat(Color(0.3, 0.22, 0.16), 0.9), saudi)
	for i in 16:
		_box(Vector3(46, 0.16, 0.5), Vector3(0, 5.42, -12 + i * 1.6), wood, saudi)
	for i in 8:
		_box(Vector3(1.2, 0.06, 0.5), Vector3(-18 + i * 5.0, 5.3, -6.0), gold, saudi)
		_box(Vector3(1.2, 0.06, 0.5), Vector3(-18 + i * 5.0, 5.3, 6.0), gold, saudi)


	_box(Vector3(15.6, 0.06, 10.6), Vector3(0, 0.03, 2.8), _mat(Color(0.56, 0.5, 0.4), 0.4), saudi)
	_box(Vector3(14.6, 0.05, 9.6), Vector3(0, 0.056, 2.8), _mat(Color(0.44, 0.39, 0.31), 0.45), saudi)
	_box(Vector3(14.0, 0.03, 9.0), Vector3(0, 0.078, 2.8), _mat(Color(0.34, 0.1, 0.11), 0.97), saudi)
	_box(Vector3(13.2, 0.032, 8.2), Vector3(0, 0.084, 2.8), _mat(Color(0.42, 0.14, 0.14), 0.97), saudi)
	_box(Vector3(13.4, 0.014, 0.16), Vector3(0, 0.092, -1.62), _mat(Color(0.72, 0.58, 0.3), 0.7, 0.25), saudi)
	_box(Vector3(13.4, 0.014, 0.16), Vector3(0, 0.092, 7.22), _mat(Color(0.72, 0.58, 0.3), 0.7, 0.25), saudi)
	_box(Vector3(0.16, 0.014, 9.0), Vector3(-6.62, 0.092, 2.8), _mat(Color(0.72, 0.58, 0.3), 0.7, 0.25), saudi)
	_box(Vector3(0.16, 0.014, 9.0), Vector3(6.62, 0.092, 2.8), _mat(Color(0.72, 0.58, 0.3), 0.7, 0.25), saudi)

	_box(Vector3(13.4, 3.0, 0.14), Vector3(0, 3.65, 12.74), _mat(Color(0.62, 0.5, 0.26), 0.55, 0.35), saudi)
	_box(Vector3(13.0, 2.6, 0.14), Vector3(0, 3.65, 12.68), _mat(Color(0.045, 0.19, 0.1), 0.5), saudi)
	var t:= Label3D.new()
	t.text = "مطار الملك خالد الدولي"
	t.font = _ar_font()
	t.font_size = 110
	t.pixel_size = 0.011
	t.modulate = Color(0.98, 0.88, 0.55)
	t.position = Vector3(0, 4.1, 12.55)
	t.rotation.y = PI
	saudi.add_child(t)
	var t2:= Label3D.new()
	t2.text = "الرياض"
	t2.font = _ar_font()
	t2.font_size = 90
	t2.pixel_size = 0.011
	t2.modulate = Color(0.92, 0.94, 0.98)
	t2.position = Vector3(0, 3.2, 12.55)
	t2.rotation.y = PI
	saudi.add_child(t2)

	var ab:= Node3D.new()
	ab.name = "ArrivalsBoard"
	ab.position = Vector3(0, 3.3, -12.5)
	saudi.add_child(ab)
	_box(Vector3(9.0, 1.8, 0.16), Vector3(0, 0, 0), dark, ab)
	var hd:= Label3D.new()
	hd.text = "الوصول"
	hd.font = _ar_font()
	hd.font_size = 70
	hd.pixel_size = 0.0065
	hd.modulate = Color(1.0, 0.85, 0.4)
	hd.position = Vector3(0, 0.62, -0.12)
	ab.add_child(hd)
	var rows:= [["MS 651", "من القاهرة", "12:05"], ["SV 302", "من جدة", "12:40"], ["MS 588", "من الدمام", "13:15"]]
	for i in rows.size():
		var l:= Label3D.new()
		l.text = "%s   %s   %s" % [rows[i][0], rows[i][1], rows[i][2]]
		l.font = _ar_font()
		l.font_size = 54
		l.pixel_size = 0.0065
		l.modulate = Color(0.94, 0.96, 1.0)
		l.position = Vector3(0, 0.22 - i * 0.34, -0.12)
		ab.add_child(l)

	var palm = load("res://assets/models/palm_trio.glb")
	if palm:
		for i in 5:
			var pm: Node3D = palm.instantiate()
			saudi.add_child(pm)
			_fit(pm, 4.2)
			var pb:= _aabb(pm)
			var px: float = [-19.0, -11.0, 15.0, -13.0, 13.0][i]
			pm.position = Vector3(px, - pb.position.y, 9.5 if i < 3 else 2.8)
			var ptex = load("res://assets/models/palm_tex.png")
			var pmat:= StandardMaterial3D.new()
			if ptex:
				pmat.albedo_texture = ptex
			pmat.albedo_color = Color(1.02, 1.18, 0.72)
			pmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
			pmat.alpha_scissor_threshold = 0.35
			pmat.cull_mode = BaseMaterial3D.CULL_DISABLED
			pmat.roughness = 0.9
			for mi in pm.find_children("*", "MeshInstance3D", true, false):
				var mm3:= mi as MeshInstance3D
				if mm3.mesh:
					for si2 in mm3.mesh.get_surface_count():
						mm3.set_surface_override_material(si2, pmat)
			_box(Vector3(1.6, 0.5, 1.6), Vector3(px, 0.25, 9.5), _mat(Color(0.62, 0.55, 0.46), 0.9), saudi)

	for lz in [-8.0, -2.0, 4.0, 10.0]:
		var sl:= OmniLight3D.new()
		sl.position = Vector3(0, 5.2, lz)
		sl.light_energy = 0.75
		sl.light_color = Color(1.0, 0.97, 0.92)
		sl.omni_range = 17.0
		sl.shadow_enabled = true
		saudi.add_child(sl)

	for lx in [-19.0, -12.0, 14.0]:
		var pl:= OmniLight3D.new()
		pl.position = Vector3(lx, 5.0, 9.0)
		pl.light_energy = 1.4
		pl.light_color = Color(1.0, 0.92, 0.78)
		pl.omni_range = 14.0
		saudi.add_child(pl)

	var chair = load("res://assets/airport/props/modern_arm_chair_01/modern_arm_chair_01_1k.gltf")
	if chair:
		for bx in [-17.4, -11.0, 11.0, 17.4]:
			for side3 in [-1, 1]:
				for i in 5:
					var c: Node3D = chair.instantiate()
					saudi.add_child(c)
					_fit(c, 0.86)
					var b:= _aabb(c)
					c.position = Vector3(bx + (float(i) - 2.0) * 0.94, - b.position.y, 2.8 + float(side3) * 1.55)
					c.rotation.y = 0.0 if side3 > 0 else PI

			_box(Vector3(4.2, 0.06, 0.36), Vector3(bx, 0.4, 2.8), _mat(Color(0.3, 0.31, 0.33), 0.55, 0.35), saudi)
			for lx2 in [bx - 1.7, bx + 1.7]:
				_box(Vector3(0.1, 0.4, 0.1), Vector3(lx2, 0.2, 2.8), _mat(Color(0.22, 0.22, 0.24), 0.6, 0.3), saudi)

	for i in 4:
		var l2:= OmniLight3D.new()
		l2.position = SA_POS + Vector3(-15.0 + i * 10.0, 4.9, 0)
		l2.light_energy = 1.5
		l2.omni_range = 22.0
		l2.light_color = Color(1.0, 0.86, 0.66)
		add_child(l2)

	var sb:= StaticBody3D.new()
	var cs:= CollisionShape3D.new()
	var bs:= BoxShape3D.new()
	bs.size = Vector3(46, 0.4, 26)
	cs.shape = bs
	sb.position = SA_POS + Vector3(0, -0.2, 0)
	sb.add_child(cs)
	add_child(sb)

func _land() -> void :
	if saudi == null:
		_make_saudi()
	cabin.visible = false
	player.visible = true
	player.position = SA_POS + Vector3(0, 0.3, -5.0)
	player.velocity = Vector3.ZERO
	cam_yaw = PI
	ui_state = "walk"
	hint.text = "وصلت مطار الملك خالد — الرياض"
	print("GEMEX_LANDED saudi")


# ============================ flight layer ============================
var fs_on:= false
var fs_pos:= Vector3.ZERO
var fs_heading:= 0.0
var fs_speed:= 0.0
var fs_alt:= 0.0
var fs_vs:= 0.0
var fs_throttle:= 0.0
var fs_pitch:= 0.0
var fs_roll:= 0.0
var fs_ground:= true
var fs_km:= 1650.0
var fs_land_alert:= false
var fs_cam_ready:= false
var hud_alt: Label
var hud_spd: Label
var hud_dist: Label
var hud_alert: Label
var hud_map: Control
var hud_thr: ColorRect
var hud_thr_bg: ColorRect
var hud_thr_lbl: Label
var hud_fly: Control

func _start_flight() -> void :
	fs_on = true
	ui_state = "fly"
	player.visible = false
	act_btn.visible = false
	hint.text = ""
	joy_vec = Vector2.ZERO
	if plane:
		plane.visible = true
		fs_pos = plane.position
	fs_heading = 0.0
	fs_speed = 0.0
	fs_alt = 0.0
	fs_vs = 0.0
	fs_throttle = 0.0
	fs_pitch = 0.0
	fs_roll = 0.0
	fs_ground = true
	fs_km = 1650.0
	fs_land_alert = false
	fs_cam_ready = false
	_make_flight_hud()
	_fly_hud_update()
	print("GEMEX_FLY_START pos=", fs_pos, " heading=", fs_heading)

func _make_flight_hud() -> void :
	if hud_fly != null:
		hud_fly.visible = true
		return
	hud_fly = Control.new()
	hud_fly.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_fly.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.add_child(hud_fly)
	var f:= _ar_font()

	hud_alt = Label.new()
	hud_alt.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_alt.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	hud_fly.add_child(hud_alt)
	hud_spd = Label.new()
	hud_spd.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_spd.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	hud_fly.add_child(hud_spd)
	hud_dist = Label.new()
	hud_dist.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_dist.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	hud_fly.add_child(hud_dist)
	hud_alert = Label.new()
	hud_alert.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_alert.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud_alert.visible = false
	hud_fly.add_child(hud_alert)
	for lb in [hud_alt, hud_spd, hud_dist, hud_alert]:
		if f:
			(lb as Label).add_theme_font_override("font", f)
		(lb as Label).add_theme_color_override("font_color", Color(1, 1, 1))
		(lb as Label).add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
		(lb as Label).add_theme_constant_override("shadow_offset_x", 2)
		(lb as Label).add_theme_constant_override("shadow_offset_y", 2)

	hud_map = Control.new()
	hud_map.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_fly.add_child(hud_map)
	hud_map.draw.connect(_draw_map)

	hud_thr_bg = ColorRect.new()
	hud_thr_bg.color = Color(0.06, 0.07, 0.09, 0.72)
	hud_thr_bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_fly.add_child(hud_thr_bg)
	hud_thr = ColorRect.new()
	hud_thr.color = Color(0.95, 0.78, 0.35, 0.95)
	hud_thr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_fly.add_child(hud_thr)
	hud_thr_lbl = Label.new()
	hud_thr_lbl.text = "الغاز"
	hud_thr_lbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_thr_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	if f:
		hud_thr_lbl.add_theme_font_override("font", f)
	hud_thr_lbl.add_theme_color_override("font_color", Color(0.95, 0.95, 0.95))
	hud_fly.add_child(hud_thr_lbl)
	_layout_flight_hud()

func _layout_flight_hud() -> void :
	if hud_fly == null:
		return
	var vs:= get_viewport().get_visible_rect().size
	var m:= 18.0
	var big:= maxi(16, int(vs.y * 0.052))
	var mid:= maxi(12, int(vs.y * 0.038))
	hud_alt.position = Vector2(vs.x - 300, m)
	hud_alt.size = Vector2(282, big * 1.3)
	hud_alt.add_theme_font_size_override("font_size", big)
	hud_spd.position = Vector2(vs.x - 300, m + big * 1.35)
	hud_spd.size = Vector2(282, mid * 1.4)
	hud_spd.add_theme_font_size_override("font_size", mid)
	hud_dist.position = Vector2(vs.x * 0.5 - 150, m)
	hud_dist.size = Vector2(300, mid * 1.4)
	hud_dist.add_theme_font_size_override("font_size", mid)
	hud_alert.position = Vector2(vs.x * 0.5 - 200, vs.y * 0.30)
	hud_alert.size = Vector2(400, big * 1.5)
	hud_alert.add_theme_font_size_override("font_size", big)
	hud_map.position = Vector2(m, m)
	hud_map.size = Vector2(vs.x * 0.26, vs.y * 0.22)
	hud_thr_bg.position = Vector2(vs.x - 54, vs.y * 0.52)
	hud_thr_bg.size = Vector2(16, vs.y * 0.34)
	hud_thr.position = hud_thr_bg.position
	hud_thr.size = Vector2(16, vs.y * 0.34)
	hud_thr_lbl.position = Vector2(vs.x - 96, vs.y * 0.52 - 24)
	hud_thr_lbl.size = Vector2(100, 20)
	hud_thr_lbl.add_theme_font_size_override("font_size", maxi(10, int(vs.y * 0.03)))
	hud_map.queue_redraw()

func _draw_map() -> void :
	if hud_map == null:
		return
	var w:= hud_map.size.x
	var h:= hud_map.size.y
	hud_map.draw_rect(Rect2(Vector2.ZERO, hud_map.size), Color(0.04, 0.05, 0.07, 0.62), true)
	hud_map.draw_rect(Rect2(Vector2.ZERO, hud_map.size), Color(0.95, 0.78, 0.35, 0.5), false, 1.5)
	var a:= Vector2(w * 0.16, h * 0.74)
	var b:= Vector2(w * 0.84, h * 0.26)
	hud_map.draw_line(a, b, Color(0.55, 0.62, 0.7, 0.85), 1.5)
	var prog:= clampf(1.0 - fs_km / 1650.0, 0.0, 1.0)
	var p:= a.lerp(b, prog)
	hud_map.draw_circle(a, 3.0, Color(0.6, 0.75, 0.95, 1))
	hud_map.draw_circle(b, 3.0, Color(0.95, 0.55, 0.4, 1))
	hud_map.draw_circle(p, 4.5, Color(1, 1, 1, 1))
	var f:= _ar_font()
	if f:
		hud_map.draw_string(f, Vector2(6, h - 6), "مصر", HORIZONTAL_ALIGNMENT_LEFT, -1, maxi(9, int(h * 0.11)), Color(0.85, 0.88, 0.95))
		hud_map.draw_string(f, Vector2(w - 46, 14), "الرياض", HORIZONTAL_ALIGNMENT_LEFT, -1, maxi(9, int(h * 0.11)), Color(0.95, 0.7, 0.6))

func _fly_hud_update() -> void :
	if hud_alt == null:
		return
	hud_alt.text = "الارتفاع " + str(int(round(fs_alt))) + " م"
	hud_spd.text = "السرعة " + str(int(round(fs_speed * 3.6))) + " كم/س"
	hud_dist.text = "فاضل " + str(int(round(fs_km))) + " كم للرياض"
	hud_thr.size.y = hud_thr_bg.size.y * fs_throttle
	hud_thr.position.y = hud_thr_bg.position.y + hud_thr_bg.size.y * (1.0 - fs_throttle)
	if fs_land_alert:
		hud_alert.visible = true
		hud_alert.text = "استعد للهبوط"
		hud_alert.add_theme_color_override("font_color", Color(1.0, 0.72, 0.25))
	hud_map.queue_redraw()

func _fly_tick(dt: float) -> void :
	if not fs_on:
		return
	if Input.is_key_pressed(KEY_W):
		fs_throttle = clampf(fs_throttle + dt * 0.6, 0.0, 1.0)
	if Input.is_key_pressed(KEY_S):
		fs_throttle = clampf(fs_throttle - dt * 0.6, 0.0, 1.0)
	var yaw_in:= joy_vec.x
	var pitch_in:= - joy_vec.y
	if Input.is_key_pressed(KEY_LEFT):
		yaw_in = - 1.0
	if Input.is_key_pressed(KEY_RIGHT):
		yaw_in = 1.0
	if Input.is_key_pressed(KEY_UP):
		pitch_in = 1.0
	if Input.is_key_pressed(KEY_DOWN):
		pitch_in = - 1.0
	if fs_ground:
		var taxi_cap:= 16.0 if fs_pos.z > - 105.0 else 62.0
		var target:= minf(fs_throttle * 62.0, taxi_cap)
		fs_speed = move_toward(fs_speed, target, 9.0 * dt)
		fs_heading -= yaw_in * dt * 0.7 * clampf(fs_speed / 10.0, 0.0, 1.0)
		fs_alt = 0.0
		fs_vs = 0.0
		fs_pitch = lerpf(fs_pitch, 0.0, 4.0 * dt)
		if fs_speed > 52.0 and pitch_in > 0.15:
			fs_ground = false
			fs_vs = 2.5
			print("GEMEX_FLY_LIFTOFF speed=", snappedf(fs_speed, 0.1), " alt=", snappedf(fs_alt, 0.01))
	else:
		var tgt:= fs_throttle * 125.0
		fs_speed = move_toward(fs_speed, tgt, 6.0 * dt)
		var lift:= clampf(fs_speed / 70.0, 0.0, 1.5)
		fs_vs = lerpf(fs_vs, pitch_in * 17.0 * lift, 1.8 * dt)
		fs_alt = maxf(0.0, fs_alt + fs_vs * dt)
		fs_heading -= yaw_in * dt * 0.55 * clampf(fs_speed / 60.0, 0.2, 1.3)
		fs_pitch = lerpf(fs_pitch, pitch_in * 0.22, 2.5 * dt)
		if fs_alt <= 0.05 and fs_vs <= 0.0:
			fs_ground = true
	fs_roll = lerpf(fs_roll, - yaw_in * 0.55, 3.0 * dt)
	var fwd:= Vector3( - sin(fs_heading), 0.0, - cos(fs_heading))
	fs_pos += fwd * fs_speed * dt
	fs_km = maxf(0.0, fs_km - fs_speed * dt * 0.05)
	if plane:
		plane.position = Vector3(fs_pos.x, fs_pos.y + fs_alt, fs_pos.z)
		plane.rotation = Vector3( - fs_pitch, fs_heading, fs_roll)
	if fs_km < 140.0:
		fs_land_alert = true
	if fs_km <= 0.4 and fs_alt < 30.0:
		_fly_arrive()

func _fly_cam(dt: float) -> void :
	if plane == null or cam == null:
		return
	var fwd:= Vector3( - sin(fs_heading), 0.0, - cos(fs_heading))
	var want:= plane.position - fwd * 26.0 + Vector3(0, 9.5, 0)
	if not fs_cam_ready:
		cam.position = want
		fs_cam_ready = true
	else:
		cam.position = cam.position.lerp(want, clampf(6.0 * dt, 0.0, 1.0))
	cam.look_at(plane.position + fwd * 16.0 + Vector3(0, - 2.5, 0), Vector3.UP)

func _fly_arrive() -> void :
	fs_on = false
	if hud_fly:
		hud_fly.visible = false
	print("GEMEX_FLY_ARRIVE km=", snappedf(fs_km, 0.01), " alt=", snappedf(fs_alt, 0.1))
	_land()

func _fly_simulate(secs: float) -> void :
	var step:= 1.0 / 60.0
	var n:= int(secs / step)
	for i in n:
		var t:= float(i) * step
		fs_throttle = 1.0 if t > 0.5 else 0.0
		joy_vec = Vector2.ZERO
		if t > 6.0 and t < 9.0:
			joy_vec = Vector2(0.0, - 0.85)
		elif t > 9.0 and t < 11.0:
			joy_vec = Vector2(0.7, - 0.2)
		_fly_tick(step)
		if i % 60 == 0:
			print("GEMEX_FLY_T t=", snappedf(t, 0.1), " thr=", snappedf(fs_throttle, 0.01), " spd=", snappedf(fs_speed, 0.1), " alt=", snappedf(fs_alt, 0.1), " vs=", snappedf(fs_vs, 0.1), " pos=", fs_pos.snapped(Vector3(0.01, 0.01, 0.01)), " km=", snappedf(fs_km, 0.1), " roll=", snappedf(fs_roll, 0.01))
	joy_vec = Vector2.ZERO
	if fs_ground:
		fs_throttle = 0.26
	_fly_cam(1.0)
	_fly_hud_update()
	print("GEMEX_FLY_END spd=", snappedf(fs_speed, 0.1), " alt=", snappedf(fs_alt, 0.1), " pos=", fs_pos, " km=", snappedf(fs_km, 0.1), " ground=", fs_ground)
