shader_type spatial;
render_mode specular_schlick_ggx, diffuse_burley, cull_disabled;

uniform vec3 deep_color : source_color = vec3(0.007, 0.045, 0.085);
uniform vec3 mid_color : source_color = vec3(0.028, 0.150, 0.215);
uniform vec3 sky_horizon : source_color = vec3(0.94, 0.81, 0.67);
uniform vec3 sky_zenith : source_color = vec3(0.16, 0.34, 0.62);
uniform vec3 sun_dir = vec3(0.31, 0.19, 0.93);
uniform vec3 sun_color : source_color = vec3(1.0, 0.90, 0.74);
uniform vec3 haze_color : source_color = vec3(0.94, 0.81, 0.67);
uniform float wave_speed = 1.0;
uniform float detail = 1.0;
uniform float haze_falloff = 0.0026;

vec2 wave_grad(vec2 p, float t, float fade) {
	vec2 g = vec2(0.0);
	vec2 d1 = normalize(vec2(1.0, 0.28));
	vec2 d2 = normalize(vec2(-0.55, 1.0));
	vec2 d3 = normalize(vec2(0.31, -1.0));
	vec2 d4 = normalize(vec2(-1.0, -0.4));
	g += d1 * cos(dot(p, d1) * 0.62 + t * 1.1) * 0.062;
	g += d2 * cos(dot(p, d2) * 1.35 + t * 1.9) * 0.040 * fade;
	g += d3 * cos(dot(p, d3) * 2.90 + t * 2.7) * 0.017 * fade;
	g += d4 * cos(dot(p, d4) * 5.70 + t * 3.6) * 0.007 * fade;
	return g;
}

void fragment() {
	vec3 wp = (INV_VIEW_MATRIX * vec4(VERTEX, 1.0)).xyz;
	vec3 eye = (INV_VIEW_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	float dist = length(wp - eye);
	float fade = exp(-dist * 0.0075);
	float t = TIME * wave_speed;
	vec2 g = wave_grad(wp.xz * detail, t, fade);
	vec3 wn = normalize(vec3(-g.x, 1.0, -g.y));
	NORMAL = normalize((VIEW_MATRIX * vec4(wn, 0.0)).xyz);

	float slope = clamp(length(g) * 7.0, 0.0, 1.0);
	vec3 body = mix(deep_color, mid_color, slope);
	body = mix(body, vec3(0.10, 0.26, 0.28), smoothstep(0.45, 1.0, slope) * 0.45);

	vec3 Vw = normalize(eye - wp);
	vec3 R = reflect(-Vw, wn);
	vec3 refl = mix(sky_horizon, sky_zenith, pow(clamp(R.y, 0.0, 1.0), 0.42));

	float fres = pow(1.0 - clamp(dot(wn, Vw), 0.0, 1.0), 4.5);
	float mirror = clamp(0.05 + fres * 0.80, 0.0, 0.86);
	refl *= 0.84 + 0.42 * slope;
	vec3 col = mix(body, refl, mirror);

	vec3 H = normalize(normalize(sun_dir) + Vw);
	float glint = pow(max(dot(wn, H), 0.0), 300.0);
	float sparkle = pow(max(dot(wn, H), 0.0), 1500.0);

	float hz = min(1.0 - exp(-dist * haze_falloff), 0.88);
	col = mix(col, haze_color, hz);

	ALBEDO = col;
	METALLIC = 0.0;
	ROUGHNESS = mix(0.10, 0.42, slope);
	SPECULAR = 0.16;
	EMISSION = sun_color * (glint * 0.85 + sparkle * 1.6) * (1.0 - hz) * (1.0 - slope * 0.35);
}
