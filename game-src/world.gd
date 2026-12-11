extends Node3D


const HORIZON: = Color(0.94, 0.81, 0.67)
const ZENITH: = Color(0.16, 0.34, 0.62)
const ROW_Z: = 26.0
const SPACING: = 13.2
const ROW_FROM: = -230.0
const ROW_TO: = 170.0
const KIT_SLOTS: = [13, 14, 15, 17]

var car: CharacterBody3D
var speed: = 0.0
var steer: = 0.0
var touch_throttle: = 0.0
var touch_brake: = 0.0
var touch_steer: = 0.0
var sea_mat: ShaderMaterial
var palm_mat: StandardMaterial3D
var sun: DirectionalLight3D
var _sky_mat: ShaderMaterial
var _poster_mat: StandardMaterial3D
var row_slots: Array = []

func _init_palm_mat() -> void :
	palm_mat = StandardMaterial3D.new()
	var ptex = load("res://assets/models/palm_tex.png")
	if ptex:
		palm_mat.albedo_texture = ptex
	palm_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	palm_mat.alpha_scissor_threshold = 0.42
	palm_mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	palm_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	palm_mat.roughness = 0.85
	palm_mat.metallic = 0.0
	palm_mat.specular_mode = BaseMaterial3D.SPECULAR_SCHLICK_GGX
	palm_mat.metallic_specular = 0.18

