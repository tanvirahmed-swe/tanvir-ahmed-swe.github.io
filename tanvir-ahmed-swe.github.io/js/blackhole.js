/* =====================================================================
   Real-time ray-traced Schwarzschild black hole
   - Light rays are bent by gravity (geodesic integration in a shader)
   - Thin accretion disk with Doppler beaming + gravitational redshift
   - Lensed procedural starfield, nebula and Milky-Way band
   ===================================================================== */
(() => {
  const canvas = document.getElementById('blackhole');
  if (!canvas) return;

  const gl = canvas.getContext('webgl', {
    antialias: false, depth: false, stencil: false, alpha: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: false,
  }) || canvas.getContext('experimental-webgl');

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
uniform vec2  uMouse;
uniform vec2  uCenter;
uniform float uZoom;
uniform float uDist;

#define R_IN  2.6
#define R_OUT 12.0
#define STEPS 300

float hash13(vec3 p){
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i),                 hash13(i + vec3(1,0,0)), f.x),
                 mix(hash13(i + vec3(0,1,0)),   hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)),   hash13(i + vec3(1,0,1)), f.x),
                 mix(hash13(i + vec3(0,1,1)),   hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return v;
}

vec3 sky(vec3 d){
  vec3 col = vec3(0.0);
  // nebula clouds
  float n  = fbm(d * 2.2 + vec3(3.1, 1.7, 0.0));
  float n2 = fbm(d * 4.5 - vec3(1.0, 4.0, 2.0));
  vec3 neb = mix(vec3(0.20, 0.04, 0.32), vec3(0.03, 0.12, 0.34), n2);
  col += neb * pow(n, 3.2) * 1.1;
  // milky way band
  float band = exp(-pow(dot(d, normalize(vec3(0.35, 1.0, 0.25))), 2.0) * 9.0);
  col += band * vec3(0.16, 0.13, 0.20) * pow(fbm(d * 7.0), 2.0) * 1.6;
  // stars (3 layers)
  for (int i = 0; i < 3; i++){
    float s = 55.0 + float(i) * 55.0;
    vec3 p  = d * s;
    vec3 id = floor(p);
    vec3 f  = fract(p) - 0.5;
    float h = hash13(id + float(i) * 17.31);
    float th = 0.90 + float(i) * 0.025;
    if (h > th){
      vec3 o = vec3(hash13(id + 1.7), hash13(id + 3.3), hash13(id + 5.9)) - 0.5;
      float dd = length(f - o * 0.55);
      float b  = pow(max(0.0, 1.0 - dd * 2.4), 14.0) * (h - th) / (1.0 - th) * 2.6;
      vec3 sc  = mix(vec3(1.0, 0.72, 0.5), vec3(0.62, 0.78, 1.0), hash13(id + 9.1));
      col += sc * b;
    }
  }
  return col;
}

vec4 disk(vec3 p, vec3 dir){
  float r   = length(p.xz);
  float x   = (r - R_IN) / (R_OUT - R_IN);
  float ang = atan(p.z, p.x);
  float omega = 2.6 / pow(r, 1.5);
  float a = ang - uTime * omega;
  vec2 cs = vec2(cos(a), sin(a));

  float n1 = fbm(vec3(cs * 1.6, r * 0.9));
  float n2 = noise(vec3(cs * 5.0, r * 4.0));
  float n3 = noise(vec3(cs * 2.5, r * 12.0));
  float lanes = 0.55 + 0.45 * sin(r * 7.0 + n1 * 7.0);

  float dens = smoothstep(0.0, 0.05, x) * (1.0 - smoothstep(0.35, 1.0, x));
  dens *= (0.25 + 1.6 * n1 * n1) * mix(0.55, 1.0, lanes) * (0.65 + 0.5 * n2) * (0.8 + 0.35 * n3);

  // temperature profile T ~ r^-3/4
  float T = pow(R_IN / r, 0.85);
  vec3 cool = vec3(0.70, 0.13, 0.03);
  vec3 warm = vec3(1.00, 0.50, 0.14);
  vec3 hot  = vec3(1.00, 0.90, 0.76);
  vec3 c = mix(cool, warm, smoothstep(0.2, 0.55, T));
  c = mix(c, hot, smoothstep(0.62, 1.0, T));

  // relativistic Doppler beaming + gravitational redshift
  vec3 v = normalize(vec3(-p.z, 0.0, p.x)) * sqrt(0.5 / (r - 1.0));
  float vd = dot(v, -dir);
  float gam = inversesqrt(1.0 - dot(v, v));
  float D = 1.0 / (gam * (1.0 - vd));
  float g = D * sqrt(1.0 - 1.0 / r);
  float boost = clamp(pow(g, 2.6), 0.05, 6.0);
  c *= mix(vec3(1.25, 0.82, 0.62), vec3(0.85, 0.95, 1.25), smoothstep(0.75, 1.35, g));

  float I = dens * (0.5 + 2.8 * T * T) * boost;
  return vec4(c * I, clamp(dens * 1.4, 0.0, 1.0));
}

