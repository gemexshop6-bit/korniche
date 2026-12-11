extends Node3D



const NAMES:= ["مطعم الأسماك", "كافيه الكورنيش", "صيدلية النور", "سوبر ماركت", "عصير فريش", "ورشة نجارة", "فرن الحتة", "كشري التحرير", 
	"حلواني الشرق", "مكتبة الأمل", "جزارة الأمانة", "فول وطعمية", "مخبز الفجر", "بقالة الحرية", "مشويات البرنس", "كوافير النيل", 
	"محل موبايلات", "أدوات منزلية"]
const AWNING:= [Color(0.71, 0.27, 0.23), Color(0.18, 0.44, 0.42), Color(0.61, 0.48, 0.23), Color(0.23, 0.29, 0.42), 
	Color(0.36, 0.42, 0.24), Color(0.55, 0.34, 0.52), Color(0.3, 0.36, 0.38), Color(0.66, 0.52, 0.3)]

var font: FontFile

func _ready() -> void :
	font = load("res://assets/fonts/cairo_ar.woff2")
	print("GEMEX_SHOPS_READY")

func build(row_x: Array, row_z: float, front_dz: float) -> int:
	var rng:= RandomNumberGenerator.new()
	rng.seed = 77112
	var made:= 0
	var pool:= NAMES.duplicate()
	for k in range(pool.size() - 1, 0, -1):
		var j:= rng.randi_range(0, k)
		var tmp = pool[k]
		pool[k] = pool[j]
		pool[j] = tmp
	var bays_root:= Node3D.new()
	bays_root.name = "Shops"
	add_child(bays_root)
	for bi in row_x.size():
		var cx: float = row_x[bi]
		var bays:= 3
		var bw:= 13.2 / bays
		for s in bays:
			var bx: float = cx - 6.6 + bw * (s + 0.5)
			var v:= {
				"rec": rng.randf_range(1.55, 2.3), 
				"can": rng.randf_range(1.05, 1.7), 
				"col": AWNING[rng.randi() % AWNING.size()], 
				"nm": pool[(bi * bays + s) % pool.size()], 
				"bright": rng.randf_range(0.7, 1.55), 
				"h": rng.randf_range(2.8, 3.45), 
				"kind": rng.randi() % 4, 
			}
			_bay(bays_root, bx, row_z - front_dz, bw - 0.9, bi * bays + s, v)
			made += 1
	print("GEMEX_SHOPS_BUILT ", made)
	return made

func _mat(color: Color, emissive:= false, energy:= 2.2) -> StandardMaterial3D:
	var m:= StandardMaterial3D.new()
	m.albedo_color = color
	if emissive:
		m.emission_enabled = true
		m.emission = color
		m.emission_energy_multiplier = energy
	return m

func _box(parent: Node3D, size: Vector3, pos: Vector3, mat: StandardMaterial3D) -> MeshInstance3D:
	var mi:= MeshInstance3D.new()
	var bm:= BoxMesh.new()
	bm.size = size
	mi.mesh = bm
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	return mi

const GOODS:= [Color(0.76, 0.19, 0.15), Color(0.84, 0.66, 0.2), Color(0.2, 0.4, 0.28), 
	Color(0.27, 0.33, 0.52), Color(0.86, 0.82, 0.71), Color(0.53, 0.26, 0.33), 
	Color(0.18, 0.48, 0.53), Color(0.64, 0.47, 0.28), Color(0.35, 0.22, 0.16)]

func _cyl(parent: Node3D, r: float, h: float, pos: Vector3, mat: StandardMaterial3D) -> MeshInstance3D:
	var mi:= MeshInstance3D.new()
	var cm:= CylinderMesh.new()
	cm.top_radius = r
	cm.bottom_radius = r
	cm.height = h
	cm.radial_segments = 8
	mi.mesh = cm
	mi.material_override = mat
	mi.position = pos
	parent.add_child(mi)
	return mi

func _stock(parent: Node3D, w: float, y: float, z: float, rng: RandomNumberGenerator, n: int) -> int:
	var span: float = max(w - 0.7, 0.4)
	var step:= span / float(n)
	var made:= 0
	for k in n:
		if rng.randf() < 0.14:
			continue
		var gx:= - span / 2.0 + step * (float(k) + 0.5) + rng.randf_range(-0.035, 0.035)
		var c: Color = GOODS[rng.randi() % GOODS.size()]
		var m:= _mat(c)
		m.roughness = 0.62
		var kind:= rng.randi() % 4
		if kind == 0:
			_cyl(parent, 0.045, 0.23, Vector3(gx, y + 0.115, z), m)
		elif kind == 1:
			_box(parent, Vector3(0.13, 0.17, 0.12), Vector3(gx, y + 0.085, z), m)
		elif kind == 2:
			_box(parent, Vector3(0.12, 0.11, 0.12), Vector3(gx, y + 0.055, z), m)
			var m2:= _mat(GOODS[rng.randi() % GOODS.size()])
			m2.roughness = 0.62
			_box(parent, Vector3(0.11, 0.1, 0.11), Vector3(gx + rng.randf_range(-0.01, 0.01), y + 0.16, z), m2)
		else:
			_cyl(parent, 0.055, 0.16, Vector3(gx, y + 0.08, z), m)
		made += 1
	return made