func _ready() -> void :
	_init_palm_mat()
	_make_ground()
	_make_row()
	_make_shops()
	_make_traffic()
	_make_dressing()
	_make_carts()
	_make_sea()
	_make_car()
	_make_light()
	_make_ui()
	_setup_view()
	if sea_mat and sun:
		sea_mat.set_shader_parameter("sun_dir", sun.global_transform.basis.z.normalized())
	if sea_mat:
		sea_mat.set_shader_parameter("sky_horizon", HORIZON)
		sea_mat.set_shader_parameter("sky_zenith", ZENITH)
		sea_mat.set_shader_parameter("haze_color", HORIZON)
	if _sky_mat and sun:
		_sky_mat.set_shader_parameter("sun_dir", sun.global_transform.basis.z.normalized())
	if OS.get_environment("GEMEX_NOSHADOWSMALL") != "":
		var off: = 0
		for mi in find_children("*", "MeshInstance3D", true, false):
			var b: AABB = (mi as MeshInstance3D).get_aabb()
			if max(b.size.x, max(b.size.y, b.size.z)) < 1.2:
				(mi as MeshInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
				off += 1
		print("GEMEX_SHADOW_OFF_SMALL n=", off)
	print("GEMEX_WORLD_OK children=", get_child_count())

func _setup_view() -> void :
	var v: = OS.get_environment("GEMEX_VIEW")
	if v == "" or v == "drive":
		return
	var c: = Camera3D.new()
	c.fov = 62
	match v:
		"palmA":
			c.position = Vector3(-30, 1.7, -19.0)
			c.rotation_degrees = Vector3(2, -90, 0)
			c.fov = 55
		"palmB":
			c.position = Vector3(-60, 1.7, -19.0)
			c.rotation_degrees = Vector3(2, 90, 0)
			c.fov = 55
		"sea":
			c.position = Vector3(-40, 1.7, -11.0)
			c.rotation_degrees = Vector3(-2, 0, 0)
		"street":
			c.position = Vector3(-58, 1.7, 4.0)
			c.rotation_degrees = Vector3(2, -96, 0)
		"close":
			c.position = Vector3(-24, 2.0, 8.5)
			c.rotation_degrees = Vector3(4, 180, 0)
			c.fov = 55
		"close2":
			c.position = Vector3(-34, 2.0, 10.0)
			c.rotation_degrees = Vector3(4, 180, 0)
			c.fov = 55
		"shopfront":
			c.position = Vector3(-58.0, 3.4, 8.0)
			c.rotation_degrees = Vector3(-14, 180, 0)
			c.fov = 60
		"facade":
			c.position = Vector3(-58.4, 8.0, 2.0)
			c.rotation_degrees = Vector3(-8, 180, 0)
			c.fov = 62
		"traffic":
			c.position = Vector3(-74.0, 2.3, 4.4)
			c.rotation_degrees = Vector3(-4, -88, 0)
			c.fov = 58
		"side":
			c.position = Vector3(-102.8, 1.5, 8.6)
			c.rotation_degrees = Vector3(0, 0, 0)
			c.fov = 55
		"nose":
			c.position = Vector3(-96.5, 1.3, 4.3)
			c.rotation_degrees = Vector3(-3, 65, 0)
			c.fov = 55
		"park":
			c.position = Vector3(-222.0, 1.0, -2.0)
			c.rotation_degrees = Vector3(0, 180, 0)
			c.fov = 50
		"kiosk":
			c.position = Vector3(-99.0, 2.2, 5.0)
			c.rotation_degrees = Vector3(-4, 180, 0)
			c.fov = 55
		"cartop":
			c.position = Vector3(-77.0, 2.6, -3.0)
			c.rotation_degrees = Vector3(-18, 90, 0)
			c.fov = 45
		"carside":
			c.position = Vector3(-72.0, 1.3, 3.0)
			c.rotation_degrees = Vector3(-4, 0, 0)
			c.fov = 40
		"carlow":
			c.position = Vector3(-76.0, 4.2, -1.0)
			c.rotation_degrees = Vector3(-38, 70, 0)
			c.fov = 40
		"door":
			c.position = Vector3(-71.6, 1.05, 0.2)
			c.rotation_degrees = Vector3(-6, 0, 0)
			c.fov = 28
		"arch":
			c.position = Vector3(-74.0, 1.0, 0.0)
			c.rotation_degrees = Vector3(-4, 0, 0)
			c.fov = 24
		"carback":
			c.position = Vector3(-77.5, 2.4, -3.0)
			c.rotation_degrees = Vector3(-14, 90, 0)
			c.fov = 40
		"kiosk2":
			c.position = Vector3(-99.0, 2.2, -1.0)
			c.rotation_degrees = Vector3(-4, 180, 0)
			c.fov = 55
		"kiosk3":
			c.position = Vector3(-99.0, 7.0, -4.0)
			c.rotation_degrees = Vector3(-40, 180, 0)
			c.fov = 60
		"kioskwide":
			c.position = Vector3(-99.0, 9.0, -16.0)
			c.rotation_degrees = Vector3(-28, 180, 0)
			c.fov = 60
		"kiotop":
			c.position = Vector3(-99.0, 13.0, 2.0)
			c.rotation_degrees = Vector3(-72, 180, 0)
			c.fov = 50
		"kioskback":
			c.position = Vector3(-99.0, 3.6, 0.5)
			c.rotation_degrees = Vector3(-14, 180, 0)
			c.fov = 60
		"z8":
			c.position = Vector3(-99.0, 2.2, 8.0)
			c.rotation_degrees = Vector3(-4, 180, 0)
			c.fov = 55
		"chase99":
			c.position = Vector3(-103.05, 2.55, -3.0)
			c.rotation_degrees = Vector3(-6, 90, 0)
			c.fov = 75
		"roadcar":
			c.position = Vector3(-95.655, 1.75, -1.2)
			c.rotation_degrees = Vector3(-2, 180, 0)
			c.fov = 45
		"drive99":
			c.position = Vector3(-104.0, 1.45, -3.0)
			c.rotation_degrees = Vector3(-4, 90, 0)
			c.fov = 58
		"plan":
			c.position = Vector3(-99.0, 9.0, 9.7)
			c.rotation_degrees = Vector3(-89, 180, 0)
			c.fov = 65
		"cart":
			c.position = Vector3(-203.0, 2.4, 5.0)
			c.rotation_degrees = Vector3(-6, 180, 0)
			c.fov = 55
		"traffic2":
			c.position = Vector3(-64.0, 2.0, -1.0)
			c.rotation_degrees = Vector3(-3, 92, 0)
			c.fov = 58
		"car":
			c.position = Vector3(-76.8, 1.45, -3.0)
			c.rotation_degrees = Vector3(-5, -90, 0)
			c.fov = 50
		"front":
			c.position = Vector3(-72, 1.5, 4.2)
			c.rotation_degrees = Vector3(-6, 0, 0)
			c.fov = 50
		_:
			return
	c.name = "DebugCam"
	add_child(c)
	c.current = true
	if OS.get_environment("GEMEX_CARMAT") != "":
		for ch in get_children():
			if ch is Node3D and (ch as Node3D).position.z > 5.3 and (ch as Node3D).position.z < 7.8:
				print("GEMEX_CARMAT car=", (ch as Node3D).position)
				for mi2 in (ch as Node3D).find_children("*", "MeshInstance3D", true, false):
					var m2: = mi2 as MeshInstance3D
					if m2.mesh == null: continue
					for si2 in m2.mesh.get_surface_count():
						var sm: Material = m2.get_surface_override_material(si2)
						if sm is StandardMaterial3D:
							var sd: = sm as StandardMaterial3D
							print("   surf=", si2, " alb=", sd.albedo_color, " tex=", sd.albedo_texture != null, " rough=", sd.roughness, " metal=", sd.metallic)
	if OS.get_environment("GEMEX_NOTRAFFIC") != "":
		for ch in get_children():
			if ch is Node3D and ch.has_meta("traffic"):
				(ch as Node3D).visible = false
	if OS.get_environment("GEMEX_HIDEROW") != "":
		var hx: = float(OS.get_environment("GEMEX_HIDEROW"))
		for ch in get_children():
			if ch is Node3D:
				var p3: Vector3 = (ch as Node3D).position
				if p3.z > 5.3 and p3.z < 7.8 and abs(p3.x - hx) < 12.0:
					print("GEMEX_ROW ", (ch as Node3D).name, " ", p3)
					(ch as Node3D).visible = false
	if OS.get_environment("GEMEX_HIDEPOS") != "":
		var hp: PackedStringArray = OS.get_environment("GEMEX_HIDEPOS").split(",")
		var cx: = float(hp[0]); var cz: = float(hp[1]); var rr: = float(hp[2])
		var hc: = 0
		for ch in get_children():
			if ch is Node3D:
				var d0: float = Vector2((ch as Node3D).global_position.x - cx, (ch as Node3D).global_position.z - cz).length()
				if d0 < rr:
					print("GEMEX_HP ", (ch as Node3D).name, " ", (ch as Node3D).global_position)
					(ch as Node3D).visible = false
					hc += 1
		print("GEMEX_HIDEPOS n=", hc, " cam=", c.global_position)
	if OS.get_environment("GEMEX_HIDE") != "":
		var hid: = 0
		var pat: = OS.get_environment("GEMEX_HIDE")
		var st3: Array = [get_tree().root]
		while st3.size() > 0:
			var n3: Node = st3.pop_back()
			for k3 in n3.get_children(): st3.append(k3)
			if n3 is Node3D and pat in String(n3.name):
				(n3 as Node3D).visible = false
				hid += 1
		print("GEMEX_HIDDEN n=", hid)
	if OS.get_environment("GEMEX_AABB") != "":
		var st2: Array = [get_tree().root]
		while st2.size() > 0:
			var n2: Node = st2.pop_back()
			for k2 in n2.get_children(): st2.append(k2)
			if n2 is MeshInstance3D and (n2 as MeshInstance3D).mesh != null:
				var mi: = n2 as MeshInstance3D
				var bb: AABB = mi.global_transform * mi.mesh.get_aabb()
				if bb.intersects(AABB(Vector3(-103, -1, 8), Vector3(8, 4, 7))):
					print("GEMEX_AABB ", mi.name, " par=", mi.get_parent().name, " pos=", mi.global_position, " size=", bb.size, " lsize=", mi.mesh.get_aabb().size)
	if OS.get_environment("GEMEX_NEAR2") != "":
		var camg: = c.global_position
		var st: Array = [get_tree().root]
		while st.size() > 0:
			var n: Node = st.pop_back()
			for k in n.get_children(): st.append(k)
			if n is Node3D:
				var d: float = (n as Node3D).global_position.distance_to(camg)
				if d < 10.0:
					var extra: = ""
					if n is MeshInstance3D and (n as MeshInstance3D).mesh != null:
						extra = " aabb=" + str((n as MeshInstance3D).mesh.get_aabb().size)
					print("GEMEX_NEAR2 ", n.name, " ", n.get_class(), " d=", snapped(d, 0.01), extra)
	print("GEMEX_CAM pos=", c.global_position, " fwd=", - c.global_transform.basis.z)

func _mat(diff: String, nor: String, rough: String, tile: float, size: Vector2) -> StandardMaterial3D:
	var m: = StandardMaterial3D.new()
	var d: = load("res://assets/tex/%s.jpg" % diff)
	if d: m.albedo_texture = d
	var n: = load("res://assets/tex/%s.jpg" % nor)
	if n: m.normal_enabled = true;m.normal_texture = n
	var r: = load("res://assets/tex/%s.jpg" % rough)
	if r: m.roughness_texture = r
	m.uv1_scale = Vector3(size.x / tile, size.y / tile, 1.0)
	m.roughness = 1.0
	return m

func _make_ground() -> void :
	var pave: = _mat("pave_diff_1k", "pave_nor_1k", "pave_rough_1k", 1.35, Vector2(400, 12))
	var slabs: = _mat("pave_diff_1k", "pave_nor_1k", "pave_rough_1k", 2.85, Vector2(400, 12))
	var walk: = MeshInstance3D.new()
	var pm: = PlaneMesh.new()
	pm.size = Vector2(400, 12)
	walk.mesh = pm
	walk.material_override = slabs
	walk.position = Vector3(-30, 0.32, 14)
	add_child(walk)

	var far: = MeshInstance3D.new()
	var fm: = PlaneMesh.new()
	fm.size = Vector2(400, 12)
	far.mesh = fm
	far.material_override = pave
	far.position = Vector3(-30, 0.32, -20)
	add_child(far)

	var rm: = _mat("road_diff_1k", "road_nor_1k", "road_rough_1k", 4.0, Vector2(400, 22))
	var road: = MeshInstance3D.new()
	var rp: = PlaneMesh.new()
	rp.size = Vector2(400, 22)
	road.mesh = rp
	road.material_override = rm
	road.position = Vector3(-30, 0.02, -3)
	add_child(road)

	var kerb_mat: = _mat("pave_diff_1k", "pave_nor_1k", "pave_rough_1k", 2.0, Vector2(400, 0.6))
	for kz in [8.0, -14.0]:
		var kb: = MeshInstance3D.new()
		var bm: = BoxMesh.new()
		bm.size = Vector3(400, 0.34, 0.55)
		kb.mesh = bm
		kb.material_override = kerb_mat
		kb.position = Vector3(-30, 0.17, kz)
		add_child(kb)

	var line_mat: = StandardMaterial3D.new()
	line_mat.albedo_color = Color(0.93, 0.91, 0.84)
	line_mat.roughness = 0.9
	var z0: = -190.0
	while z0 < 130.0:
		var dash: = MeshInstance3D.new()
		var dm: = BoxMesh.new()
		dm.size = Vector3(4.0, 0.02, 0.22)
		dash.mesh = dm
		dash.material_override = line_mat
		dash.position = Vector3(z0, 0.045, -3.0)
		add_child(dash)
		z0 += 9.0

func _aabb(n: Node) -> AABB:
	var box: = AABB()
	var first: = true
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var b: AABB = (mi as MeshInstance3D).get_aabb()
		b = (mi as MeshInstance3D).global_transform * b
		if first:
			box = b;first = false
		else:
			box = box.merge(b)
	return box

func _upright(n: Node3D) -> void :
	var cands: = [Vector3(0, 0, 0), Vector3(-90, 0, 0), Vector3(90, 0, 0), Vector3(0, 0, 90), Vector3(0, 90, 0), Vector3(0, 0, -90)]
	var best: = Vector3.ZERO
	var best_score: = -1.0
	for c in cands:
		n.rotation_degrees = c
		var b: = _aabb(n)
		var sc: = 0.0
		if b.size.z >= b.size.x and b.size.z >= b.size.y: sc += 1000.0
		if b.size.y <= b.size.x and b.size.y <= b.size.z: sc += 100.0
		if b.size.x <= b.size.z and b.size.x >= b.size.y: sc += 10.0
		if sc > best_score:
			best_score = sc
			best = c
	n.rotation_degrees = best
	print("GEMEX_UPRIGHT ", best)

func _fit(n: Node3D, axis: int, target: float) -> float:
	var b: = _aabb(n)
	var cur: float = [b.size.x, b.size.y, b.size.z][axis]
	if cur <= 0.0001: return 1.0
	var k: = target / cur
	n.scale = Vector3(k, k, k)
	return k

func _tint(n: Node, col: Color) -> void :
	for c in n.find_children("*", "MeshInstance3D", true, false):
		var m: = c as MeshInstance3D
		if m.mesh == null: continue
		for si in m.mesh.get_surface_count():
			var src: Material = m.mesh.surface_get_material(si)
			if src is StandardMaterial3D:
				var d: StandardMaterial3D = (src as StandardMaterial3D).duplicate()
				var a: = d.albedo_color
				d.albedo_color = Color(a.r * col.r, a.g * col.g, a.b * col.b, a.a)
				m.set_surface_override_material(si, d)

func _make_row() -> void :

	var kinds: = ["res://assets/models/bldg-city.glb", "res://assets/models/bldg-paris.glb"]
	var scenes: = []
	for k in kinds:
		var ps = load(k)
		scenes.append(ps)
	if scenes.size() == 0 or scenes[0] == null:
		print("GEMEX_ROW_MISSING")
		return
	var rng: = RandomNumberGenerator.new()
	rng.seed = 20261210
	var i: = 0
	var slot: = 0
	var gaps: = 0
	var x: = ROW_FROM
	row_slots.clear()
	while x <= ROW_TO:
		if slot % 7 == 5:
			_side_street(x, rng)
			gaps += 1
		else:
			if slot in KIT_SLOTS:
				var kc: = 4
				var kr: = 4 + (slot % 2)
				_kit_facade(x, 5.6, 18.6, kc, kr, rng)
				row_slots.append(x)
				slot += 1
				x += SPACING
				continue
			var inst = scenes[i % scenes.size()].instantiate()
			add_child(inst)
			var k: = _fit(inst, 1, rng.randf_range(17.5, 26.0))
			var wfac: = rng.randf_range(0.86, 1.2)
			inst.scale = Vector3(inst.scale.x * wfac, inst.scale.y, inst.scale.z * wfac)
			inst.rotation.y = PI
			var bb: = _aabb(inst)
			inst.position = Vector3(x, - bb.position.y, ROW_Z + rng.randf_range(-2.0, 1.6))
			_tint(inst, Color(rng.randf_range(0.86, 1.07), rng.randf_range(0.86, 1.03), rng.randf_range(0.84, 1.02)))
			row_slots.append(x)
			if i == 0:
				print("GEMEX_ROW_FIT k=%.3f h=%.1f w=%.1f d=%.1f" % [k, bb.size.y, bb.size.x, bb.size.z])
			i += 1
		slot += 1
		x += SPACING
	print("GEMEX_ROW_BUILT ", i, " gaps=", gaps)

func _side_street(x: float, rng: RandomNumberGenerator) -> void :
	var road_mat: = _mat("road_diff_1k", "road_nor_1k", "road_rough_1k", 4.0, Vector2(11, 44))
	var pm: = PlaneMesh.new()
	pm.size = Vector2(11.0, 34.0)
	var st: = MeshInstance3D.new()
	st.mesh = pm
	st.material_override = road_mat
	st.position = Vector3(x, 0.05, 24.0)
	add_child(st)
	var wall: = _mat("pave_diff_1k", "pave_nor_1k", "pave_rough_1k", 1.35, Vector2(11, 2))
	for sx in [-5.6, 5.6]:
		var w: = MeshInstance3D.new()
		var bm: = BoxMesh.new()
		bm.size = Vector3(0.35, 1.1, 30.0)
		w.mesh = bm
		w.material_override = wall
		w.position = Vector3(x + sx, 0.55, 24.0)
		add_child(w)

	var back = load("res://assets/models/bldg-frame.glb").instantiate()
	add_child(back)
	var bk: = _fit(back, 1, 15.0)
	back.rotation.y = PI
	var bb2: = _aabb(back)
	back.position = Vector3(x + rng.randf_range(-1.5, 1.5), - bb2.position.y, ROW_Z + 26.0)
	_tint(back, Color(0.95, 0.93, 0.9))
	for k in 2:
		var px: = x + (1.0 if k == 0 else -1.0) * rng.randf_range(2.4, 3.6)
		var pz: = rng.randf_range(12.0, 21.0)
		var p = load("res://assets/models/palm_dual.glb").instantiate()
		add_child(p)
		var pb: = _aabb(p)
		var pk: float = 7.5 / max(float(pb.size.y), 0.01)
		p.scale = Vector3(pk, pk, pk)
		p.position = Vector3(px, - pb.position.y * pk, pz)
		for mi in p.find_children("*", "MeshInstance3D", true, false):
			(mi as MeshInstance3D).material_override = palm_mat

func _make_shops() -> void :
	var shops = load("res://shops.gd").new()
	shops.name = "ShopRow"
	add_child(shops)
	shops.build(row_slots, ROW_Z, 8.1)


func _make_bench(x: float, z: float) -> void :
	var wood: = StandardMaterial3D.new()
	wood.albedo_color = Color(0.46, 0.33, 0.21)
	wood.roughness = 0.85
	var iron: = StandardMaterial3D.new()
	iron.albedo_color = Color(0.13, 0.14, 0.15)
	iron.metallic = 0.6
	iron.roughness = 0.5
	var g: = Node3D.new()
	g.position = Vector3(x, 0.33, z)
	add_child(g)
	for k in 3:
		var sl: = MeshInstance3D.new()
		var bm: = BoxMesh.new()
		bm.size = Vector3(1.85, 0.06, 0.14)
		sl.mesh = bm
		sl.material_override = wood
		sl.position = Vector3(0, 0.44, -0.18 + k * 0.17)
		g.add_child(sl)
	for k in 2:
		var bk: = MeshInstance3D.new()
		var bm2: = BoxMesh.new()
		bm2.size = Vector3(1.85, 0.13, 0.05)
		bk.mesh = bm2
		bk.material_override = wood
		bk.position = Vector3(0, 0.62 + k * 0.17, 0.28)
		bk.rotation.x = -0.16
		g.add_child(bk)
	for sx in [-0.78, 0.78]:
		for k in 2:
			var lg: = MeshInstance3D.new()
			var bm3: = BoxMesh.new()
			bm3.size = Vector3(0.06, 0.44, 0.06)
			lg.mesh = bm3
			lg.material_override = iron
			lg.position = Vector3(sx, 0.22, -0.18 + k * 0.42)
			g.add_child(lg)
		var arm: = MeshInstance3D.new()
		var bm4: = BoxMesh.new()
		bm4.size = Vector3(0.05, 0.05, 0.6)
		arm.mesh = bm4
		arm.material_override = iron
		arm.position = Vector3(sx, 0.52, 0.0)
		g.add_child(arm)

func _make_bin(x: float, z: float) -> void :
	var m: = StandardMaterial3D.new()
	m.albedo_color = Color(0.22, 0.24, 0.23)
	m.metallic = 0.4
	m.roughness = 0.6
	var c: = MeshInstance3D.new()
	var cyl: = CylinderMesh.new()
	cyl.top_radius = 0.22
	cyl.bottom_radius = 0.19
	cyl.height = 0.75
	cyl.radial_segments = 14
	c.mesh = cyl
	c.material_override = m
	c.position = Vector3(x, 0.375, z)
	add_child(c)

func _make_dressing() -> void :
	var fe_scene = load("res://assets/models/ph/modular_fire_escape.gltf")
	var rng: = RandomNumberGenerator.new()
	rng.seed = 4411
	var bx: = -208.0
	var nb: = 0
	while bx <= 150.0:
		_make_bench(bx, -20.6)
		nb += 1
		if nb % 3 == 0:
			_make_bin(bx + 2.2, -20.6)
		bx += 24.0
	var nf: = 0
	if fe_scene:
		var slotf: = 0
		for i in row_slots.size():
			var fx: float = row_slots[i]
			if slotf % 3 == 1:
				var f = fe_scene.instantiate()
				add_child(f)
				var fb: = _aabb(f)
				var fk: float = 7.0 / max(float(fb.size.y), 0.01)
				f.scale = Vector3(fk, fk, fk)
				f.rotation.y = PI
				var fb2: = _aabb(f)
				f.position = Vector3(fx + rng.randf_range(-0.9, 0.9), 2.2 - fb2.position.y, ROW_Z - 1.0)
				var fb3: = _aabb(f)
				f.position.z += (ROW_Z - 0.35) - fb3.end.z
				nf += 1
			slotf += 1

	var wood: = StandardMaterial3D.new()
	wood.albedo_color = Color(0.55, 0.42, 0.27)
	wood.roughness = 0.9
	var crate: = StandardMaterial3D.new()
	crate.albedo_color = Color(0.42, 0.4, 0.33)
	crate.roughness = 0.95
	var np: = 0
	for i in row_slots.size():
		var sx: float = row_slots[i]
		if i % 3 == 0:
			for c in 2:
				var b: = MeshInstance3D.new()
				var bm: = BoxMesh.new()
				bm.size = Vector3(0.62, 0.48, 0.62)
				b.mesh = bm
				b.material_override = wood if c == 0 else crate
				b.position = Vector3(sx + 3.4 + c * 0.55, 0.33 + 0.24 + (0.48 if c == 1 else 0.0), 15.4 + rng.randf_range(-0.4, 0.4))
				b.rotation.y = rng.randf_range(-0.4, 0.4)
				add_child(b)
				np += 1
		if i % 4 == 1:
			_make_bin(sx - 4.2, 15.6)
			np += 1
	print("GEMEX_DRESSING benches=", nb, " escapes=", nf, " props=", np)
	for c2 in find_children("*", "Node3D", true, false):
		if String(c2.name).begins_with("palm"):
			var ab: = _aabb(c2)
			if ab.end.z > 0.0:
				print("GEMEX_PALM_INTRUDE ", c2.name, " pos=", (c2 as Node3D).global_position, " aabb z=", ab.position.z, "..", ab.end.z, " x=", ab.position.x, "..", ab.end.x)
	for c2 in get_children():
		if c2 is Node3D:
			var q: = (c2 as Node3D).global_position
			if q.z > 4.0 and q.z < 30.0 and q.y < 6.0:
				print("GEMEX_IN_STREET ", c2.name, " x=%.1f y=%.1f z=%.1f" % [q.x, q.y, q.z])
	for c in get_children():
		var nm: = String(c.name)
		if true:
			var p3: = (c as Node3D).global_position
			if abs(p3.x + 24.0) < 6.0 and p3.z > 10.0 and p3.z < 22.0:
				print("GEMEX_NEAR x=%.1f z=%.1f node=%s" % [p3.x, p3.z, nm])

func _box(par: Node3D, sz: Vector3, pos: Vector3, col: Color, rough: = 0.7, emit: = 0.0) -> MeshInstance3D:
	var mi: = MeshInstance3D.new()
	var bm: = BoxMesh.new()
	bm.size = sz
	mi.mesh = bm
	var m: = StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	if emit > 0.0:
		m.emission_enabled = true
		m.emission = col
		m.emission_energy_multiplier = emit
	mi.material_override = m
	mi.position = pos
	par.add_child(mi)
	return mi

func _grime_mat(col: Color) -> StandardMaterial3D:
	var nt: = NoiseTexture2D.new()
	var fn: = FastNoiseLite.new()
	fn.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	fn.frequency = 0.035
	fn.fractal_octaves = 4
	nt.noise = fn
	nt.width = 256
	nt.height = 256
	nt.seamless = true
	nt.color_ramp = Gradient.new()
	nt.color_ramp.colors = PackedColorArray([Color(0.62, 0.62, 0.62), Color(1, 1, 1)])
	var nn: = NoiseTexture2D.new()
	nn.noise = fn
	nn.width = 256
	nn.height = 256
	nn.seamless = true
	nn.as_normal_map = true
	nn.bump_strength = 3.0
	var m: = StandardMaterial3D.new()
	m.albedo_color = col
	m.albedo_texture = nt
	m.normal_enabled = true
	m.normal_texture = nn
	m.metallic = 0.35
	m.metallic_specular = 0.4
	m.roughness = 0.5
	m.uv1_scale = Vector3(2, 2, 1)
	return m

func _kiosk_box(par: Node3D, sz: Vector3, pos: Vector3, mat: Material) -> void :
	var mi: = MeshInstance3D.new()
	var bm: = BoxMesh.new()
	bm.size = sz
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	par.add_child(mi)

func _make_kiosk(x: float, z: float, col: Color) -> void :
	var k: = Node3D.new()
	k.position = Vector3(x, 0.34, z)
	add_child(k)
	var paint: = _grime_mat(col)
	var dark: = _grime_mat(col.darkened(0.45))
	var base_m: = _grime_mat(Color(0.32, 0.32, 0.33))
	_kiosk_box(k, Vector3(2.6, 0.2, 2.0), Vector3(0, 0.1, 0), base_m)
	_kiosk_box(k, Vector3(2.4, 2.1, 1.8), Vector3(0, 1.25, 0), paint)

	for i in 12:
		var rx: = -1.1 + i * 0.2
		_kiosk_box(k, Vector3(0.05, 1.9, 0.05), Vector3(rx, 1.2, 0.92), dark)
	for i in 8:
		var rz: = -0.7 + i * 0.2
		_kiosk_box(k, Vector3(0.05, 1.9, 0.05), Vector3(1.22, 1.2, rz), dark)
		_kiosk_box(k, Vector3(0.05, 1.9, 0.05), Vector3(-1.22, 1.2, rz), dark)

	_box(k, Vector3(1.9, 1.1, 0.05), Vector3(0, 1.55, -0.92), Color(0.12, 0.12, 0.12), 0.5)
	_box(k, Vector3(1.75, 0.95, 0.06), Vector3(0, 1.55, -0.94), Color(0.2, 0.19, 0.17), 0.5, 0.0)
	_kiosk_box(k, Vector3(1.9, 0.07, 0.5), Vector3(0, 1.0, -1.1), base_m)

	var aw: = Node3D.new()
	aw.position = Vector3(0, 2.45, -1.2)
	aw.rotation_degrees.x = 14
	k.add_child(aw)
	for i in 12:
		var sc: = Color(0.85, 0.12, 0.1) if i % 2 == 0 else Color(0.95, 0.93, 0.88)
		_box(aw, Vector3(0.25, 0.06, 1.2), Vector3(-1.375 + i * 0.25, 0, 0), sc, 0.8)
	_box(aw, Vector3(3.0, 0.14, 0.04), Vector3(0, -0.05, -0.6), Color(0.85, 0.12, 0.1), 0.8)
	_kiosk_box(k, Vector3(3.0, 0.1, 2.3), Vector3(0, 2.38, 0.0), dark)

	if _poster_mat == null:
		_poster_mat = StandardMaterial3D.new()
		_poster_mat.albedo_texture = load("res://assets/tex/kiosk_poster.png")
		_poster_mat.roughness = 0.95
		_poster_mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		_poster_mat.emission_enabled = true
		_poster_mat.emission_texture = load("res://assets/tex/kiosk_poster.png")
		_poster_mat.emission_energy_multiplier = 0.22
	var pq: = MeshInstance3D.new()
	var qm: = QuadMesh.new()
	qm.size = Vector2(0.8, 0.44)
	pq.mesh = qm
	pq.material_override = _poster_mat
	pq.position = Vector3(0.42, 1.57, -0.978)
	pq.rotation.y = PI
	k.add_child(pq)
	var pq2: = MeshInstance3D.new()
	var qm2: = QuadMesh.new()
	qm2.size = Vector2(0.68, 0.37)
	pq2.mesh = qm2
	pq2.material_override = _poster_mat
	pq2.position = Vector3(-0.44, 1.6, -0.978)
	pq2.rotation.y = PI
	pq2.rotation.z = 0.06
	k.add_child(pq2)

func _make_carts() -> void :
	var sc = load("res://assets/models/ph/cart/CoffeeCart_01_1k.gltf")
	var rng: = RandomNumberGenerator.new()
	rng.seed = 7731
	var n: = 0
	var cols: = [Color(0.18, 0.42, 0.62), Color(0.62, 0.2, 0.18), Color(0.2, 0.5, 0.32)]
	for i in row_slots.size():
		var sx: float = row_slots[i]
		if i % 5 == 2 and sc:
			var c: Node3D = sc.instantiate()
			add_child(c)
			c.rotation.y = PI + rng.randf_range(-0.15, 0.15)
			_fit(c, 1, 1.9)
			var bb: = _aabb(c)
			c.position = Vector3(sx + 2.0, 0.34 - bb.position.y, 14.1)
			n += 1
			if n == 1: print("GEMEX_CART1 x=%.1f" % c.position.x)
		elif i % 5 == 4:
			_make_kiosk(sx + 1.0, 11.6, cols[n % 3])
			print("GEMEX_KIOSK x=%.1f" % (sx + 1.0))
			n += 1
	print("GEMEX_CARTS n=", n)

func _make_sea() -> void :
	var water: = ShaderMaterial.new()
	water.shader = load("res://sea.gdshader")
	sea_mat = water
	var sea: = MeshInstance3D.new()
	var sp: = PlaneMesh.new()
	sp.size = Vector2(3200, 2800)
	sp.subdivide_width = 8
	sp.subdivide_depth = 8
	sea.mesh = sp
	sea.material_override = water
	sea.position = Vector3(-60, -0.85, -1430)
	add_child(sea)

	var stone: = _mat("pave_diff_1k", "pave_nor_1k", "pave_rough_1k", 2.0, Vector2(4, 1))
	var rail: = StandardMaterial3D.new()
	rail.albedo_color = Color(0.16, 0.17, 0.18)
	rail.metallic = 0.7
	rail.roughness = 0.4
	var x: = -180.0
	while x < 140.0:
		var post: = MeshInstance3D.new()
		var pb: = BoxMesh.new()
		pb.size = Vector3(0.12, 1.05, 0.12)
		post.mesh = pb
		post.material_override = rail
		post.position = Vector3(x, 0.85, -26.0)
		add_child(post)
		x += 2.6
	for hy in [1.32, 0.72]:
		var bar: = MeshInstance3D.new()
		var bb2: = BoxMesh.new()
		bb2.size = Vector3(320, 0.07, 0.07)
		bar.mesh = bb2
		bar.material_override = rail
		bar.position = Vector3(-20, hy, -26.0)
		add_child(bar)

	var kerb: = MeshInstance3D.new()
	var kb: = BoxMesh.new()
	kb.size = Vector3(320, 0.5, 0.6)
	kerb.mesh = kb
	kerb.material_override = stone
	kerb.position = Vector3(-20, 0.25, -26.2)
	add_child(kerb)

	var px: = -170.0
	var i: = 0
	while px < 130.0:
		var tree = load("res://assets/models/%s.glb" % ["palm_trio", "palm_dual"][i % 2]).instantiate()
		add_child(tree)
		var kp: = _fit(tree, 1, 7.4 + float(i % 3) * 0.7)
		var tb: = _aabb(tree)
		tree.position = Vector3(px, - tb.position.y, -22.6)
		tree.rotation.y = float(i) * 1.7
		tree.rotation.z = (float(i % 5) - 2.0) * 0.022
		for mi in tree.find_children("*", "MeshInstance3D", true, false):
			(mi as MeshInstance3D).material_override = palm_mat

		px += 15.0
		i += 1
	print("GEMEX_SEA_OK palms=", i)

func _tint_palm(n: Node) -> void :
	var trunk: = StandardMaterial3D.new()
	trunk.albedo_color = Color(0.34, 0.27, 0.19)
	trunk.roughness = 0.95
	var leaf: = StandardMaterial3D.new()
	leaf.albedo_color = Color(0.13, 0.3, 0.11)
	leaf.roughness = 0.75
	leaf.cull_mode = BaseMaterial3D.CULL_DISABLED
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var nm: = String((mi as MeshInstance3D).name).to_lower()
		var m: = leaf
		if nm.contains("trunk") or nm.contains("stem") or nm.contains("bark"):
			m = trunk
		(mi as MeshInstance3D).material_override = m

const CAR_MODELS: = [
	"res://assets/models/cars/silver-sedan-car.glb", 
	"res://assets/models/cars/teal-sedan-car.glb", 
	"res://assets/models/cars/black-sedan-car.glb", 
	"res://assets/models/cars/white-taxi-sedan.glb", 
	"res://assets/models/cars/four-door-fastback-sedan.glb", 
]
var _car_scenes: Array = []
var _movers: Array = []

var _cmat_cache: Dictionary = {}
func _car_mat_fix(n: Node) -> void :
	for c in n.find_children("*", "MeshInstance3D", true, false):
		var m: = c as MeshInstance3D
		if m.mesh == null: continue
		for si in m.mesh.get_surface_count():
			var src: Material = m.mesh.surface_get_material(si)
			var ck: int = m.mesh.get_instance_id() * 64 + si
			if src is StandardMaterial3D and _cmat_cache.has(ck):
				m.set_surface_override_material(si, _cmat_cache[ck])
				continue
			if src is StandardMaterial3D:
				var d: StandardMaterial3D = (src as StandardMaterial3D).duplicate()
				var a: = d.albedo_color
				d.albedo_color = Color(a.r * 0.78, a.g * 0.78, a.b * 0.78, a.a)
				d.roughness = clampf(d.roughness, 0.34, 0.62)
				d.metallic = minf(d.metallic, 0.1)
				d.metallic_specular = 0.35
				d.normal_enabled = false
				m.set_surface_override_material(si, d)
				_cmat_cache[ck] = d

func _traffic_car(i: int, x: float, z: float, yaw: float) -> Node3D:
	var n: Node3D = _car_scenes[i].instantiate()
	add_child(n)
	n.set_meta("traffic", true)
	_car_mat_fix(n)
	_fit(n, 2, 4.45)
	n.rotation.y = yaw
	var bb: = _aabb(n)
	n.position = Vector3(x, 0.02 - bb.position.y, z)
	return n

func _make_traffic() -> void :
	for p in CAR_MODELS:
		var s = load(p)
		if s != null:
			_car_scenes.append(s)
	if _car_scenes.is_empty():
		return
	var rng: = RandomNumberGenerator.new()
	rng.seed = 90210
	var parked: = 0
	var x: = ROW_FROM + 8.0
	while x < ROW_TO - 8.0:
		if rng.randf() < 0.72:
			_traffic_car(rng.randi() % _car_scenes.size(), x, 6.55 + rng.randf_range(-0.12, 0.12), PI / 2.0 + rng.randf_range(-0.025, 0.025))
			parked += 1
			if parked == 1: print("GEMEX_PARK1 x=%.1f" % x)
		x += rng.randf_range(7.5, 19.0)
	x = ROW_FROM + 16.0
	while x < ROW_TO - 10.0:
		if rng.randf() < 0.6:
			_traffic_car(rng.randi() % _car_scenes.size(), x, -12.45 + rng.randf_range(-0.12, 0.12), - PI / 2.0 + rng.randf_range(-0.025, 0.025))
			parked += 1
		x += rng.randf_range(9.0, 24.0)
	var lanes: = [{"z": 2.3, "v": 11.5}, {"z": -8.3, "v": -10.0}]
	for li in lanes.size():
		var lane: Dictionary = lanes[li]
		for k in 3:
			var px: float = ROW_FROM + (float(k) / 3.0) * (ROW_TO - ROW_FROM) + rng.randf_range(-14.0, 14.0)
			var idx: int = (k + li * 2) % _car_scenes.size()
			var node: = _traffic_car(idx, px, lane.z + rng.randf_range(-0.25, 0.25), PI / 2.0 if lane.v > 0.0 else - PI / 2.0)
			_movers.append({"n": node, "v": float(lane.v) * rng.randf_range(0.85, 1.15)})
	for m in _movers:
		var mn: Node3D = m["n"]
		var fwd: Vector3 = mn.global_transform.basis.z
		print("GEMEX_MOVER x=%.1f z=%.1f v=%.1f fwd=(%.2f,%.2f) dot=%.2f" % [mn.position.x, mn.position.z, float(m["v"]), fwd.x, fwd.z, fwd.x * sign(float(m["v"]))])
	for ch in get_children():
		if ch is Node3D and abs((ch as Node3D).position.x + 99.0) < 9.0 and (ch as Node3D).position.z > 3.0 and (ch as Node3D).position.z < 12.0: print("GEMEX_NEAR_CAM ", ch.name, (ch as Node3D).position)
	print("GEMEX_TRAFFIC parked=", parked, " movers=", _movers.size())

func _make_car() -> void :
	car = CharacterBody3D.new()
	car.name = "Player"
	car.position = Vector3(-72, 0.05, -3.0)
	car.rotation.y = 0.0
	add_child(car)
	var body = load("res://assets/models/cars/ferrari.glb").instantiate()
	car.add_child(body)
	_upright(body)
	for mi in body.find_children("*", "MeshInstance3D", true, false):
		var mm: = mi as MeshInstance3D
		if mm.mesh == null: continue
		for si in mm.mesh.get_surface_count():
			var sm: Material = mm.mesh.surface_get_material(si)
			if sm is StandardMaterial3D and String(sm.resource_name).begins_with("Interior_light"):
				var dm: StandardMaterial3D = (sm as StandardMaterial3D).duplicate()
				dm.albedo_color = Color(0.035, 0.033, 0.035)
				dm.albedo_texture = null
				dm.roughness = 0.55
				mm.set_surface_override_material(si, dm)
	var kc: = _fit(body, 2, 4.55)
	var cb: = _aabb(body)
	body.position.y -= cb.position.y
	print("GEMEX_CAR_FIT k=%.3f len=%.2f h=%.2f w=%.2f" % [kc, cb.size.z, cb.size.y, cb.size.x])
	var col: = CollisionShape3D.new()
	var box: = BoxShape3D.new()
	box.size = Vector3(2.0, 1.3, 4.5)
	col.shape = box
	col.position.y = 0.65
	car.add_child(col)
	var cam: = Camera3D.new()
	cam.name = "Cam"
	cam.position = Vector3(0, 2.55, 7.4)
	cam.rotation_degrees = Vector3(-6, 0, 0)
	car.add_child(cam)
	car.rotation.y = - PI / 2.0
func _add_wheels(parent: Node3D) -> void :
	var tyre: = StandardMaterial3D.new()
	tyre.albedo_color = Color(0.055, 0.055, 0.06)
	tyre.roughness = 0.92
	var rim: = StandardMaterial3D.new()
	rim.albedo_color = Color(0.62, 0.63, 0.66)
	rim.metallic = 0.9
	rim.roughness = 0.25
	for wx in [-0.9, 0.9]:
		for wz in [1.42, -1.45]:
			var w: = MeshInstance3D.new()
			var cyl: = CylinderMesh.new()
			cyl.top_radius = 0.34
			cyl.bottom_radius = 0.34
			cyl.height = 0.24
			cyl.radial_segments = 24
			w.mesh = cyl
			w.material_override = tyre
			w.position = Vector3(wx, 0.34, wz)
			w.rotation_degrees = Vector3(0, 0, 90)
			parent.add_child(w)
			var hub: = MeshInstance3D.new()
			var hc: = CylinderMesh.new()
			hc.top_radius = 0.21
			hc.bottom_radius = 0.21
			hc.height = 0.26
			hc.radial_segments = 16
			hub.mesh = hc
			hub.material_override = rim
			hub.position = Vector3(wx, 0.34, wz)
			hub.rotation_degrees = Vector3(0, 0, 90)
			parent.add_child(hub)
	print("GEMEX_WHEELS_OK 4")


var _pf_n: = 0
func _perf_tick(_d: float) -> void :
	if OS.get_environment("GEMEX_PERF") == "":
		return
	_pf_n += 1
	if _pf_n == 2:
		_perf_inventory()
	if _pf_n < 30:
		return
	if _pf_n % 10 == 0:
		print("GEMEX_PERF f=", _pf_n, 
			" fps=", Engine.get_frames_per_second(), 
			" prim=", int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)), 
			" dc=", int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)), 
			" obj=", int(Performance.get_monitor(Performance.RENDER_TOTAL_OBJECTS_IN_FRAME)), 
			" vram_mb=", snappedf(Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576.0, 0.1))
	var pmax: = 130
	if OS.get_environment("GEMEX_PERF_MAX") != "": pmax = int(OS.get_environment("GEMEX_PERF_MAX"))
	if _pf_n >= pmax:
		get_tree().quit()