vec3 aces(vec3 x){
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  uv = (uv - uCenter) / uZoom;

  float yaw   = 0.4 + uTime * 0.015 + uMouse.x * 0.30;
  float pitch = 0.085 + uMouse.y * 0.07 + 0.02 * sin(uTime * 0.11);
  vec3 ro = uDist * vec3(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  float roll = -0.18;
  uv = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * uv;
  vec3 dir = normalize(fw * 1.55 + uv.x * rt + uv.y * up);

  vec3 pos = ro;
  vec3 hv = cross(pos, dir);
  float h2 = dot(hv, hv);

  vec3 col = vec3(0.0);
  float trans = 1.0;
  float glow = 0.0;
  bool captured = false;
  bool escaped = false;

  for (int i = 0; i < STEPS; i++){
    float r2 = dot(pos, pos);
    float r  = sqrt(r2);
    // finer steps close to the photon sphere for a clean shadow edge
    float dt = clamp(0.065 * r * clamp((r - 1.0) * 0.6, 0.3, 1.0), 0.012, 1.4);
    // velocity-Verlet integration of the photon path
    vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
    vec3 prev = pos;
    pos += dir * dt + 0.5 * acc * dt * dt;
    float nr2 = dot(pos, pos);
    vec3 acc2 = -1.5 * h2 * pos / (nr2 * nr2 * sqrt(nr2));
    dir += 0.5 * (acc + acc2) * dt;

    // soft volumetric glow hugging the inner disk
    float rr = length(pos.xz);
    glow += trans * exp(-pos.y * pos.y * 6.0) * exp(-max(rr - R_IN, 0.0) * 0.45)
            * smoothstep(1.4, R_IN, rr) * dt;

    if (dot(pos, pos) < 1.0){ captured = true; break; }

    if (prev.y * pos.y < 0.0){
      float t = prev.y / (prev.y - pos.y);
      vec3 p = mix(prev, pos, t);
      float pr = length(p.xz);
      if (pr > R_IN && pr < R_OUT){
        vec4 d = disk(p, normalize(dir));
        col += trans * d.rgb;
        trans *= 1.0 - d.a;
        if (trans < 0.01) break;
      }
    }
    if (r > uDist + 20.0 && dot(pos, dir) > 0.0){ escaped = true; break; }
  }

  // rays that never escaped are orbiting the photon sphere -> part of the shadow
  if (escaped) col += trans * sky(normalize(dir));
  col += glow * vec3(1.0, 0.42, 0.12) * 0.035;

  col = aces(col * 1.25);
  col = pow(col, vec3(0.4545));

  vec2 q = gl_FragCoord.xy / uRes;
  col *= 0.3 + 0.7 * pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.18);
  // tiny dither against banding
  col += (hash13(vec3(gl_FragCoord.xy, uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }
  const vs = compile(gl.VERTEX_SHADER, VS);
  const fs = compile(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) { document.documentElement.classList.add('no-webgl'); return; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(prog));
    document.documentElement.classList.add('no-webgl');
    return;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  ['uRes', 'uTime', 'uMouse', 'uCenter', 'uZoom', 'uDist'].forEach(n => U[n] = gl.getUniformLocation(prog, n));

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // append ?hq to the URL to force full resolution (for screenshots)
  const forceHQ = /[?&]hq\b/.test(location.search);
  let quality = forceHQ ? 1 : (window.innerWidth < 768 ? 0.5 : 0.62);
  let center = [0, 0], zoom = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(rect.width * dpr * quality));
    const h = Math.max(2, Math.round(rect.height * dpr * quality));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const aspect = rect.width / Math.max(rect.height, 1);
    if (aspect > 1.15) {            // landscape: black hole on the right
      center = [aspect * 0.5 * 0.42, 0.03];
      zoom = Math.min(1.0, 0.72 + aspect * 0.14);
    } else {                        // portrait: black hole at the top
      center = [0, 0.27];
      zoom = Math.max(0.42, Math.min(1, aspect * 0.9));
    }
  }

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', e => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }).observe(canvas);

  let t0 = performance.now(), last = t0, simTime = 0;
  let frames = 0, accum = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dtReal = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!visible || document.hidden) return;

    simTime += dtReal * (reduceMotion ? 0.15 : 1);
    mouse.x += (mouse.tx - mouse.x) * 0.04;
    mouse.y += (mouse.ty - mouse.y) * 0.04;

    // pull the camera away as the visitor scrolls ("escaping" the hole)
    const heroH = canvas.clientHeight || window.innerHeight;
    const prog01 = Math.min(Math.max(window.scrollY / heroH, 0), 1);

    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, simTime + 20.0);
    gl.uniform2f(U.uMouse, mouse.x, -mouse.y);
    gl.uniform2f(U.uCenter, center[0], center[1]);
    gl.uniform1f(U.uZoom, zoom);
    gl.uniform1f(U.uDist, 27.0 + prog01 * 14.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // adaptive resolution: keep the page smooth on slower GPUs
    accum += dtReal; frames++;
    if (frames === 40 && !forceHQ) {
      const avg = accum / frames;
      if (avg > 0.034 && quality > 0.3) { quality = Math.max(0.3, quality - 0.08); resize(); }
      else if (avg < 0.018 && quality < 0.75) { quality = Math.min(0.75, quality + 0.04); resize(); }
      frames = 0; accum = 0;
    }
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
})();
