extends Control

var kind:= "left"
var knob:= Vector2.ZERO
var tint:= Color(0.92, 0.94, 0.97, 0.95)

func _draw() -> void :
	var s:= size
	if s.x < 4.0 or s.y < 4.0:
		return
	var cx:= s.x * 0.5
	var cy:= s.y * 0.5
	var lw:= maxf(2.0, s.y * 0.085)
	if kind == "joy":
		var r:= minf(s.x, s.y) * 0.5
		draw_arc(Vector2(r, r), r * 0.86, 0.0, TAU, 48, Color(1, 1, 1, 0.3), maxf(2.0, r * 0.05), true)
		draw_circle(Vector2(r, r), r * 0.8, Color(0.06, 0.07, 0.09, 0.3))
		var kp:= Vector2(r, r) + knob * r * 0.55
		draw_circle(kp, r * 0.3, Color(1, 1, 1, 0.55))
		return
	match kind:
		"left", "right":
			var dir:= -1.0 if kind == "left" else 1.0
			for k in 2:
				var ox:= cx + dir * s.x * 0.11 - dir * float(k) * s.x * 0.22
				var pts:= PackedVector2Array([
					Vector2(ox - dir * s.x * 0.09, cy - s.y * 0.26), 
					Vector2(ox + dir * s.x * 0.09, cy), 
					Vector2(ox - dir * s.x * 0.09, cy + s.y * 0.26)])
				draw_polyline(pts, tint, lw, true)
		"gas":
			var gy:= cy + s.y * 0.02
			var pts2:= PackedVector2Array([
				Vector2(cx - s.x * 0.1, gy - s.y * 0.3), Vector2(cx + s.x * 0.13, gy - s.y * 0.34), 
				Vector2(cx + s.x * 0.19, gy + s.y * 0.3), Vector2(cx - s.x * 0.16, gy + s.y * 0.26)])
			draw_colored_polygon(pts2, Color(tint.r, tint.g, tint.b, tint.a * 0.42))
			var loop:= PackedVector2Array([pts2[0], pts2[1], pts2[2], pts2[3], pts2[0]])
			draw_polyline(loop, tint, lw * 0.7, true)
			for k in 2:
				var ry:= gy - s.y * 0.13 + float(k) * s.y * 0.19
				var t0:= (ry - (gy - s.y * 0.32)) / (s.y * 0.64)
				var t1:= (ry - (gy - s.y * 0.32)) / (s.y * 0.64)
				var lx:= lerpf(s.x * 0.11, s.x * 0.165, t0)
				var rx:= lerpf(s.x * 0.125, s.x * 0.2, t1)
				draw_line(Vector2(cx - lx, ry), Vector2(cx + rx, ry), tint, lw * 0.55, true)
		"brake":
			var by:= cy + s.y * 0.16
			var bp:= PackedVector2Array([
				Vector2(cx - s.x * 0.24, by - s.y * 0.14), Vector2(cx + s.x * 0.2, by - s.y * 0.19), 
				Vector2(cx + s.x * 0.24, by + s.y * 0.14), Vector2(cx - s.x * 0.2, by + s.y * 0.19)])
			draw_colored_polygon(bp, Color(tint.r, tint.g, tint.b, tint.a * 0.42))
			var bl:= PackedVector2Array([bp[0], bp[1], bp[2], bp[3], bp[0]])
			draw_polyline(bl, tint, lw * 0.7, true)
			draw_line(Vector2(cx - s.x * 0.02, by - s.y * 0.16), Vector2(cx - s.x * 0.02, cy - s.y * 0.34), tint, lw * 0.6, true)