func _tris(n: Node) -> int:
	var t: = 0
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var m: Mesh = (mi as MeshInstance3D).mesh
		if m == null: continue
		for si in m.get_surface_count():
			var idx: int = m.surface_get_array_index_len(si)
			if idx > 0: t += int(idx / 3)
			else: t += int(m.surface_get_array_len(si) / 3)
	return t

func _perf_inventory() -> void :
	if OS.get_environment("GEMEX_INTERIOR") == "":
		for mi in car.find_children("*", "MeshInstance3D", true, false):
			if String((mi as MeshInstance3D).name) in ["interior_light", "interior_dark", "leather", "carpet"]:
				(mi as MeshInstance3D).visible = false
	for mi in car.find_children("*", "MeshInstance3D", true, false):
		var mm2: Mesh = (mi as MeshInstance3D).mesh
		if mm2 == null: continue
		var t2: = 0
		for si in mm2.get_surface_count():
			var ix: int = mm2.surface_get_array_index_len(si)
			t2 += int(ix / 3) if ix > 0 else int(mm2.surface_get_array_len(si) / 3)
		print("GEMEX_CARPARTS ", (mi as MeshInstance3D).name, " tris=", t2)
	var tn: = 0
	var ids: = {}
	var mats: = {}
	var tt: = 0
	var bmin: = 99.0; var bmax: = 0.0
	for ch in get_children():
		if ch is Node3D and ch.has_meta("traffic"):
			tn += 1
			var b: AABB = _aabb(ch)
			bmin = min(bmin, min(b.size.x, b.size.z));bmax = max(bmax, max(b.size.x, b.size.z))
			tt += _tris(ch)
			for mi in ch.find_children("*", "MeshInstance3D", true, false):
				var m: Mesh = (mi as MeshInstance3D).mesh
				if m: ids[m.get_instance_id()] = true
				for si in m.get_surface_count():
					var mm: Material = (mi as MeshInstance3D).get_surface_override_material(si)
					if mm: mats[mm.get_instance_id()] = true
	print("GEMEX_INV player_tris=", _tris(car), " traffic_nodes=", tn, " traffic_unique_meshes=", ids.size(), " traffic_unique_mats=", mats.size(), " traffic_tris_total=", tt, " car_len_min=", snappedf(bmin, 0.01), " car_len_max=", snappedf(bmax, 0.01))
