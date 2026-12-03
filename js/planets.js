/* =====================================================================
   Procedural planets — one shared WebGL renderer draws every planet
   (Earth, Moon, Mars, Jupiter, Saturn with rings, Neptune) and copies
   the result into each <canvas data-planet="..."> on the page.
   ===================================================================== */
(() => {
  const TYPES = { earth: 0, mars: 1, jupiter: 2, saturn: 3, neptune: 4, moon: 5 };

  const glCanvas = document.createElement('canvas');
  const gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false })
          || glCanvas.getContext('experimental-webgl');
  if (!gl) { document.documentElement.classList.add('no-webgl'); return; }

  const VS = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2  uRes;
uniform float uTime;
uniform float uType;
uniform vec3  uLight;
uniform float uScale;
uniform float uTilt;
uniform float uSeed;

float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i),               hash13(i + vec3(1,0,0)), f.x),
                 mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
                 mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++){ v += a * noise(p); p = p * 2.02 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return v;
}
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1,0,0, 0,c,s, 0,-s,c); }
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0,-s, 0,1,0, s,0,c); }
mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0, -s,c,0, 0,0,1); }

vec3 atmoColor(float t){
  if (t < 0.5) return vec3(0.30, 0.60, 1.00);   // earth
  if (t < 1.5) return vec3(1.00, 0.55, 0.35);   // mars
  if (t < 2.5) return vec3(1.00, 0.80, 0.60);   // jupiter
  if (t < 3.5) return vec3(1.00, 0.85, 0.60);   // saturn
  if (t < 4.5) return vec3(0.35, 0.70, 1.00);   // neptune
  return vec3(0.0);                             // moon
}