var _canopy_mats:= {}

func _canopy_mat(col: Color) -> StandardMaterial3D:
	var k:= col.to_html(false)
	if _canopy_mats.has(k):
		return _canopy_mats[k]
	var m:= StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = 0.94
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	_canopy_mats[k] = m
	return m

func _canopy_mesh(w: float, depth: float, sag: float, drop: float, val: float) -> ArrayMesh:
	var nx:= 10
	var nz:= 4
	var pts: Array[Vector3] = []
	for iz in nz + 1:
		var tz:= float(iz) / float(nz)
		for ix in nx + 1:
			var tx:= float(ix) / float(nx)
			pts.append(Vector3( - w * 0.5 + w * tx, - drop * tz - sag * sin(PI * tx) * (1.0 - 0.35 * tz), - depth * tz))
	var idx: Array[int] = []
	for iz in nz:
		for ix in nx:
			var a:= iz * (nx + 1) + ix
			var b:= a + 1
			var c:= a + (nx + 1)
			var d:= c + 1
			idx.append(a);idx.append(c);idx.append(b)
			idx.append(b);idx.append(c);idx.append(d)
	var base:= pts.size()
	for ix in nx + 1:
		var tx:= float(ix) / float(nx)
		var px:= - w * 0.5 + w * tx
		var py:= - drop - sag * sin(PI * tx) * 0.65
		var hem:= val * (0.7 + 0.3 * cos(PI * tx * 3.0))
		pts.append(Vector3(px, py, - depth))
		pts.append(Vector3(px, py - hem, - depth))
	for ix in nx:
		var a2:= base + ix * 2
		var b2:= a2 + 1
		var c2:= a2 + 2
		var d2:= a2 + 3
		idx.append(a2);idx.append(c2);idx.append(b2)
		idx.append(b2);idx.append(c2);idx.append(d2)
	var st:= SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for p2 in pts:
		st.set_normal(Vector3(0, 1, 0))
		st.add_vertex(p2)
	for i in idx:
		st.add_index(i)
	return st.commit()