var _drive_t0_done: = false
func _physics_process(delta: float) -> void :
	if OS.get_environment("GEMEX_STILL") == "":
		for m in _movers:
			var tn: Node3D = m["n"]
			tn.position.x += float(m["v"]) * delta
			if tn.position.x > 176.0:
				tn.position.x = -236.0
			elif tn.position.x < -236.0:
				tn.position.x = 176.0
	if car == null: return
	if not _drive_t0_done:
		_drive_t0_done = true
		print("GEMEX_DRIVE_T0 x=%.2f z=%.2f yaw=%.3f" % [car.position.x, car.position.z, car.rotation.y])
	var th: = touch_throttle
	var br: = touch_brake
	var st: = touch_steer
	if Input.is_key_pressed(KEY_UP) or Input.is_key_pressed(KEY_W): th = 1.0
	if Input.is_key_pressed(KEY_DOWN) or Input.is_key_pressed(KEY_S): br = 1.0
	if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A): st = 1.0
	if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D): st = -1.0
	var accel: = 14.0 * (th - br)
	speed = clamp(speed + accel * delta, -12.0, 34.0)
	speed *= (1.0 - 0.6 * delta)
	steer = lerp(steer, st, 0.15)
	car.rotation.y -= steer * delta * 1.6 * clamp(abs(speed) / 8.0, 0.0, 1.0)
	car.velocity = - car.global_transform.basis.z * speed
	car.move_and_slide()


