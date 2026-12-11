shader_type sky;

uniform vec3 zenith : source_color = vec3(0.16, 0.34, 0.62);
uniform vec3 horizon : source_color = vec3(0.94, 0.81, 0.67);
uniform vec3 sun_color : source_color = vec3(1.0, 0.93, 0.80);
uniform vec3 sun_dir = vec3(0.31, 0.19, 0.93);
uniform float sun_sharpness = 0.9994;
uniform float cloud_cover = 0.55;
uniform float cloud_scale = 1.9;
uniform float haze_power = 0.42;

float h21(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float vnoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	float a = h21(i);
	float b = h21(i + vec2(1.0, 0.0));
	float c = h21(i + vec2(0.0, 1.0));
	float d = h21(i + vec2(1.0, 1.0));
	return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		v += a * vnoise(p);
		p *= 2.07;
		a *= 0.5;
	}
	return v;
}

void sky() {
	vec3 d = normalize(EYEDIR);
	float up = clamp(d.y, 0.0, 1.0);
	vec3 col = mix(horizon, zenith, pow(up, haze_power));

	float sd = dot(d, normalize(sun_dir));
	float glow = pow(max(sd, 0.0), 12.0) * 0.16 + pow(max(sd, 0.0), 240.0) * 0.55;
	col += sun_color * glow;
	float disc = smoothstep(sun_sharpness, sun_sharpness + 0.00045, sd);
	col = mix(col, sun_color * 1.35, disc);

	if (d.y > 0.004) {
		vec2 uv = d.xz / (d.y + 0.16);
		float n = fbm(uv * cloud_scale + vec2(TIME * 0.004, TIME * 0.0016));
		float n2 = fbm(uv * cloud_scale * 2.7 - vec2(TIME * 0.006, 0.0));
		float mass = smoothstep(0.46, 0.74, n * 0.78 + n2 * 0.30);
		float fade = smoothstep(0.0, 0.20, d.y);
		float lit = 0.45 + 0.55 * pow(max(sd, 0.0), 2.0);
		vec3 lit_col = mix(vec3(0.62, 0.63, 0.68), vec3(1.0, 0.97, 0.92), lit);
		col = mix(col, lit_col, mass * fade * cloud_cover);
	}

	float band = pow(1.0 - up, 5.0);
	col = mix(col, horizon, band * 0.6);

	COLOR = col;
}