func _bay(parent: Node3D, x: float, z: float, w: float, idx: int, v: Dictionary) -> void :
	var H: float = v["h"]
	var REC: float = v["rec"]
	var CAN: float = v["can"]
	var bright: float = v["bright"]
	var rng:= RandomNumberGenerator.new()
	rng.seed = 4801 + idx * 977
	var g:= Node3D.new()
	g.name = "bay_%03d" % idx
	g.position = Vector3(x, 0.42, z)
	parent.add_child(g)

	_box(g, Vector3(w, H, 0.12), Vector3(0, H / 2, REC), _mat(Color(0.46, 0.4, 0.33)))
	_box(g, Vector3(w, 0.1, REC), Vector3(0, H - 0.07, REC / 2), _mat(Color(0.66, 0.62, 0.55)))
	_box(g, Vector3(w * 0.5, 0.05, 0.3), Vector3(0, H - 0.14, REC * 0.55), _mat(Color(1.0, 0.95, 0.84), true, 1.3 + bright))
	var fl:= _mat(Color(0.55, 0.52, 0.47))
	fl.roughness = 0.55
	_box(g, Vector3(w, 0.05, REC), Vector3(0, 0.05, REC / 2), fl)
	var kind: int = v["kind"]
	if kind == 0:
		for k in 3:
			_box(g, Vector3(w - 0.3, 0.07, 0.5), Vector3(0, 0.75 + k * 0.72, REC - 0.45), _mat(Color(0.52, 0.36, 0.2)))
		for k in 3:
			_stock(g, w, 0.79 + k * 0.72, REC - 0.46, rng, 7)
	elif kind == 1:

		_box(g, Vector3(w - 0.3, 0.08, 0.55), Vector3(0, 1.15, REC - 0.45), _mat(Color(0.46, 0.32, 0.18)))
		_box(g, Vector3(w - 0.3, 0.08, 0.55), Vector3(0, 1.85, REC - 0.45), _mat(Color(0.46, 0.32, 0.18)))
		_stock(g, w, 1.19, REC - 0.46, rng, 7)
		_stock(g, w, 1.89, REC - 0.46, rng, 7)
		_stock(g, w * 0.58, 0.97, REC - 0.95, rng, 4)
		_box(g, Vector3(w * 0.62, 0.95, 0.55), Vector3( - w * 0.12, 0.48, REC - 0.95), _mat(Color(0.34, 0.26, 0.2)))
	elif kind == 2:


		_box(g, Vector3(w * 0.44, 2.0, 0.06), Vector3(w * 0.22, 1.1, REC - 0.2), _mat(Color(0.74, 0.73, 0.69)))
		var fg:= _mat(Color(0.62, 0.72, 0.78, 0.14))
		fg.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		fg.albedo_color.a = 0.14
		fg.metallic = 0.3
		fg.roughness = 0.08
		var fr:= _box(g, Vector3(w * 0.44, 2.0, 0.03), Vector3(w * 0.22, 1.1, REC - 0.58), fg)
		fr.name = "fridge"
		_box(g, Vector3(w * 0.46, 0.09, 0.62), Vector3(w * 0.22, 2.1, REC - 0.39), _mat(Color(0.22, 0.24, 0.25)))
		_box(g, Vector3(w * 0.46, 0.09, 0.62), Vector3(w * 0.22, 0.12, REC - 0.39), _mat(Color(0.22, 0.24, 0.25)))
		for sk in 3:
			_box(g, Vector3(w * 0.44, 0.03, 0.36), Vector3(w * 0.22, 0.62 + float(sk) * 0.5, REC - 0.39), _mat(Color(0.3, 0.32, 0.33)))
		_box(g, Vector3(w * 0.4, 0.9, 0.5), Vector3( - w * 0.22, 0.45, REC - 0.9), _mat(Color(0.42, 0.3, 0.2)))
		for fk in 3:
			var fy:= 0.63 + float(fk) * 0.5
			for bk in 5:
				var bx2:= w * 0.22 - w * 0.17 + float(bk) * (w * 0.34 / 4.0)
				_cyl(g, 0.045, 0.24, Vector3(bx2, fy + 0.12, REC - 0.4), _mat(GOODS[(fk * 3 + bk) % GOODS.size()]))
		_stock(g, w * 0.36, 0.91, REC - 0.92, rng, 3)
	else:

		var dark:= _mat(Color(0.1, 0.09, 0.085))
		var per:= Node3D.new()
		per.position = Vector3(w * 0.1, 0, REC - 0.75)
		g.add_child(per)
		_box(per, Vector3(0.46, 1.1, 0.26), Vector3(0, 0.55, 0), dark)
		_box(per, Vector3(0.3, 0.26, 0.24), Vector3(0, 1.24, 0), dark)
		var hd:= MeshInstance3D.new()
		var sm:= SphereMesh.new()
		sm.radius = 0.13
		sm.height = 0.26
		hd.mesh = sm
		hd.material_override = dark
		hd.position = Vector3(0, 1.5, 0)
		per.add_child(hd)
		_box(g, Vector3(w * 0.5, 0.9, 0.5), Vector3( - w * 0.24, 0.45, REC - 0.9), _mat(Color(0.36, 0.27, 0.19)))
		_box(g, Vector3(w - 0.4, 0.07, 0.5), Vector3(0, 1.5, REC - 0.45), _mat(Color(0.52, 0.36, 0.2)))
		_box(g, Vector3(w - 0.4, 0.07, 0.5), Vector3(0, 2.1, REC - 0.45), _mat(Color(0.52, 0.36, 0.2)))
		_stock(g, w, 1.54, REC - 0.44, rng, 7)
		_stock(g, w, 2.14, REC - 0.44, rng, 7)
		_stock(g, w * 0.44, 0.91, REC - 0.92, rng, 3)

	var gm:= _mat(Color(0.62, 0.72, 0.78, 0.16))
	gm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	gm.albedo_color.a = 0.16
	gm.metallic = 0.35
	gm.roughness = 0.06
	_box(g, Vector3(w - 0.08, H - 0.5, 0.03), Vector3(0, (H - 0.5) / 2 + 0.2, 0.02), gm)
	_box(g, Vector3(w, 0.1, 0.16), Vector3(0, H - 0.28, -0.02), _mat(Color(0.12, 0.12, 0.13)))

	var col: Color = v["col"]
	var cm:= MeshInstance3D.new()
	cm.mesh = _canopy_mesh(w + 0.24, CAN, 0.11, 0.34, 0.24)
	cm.material_override = _canopy_mat(col)
	cm.position = Vector3(0, H - 0.12, 0.06)
	g.add_child(cm)
	_box(g, Vector3(w + 0.24, 0.05, 0.05), Vector3(0, H - 0.05, 0.03), _mat(col.darkened(0.25)))
	for sx in [-1.0, 1.0]:
		var strut:= _box(g, Vector3(0.06, 0.06, CAN * 0.85), Vector3(sx * (w / 2 - 0.18), H - 0.34, - CAN * 0.42), _mat(Color(0.18, 0.18, 0.19)))
		strut.rotation.x = 0.2

	_box(g, Vector3(w + 0.24, 0.6, 0.34), Vector3(0, H + 0.28, -0.02), _mat(Color(0.6, 0.56, 0.5)))
	var plate:= _box(g, Vector3(min(w, 4.2), 0.52, 0.1), Vector3(0, H + 0.28, -0.21), _mat(Color(0.08, 0.09, 0.1)))
	plate.name = "sign_plate"
	var lb:= Label3D.new()
	lb.text = v["nm"]
	lb.font = font
	lb.font_size = 96
	lb.pixel_size = 0.0045
	lb.modulate = Color(1.0, 0.95, 0.85)
	lb.position = Vector3(0, H + 0.28, -0.27)
	lb.rotation.y = PI
	g.add_child(lb)