func _make_light() -> void :
	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-11, -108, 0)
	sun.light_energy = 1.9
	sun.light_color = Color(1.0, 0.87, 0.7)
	if OS.get_environment("GEMEX_NOSHADOW") != "":
		sun.shadow_enabled = false
	sun.shadow_enabled = true if OS.get_environment("GEMEX_NOSHADOW") == "" else false
	if OS.get_environment("GEMEX_SHADOWV7") != "":
		sun.directional_shadow_max_distance = 140.0
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
		sun.shadow_blur = 1.0
		sun.shadow_bias = 0.12
		sun.shadow_normal_bias = 2.5
	else:
		sun.directional_shadow_max_distance = 40.0
		sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
		sun.directional_shadow_split_1 = 0.5
		sun.directional_shadow_blend_splits = true
		sun.shadow_blur = 7.0
		if OS.get_environment("GEMEX_BLUR") != "": sun.shadow_blur = float(OS.get_environment("GEMEX_BLUR"))
		sun.shadow_bias = 0.05
		sun.shadow_normal_bias = 1.1
	sun.shadow_bias = 0.12
	sun.shadow_normal_bias = 2.5
	add_child(sun)
	var env: = WorldEnvironment.new()
	var e: = Environment.new()
	e.background_mode = Environment.BG_SKY
	var sky: = Sky.new()
	_sky_mat = ShaderMaterial.new()
	_sky_mat.shader = load("res://sky.gdshader")
	_sky_mat.set_shader_parameter("zenith", ZENITH)
	_sky_mat.set_shader_parameter("horizon", HORIZON)
	_sky_mat.set_shader_parameter("sun_color", Color(1.0, 0.93, 0.8))
	if sun:
		_sky_mat.set_shader_parameter("sun_dir", sun.global_transform.basis.z.normalized())
	sky.sky_material = _sky_mat
	e.sky = sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	e.ambient_light_energy = 0.42
	e.ambient_light_color = Color(0.74, 0.78, 0.88)
	e.fog_enabled = true
	e.fog_light_color = HORIZON
	e.fog_density = 0.00055
	e.fog_sky_affect = 0.0
	e.fog_aerial_perspective = 0.35
	e.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	e.tonemap_white = 6.0
	e.glow_enabled = true
	e.glow_intensity = 0.35
	e.glow_bloom = 0.05
	env.environment = e
	add_child(env)

