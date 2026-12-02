// Warp Galerie: Nachbau der Warp Carousel Komponente (Louis Studios, React) als reines Skript ohne Build.
// Geometrie, Drehkurve, Linsen Shader und Glanz sind übernommen. Statt gemalter Statistik Karten liegen die Poster als Textur auf den Karten.
// Karten im Format A3 (256 x 360 Einheiten statt 256 x 320). Kein Autoplay: weiter per Wischen, Klick auf die Seitenkarten, Pfeiltasten.

const CW = 256;
const CH = 360;
const CR = 7;
const FOCAL = 734.103;
const G = { qA: 0.46401, XLA: 165.774, zA: 35.354, psiA: 1.44638, a1: 1.31454, a2: 1.10948, qB: 0.74999, XB: 204.525, ZB: 355.405, bB: 0.69311, bE: 0.04614, vC: 203.134, aC: 229.26, kB: 0.01087, bP: 0.99129, qPR: 1.01828, bPL: 1.0092, qPL: 1.07139 };

function poseAt(q0) {
  let q = q0;
  if (Math.abs(q) < 1) q -= G.kB * Math.sin(Math.PI * q) ** 2;
  const s = q < 0 ? -1 : 1;
  const a = Math.abs(q);
  const half = CW / 2;
  if (a <= G.qA) {
    const t = a / G.qA;
    const xl = -half + (G.XLA + half) * Math.pow(t, G.a1);
    const zl = G.zA * t ** 4;
    const psi = G.psiA * Math.pow(t, G.a2);
    return [s * (xl + half * Math.cos(psi)), zl + half * Math.sin(psi), s * psi];
  }
  const dXL = ((G.XLA + half) * G.a1) / G.qA;
  const dZL = (G.zA * 4) / G.qA;
  const dps = (G.psiA * G.a2) / G.qA;
  let Hx, Hz;
  if (a <= G.qB) {
    const L = G.qB - G.qA;
    const t = (a - G.qA) / L;
    const hx = G.XLA + CW * Math.cos(G.psiA);
    const hz = G.zA + CW * Math.sin(G.psiA);
    const dhx = dXL - CW * Math.sin(G.psiA) * dps;
    const dhz = dZL + CW * Math.cos(G.psiA) * dps;
    const h00 = 2 * t ** 3 - 3 * t ** 2 + 1, h10 = t ** 3 - 2 * t ** 2 + t, h01 = -2 * t ** 3 + 3 * t ** 2, h11 = t ** 3 - t ** 2;
    Hx = h00 * hx + h10 * L * dhx * G.bB + h01 * G.XB + h11 * L * G.vC * G.bE;
    Hz = h00 * hz + h10 * L * dhz * G.bB + h01 * G.ZB;
  } else {
    const d = a - G.qB;
    Hx = G.XB + G.vC * d + G.aC * d * d;
    Hz = G.ZB;
  }
  const qP = s < 0 ? G.qPL : G.qPR;
  const bP = s < 0 ? G.bPL : G.bP;
  const LP = qP - G.qA;
  const tp = Math.min(1, (a - G.qA) / LP);
  const psi = (2 * tp ** 3 - 3 * tp ** 2 + 1) * G.psiA + (tp ** 3 - 2 * tp ** 2 + tp) * LP * dps * bP + (-2 * tp ** 3 + 3 * tp ** 2) * Math.PI;
  return [s * (Hx - half * Math.cos(psi)), Hz - half * Math.sin(psi), s * psi];
}