vec3 surface(vec3 q, vec3 n, vec3 L, out float spec){
  spec = 0.0;
  float t = uType;
  vec3 s = vec3(uSeed);
  if (t < 0.5){                       // ---------- EARTH
    float h = fbm(q * 1.7 + s) * 0.78 + fbm(q * 6.0 + s * 2.0) * 0.22;
    float lat = abs(q.y);
    float land = smoothstep(0.505, 0.52, h);
    vec3 ocean = mix(vec3(0.004, 0.025, 0.10), vec3(0.02, 0.14, 0.30), smoothstep(0.36, 0.505, h));
    vec3 ground = mix(vec3(0.09, 0.22, 0.06), vec3(0.28, 0.27, 0.11), smoothstep(0.52, 0.62, h));
    float desert = smoothstep(0.5, 0.68, noise(q * 3.0 + 7.0)) * (1.0 - smoothstep(0.15, 0.42, lat));
    ground = mix(ground, vec3(0.60, 0.46, 0.27), desert * 0.85);
    ground = mix(ground, vec3(0.42, 0.40, 0.36), smoothstep(0.64, 0.74, h));
    vec3 alb = mix(ocean, ground, land);
    float ice = smoothstep(0.80, 0.86, lat + (h - 0.5) * 0.35);
    alb = mix(alb, vec3(0.90, 0.94, 1.0), ice);
    spec = (1.0 - land) * (1.0 - ice);
    return alb;
  } else if (t < 1.5){                // ---------- MARS
    float h = fbm(q * 2.3 + s);
    float d = fbm(q * 9.0 + s * 3.0);
    vec3 alb = mix(vec3(0.50, 0.17, 0.07), vec3(0.80, 0.44, 0.22), h);
    alb = mix(alb, vec3(0.26, 0.10, 0.05), smoothstep(0.52, 0.68, fbm(q * 1.4 + 3.0)) * 0.85);
    alb *= 0.78 + 0.45 * d;
    float cap = smoothstep(0.86, 0.9, abs(q.y) + d * 0.06);
    return mix(alb, vec3(0.95, 0.92, 0.9), cap);
  } else if (t < 2.5){                // ---------- JUPITER
    float lat = q.y;
    float turb = fbm(q * vec3(3.0, 11.0, 3.0) + vec3(uTime * 0.02, 0.0, 0.0));
    float b = sin(lat * 21.0 + turb * 3.2 + sin(lat * 6.0) * 1.6);
    vec3 alb = mix(vec3(0.93, 0.86, 0.74), vec3(0.72, 0.47, 0.29), smoothstep(-0.35, 0.65, b));
    alb = mix(alb, vec3(0.50, 0.30, 0.20), smoothstep(0.62, 0.9, fbm(q * vec3(2.0, 18.0, 2.0))) * 0.55);
    vec3 spotC = normalize(vec3(0.55, -0.36, 0.75));
    float sd = length((q - spotC) * vec3(1.0, 1.9, 1.0));
    float spot = smoothstep(0.24, 0.1, sd + 0.04 * noise(q * 22.0));
    alb = mix(alb, vec3(0.78, 0.32, 0.16), spot);
    alb = mix(alb, vec3(0.95, 0.85, 0.75), smoothstep(0.12, 0.08, abs(sd - 0.22)) * 0.4);
    return alb;
  } else if (t < 3.5){                // ---------- SATURN
    float lat = q.y;
    float turb = fbm(q * vec3(2.0, 8.0, 2.0));
    float b = sin(lat * 15.0 + turb * 1.4);
    vec3 alb = mix(vec3(0.93, 0.84, 0.64), vec3(0.78, 0.64, 0.42), smoothstep(-0.4, 0.8, b));
    alb = mix(alb, vec3(0.70, 0.58, 0.40), smoothstep(0.85, 0.95, abs(lat)) * 0.6);
    return alb;
  } else if (t < 4.5){                // ---------- NEPTUNE
    float lat = q.y;
    float turb = fbm(q * vec3(2.5, 9.0, 2.5) + vec3(uTime * 0.015, 0.0, 0.0));
    float b = sin(lat * 12.0 + turb * 2.2);
    vec3 alb = mix(vec3(0.10, 0.22, 0.62), vec3(0.24, 0.44, 0.90), smoothstep(-0.6, 0.9, b));
    vec3 spotC = normalize(vec3(-0.4, -0.3, 0.85));
    float sd = length((q - spotC) * vec3(1.0, 1.7, 1.0));
    alb = mix(alb, vec3(0.04, 0.08, 0.30), smoothstep(0.17, 0.08, sd));
    float streak = smoothstep(0.72, 0.85, fbm(q * vec3(1.5, 22.0, 1.5) + 4.0));
    alb = mix(alb, vec3(0.85, 0.92, 1.0), streak * 0.7);
    return alb;
  }
  // ---------- MOON
  float h = fbm(q * 2.5 + s);
  vec3 alb = vec3(0.62) * (0.75 + 0.35 * fbm(q * 12.0));
  alb = mix(alb, vec3(0.30), smoothstep(0.5, 0.62, h) * 0.8);
  float cr = noise(q * 14.0);
  alb *= 0.85 + 0.3 * smoothstep(0.7, 0.8, cr) - 0.15 * smoothstep(0.8, 0.9, cr);
  return alb;
}