var _hud_layer: CanvasLayer
var _hud_boxes: = {}
var _hud_rects: = {}
var _hud_size: = Vector2.ZERO
var _hud_speedo: Panel
var _speedo: Label
var _speedo_unit: Label
var _touches: = {}
var _touch_mode: = false

const ACCENT: = Color(1.0, 0.66, 0.18, 1.0)
const GLASS: = Color(0.055, 0.065, 0.085, 0.46)
const EDGE: = Color(1.0, 1.0, 1.0, 0.24)

func _make_ui() -> void :
	_hud_layer = CanvasLayer.new()
	_hud_layer.name = "UI"
	_hud_layer.layer = 5
	add_child(_hud_layer)
	var f = load("res://assets/fonts/cairo_ar.woff2")
	var fv: = FontVariation.new()
	if f:
		fv.base_font = f
		fv.variation_opentype = {"wght": 700}
	var names: = {"left": "شمال", "right": "يمين", "gas": "بنزين", "brake": "فرامل"}
	for id in ["left", "right", "gas", "brake"]:
		var p: = Panel.new()
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var sb: = StyleBoxFlat.new()
		sb.bg_color = GLASS
		sb.set_border_width_all(2)
		sb.border_color = EDGE
		sb.anti_aliasing = true
		p.add_theme_stylebox_override("panel", sb)
		var ic: = Control.new()
		ic.set_script(load("res://hud_icon.gd"))
		ic.set("kind", id)
		ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		p.add_child(ic)
		var lb: = Label.new()
		lb.text = names[id]
		lb.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lb.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		lb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if f:
			lb.add_theme_font_override("font", fv)
		lb.add_theme_color_override("font_color", Color(0.95, 0.96, 0.98, 0.92))
		p.add_child(lb)
		_hud_layer.add_child(p)
		_hud_boxes[id] = [p, lb, ic, sb]
	_hud_speedo = Panel.new()
	_hud_speedo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb2: = StyleBoxFlat.new()
	sb2.bg_color = GLASS
	sb2.set_border_width_all(2)
	sb2.border_color = EDGE
	sb2.anti_aliasing = true
	_hud_speedo.add_theme_stylebox_override("panel", sb2)
	_speedo = Label.new()
	_speedo.text = "0"
	_speedo.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_speedo.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_speedo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if f:
		_speedo.add_theme_font_override("font", fv)
	_speedo.add_theme_color_override("font_color", ACCENT)
	_hud_speedo.add_child(_speedo)
	_speedo_unit = Label.new()
	_speedo_unit.text = "كم/س"
	_speedo_unit.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_speedo_unit.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_speedo_unit.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if f:
		_speedo_unit.add_theme_font_override("font", fv)
	_speedo_unit.add_theme_color_override("font_color", Color(0.9, 0.92, 0.95, 0.62))
	_hud_speedo.add_child(_speedo_unit)
	_hud_layer.add_child(_hud_speedo)
	_layout_hud()
	print("GEMEX_HUD_OK boxes=", _hud_boxes.size(), " size=", _hud_size)