const TK = [0, 3, 6, 8, 10, 11, 12, 13, 14, 16, 18, 21, 25, 30, 36, 45, 55, 70, 88, 110];
const TB = [0, 0.02175, 0.12069, 0.22549, 0.35493, 0.43254, 0.51436, 0.5952, 0.6751, 0.83199, 0.9709, 1.12669, 1.27958, 1.40975, 1.53561, 1.68385, 1.79183, 1.89191, 1.95233, 2];
const STEP_FRAMES = 110;
const SLOPES = (() => {
  const n = TK.length;
  const h = TK.slice(1).map((x, i) => x - TK[i]);
  const dl = h.map((hi, i) => (TB[i + 1] - TB[i]) / hi);
  const d = new Array(n).fill(0);
  for (let k = 1; k < n - 1; k++) {
    if (dl[k - 1] * dl[k] <= 0) d[k] = 0;
    else { const w1 = 2 * h[k] + h[k - 1], w2 = h[k] + 2 * h[k - 1]; d[k] = (w1 + w2) / (w1 / dl[k - 1] + w2 / dl[k]); }
  }
  const v = (dl[0] + dl[n - 2]) / 2;
  d[0] = v; d[n - 1] = v;
  return d;
})();
function spin(f) {
  if (f <= 0) return 0;
  if (f >= STEP_FRAMES) return 1;
  let i = 0;
  while (i < TK.length - 2 && f > TK[i + 1]) i++;
  const h = TK[i + 1] - TK[i], t = (f - TK[i]) / h;
  const h00 = 2 * t ** 3 - 3 * t ** 2 + 1, h10 = t ** 3 - 2 * t ** 2 + t, h01 = -2 * t ** 3 + 3 * t ** 2, h11 = t ** 3 - t ** 2;
  return (h00 * TB[i] + h10 * h * SLOPES[i] + h01 * TB[i + 1] + h11 * h * SLOPES[i + 1]) / 2;
}

function glowShape(pose) {
  const [px, pz, ps] = pose;
  const c = Math.cos(ps), sn = Math.sin(ps);
  if (c <= 0.02) return [0, 1, 0];
  const A = px, B = FOCAL + pz, tNear = B - 0.5 * CW * Math.abs(sn);
  let m = 0, mx = 0, mxx = 0;
  for (let u = -360; u <= 360; u += 3) {
    const h = Math.exp(-((Math.abs(u - 9) / 138) ** 4));
    if (h < 0.003) continue;
    const k = u / 1.8 / FOCAL;
    const den = sn * k - c;
    if (Math.abs(den) < 1e-4) continue;
    const s = (A - B * k) / den;
    const t = B + s * sn;
    if (t < 4) continue;
    if ((u / 1.8 / FOCAL) * t * sn - t * c >= 0) continue;
    const dsdk = (B * c - A * sn) / (den * den);
    const soft = Math.min(Math.abs(dsdk / FOCAL) * 2.2, 40) + 0.5;
    const cov = Math.max(0, Math.min(1, (CW * 0.5 - Math.abs(s)) / soft + 0.5));
    if (cov <= 0) continue;
    const near = Math.min(1, FOCAL / t);
    const rel = Math.exp(-((Math.max(t - tNear, 0) / 36) ** 1.5));
    const w = cov * near * near * rel * c * h;
    m += w; mx += w * u; mxx += w * u * u;
  }
  if (m < 0.5) return [0, 1, 0];
  const mu = mx / m;
  const sd = Math.sqrt(Math.max(1, mxx / m - mu * mu));
  const r = Math.max(6, sd / 0.581);
  return [mu, r, (m * 3) / (1.813 * r)];
}

const VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;
uniform sampler2DArray uTex;
uniform vec2 uRes;
uniform float uUnit;
uniform vec4 uPose[8];
uniform vec3 uGlowCol[8];
uniform vec3 uGlowShape[8];
uniform vec3 uBg;
uniform float uWarp;
uniform float uMix;
out vec4 outColor;
const float F = ${FOCAL.toFixed(2)};
const float CW = ${CW.toFixed(1)};
const float CH = ${CH.toFixed(1)};
const float CR = ${CR.toFixed(1)};
float lensH(float a){
  if (a <= 232.0) return a;
  float k[9] = float[9](232.0, 238.0, 245.0, 253.0, 262.0, 275.0, 295.0, 325.0, 360.0);
  float d[9] = float[9](1.1759, 1.0671, 1.0156, 1.0965, 0.6487, 0.2700, -0.1991, -0.4782, -0.0318);
  float s = 232.0;
  for (int i = 0; i < 8; i++){
    if (a <= k[i]) break;
    float x = min(a, k[i+1]);
    float t = (x - k[i]) / (k[i+1] - k[i]);
    s += (x - k[i]) * mix(1.0, mix(d[i], d[i+1], t * 0.5), uWarp);
  }
  if (a > 360.0) s += (a - 360.0) * mix(1.0, d[8], uWarp);
  return s;
}
float lensS(float a){
  float t = clamp((a - 262.0) / 93.0, 0.0, 2.0);
  return 1.0 + uWarp * (0.42 * pow(t, 1.5) + 0.045 * smoothstep(320.0, 360.0, a));
}
float sdRound(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
vec4 shadeCard(vec4 pose, vec2 ps, float fx, float fy, out float depth){
  depth = 1e9;
  if (pose.w < 0.0) return vec4(0.0);
  float k = ps.x / F;
  float c = cos(pose.z), sn = sin(pose.z);
  float den = sn * k - c;
  if (abs(den) < 1e-5) return vec4(0.0);
  float A = pose.x, B = F + pose.y;
  float s = (A - B * k) / den;
  float t = B + s * sn;
  if (t < 4.0) return vec4(0.0);
  float y = t * ps.y / F;
  float dsdk = (B * c - A * sn) / (den * den);
  float fs = min(abs(dsdk / F) * fx, 48.0);
  float fyc = min(t / F * fy, 48.0);
  vec2 p = vec2(s, y);
  float d = sdRound(p, vec2(CW, CH) * 0.5, CR);
  vec2 q = abs(p) - vec2(CW, CH) * 0.5 + CR;
  vec2 n = q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  if (q.x > 0.0 && q.y > 0.0) n = normalize(q);
  float fp = length(vec2(fs * n.x, fyc * n.y)) + 1e-4;
  if (d > fp) return vec4(0.0);
  float cov = clamp(0.5 - d / fp, 0.0, 1.0);
  if (cov <= 0.0) return vec4(0.0);
  vec2 uv = vec2(s / CW + 0.5, 0.5 - y / CH);
  if (cos(pose.z) < 0.0) uv.x = 1.0 - uv.x;
  vec4 tex = textureGrad(uTex, vec3(uv, pose.w), vec2(fs / CW, 0.0), vec2(0.0, fyc / CH));
  depth = t;
  return vec4(tex.rgb, 1.0) * cov;
}
vec4 scene(vec2 ps, float fx, float fy, int base){
  vec4 col[4];
  float dep[4];
  for (int i = 0; i < 4; i++) col[i] = shadeCard(uPose[base + i], ps, fx, fy, dep[i]);
  for (int i = 0; i < 3; i++)
    for (int j = 0; j < 3; j++)
      if (j < 3 - i && dep[j] > dep[j+1]) {
        float td = dep[j]; dep[j] = dep[j+1]; dep[j+1] = td;
        vec4 tc = col[j]; col[j] = col[j+1]; col[j+1] = tc;
      }
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 4; i++) acc += (1.0 - acc.a) * col[i];
  return acc;
}
vec4 glowAt(vec2 pu, float halfH, int base){
  vec4 sum = vec4(0.0);
  float gH = min(halfH, 300.0);
  float dy = min(abs((gH - 11.0) - pu.y), abs(pu.y + (gH - 12.0)));
  if (dy > 40.0) return sum;
  for (int i = 0; i < 4; i++){
    vec3 sh = uGlowShape[base + i];
    if (sh.z <= 0.0) continue;
    float E = exp(-pow(abs(pu.x - sh.x) / sh.y, 4.0));
    if (E < 0.002) continue;
    float v = exp(-pow(dy / (18.5 * (0.45 + 0.55 * sqrt(E))), 3.0));
    float w = sh.z * E * v;
    sum += vec4(uGlowCol[base + i] * w, w);
  }
  return sum;
}
vec3 stage(vec2 pu, float halfH, int base){
  vec4 g = glowAt(pu, halfH, base);
  if (g.a <= 0.0) return uBg;
  float I = clamp(g.a, 0.0, 1.0);
  return mix(uBg, g.rgb / g.a, pow(vec3(I), vec3(1.1, 1.3, 1.2)) * 0.85);
}
vec3 render(vec2 pu, float halfH, int base){
  float au = min(abs(pu.x), 360.0);
  float px = 1.0 / uUnit;
  vec3 bg = stage(pu, halfH, base);
  if (au < 236.0 || uWarp <= 0.0) {
    vec4 c = scene(pu, px, px, base);
    return c.rgb + (1.0 - c.a) * bg;
  }
  float e = 0.064 * uWarp * smoothstep(275.0, 360.0, au);
  float S0 = lensS(au);
  float sg = pu.x < 0.0 ? -1.0 : 1.0;
  float blur = 1.0 + 30.0 * pow(smoothstep(240.0, 340.0, au), 1.5) * uWarp;
  float fyb = 1.0 + 15.0 * smoothstep(280.0, 352.0, au) * uWarp;
  float gain = 1.0 + 0.17 * smoothstep(285.0, 350.0, au) * uWarp;
  vec3 acc;
  for (int ch = 0; ch < 3; ch++){
    float off = uWarp * (ch == 0 ? -20.92 : (ch == 1 ? 0.0 : 11.91));
    float h = lensH(au) + off * smoothstep(289.8, 344.9, au);
    float h0 = lensH(au - 0.5) + off * smoothstep(289.8, 344.9, au - 0.5);
    float h1 = lensH(au + 0.5) + off * smoothstep(289.8, 344.9, au + 0.5);
    float fx = px * max(abs(h1 - h0), 0.02) * blur;
    float S = S0 * (ch == 0 ? 1.0 + e : (ch == 1 ? 1.0 : 1.0 - e));
    vec4 c = scene(vec2(sg * h, pu.y / S), fx, px / S * fyb, base);
    c.rgb = min(c.rgb * gain, vec3(c.a));
    acc[ch] = (c.rgb + (1.0 - c.a) * bg)[ch];
  }
  return acc;
}
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 pu = (fc - 0.5 * uRes) / uUnit;
  float halfH = 0.5 * uRes.y / uUnit;
  vec3 col = render(pu, halfH, 0);
  if (uMix > 0.0) col = mix(col, render(pu, halfH, 4), uMix);
  outColor = vec4(col, 1.0);
}`;

function hex(c) {
  const n = parseInt(c.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mod = (a, n) => ((a % n) + n) % n;

function createGL(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return null; }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const loc = {};
  for (const n of ["uTex", "uRes", "uUnit", "uPose", "uGlowCol", "uGlowShape", "uBg", "uWarp", "uMix"]) loc[n] = gl.getUniformLocation(prog, n);
  return { gl, prog, tex: gl.createTexture(), loc, aniso: gl.getExtension("EXT_texture_filter_anisotropic") };
}

function upload(st, canvases) {
  const { gl, tex } = st;
  const w = canvases[0].width, h = canvases[0].height;
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, w, h, canvases.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  canvases.forEach((cv, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv));
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (st.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, st.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}

/** Maßstab der Bühne in CSS Pixeln je Einheit. Hochformat (Handy) zeigt die vordere Karte größer, die Seitenkarten ragen nur hinein. */
export function stageUnit(w, h) {
  return Math.min(w / (w < h ? 330 : 720), h / 560);
}
export const CARD = { w: CW, h: CH };

/**
 * Startet die Galerie in `wrap`. images: geladene <img> der Poster, glows: Glanzfarbe je Poster.
 * onChange(index) bei jedem Wechsel, onMotion(bewegt) wenn die Karten anfangen oder aufhören sich zu drehen,
 * onFront() bei Klick auf die vordere Karte. Gibt null zurück, wenn der Browser kein WebGL2 kann.
 */
export function warpGalerie(wrap, { images, glows, background = "#0E0C0B", warp = 1, start = 0, onChange, onMotion, onFront }) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  wrap.prepend(canvas);
  let gls = createGL(canvas);
  if (!gls) { canvas.remove(); return null; }
  const N = images.length;
  const bg = hex(background);
  const glowCols = glows.map(hex);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let texW = 0, W = 0, H = 0, unit = 1, raf = 0, disposed = false, moving = false;
  let cur = start;
  const L = { P: start, from: start, to: start, t0: 0, v: 0, mode: "rest", fadeFrom: start, fadeT0: 0, dragX: 0, dragP: 0, downX: 0, moved: false, lastT: 0, visible: true, hiddenAt: 0 };

  const paintAll = (w) => {
    const canvases = images.map((img) => {
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = Math.round((w * CH) / CW);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      return cv;
    });
    texW = w;
    upload(gls, canvases);
  };
  const resize = () => {
    const r = wrap.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(2, Math.round(r.width * dpr));
    H = Math.max(2, Math.round(r.height * dpr));
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    unit = stageUnit(r.width, r.height) * dpr;
    const want = Math.min(1280, Math.max(256, Math.round((CW * unit * 1.25) / 64) * 64));
    if (want !== texW) paintAll(want);
  };
  const poseSet = (P) =>
    Array.from({ length: N }, (_, c) => ({ c, q: mod(c - P + N / 2, N) - N / 2 }))
      .sort((a, b) => Math.abs(a.q) - Math.abs(b.q))
      .slice(0, 4)
      .map(({ c, q }) => (Math.abs(q) > 2.05 ? { pose: [0, 0, 0], layer: -1 } : { pose: poseAt(q), layer: c }));

  const progressAt = (now) => {
    if (L.mode === "spin") {
      const f = (now - L.t0) * 30;
      L.P = L.from + (L.to - L.from) * spin(f);
      if (f >= STEP_FRAMES) L.mode = "rest";
    } else if (L.mode === "spring") {
      const dt = Math.min(0.034, Math.max(0, now - L.lastT));
      L.lastT = now;
      for (let i = 0; i < 4; i++) {
        const acc = -60 * (L.P - L.to) - 13 * L.v;
        L.v += (acc * dt) / 4;
        L.P += (L.v * dt) / 4;
      }
      if (Math.abs(L.P - L.to) < 4e-4 && Math.abs(L.v) < 3e-3) { L.P = L.to; L.v = 0; L.mode = "rest"; }
    } else if (L.mode === "fade") {
      const m = Math.min(1, (now - L.fadeT0) / 0.45);
      if (m >= 1) L.mode = "rest";
      return { P: L.P, Pb: L.fadeFrom, mix: 1 - m * m * (3 - 2 * m) };
    }
    return { P: L.P, Pb: 0, mix: 0 };
  };

  const poseArr = new Float32Array(32), glowArr = new Float32Array(24), shapeArr = new Float32Array(24);
  const fill = (set, off) => set.forEach((s, i) => {
    const j = off + i;
    poseArr.set([s.pose[0], s.pose[1], s.pose[2], s.layer], j * 4);
    const gc = s.layer >= 0 ? glowCols[s.layer] : [0, 0, 0];
    glowArr.set([gc[0] / 255, gc[1] / 255, gc[2] / 255], j * 3);
    shapeArr.set(s.layer >= 0 ? glowShape(s.pose) : [0, 1, 0], j * 3);
  });

  const draw = (now) => {
    if (disposed) return;
    const { P, Pb, mix } = progressAt(now);
    const { gl, prog, loc } = gls;
    gl.viewport(0, 0, W, H);
    gl.useProgram(prog);
    fill(poseSet(P), 0);
    if (mix > 0) fill(poseSet(Pb), 4);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, gls.tex);
    gl.uniform1i(loc.uTex, 0);
    gl.uniform2f(loc.uRes, W, H);
    gl.uniform1f(loc.uUnit, unit);
    gl.uniform4fv(loc.uPose, poseArr);
    gl.uniform3fv(loc.uGlowCol, glowArr);
    gl.uniform3fv(loc.uGlowShape, shapeArr);
    gl.uniform3f(loc.uBg, bg[0] / 255, bg[1] / 255, bg[2] / 255);
    gl.uniform1f(loc.uWarp, warp);
    gl.uniform1f(loc.uMix, mix);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const m = L.mode !== "rest";
    if (m !== moving) { moving = m; onMotion?.(m); }
  };
  const loop = () => {
    raf = 0;
    if (disposed || !L.visible) return;
    draw(performance.now() / 1000);
    if (L.mode !== "rest") raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf && !disposed && L.visible) raf = requestAnimationFrame(loop); };

  const go = (next) => {
    const delta = next - cur;
    if (!delta) return;
    cur = next;
    const now = performance.now() / 1000;
    if (reduced) {
      L.fadeFrom = L.P; L.P = Math.round(L.P) + delta; L.mode = "fade"; L.fadeT0 = now;
    } else if (L.mode !== "spring") {
      L.from = L.P; L.to = Math.round(L.P) + delta; L.t0 = now; L.mode = "spin";
    }
    onChange?.(mod(cur, N));
    kick();
  };

  wrap.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest("button,a")) return;
    wrap.setPointerCapture?.(e.pointerId);
    Object.assign(L, { mode: "drag", dragX: e.clientX, downX: e.clientX, dragP: L.P, v: 0, moved: false, lastT: performance.now() / 1000 });
    kick();
  });
  wrap.addEventListener("pointermove", (e) => {
    if (L.mode !== "drag") return;
    const r = wrap.getBoundingClientRect();
    const now = performance.now() / 1000;
    const P = L.dragP - (e.clientX - L.dragX) / (stageUnit(r.width, r.height) * 300);
    const dt = Math.max(1 / 240, now - L.lastT);
    L.v = 0.6 * L.v + 0.4 * ((P - L.P) / dt);
    L.P = P;
    L.lastT = now;
    if (Math.abs(e.clientX - L.downX) > 5) L.moved = true;
    draw(now);
  });
  const up = (e) => {
    if (L.mode !== "drag") return;
    const now = performance.now() / 1000;
    if (!L.moved) {
      L.mode = "rest";
      const r = wrap.getBoundingClientRect();
      const u = (e.clientX - r.left - r.width / 2) / stageUnit(r.width, r.height);
      if (u > CW / 2 + 12) go(cur + 1);
      else if (u < -CW / 2 - 12) go(cur - 1);
      else onFront?.();
      draw(now);
      return;
    }
    if (now - L.lastT > 0.08) L.v = 0;
    const target = Math.round(L.P + L.v * 0.16);
    const from = Math.round(L.dragP);
    Object.assign(L, { to: target, mode: "spring", lastT: now });
    const next = cur + (target - from);
    if (next !== cur) { cur = next; onChange?.(mod(cur, N)); }
    kick();
  };
  wrap.addEventListener("pointerup", up);
  wrap.addEventListener("pointercancel", up);

  resize();
  const ro = new ResizeObserver(() => { resize(); draw(performance.now() / 1000); });
  ro.observe(wrap);
  const setVisible = (vis) => {
    const now = performance.now() / 1000;
    if (vis === L.visible) return;
    if (!vis) L.hiddenAt = now;
    else { const dt = now - L.hiddenAt; L.t0 += dt; L.fadeT0 += dt; L.lastT = now; }
    L.visible = vis;
    if (vis) kick();
  };
  document.addEventListener("visibilitychange", () => setVisible(document.visibilityState === "visible"));
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => { gls = createGL(canvas); texW = 0; resize(); kick(); });
  draw(performance.now() / 1000);

  return { next: () => go(cur + 1), prev: () => go(cur - 1), go: (i) => go(cur + (mod(i - cur + N / 2, N) - N / 2)), get index() { return mod(cur, N); } };
}