void main(){
  vec2 uv = (gl_FragCoord.xy / uRes) * 2.0 - 1.0;
  float R = uScale;
  float px = 2.0 / uRes.x;
  vec3 L = normalize(uLight);
  vec3 V = vec3(0.0, 0.0, 1.0);
  mat3 T    = rotZ(uTilt) * rotX(0.32);      // object -> view
  mat3 Tinv = rotX(-0.32) * rotZ(-uTilt);    // view -> object
  float spin = uTime;

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  float d = length(uv);
  vec3 atm = atmoColor(uType);

  // ---- outer atmosphere halo (premultiplied)
  if (d > R * 0.98 && uType < 4.6){
    float k = (uType < 0.5 || (uType > 3.5 && uType < 4.5)) ? 1.0 : 0.45;
    float hl = exp(-(d - R) / R * 16.0) * k;
    float side = clamp(dot(normalize(vec3(uv, 0.25)), L) * 0.7 + 0.45, 0.0, 1.0);
    hl *= side * smoothstep(R * 0.97, R * 1.0, d);
    col += atm * hl;
    alpha += hl * 0.9;
  }

  // ---- ring setup (Saturn only)
  bool ringed = abs(uType - 3.0) < 0.1;
  vec3 rn = T * vec3(0.0, 1.0, 0.0);
  float tSphere = 1e9;
  vec3 ringC = vec3(0.0); float ringA = 0.0; float tRing = 1e9;
  vec3 ro = vec3(uv, 4.0), rd = vec3(0.0, 0.0, -1.0);

  if (ringed){
    float den = dot(rd, rn);
    if (abs(den) > 1e-4){
      float t = -dot(ro, rn) / den;
      vec3 p = ro + rd * t;
      float pr = length(p) / R;
      if (pr > 1.22 && pr < 2.25){
        tRing = t;
        float band = 0.55 + 0.45 * sin(pr * 55.0) * sin(pr * 13.0 + 1.0);
        float dens = smoothstep(1.22, 1.32, pr) * (1.0 - smoothstep(2.1, 2.25, pr));
        dens *= 0.35 + 0.65 * band;
        dens *= smoothstep(0.015, 0.045, abs(pr - 1.86));       // Cassini division
        dens *= mix(0.45, 1.0, smoothstep(1.3, 1.5, pr));       // faint C ring
        vec3 rc = mix(vec3(0.72, 0.60, 0.45), vec3(0.95, 0.87, 0.72), band);
        float lit = 0.35 + 0.65 * abs(dot(rn, L));
        // planet shadow on ring
        float b = dot(p, L), c = dot(p, p) - R * R, disc = b * b - c;
        if (disc > 0.0 && (-b + sqrt(disc)) > 0.0) lit *= 0.12;
        ringC = rc * lit;
        ringA = clamp(dens, 0.0, 0.95);
      }
    }
  }

  // ---- planet body
  float edge = 1.0 - smoothstep(R - px * 1.5, R, d);
  vec3 pc = vec3(0.0);
  if (d < R){
    float z = sqrt(R * R - d * d);
    tSphere = 4.0 - z;
    vec3 n = vec3(uv, z) / R;
    vec3 qo = Tinv * n;                       // object space
    vec3 q = rotY(spin) * qo;                 // spinning surface coords

    float spec;
    vec3 alb = surface(q, n, L, spec);
    float ndl = dot(n, L);
    float diff = max(ndl, 0.0);
    float wrap = smoothstep(-0.12, 0.25, ndl);
    vec3 c = alb * (diff * 1.15 + 0.012);

    if (uType < 0.5){
      // earth extras: ocean glint, clouds, city lights
      float sp = pow(max(dot(reflect(-L, n), V), 0.0), 32.0) * spec;
      vec3 cq = rotY(spin * 1.25 + 1.0) * qo;
      float cl = fbm(cq * 3.0 + vec3(0.0, uTime * 0.02, uSeed));
      cl = smoothstep(0.56, 0.82, cl + 0.12 * fbm(cq * 11.0));
      c += sp * vec3(1.0, 0.92, 0.8) * 0.9 * (1.0 - cl);
      c = mix(c, vec3(0.95) * (diff * 1.0 + 0.012), cl * 0.85);
      float night = 1.0 - smoothstep(-0.08, 0.12, ndl);
      float city = smoothstep(0.6, 0.78, noise(q * 48.0)) * smoothstep(0.45, 0.65, noise(q * 7.0));
      city *= (1.0 - spec) * (1.0 - cl);
      c += night * city * vec3(1.0, 0.62, 0.25) * 1.3;
    }

    // ring shadow on the planet
    if (ringed){
      vec3 P = n * R;
      float den = dot(L, rn);
      if (abs(den) > 1e-4){
        float t = -dot(P, rn) / den;
        if (t > 0.0){
          float pr = length(P + L * t) / R;
          if (pr > 1.25 && pr < 2.2) c *= 0.45 + 0.55 * smoothstep(0.015, 0.045, abs(pr - 1.86));
        }
      }
    }

    // fresnel atmosphere
    float fres = pow(1.0 - max(n.z, 0.0), 2.6);
    float atmK = uType > 4.6 ? 0.0 : (uType < 0.5 || (uType > 3.5 && uType < 4.5) ? 1.1 : 0.45);
    c += fres * atm * wrap * atmK;
    // terminator softening
    c *= 0.9 + 0.1 * wrap;
    pc = c;
  }

  // composite: halo -> ring(behind) -> planet -> ring(front)
  bool ringFront = tRing < tSphere;
  if (ringA > 0.0 && !ringFront){
    col = col * (1.0 - ringA) + ringC * ringA;
    alpha = alpha * (1.0 - ringA) + ringA;
  }
  col = mix(col, pc, edge);
  alpha = mix(alpha, 1.0, edge);
  if (ringA > 0.0 && ringFront){
    col = col * (1.0 - ringA) + ringC * ringA;
    alpha = alpha * (1.0 - ringA) + ringA;
  }

  col = col / (1.0 + col * 0.35);            // gentle tone-map
  col = pow(col, vec3(0.88));
  alpha = clamp(alpha, 0.0, 1.0);
  gl_FragColor = vec4(min(col, vec3(alpha)), alpha);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
    return s;
  }
  const vs = compile(gl.VERTEX_SHADER, VS), fs = compile(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { document.documentElement.classList.add('no-webgl'); return; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(0, 0, 0, 0);

  const U = {};
  ['uRes', 'uTime', 'uType', 'uLight', 'uScale', 'uTilt', 'uSeed'].forEach(n => U[n] = gl.getUniformLocation(prog, n));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const items = [...document.querySelectorAll('canvas[data-planet]')].map((c, i) => {
    const type = TYPES[c.dataset.planet] ?? 0;
    const light = (c.dataset.light || '-1,0.3,0.6').split(',').map(Number);
    return {
      canvas: c,
      ctx: c.getContext('2d'),
      type,
      light,
      speed: parseFloat(c.dataset.speed || '0.05'),
      tilt: parseFloat(c.dataset.tilt || '0.2'),
      scale: type === 3 ? 0.42 : 0.8,
      seed: 1.3 + i * 3.7,
      visible: false,
      w: 0, h: 0,
    };
  });

  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      const it = items.find(i => i.canvas === en.target);
      if (it) it.visible = en.isIntersecting;
    });
  }, { rootMargin: '100px' });
  items.forEach(it => io.observe(it.canvas));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let maxW = 2;
    items.forEach(it => {
      const s = Math.round(Math.min(it.canvas.clientWidth * dpr, 720));
      it.w = it.h = Math.max(s, 2);
      if (it.canvas.width !== it.w) { it.canvas.width = it.w; it.canvas.height = it.h; }
      maxW = Math.max(maxW, it.w);
    });
    if (glCanvas.width !== maxW) { glCanvas.width = maxW; glCanvas.height = maxW; }
  }

  let last = 0, time = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    if (now - last < 30) return;                 // ~30 fps is plenty for planets
    last = now;
    time += dt * (reduceMotion ? 0.2 : 1);

    for (const it of items) {
      if (!it.visible || it.w < 4) continue;
      gl.viewport(0, 0, it.w, it.h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uRes, it.w, it.h);
      gl.uniform1f(U.uTime, time * it.speed * 6.0 + it.seed);
      gl.uniform1f(U.uType, it.type);
      gl.uniform3f(U.uLight, it.light[0], it.light[1], it.light[2]);
      gl.uniform1f(U.uScale, it.scale);
      gl.uniform1f(U.uTilt, it.tilt);
      gl.uniform1f(U.uSeed, it.seed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      it.ctx.clearRect(0, 0, it.w, it.h);
      // GL draws at the bottom-left of its canvas; copy that region
      it.ctx.drawImage(glCanvas, 0, glCanvas.height - it.h, it.w, it.h, 0, 0, it.w, it.h);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('load', resize);
  requestAnimationFrame(frame);
})();