func _layout_hud() -> void :
	var vs: = get_viewport().get_visible_rect().size
	if vs.x < 64.0 or vs.y < 64.0:
		return
	_hud_size = vs
	var h: = vs.y
	var m: = h * 0.035
	var bw: = h * 0.235
	var bh: = h * 0.145
	var gap: = m * 0.55
	_hud_rects = {
		"left": Rect2(m, vs.y - bh - m, bw, bh), 
		"right": Rect2(m + bw + gap, vs.y - bh - m, bw, bh), 
		"gas": Rect2(vs.x - bw - m, vs.y - bh * 2.0 - gap - m, bw, bh), 
		"brake": Rect2(vs.x - bw - m, vs.y - bh - m, bw, bh), 
	}
	for id in _hud_boxes:
		var p: Panel = _hud_boxes[id][0]
		var lb: Label = _hud_boxes[id][1]
		var ic: Control = _hud_boxes[id][2]
		var sb: StyleBoxFlat = _hud_boxes[id][3]
		var r: Rect2 = _hud_rects[id]
		p.position = r.position
		p.size = r.size
		var rad: = int(r.size.y * 0.28)
		sb.set_corner_radius_all(rad)
		ic.position = Vector2(0, r.size.y * 0.05)
		ic.size = Vector2(r.size.x, r.size.y * 0.58)
		lb.position = Vector2(0, r.size.y * 0.62)
		lb.size = Vector2(r.size.x, r.size.y * 0.31)
		lb.add_theme_font_size_override("font_size", maxi(9, int(r.size.y * 0.23)))
		ic.queue_redraw()
	var sw: = h * 0.185
	var sh: = h * 0.15
	_hud_speedo.position = Vector2(vs.x * 0.5 - sw * 0.5, vs.y - sh - m * 0.55)
	_hud_speedo.size = Vector2(sw, sh)
	var sb2: StyleBoxFlat = _hud_speedo.get_theme_stylebox("panel")
	sb2.set_corner_radius_all(int(sh * 0.34))
	_speedo.position = Vector2(0, sh * 0.06)
	_speedo.size = Vector2(sw, sh * 0.58)
	_speedo.add_theme_font_size_override("font_size", maxi(11, int(sh * 0.52)))
	_speedo_unit.position = Vector2(0, sh * 0.56)
	_speedo_unit.size = Vector2(sw, sh * 0.3)
	_speedo_unit.add_theme_font_size_override("font_size", maxi(8, int(sh * 0.22)))

func _hud_set_on(id: String, on: bool) -> void :
	if not _hud_boxes.has(id):
		return
	var sb: StyleBoxFlat = _hud_boxes[id][3]
	var lb: Label = _hud_boxes[id][1]
	var ic: Control = _hud_boxes[id][2]
	sb.bg_color = Color(ACCENT.r, ACCENT.g, ACCENT.b, 0.4) if on else GLASS
	sb.border_color = ACCENT if on else EDGE
	sb.set_border_width_all(3 if on else 2)
	lb.add_theme_color_override("font_color", Color(1, 1, 1, 1) if on else Color(0.95, 0.96, 0.98, 0.92))
	ic.set("tint", Color(1, 1, 1, 1) if on else Color(0.92, 0.94, 0.97, 0.95))
	ic.queue_redraw()

func _press_at(pos: Vector2, index: int) -> void :
	var hit: = ""
	for id in _hud_rects:
		if _hud_rects[id].grow(_hud_rects[id].size.y * 0.15).has_point(pos):
			hit = id
			break
	if hit == "" and _hud_size.x > 64.0 and pos.y > _hud_size.y * 0.5:
		hit = "gas" if pos.x > _hud_size.x * 0.5 else "left"
	_touches[index] = hit
	_apply_touches()

func _release_at(index: int) -> void :
	_touches.erase(index)
	_apply_touches()

func _apply_touches() -> void :
	var th: = 0.0
	var br: = 0.0
	var st: = 0.0
	for index in _touches:
		match _touches[index]:
			"gas": th = 1.0
			"brake": br = 1.0
			"left": st = 1.0
			"right": st = -1.0
	touch_throttle = th
	touch_brake = br
	touch_steer = st
	for id in _hud_boxes:
		var on: = false
		for index in _touches:
			if _touches[index] == id:
				on = true
		_hud_set_on(id, on)
	for id in _hud_boxes:
		var on: = false
		for index in _touches:
			if _touches[index] == id:
				on = true
		var bg: ColorRect = _hud_boxes[id][0]
		bg.color = Color(0.95, 0.55, 0.1, 0.8) if on else Color(0.05, 0.05, 0.06, 0.55)

func _input(event: InputEvent) -> void :
	if event is InputEventScreenTouch:
		_touch_mode = true
		var t: = event as InputEventScreenTouch
		if t.pressed:
			_press_at(t.position, t.index)
		else:
			_release_at(t.index)
	elif event is InputEventScreenDrag:
		var d: = event as InputEventScreenDrag
		if _touches.has(d.index):
			_press_at(d.position, d.index)
	elif not _touch_mode and event is InputEventMouseButton:
		var mb: = event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT:
			if mb.pressed:
				_press_at(mb.position, 0)
			else:
				_release_at(0)

var _shot_frames: = 0
var _tap_done: = false
func _process(_dt: float) -> void :
	_perf_tick(_dt)
	if _speedo != null:
		_speedo.text = str(int(round(absf(speed) * 3.6)))
	var vs: = get_viewport().get_visible_rect().size
	if vs != _hud_size and vs.x >= 64.0 and vs.y >= 64.0:
		_layout_hud()
	if not _tap_done:
		_tap_done = true
		var tap: = OS.get_environment("GEMEX_TAP")
		if tap != "":
			var i: = 0
			for id in tap.split(","):
				if _hud_rects.has(id):
					_press_at(_hud_rects[id].get_center(), i)
					i += 1
			print("GEMEX_TAP_APPLIED ", tap, " throttle=", touch_throttle, " steer=", touch_steer)
		var inj: = OS.get_environment("GEMEX_INJECT")
		if inj != "" and _hud_rects.has(inj):
			var ev: = InputEventScreenTouch.new()
			ev.index = 0
			ev.pressed = true
			ev.position = _hud_rects[inj].get_center()
			Input.parse_input_event(ev)
			print("GEMEX_INJECT_SENT ", inj, " at ", ev.position)
	var shot: = OS.get_environment("GEMEX_SHOT")
	if shot == "":
		return
	_shot_frames += 1
	var want: = 12
	var wf: = OS.get_environment("GEMEX_SHOT_FRAMES")
	if wf != "":
		want = int(wf)
	if _shot_frames == want:
		var img: = get_viewport().get_texture().get_image()
		img.save_png(shot)
		print("GEMEX_SHOT_SAVED ", img.get_width(), "x", img.get_height(), " speed=", snappedf(speed, 0.01), " carx=", snappedf(car.position.x, 0.01), " carz=", snappedf(car.position.z, 0.01), " yaw=", snappedf(car.rotation.y, 0.001))
		get_tree().quit()

func _find_mi(n: Node, nm: String) -> MeshInstance3D:
	if n is MeshInstance3D and n.name == nm:
		return n
	for c in n.get_children():
		var r: = _find_mi(c, nm)
		if r != null:
			return r
	return null

var _kit_cache: = {}

func _kit_pieces() -> Dictionary:
	if not _kit_cache.is_empty():
		return _kit_cache
	var ps = load("res://assets/models/ph/facade/facade_kit.gltf")
	if ps == null:
		print("GEMEX_KIT_MISSING")
		return {}
	var inst = ps.instantiate()
	var names: = ["base_standard_01", "crown_standard_standard_01", "cornice_standard_standard_01", 
		"wall_window_centered_large_01", "wall_window_centered_small_01", 
		"wall_window_centered_double_01", "wall_window_offset_small_01", 
		"wall_window_offset_small_03", "wall_standard_standard_01", 
		"wall_window_centered_large_02", "wall_door_window_small_01", 
		"window_centered_large_01", "window_centered_small_01", "window_centered_double_01", 
		"window_offset_small_01", "window_offset_small_03", "window_centered_large_02"]
	for nm in names:
		var mi: = _find_mi(inst, nm)
		if mi != null:
			_kit_cache[nm] = mi
	inst.queue_free()
	print("GEMEX_KIT_PIECES ", _kit_cache.size())
	return _kit_cache

func _kit_plaster() -> StandardMaterial3D:
	var m: = StandardMaterial3D.new()
	var tex = load("res://assets/models/ph/facade/textures/modular_urban_apartments_facade_plaster_diff_1k.jpg")
	if tex != null:
		m.albedo_texture = tex
		m.uv1_triplanar = true
		m.uv1_scale = Vector3(0.14, 0.14, 0.14)
	else:
		m.albedo_color = Color(0.74, 0.63, 0.53)
	m.roughness = 0.92
	return m

func _kit_facade(cx: float, base_y: float, front_z: float, cols: int, rows: int, rng: RandomNumberGenerator) -> void :

	var cache: = _kit_pieces()
	if cache.is_empty():
		return
	var walls: = ["wall_window_centered_large_01", "wall_window_centered_small_01", 
		"wall_window_centered_double_01", "wall_window_offset_small_01", 
		"wall_window_offset_small_03", "wall_standard_standard_01", 
		"wall_window_centered_large_02"]
	var w: = 3.0 * float(cols)
	var h: = 3.0 * float(rows)
	var x0: = cx + w * 0.5

	var mass: = MeshInstance3D.new()
	var bm: = BoxMesh.new()
	bm.size = Vector3(w, h, 7.0)
	mass.mesh = bm
	mass.material_override = _kit_plaster()
	mass.position = Vector3(cx, base_y + h * 0.5, front_z + 3.75)
	add_child(mass)
	var n: = 0
	var x_left: = cx - w * 0.5
	for c in cols:
		for r in rows:
			var nm: String = walls[rng.randi_range(0, walls.size() - 1)]
			var src: MeshInstance3D = cache.get(nm)
			if src == null:
				continue
			var cell: = Vector3(x_left + 3.0 * float(c) + 3.0, base_y + 3.0 * float(r), front_z)
			var dup: MeshInstance3D = src.duplicate()
			dup.position = cell
			add_child(dup)

			var ins: MeshInstance3D = cache.get("window_" + nm.substr(12))
			if ins != null:
				var di: MeshInstance3D = ins.duplicate()
				di.position = cell
				add_child(di)
			n += 1

	var corn: MeshInstance3D = cache.get("cornice_standard_standard_01")
	if corn != null:
		for c2 in cols:
			var d2: MeshInstance3D = corn.duplicate()
			d2.position = Vector3(x_left + 3.0 * float(c2) + 3.0, base_y, front_z - 0.06)
			add_child(d2)

	var crown: MeshInstance3D = cache.get("crown_standard_standard_01")
	if crown != null:
		for c3 in cols:
			var d3: MeshInstance3D = crown.duplicate()
			d3.position = Vector3(x_left + 3.0 * float(c3) + 3.0, base_y + h, front_z)
			add_child(d3)
	print("GEMEX_KIT_FACADE cols=", cols, " rows=", rows, " panels=", n, " massfront=", mass.position.z - 3.5, " panelz=", front_z)
