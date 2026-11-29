/* =========================================================================
 * AyurGarbha — Fetus 3D Viewer
 * Studio-lit, subsurface-translucent amniotic realism + minimal clinical HUD.
 *
 *   import { initFetus3D } from './fetus-3d-viewer.js';
 *   const viewer = initFetus3D(el, 4, 'hi', (hotspot) => {...});
 *   viewer.setMonth(5); viewer.setLang('en'); viewer.dispose();
 * ========================================================================= */
import * as THREE from '../vendor/three.module.js';
import { UI_TEXT, MONTHS, PARAMS, HOTSPOTS } from './fetus-data.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const SAC_R = 2.55;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const wrapPi = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};

/* Cubic Hermite (Catmull-Rom tangents) through [t, value] keys */
function keyInterp(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const t0 = keys[i][0], t1 = keys[i + 1][0], v0 = keys[i][1], v1 = keys[i + 1][1];
  const h = t1 - t0;
  const s = (t - t0) / h;
  const m0 = i > 0 ? (v1 - keys[i - 1][1]) / (t1 - keys[i - 1][0]) : (v1 - v0) / h;
  const m1 = i < n - 2 ? (keys[i + 2][1] - v0) / (keys[i + 2][0] - t0) : (v1 - v0) / h;
  const s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * v0 + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * v1 + (s3 - s2) * h * m1;
}

const BODY_KEYS = [[0, 0.03], [0.06, 0.2], [0.22, 0.27], [0.5, 0.29], [0.74, 0.25], [0.9, 0.16], [1, 0.11]];
const ARM_KEYS = [[0, 0.1], [0.28, 0.092], [0.6, 0.066], [1, 0.048]];
const LEG_KEYS = [[0, 0.12], [0.25, 0.11], [0.6, 0.075], [1, 0.055]];

/* ------------------------------------------------------------------ */
/* Procedural tube (re-usable, updated in place every frame)          */
/* ------------------------------------------------------------------ */
function createTube(nTub, nRad) {
  const stride = nRad + 1;
  const count = (nTub + 1) * stride;
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  const nor = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  nor.setUsage(THREE.DynamicDrawUsage);
  const uv = new Float32Array(count * 2);
  const idx = [];
  for (let i = 0; i < nTub; i++) {
    for (let j = 0; j < nRad; j++) {
      const a = i * stride + j, b = a + stride, c = b + 1, d = a + 1;
      idx.push(a, d, b, b, d, c);
    }
  }
  for (let i = 0; i <= nTub; i++) {
    for (let j = 0; j <= nRad; j++) {
      uv[(i * stride + j) * 2] = j / nRad;
      uv[(i * stride + j) * 2 + 1] = i / nTub;
    }
  }
  geo.setIndex(idx);
  geo.setAttribute('position', pos);
  geo.setAttribute('normal', nor);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.boundingSphere = new THREE.Sphere(new V3(), 60);
  geo.userData.nTub = nTub;
  geo.userData.nRad = nRad;
  geo.userData.pts = Array.from({ length: nTub + 1 }, () => new V3());
  geo.userData.tans = Array.from({ length: nTub + 1 }, () => new V3());
  return geo;
}

const _fN = new V3(), _fB = new V3(), _hx = { a: 0, r: 0 };
function updateTube(geo, curve, radiusFn, helix) {
  const { nTub, nRad, pts, tans } = geo.userData;
  const stride = nRad + 1;
  const pos = geo.attributes.position.array;
  for (let i = 0; i <= nTub; i++) curve.getPoint(i / nTub, pts[i]);
  for (let i = 0; i <= nTub; i++) {
    tans[i].subVectors(pts[Math.min(i + 1, nTub)], pts[Math.max(i - 1, 0)]).normalize();
  }
  _fN.set(0, 0, 1);
  if (Math.abs(_fN.dot(tans[0])) > 0.9) _fN.set(0, 1, 0);
  _fN.addScaledVector(tans[0], -_fN.dot(tans[0])).normalize();
  for (let i = 0; i <= nTub; i++) {
    const T = tans[i];
    if (i > 0) _fN.addScaledVector(T, -_fN.dot(T)).normalize();
    _fB.crossVectors(T, _fN);
    const u = i / nTub;
    let cx = pts[i].x, cy = pts[i].y, cz = pts[i].z;
    if (helix) {
      helix(u, _hx);
      const ca = Math.cos(_hx.a), sa = Math.sin(_hx.a);
      cx += (_fN.x * ca + _fB.x * sa) * _hx.r;
      cy += (_fN.y * ca + _fB.y * sa) * _hx.r;
      cz += (_fN.z * ca + _fB.z * sa) * _hx.r;
    }
    for (let j = 0; j <= nRad; j++) {
      const a = (j / nRad) * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      const r = radiusFn(u, a);
      const o = (i * stride + j) * 3;
      pos[o] = cx + (_fN.x * ca + _fB.x * sa) * r;
      pos[o + 1] = cy + (_fN.y * ca + _fB.y * sa) * r;
      pos[o + 2] = cz + (_fN.z * ca + _fB.z * sa) * r;
    }
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  const nn = geo.attributes.normal.array;
  for (let i = 0; i <= nTub; i++) {
    const a = i * stride * 3, b = (i * stride + nRad) * 3;
    const x = nn[a] + nn[b], y = nn[a + 1] + nn[b + 1], z = nn[a + 2] + nn[b + 2];
    const l = Math.hypot(x, y, z) || 1;
    nn[a] = nn[b] = x / l;
    nn[a + 1] = nn[b + 1] = y / l;
    nn[a + 2] = nn[b + 2] = z / l;
  }
  geo.attributes.normal.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* Procedural textures                                                */
/* ------------------------------------------------------------------ */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makeGlowTexture() {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSkinBumpTexture() {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 2 + Math.random() * 7;
    const v = 100 + Math.random() * 56;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(${v},${v},${v},0.5)`);
    grd.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

function makePlacentaTexture() {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#6a1c28';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 170; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 22 + Math.random() * 60;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const l = 30 + Math.random() * 18;
    grd.addColorStop(0, `hsla(352,62%,${l + 8}%,0.55)`);
    grd.addColorStop(0.75, `hsla(350,60%,${l - 6}%,0.3)`);
    grd.addColorStop(1, 'hsla(350,70%,12%,0.0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  // cotyledon fissures
  g.strokeStyle = 'rgba(40,6,14,0.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    g.beginPath();
    let x = Math.random() * S, y = Math.random() * S;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (Math.random() - 0.5) * 70;
      y += (Math.random() - 0.5) * 70;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // chorionic vessels radiating from the cord insertion
  g.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    let x = S / 2, y = S / 2;
    let a = Math.random() * TAU;
    g.strokeStyle = i % 2 ? 'rgba(206,120,150,0.55)' : 'rgba(150,120,190,0.45)';
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      a += (Math.random() - 0.5) * 0.7;
      x += Math.cos(a) * 28;
      y += Math.sin(a) * 28;
      g.lineTo(x, y);
      g.lineWidth = Math.max(0.6, 3.2 - k * 0.3);
    }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* Studio-light environment (soft-boxes) baked to PMREM for glossy reflections */
function buildEnvironment(renderer) {
  const envScene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(50, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader:
        'varying vec3 vD; void main(){ float h = vD.y*0.5+0.5; vec3 c = mix(vec3(0.10,0.025,0.035), vec3(0.42,0.26,0.22), smoothstep(0.0,1.0,h)); gl_FragColor = vec4(c,1.0); }',
    })
  );
  envScene.add(sky);
  const box = (x, y, z, w, h, col) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };
  box(-7, 7, 7, 4.5, 4.5, new THREE.Color(5, 4, 3.1)); // warm key softbox
  box(8, 3, -8, 2.5, 8, new THREE.Color(4.5, 3, 1.1)); // golden rim strip
  box(9, -2, 6, 4, 4, new THREE.Color(1.8, 0.7, 0.8)); // rose fill
  box(0, 12, 0, 6, 6, new THREE.Color(1.6, 1.4, 1.3)); // overhead
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(envScene, 0.03);
  pm.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
  envScene.traverse((o) => {
    if (o !== sky && o.isMesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  return rt;
}

/* ------------------------------------------------------------------ */
/* Shaders                                                            */
/* ------------------------------------------------------------------ */
const WOMB_VERT = `
varying vec3 vDir;
void main(){
  vDir = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const WOMB_FRAG = `
varying vec3 vDir;
uniform vec2 uRes;
uniform float uTime;
float hash(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5; float s = 0.0; for(int i=0;i<4;i++){ s += a*noise(p); p *= 2.03; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  vec2 q = gl_FragCoord.xy / uRes - 0.5;
  q.x *= uRes.x / uRes.y;
  float r = length(q);
  float glow = smoothstep(0.95, 0.0, r);
  vec3 deep = vec3(0.045, 0.006, 0.014);
  vec3 mid  = vec3(0.20, 0.034, 0.045);
  vec3 warm = vec3(0.5, 0.14, 0.08);
  vec3 col = mix(deep, mid, smoothstep(0.95, 0.12, r));
  col = mix(col, warm, pow(glow, 3.0) * 0.5);
  float m = fbm(d * 3.5 + vec3(0.0, uTime * 0.01, 0.0));
  col *= 0.7 + 0.6 * m;
  float v1 = 1.0 - abs(2.0 * fbm(d * 7.0 + 3.1) - 1.0);
  float v2 = 1.0 - abs(2.0 * fbm(d * 15.0 + 9.7) - 1.0);
  float vein = smoothstep(0.93, 0.995, v1) * 0.9 + smoothstep(0.95, 0.998, v2) * 0.5;
  col += vec3(0.3, 0.045, 0.06) * vein * (0.45 + glow * 0.9);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const PARTICLE_VERT = `
attribute float aSize;
attribute float aPhase;
uniform float uPx;
uniform float uTime;
uniform float uScale;
varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uPx * uScale / max(0.1, -mv.z);
  vA = 0.55 + 0.45 * sin(uTime * 1.3 + aPhase * 6.2831);
}`;
const PARTICLE_FRAG = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uBokeh;
varying float vA;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float disc = smoothstep(1.0, 0.75, d) * 0.3;
  float rim = smoothstep(0.55, 0.85, d) * smoothstep(1.0, 0.88, d) * 0.55;
  float core = smoothstep(0.45, 0.0, d) * 0.55;
  float bokeh = disc + rim + core;
  float glow = smoothstep(1.0, 0.0, d);
  glow = glow * glow;
  float a = mix(glow, bokeh, uBokeh) * vA * uOpacity;
  gl_FragColor = vec4(uColor * 1.35, a);
  #include <colorspace_fragment>
}`;

const XRAY_VERT = `
varying vec3 vN; varying vec3 vV;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const XRAY_FRAG = `
uniform vec3 uColA; uniform vec3 uColB; uniform float uOp;
varying vec3 vN; varying vec3 vV;
void main(){
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
  vec3 c = mix(uColA, uColB, f);
  gl_FragColor = vec4(c * (0.55 + 1.2 * f), uOp * (0.3 + 0.7 * f));
  #include <colorspace_fragment>
}`;

/* ================================================================== */
/*                         MAIN ENTRY POINT                           */
/* ================================================================== */
export function initFetus3D(containerElement, initialMonth = 1, lang = 'en', onHotspotSelect) {
  const container = containerElement;
  if (!container) throw new Error('initFetus3D: containerElement is required');

  let month = clamp(Math.round(initialMonth) || 1, 1, 9);
  let language = lang === 'hi' ? 'hi' : 'en';
  let disposed = false;

  /* ---------- DOM ---------- */
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-f3d', '');
  styleEl.textContent = VIEWER_CSS;
  document.head.appendChild(styleEl);

  const prevPosition = container.style.position;
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';

  const root = document.createElement('div');
  root.className = 'f3d-root';
  container.appendChild(root);

  const canvas = document.createElement('canvas');
  root.appendChild(canvas);
  const pinsLayer = document.createElement('div');
  pinsLayer.className = 'f3d-pins';
  root.appendChild(pinsLayer);
  const chip = document.createElement('div');
  chip.className = 'f3d-chip';
  root.appendChild(chip);
  const hint = document.createElement('div');
  hint.className = 'f3d-hint';
  root.appendChild(hint);
  const zoomHint = document.createElement('div');
  zoomHint.className = 'f3d-zoom-hint';
  zoomHint.style.cssText = 'position:absolute;right:10px;bottom:8px;z-index:4;font-size:10.5px;color:rgba(255,244,230,0.82);background:rgba(20,15,26,0.52);padding:3px 8px;border-radius:99px;pointer-events:none;max-width:90%;text-align:right;';
  root.appendChild(zoomHint);
  const card = document.createElement('div');
  card.className = 'f3d-card';
  card.setAttribute('role', 'dialog');
  root.appendChild(card);

  /* ---------- Renderer / scene / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor(0x14040a, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 150);
  scene.add(camera);

  const envRT = buildEnvironment(renderer);
  scene.environment = envRT.texture;

  // Studio lights ride with the camera so the subject is always beautifully lit
  const keyLight = new THREE.DirectionalLight(0xffe4cc, 1.5);
  keyLight.position.set(-4, 5, 4);
  const rimLight = new THREE.DirectionalLight(0xffb866, 1.1);
  rimLight.position.set(5, 2, -6);
  const fillLight = new THREE.DirectionalLight(0xffa8b8, 0.35);
  fillLight.position.set(5, -2, 3);
  camera.add(keyLight, rimLight, fillLight);
  scene.add(keyLight.target, rimLight.target, fillLight.target);
  scene.add(new THREE.HemisphereLight(0xffd9c4, 0x4a0f1c, 0.3));

  const glowTex = makeGlowTexture();
  const skinBump = makeSkinBumpTexture();
  const disposables = [glowTex, skinBump, envRT];

  /* ---------- Uterine backdrop ---------- */
  const wombMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 } },
    vertexShader: WOMB_VERT,
    fragmentShader: WOMB_FRAG,
  });
  const womb = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 24), wombMat);
  womb.renderOrder = -100;
  womb.frustumCulled = false;
  scene.add(womb);

  /* ---------- World groups ---------- */
  const world = new THREE.Group();
  scene.add(world);
  const floater = new THREE.Group();
  world.add(floater);

  /* ---------- Amniotic sac ---------- */
  const sacMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2aea6,
    metalness: 0,
    roughness: 0.03,
    transmission: 0.88,
    thickness: 1.2,
    ior: 1.38,
    attenuationColor: new THREE.Color(0xffc9b0),
    attenuationDistance: 7,
    clearcoat: 0.5,
    clearcoatRoughness: 0.05,
    specularIntensity: 0.6,
    envMapIntensity: 0.55,
    depthWrite: false,
  });
  sacMat.onBeforeCompile = (shader) => {
    shader.uniforms.uRose = { value: new THREE.Color(0xff8fa8) };
    shader.uniforms.uGold = { value: new THREE.Color(0xffc660) };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRose;\nuniform vec3 uGold;')
      .replace(
        '#include <opaque_fragment>',
        `float fresRim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.0);
         vec3 rimCol = mix(uRose, uGold, 0.5 + 0.5 * normal.y);
         outgoingLight += rimCol * fresRim * 0.6;
         #include <opaque_fragment>`
      );
  };
  const sac = new THREE.Mesh(new THREE.SphereGeometry(SAC_R, 96, 64), sacMat);
  sac.renderOrder = 2;
  world.add(sac);

  /* ---------- Fetal skin materials ---------- */
  const skinUniforms = { uSssCol: { value: new THREE.Color(0xff6a4a) }, uSssAmt: { value: 0.4 } };
  const skin = new THREE.MeshPhysicalMaterial({
    color: 0xf4c7ac,
    roughness: 0.32,
    metalness: 0,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xffd1b3),
    sheenRoughness: 0.4,
    clearcoat: 0.15,
    clearcoatRoughness: 0.5,
    bumpMap: skinBump,
    bumpScale: 0.35,
    envMapIntensity: 0.45,
    emissive: new THREE.Color(0xff3a22),
    emissiveIntensity: 0,
  });
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.uSssCol = skinUniforms.uSssCol;
    shader.uniforms.uSssAmt = skinUniforms.uSssAmt;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSssCol;\nuniform float uSssAmt;')
      .replace(
        '#include <opaque_fragment>',
        `float sssF = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.2);
         outgoingLight += uSssCol * sssF * uSssAmt;
         #include <opaque_fragment>`
      );
  };
  const lidMat = new THREE.MeshPhysicalMaterial({ color: 0xe9a597, roughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color(0xffc0b0), envMapIntensity: 0.8 });
  const lipMat = new THREE.MeshPhysicalMaterial({ color: 0xd9807f, roughness: 0.33, clearcoat: 0.4, envMapIntensity: 0.8 });
  const lashMat = new THREE.MeshBasicMaterial({ color: 0x6b4640 });
  const eyeSpotMat = new THREE.MeshPhysicalMaterial({ color: 0x120608, roughness: 0.1, clearcoat: 1 });
  disposables.push(skin, lidMat, lipMat, lashMat, eyeSpotMat, sacMat, wombMat);

  /* ---------- Fetus rig ---------- */
  const rig = new THREE.Group();
  floater.add(rig);
  const anchors = {};
  const mkAnchor = (name, parent = rig) => {
    const o = new THREE.Object3D();
    parent.add(o);
    anchors[name] = o;
    return o;
  };

  // Spine / torso
  const SP_N = 26;
  const sp = {
    P: Array.from({ length: SP_N }, () => new V3()),
    T: Array.from({ length: SP_N }, () => new V3()),
    N: Array.from({ length: SP_N }, () => new V3()),
  };
  const spineCurve = new THREE.CatmullRomCurve3(sp.P, false, 'catmullrom', 0.5);
  const bodyGeo = createTube(44, 20);
  const bodyMesh = new THREE.Mesh(bodyGeo, skin);
  bodyMesh.frustumCulled = false;
  rig.add(bodyMesh);

  // Head
  const headGroup = new THREE.Group();
  rig.add(headGroup);
  anchors.head = headGroup;
  const headGeo = new THREE.SphereGeometry(1, 64, 48);
  (function deformHead() {
    const p = headGeo.attributes.position;
    const g = (x, y, z, cx, cy, cz, s) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (2 * s * s));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let r = 1;
      r += 0.09 * g(x, y, z, 0.75, 0.45, 0, 0.5);
      r += 0.07 * (g(x, y, z, 0.7, -0.3, 0.55, 0.4) + g(x, y, z, 0.7, -0.3, -0.55, 0.4));
      r += 0.06 * g(x, y, z, 0.9, -0.7, 0, 0.35);
      r -= 0.045 * (g(x, y, z, 0.88, 0.15, 0.38, 0.22) + g(x, y, z, 0.88, 0.15, -0.38, 0.22));
      if (x < 0) r *= 1.07;
      p.setXYZ(i, x * r, y * r * 0.98, z * r * 0.9);
    }
    p.needsUpdate = true;
  })();
  const headMesh = new THREE.Mesh(headGeo, skin);
  headGroup.add(headMesh);

  const faceGroup = new THREE.Group();
  headGroup.add(faceGroup);
  const unitSphere = new THREE.SphereGeometry(1, 20, 14);
  const nose = new THREE.Mesh(unitSphere, skin);
  nose.position.set(0.98, -0.1, 0);
  nose.scale.set(0.13, 0.12, 0.09);
  const mouth = new THREE.Mesh(unitSphere, lipMat);
  mouth.position.set(0.93, -0.43, 0);
  mouth.scale.set(0.05, 0.025, 0.13);
  faceGroup.add(nose, mouth);
  const earGroup = new THREE.Group();
  headGroup.add(earGroup);
  [1, -1].forEach((s) => {
    const ear = new THREE.Mesh(unitSphere, skin);
    ear.position.set(-0.05, -0.05, s * 0.98);
    ear.scale.set(0.11, 0.17, 0.045);
    ear.rotation.x = -s * 0.2;
    earGroup.add(ear);
  });
  const lidGroup = new THREE.Group();
  headGroup.add(lidGroup);
  const lashGeo = new THREE.TorusGeometry(0.1, 0.007, 6, 18, Math.PI);
  [1, -1].forEach((s) => {
    const lid = new THREE.Mesh(unitSphere, lidMat);
    lid.position.set(0.89, 0.13, s * 0.34);
    lid.scale.set(0.07, 0.055, 0.13);
    const lash = new THREE.Mesh(lashGeo, lashMat);
    lash.position.set(0.95, 0.13, s * 0.34);
    lash.rotation.set(0, Math.PI / 2, Math.PI);
    lidGroup.add(lid, lash);
  });
  const eyeSpotGroup = new THREE.Group();
  headGroup.add(eyeSpotGroup);
  [1, -1].forEach((s) => {
    const e = new THREE.Mesh(unitSphere, eyeSpotMat);
    e.position.set(0.86, 0.16, s * 0.45);
    e.scale.setScalar(0.1);
    eyeSpotGroup.add(e);
  });
  const mkHeadAnchor = (name, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    headGroup.add(o);
    anchors[name] = o;
  };
  mkHeadAnchor('brain', -0.05, 0.62, 0.3);
  mkHeadAnchor('face', 1.02, 0.02, 0);
  mkHeadAnchor('ear', -0.05, -0.05, 1.05);
  mkHeadAnchor('cheek', 0.72, -0.32, 0.72);

  // Hands & feet
  const fingerGeo = new THREE.CapsuleGeometry(0.0105, 0.04, 4, 8);
  fingerGeo.rotateZ(Math.PI / 2);
  const toeGeo = new THREE.SphereGeometry(1, 12, 10);
  function makeHand() {
    const g = new THREE.Group();
    const palm = new THREE.Mesh(unitSphere, skin);
    palm.scale.set(0.07, 0.024, 0.055);
    palm.position.x = 0.045;
    g.add(palm);
    const fg = new THREE.Group();
    g.add(fg);
    const lens = [0.8, 1.15, 1.3, 1.15, 0.85];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(fingerGeo, skin);
      f.scale.x = lens[i];
      f.position.set(0.085 + 0.03 * lens[i], 0, (i - 2) * 0.021);
      f.rotation.y = (i - 2) * 0.13;
      fg.add(f);
    }
    g.userData.palm = palm;
    g.userData.fingers = fg;
    rig.add(g);
    return g;
  }
  function makeFoot() {
    const g = new THREE.Group();
    const sole = new THREE.Mesh(unitSphere, skin);
    sole.scale.set(0.1, 0.034, 0.05);
    sole.position.x = 0.06;
    g.add(sole);
    const fg = new THREE.Group();
    g.add(fg);
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(toeGeo, skin);
      t.scale.setScalar(0.0185 - Math.abs(i - 1) * 0.0022);
      t.position.set(0.152 - Math.abs(i - 1) * 0.008, 0, (i - 2) * 0.022);
      fg.add(t);
    }
    g.userData.palm = sole;
    g.userData.fingers = fg;
    rig.add(g);
    return g;
  }
  anchors.handR = makeHand();
  anchors.handL = makeHand();
  anchors.footR = makeFoot();
  anchors.footL = makeFoot();

  // Limbs
  const mkLimb = () => {
    const geo = createTube(18, 12);
    const mesh = new THREE.Mesh(geo, skin);
    mesh.frustumCulled = false;
    rig.add(mesh);
    const curve = new THREE.CatmullRomCurve3([new V3(), new V3(), new V3(), new V3()], false, 'catmullrom', 0.5);
    return { geo, mesh, curve };
  };
  const limbs = { armR: mkLimb(), armL: mkLimb(), legR: mkLimb(), legL: mkLimb() };
  mkAnchor('core');
  mkAnchor('navel');
  mkAnchor('belly');
  mkAnchor('heart');
  mkAnchor('lungs');
  mkAnchor('kneeR');
  mkAnchor('kneeL');
  const navelNormal = new V3(1, 0, 0);

  // Heart (solid + x-ray ghost)
  const heartMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2162e,
    roughness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.2,
    emissive: new THREE.Color(0xff3a1a),
    emissiveIntensity: 0.5,
    envMapIntensity: 1,
  });
  const vesselRedMat = new THREE.MeshPhysicalMaterial({ color: 0xd8344a, roughness: 0.3, clearcoat: 0.8, emissive: 0x6a0a14, emissiveIntensity: 0.4 });
  const vesselBlueMat = new THREE.MeshPhysicalMaterial({ color: 0x6a5fb0, roughness: 0.3, clearcoat: 0.8, emissive: 0x20184a, emissiveIntensity: 0.4 });
  const ghostMat = new THREE.ShaderMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uColA: { value: new THREE.Color(0xff2a3c) },
      uColB: { value: new THREE.Color(0xffc566) },
      uOp: { value: 0.3 },
    },
    vertexShader: XRAY_VERT,
    fragmentShader: XRAY_FRAG,
  });
  disposables.push(heartMat, vesselRedMat, vesselBlueMat, ghostMat);

  function buildHeart(mats) {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      g.add(m);
      return m;
    };
    const sph = new THREE.SphereGeometry(1, 28, 20);
    add(sph, mats.body, 0.13, -0.18, 0, 0.33, 0.45, 0.31);
    add(sph, mats.body, -0.1, -0.12, 0, 0.36, 0.52, 0.34);
    add(sph, mats.body, 0.22, 0.26, 0, 0.2, 0.17, 0.18);
    add(sph, mats.body, -0.2, 0.28, 0, 0.21, 0.17, 0.18);
    const tube = (pts, r, mat) => {
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), 16, r, 10, false);
      g.add(new THREE.Mesh(geo, mat));
    };
    tube([[-0.05, 0.3, 0], [-0.05, 0.55, 0], [-0.2, 0.72, 0], [-0.4, 0.55, 0]], 0.075, mats.red);
    tube([[0.1, 0.3, 0.05], [0.15, 0.55, 0.1], [0.32, 0.68, 0.1]], 0.058, mats.blue);
    tube([[0.34, 0.25, 0], [0.34, 0.62, -0.02]], 0.062, mats.blue);
    return g;
  }
  const heartSolid = buildHeart({ body: heartMat, red: vesselRedMat, blue: vesselBlueMat });
  const heartGhost = buildHeart({ body: ghostMat, red: ghostMat, blue: ghostMat });
  heartGhost.traverse((o) => { if (o.isMesh) o.renderOrder = 15; });
  rig.add(heartSolid, heartGhost);

  // Skeleton silhouette (spine + ribs) — additive x-ray gold
  const skelMat = new THREE.MeshBasicMaterial({
    color: 0xffe0aa,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
  });
  disposables.push(skelMat);
  const skelGroup = new THREE.Group();
  rig.add(skelGroup);
  const ribGeo = new THREE.TorusGeometry(1, 0.026, 6, 28, Math.PI * 1.44);
  const vertGeo = new THREE.SphereGeometry(0.02, 10, 8);
  const ribs = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(ribGeo, skelMat);
    m.renderOrder = 14;
    m.userData.t = 0.46 + i * 0.05;
    m.userData.arc = Math.PI * 0.28;
    skelGroup.add(m);
    ribs.push(m);
  }
  const verts = [];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(vertGeo, skelMat);
    m.renderOrder = 14;
    m.userData.t = 0.12 + i * 0.056;
    skelGroup.add(m);
    verts.push(m);
  }

  /* ---------- Kalala (Month 1) ---------- */
  const kalalaGroup = new THREE.Group();
  floater.add(kalalaGroup);
  anchors.kalala = kalalaGroup;
  const cellMats = [];
  const cells = [];
  (function buildKalala() {
    const geo = new THREE.SphereGeometry(1, 40, 28);
    const mk = () => {
      const m = new THREE.MeshPhysicalMaterial({
        color: 0xfff1d2,
        roughness: 0.16,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        iridescence: 1,
        iridescenceIOR: 1.4,
        sheen: 1,
        sheenColor: new THREE.Color(0xffe0a0),
        emissive: new THREE.Color(0xffb347),
        emissiveIntensity: 0.35,
        envMapIntensity: 1.6,
      });
      cellMats.push(m);
      return m;
    };
    const place = (x, y, z, r) => {
      const c = new THREE.Mesh(geo, mk());
      c.position.set(x, y, z);
      c.userData.r = r;
      c.userData.p = Math.random() * TAU;
      c.scale.setScalar(r);
      kalalaGroup.add(c);
      cells.push(c);
    };
    const n = 12;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const th = i * 2.399963;
      place(Math.cos(th) * rad * 0.34, y * 0.34, Math.sin(th) * rad * 0.34, 0.2 + (i % 3) * 0.015);
    }
    place(0.1, 0.08, 0.06, 0.2);
    place(-0.1, -0.08, 0.1, 0.19);
    place(0.02, 0.1, -0.12, 0.19);
    place(-0.05, -0.02, -0.04, 0.2);
    disposables.push(geo);
  })();
  mkAnchor('fluid', world);
  anchors.fluid.position.set(-0.25, 0.55, 0.8).normalize().multiplyScalar(SAC_R * 0.97);

  /* ---------- Placenta & umbilical cord ---------- */
  const placDir = new V3(0.8, -0.52, -0.1).normalize();
  const placTex = makePlacentaTexture();
  disposables.push(placTex);
  const placGeo = new THREE.SphereGeometry(1, 72, 36);
  (function shapePlacenta() {
    const p = placGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ph = Math.atan2(z, x);
      const k = 1 + 0.08 * Math.sin(3 * ph + 1) + 0.05 * Math.sin(5 * ph + 2);
      const lobes = 1 + 0.035 * Math.sin(x * 9) * Math.sin(z * 9);
      p.setXYZ(i, x * k, y * lobes, z * k);
    }
    p.needsUpdate = true;
    placGeo.computeVertexNormals();
  })();
  const placMat = new THREE.MeshPhysicalMaterial({
    map: placTex,
    bumpMap: placTex,
    bumpScale: 2.2,
    roughness: 0.55,
    clearcoat: 0.45,
    clearcoatRoughness: 0.35,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xff8a8a),
    envMapIntensity: 0.7,
  });
  disposables.push(placMat);
  const placenta = new THREE.Mesh(placGeo, placMat);
  placenta.position.copy(placDir).multiplyScalar(SAC_R + 0.22);
  placenta.quaternion.setFromUnitVectors(new V3(0, 1, 0), placDir);
  world.add(placenta);

  const cordMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4e6dc,
    roughness: 0.28,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
    sheen: 1,
    sheenColor: new THREE.Color(0xffd9e6),
    iridescence: 0.5,
    iridescenceIOR: 1.3,
    envMapIntensity: 1,
  });
  const strandMatA = cordMat.clone();
  strandMatA.color.set(0xf2d4de);
  const strandMatB = cordMat.clone();
  strandMatB.color.set(0xdfe3f2);
  disposables.push(cordMat, strandMatA, strandMatB);
  const cordGeo = createTube(140, 18);
  const strandGeoA = createTube(140, 8);
  const strandGeoB = createTube(140, 8);
  const cordMesh = new THREE.Mesh(cordGeo, cordMat);
  const strandA = new THREE.Mesh(strandGeoA, strandMatA);
  const strandB = new THREE.Mesh(strandGeoB, strandMatB);
  [cordMesh, strandA, strandB].forEach((m) => {
    m.frustumCulled = false;
    world.add(m);
  });
  const cordPts = Array.from({ length: 7 }, () => new V3());
  const cordCurve = new THREE.CatmullRomCurve3(cordPts, false, 'centripetal');
  mkAnchor('cord', world);

  /* ---------- Particles: Prana (bokeh) + Ojas stream ---------- */
  function makeParticles(count, color, bokeh, scale, depthTest) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const phase = new Float32Array(count);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.boundingSphere = new THREE.Sphere(new V3(), 60);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: 1 },
        uBokeh: { value: bokeh },
        uPx: { value: renderer.getPixelRatio() },
        uTime: { value: 0 },
        uScale: { value: scale },
      },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    disposables.push(geo, mat);
    return { pts, geo, mat, pos, size, phase, count };
  }
  const prana = makeParticles(110, 0xffc766, 1, 150, true);
  prana.pts.renderOrder = 6;
  const pranaVel = new Float32Array(prana.count * 3);
  for (let i = 0; i < prana.count; i++) {
    const r = SAC_R * 0.92 * Math.cbrt(Math.random());
    const th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1);
    prana.pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    prana.pos[i * 3 + 1] = r * Math.cos(ph);
    prana.pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    prana.size[i] = 0.15 + Math.random() * 0.5;
    prana.phase[i] = Math.random();
    pranaVel[i * 3] = (Math.random() - 0.5) * 0.12;
    pranaVel[i * 3 + 1] = 0.03 + Math.random() * 0.08;
    pranaVel[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
  }
  world.add(prana.pts);

  const ojas = makeParticles(130, 0xfff0c8, 0, 300, false);
  ojas.pts.renderOrder = 16;
  const ojasOff = new Float32Array(ojas.count * 3);
  for (let i = 0; i < ojas.count; i++) {
    ojas.size[i] = 0.35 + Math.random() * 0.7;
    ojas.phase[i] = Math.random();
    ojasOff[i * 3] = Math.random() - 0.5;
    ojasOff[i * 3 + 1] = Math.random() - 0.5;
    ojasOff[i * 3 + 2] = Math.random() - 0.5;
  }
  world.add(ojas.pts);
  const ojasPts = Array.from({ length: 6 }, () => new V3());
  const ojasCurve = new THREE.CatmullRomCurve3(ojasPts, false, 'centripetal');

  /* ---------- Glow sprites & aura ---------- */
  const mkSprite = (color, order = 20, depthTest = false) => {
    const m = new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest,
    });
    const s = new THREE.Sprite(m);
    s.renderOrder = order;
    s.visible = false;
    disposables.push(m);
    return s;
  };
  const heartGlow = mkSprite(0xff6a3c, 19);
  world.add(heartGlow);
  const auraSprite = mkSprite(0xffcf8a, 1, true);
  world.add(auraSprite);
  const kalalaHalo = mkSprite(0xffd27a, 3, true);
  world.add(kalalaHalo);
  const selGlows = Array.from({ length: 5 }, () => {
    const s = mkSprite(0xffd9a0, 21);
    world.add(s);
    return { sprite: s, level: 0, anchor: null };
  });

  /* ---------- Ripples (heart pulse waves / acoustic rings) ---------- */
  const rippleGeo = new THREE.RingGeometry(0.93, 1, 64);
  disposables.push(rippleGeo);
  const ripples = [];
  function spawnRipple(pos, color, size, life = 1.4, delay = 0) {
    let r = ripples.find((x) => !x.active);
    if (!r) {
      if (ripples.length >= 20) return;
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.renderOrder = 18;
      mesh.visible = false;
      world.add(mesh);
      disposables.push(mat);
      r = { mesh, mat, active: false, t: 0, life: 1, size: 1 };
      ripples.push(r);
    }
    r.active = true;
    r.t = -delay;
    r.life = life;
    r.size = size;
    r.mesh.position.copy(pos);
    r.mat.color.set(color);
    r.mesh.visible = false;
  }

  /* ---------- HUD arcs / focus rings ---------- */
  const hud = new THREE.Group();
  world.add(hud);
  const hudMat = (op) =>
    new THREE.MeshBasicMaterial({
      color: 0xffe0b8,
      transparent: true,
      opacity: op,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
  function arcRing(r, w, arcs, op) {
    const g = new THREE.Group();
    const mat = hudMat(op);
    disposables.push(mat);
    arcs.forEach(([s, l]) => {
      const geo = new THREE.RingGeometry(r - w / 2, r + w / 2, Math.max(8, Math.ceil(l * 28)), 1, s, l);
      disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 4;
      g.add(m);
    });
    hud.add(g);
    return g;
  }
  const ring1 = arcRing(2.95, 0.014, [[0.2, 1.6], [2.1, 1.1], [3.6, 1.9], [5.8, 0.35]], 0.55);
  const ring2 = arcRing(3.14, 0.009, [[0, 2.6], [3.0, 0.7], [4.1, 1.8]], 0.32);
  arcRing(2.78, 0.006, [[0, TAU]], 0.16);
  (function ticks() {
    const pos = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU;
      const major = i % 6 === 0;
      const r0 = 3.3, r1 = major ? 3.42 : 3.36;
      pos.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.LineBasicMaterial({
      color: 0xffe0b8,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const l = new THREE.LineSegments(g, m);
    l.renderOrder = 4;
    hud.add(l);
    disposables.push(g, m);
  })();

  /* ================================================================ */
  /*                          State                                   */
  /* ================================================================ */
  const cur = Object.assign({}, PARAMS[month]);
  let tgt = PARAMS[month];
  let time = 0;
  let beatPhase = 0;
  let beat = 0;
  let prevBeatPhase = 0;
  let heartAmp = 1;
  let kick = 0;
  let earTimer = 0;
  let ojasBoost = 1;
  let selected = null;

  // camera
  const orbit = {
    theta: 0.7, phi: 1.38, thetaT: 0.7, phiT: 1.38,
    vTheta: 0, vPhi: 0, dist: PARAMS[month].cam * 1.1, zoomMul: 1,
    target: new V3(), autoAim: 0, aimTheta: 0, focusDist: 0, fit: 1,
  };
  const _tmp = new V3(), _tmp2 = new V3(), _tmp3 = new V3(), _tmp4 = new V3();
  const _Z = new V3(0, 0, 1);
  const skinColA = new THREE.Color(0xe58f86), skinColB = new THREE.Color(0xf4c7ac), skinGold = new THREE.Color(0xf3be7c);
  const sheenA = new THREE.Color(0xffd1b3), sheenB = new THREE.Color(0xffe0a0);
  const lidTint = new THREE.Color(0xe08a86);

  /* ---------- Language / texts ---------- */
  function txt(o) { return o[language] || o.en; }

  function updateChip() {
    const m = MONTHS[month];
    chip.innerHTML = '';
    const a = document.createElement('span');
    a.className = 'f3d-chip-t';
    a.textContent = language === 'hi' ? `माह ${month} / 9` : `Month ${month} / 9`;
    chip.append(a);
  }

  /* ---------- Pins (disabled to avoid unverified clinical strings) ---------- */
  let pinObjs = [];
  function buildPins() {
    pinsLayer.innerHTML = '';
    pinObjs = [];
    return;
    (HOTSPOTS[month] || []).forEach((h, idx) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'f3d-pin';
      el.setAttribute('aria-label', txt(h.title));
      const inner = document.createElement('span');
      inner.className = 'f3d-pin-in';
      inner.style.animationDelay = 0.5 + idx * 0.12 + 's';
      if (h.reticle) {
        inner.insertAdjacentHTML(
          'beforeend',
          '<svg class="f3d-reticle" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18.5" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="1.5 4.5"/><path d="M22 1.5v5M22 37.5v5M1.5 22h5M37.5 22h5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>'
        );
      }
      inner.insertAdjacentHTML('beforeend', '<span class="f3d-ring"></span><span class="f3d-dot"></span><span class="f3d-label"></span>');
      inner.querySelector('.f3d-label').textContent = txt(h.title);
      el.appendChild(inner);
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        selectHotspot(h);
      });
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      pinsLayer.appendChild(el);
      pinObjs.push({ h, el, label: inner.querySelector('.f3d-label') });
    });
  }

  function refreshPinText() {
    pinObjs.forEach((p) => {
      p.label.textContent = txt(p.h.title);
      p.el.setAttribute('aria-label', txt(p.h.title));
    });
  }

  /* ---------- Card ---------- */
  function renderCard() {
    if (!selected) {
      card.classList.remove('is-open');
      hint.classList.remove('is-hidden');
      return;
    }
    const h = selected;
    const L = language;
    const mm = MONTHS[month];
    const other = L === 'hi' ? 'en' : 'hi';
    card.innerHTML = `
      <div class="f3d-card-head">
        <div class="f3d-card-titles">
          <div class="f3d-kicker"></div>
          <h3 class="f3d-title"></h3>
          <div class="f3d-sub"></div>
        </div>
        <div class="f3d-actions">
          <div class="f3d-seg" role="group" aria-label="Language">
            <button type="button" data-lang="hi" class="${L === 'hi' ? 'is-on' : ''}">हि</button>
            <button type="button" data-lang="en" class="${L === 'en' ? 'is-on' : ''}">EN</button>
          </div>
          <button type="button" class="f3d-x" data-act="close" aria-label="${UI_TEXT.close[L]}">×</button>
        </div>
      </div>
      <section class="f3d-sec f3d-modern">
        <h4>${UI_TEXT.modern[L]}</h4>
        <p class="f3d-p-modern"></p>
      </section>
      <section class="f3d-sec f3d-ayur">
        <h4>${UI_TEXT.ayur[L]}</h4>
        <span class="f3d-ref"></span>
        <p class="f3d-p-ayur"></p>
      </section>
      <p class="f3d-note">${UI_TEXT.note[L]}</p>`;
    card.querySelector('.f3d-kicker').textContent = `${UI_TEXT.month[L]} ${month} · ${mm.size[L]}`;
    card.querySelector('.f3d-title').textContent = h.title[L];
    card.querySelector('.f3d-sub').textContent = h.title[other];
    card.querySelector('.f3d-ref').textContent = h.ref;
    card.querySelector('.f3d-p-modern').textContent = h.modern[L];
    card.querySelector('.f3d-p-ayur').textContent = h.ayur[L];
    card.querySelector('[data-act=close]').addEventListener('click', () => deselect());
    card.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => api.setLang(b.dataset.lang)));
    card.scrollTop = 0;
    card.classList.add('is-open');
    hint.classList.add('is-hidden');
  }
  card.addEventListener('pointerdown', (e) => e.stopPropagation());
  card.addEventListener('wheel', (e) => e.stopPropagation());

  function updateTexts() {
    hint.textContent = language === 'hi'
      ? 'इस माह की जानकारी के लिए भ्रूण पर टैप करें'
      : "Tap the fetus for this month's information";
    zoomHint.textContent = language === 'hi'
      ? 'घुमाएँ: स्वाइप · ज़ूम: दो उँगलियों से पिंच / स्क्रॉल'
      : 'Rotate: swipe · Zoom: pinch / scroll';
    updateChip();
    refreshPinText();
    renderCard();
    root.lang = language === 'hi' ? 'hi' : 'en';
  }

  /* ---------- Selection ---------- */
  function anchorWorld(name, out) {
    const a = anchors[name];
    if (!a) return out.set(0, 0, 0);
    return a.getWorldPosition(out);
  }

  function emit(payload) {
    if (typeof onHotspotSelect === 'function') {
      try { onHotspotSelect(payload); } catch (err) { console.error(err); }
    }
  }

  function selectHotspot(h) {
    selected = h;
    pinObjs.forEach((p) => p.el.classList.toggle('is-active', p.h === h));
    // glow targets
    const list = h.glow || [h.anchor];
    selGlows.forEach((g, i) => {
      g.anchor = list[i] || null;
    });
    // camera aim
    anchorWorld(h.anchor, _tmp);
    const horiz = Math.hypot(_tmp.x, _tmp.z);
    if (horiz > 0.12) {
      const raw = Math.atan2(_tmp.x, _tmp.z);
      orbit.aimTheta = orbit.thetaT + wrapPi(raw - orbit.thetaT);
      orbit.autoAim = 2.6;
    } else {
      orbit.autoAim = 0;
    }
    orbit.focusDist = (h.focus || clamp(3.2 + cur.s * 1.7, 3.6, 5.8)) * lerp(1, orbit.fit, 0.45);
    orbit.zoomMul = 1;
    orbit.vTheta = orbit.vPhi = 0;
    // special FX
    if (h.fx === 'kick') kick = 1;
    if (h.fx === 'ear') earTimer = 0;
    if (h.fx === 'heart') {
      anchorWorld('heart', _tmp);
      spawnRipple(_tmp, 0xff6a50, 1.1, 1.2);
      spawnRipple(_tmp, 0xffc566, 1.6, 1.6, 0.18);
    }
    anchorWorld(h.anchor, _tmp);
    spawnRipple(_tmp, 0xffe2b0, 0.55, 1.1);
    renderCard();
    const sp2 = projectToScreen(_tmp);
    emit({
      month,
      id: h.id,
      anchor: h.anchor,
      title: h.title,
      reference: h.ref,
      modern: h.modern,
      ayurveda: h.ayur,
      lang: language,
      screen: sp2,
    });
  }

  function deselect(silent) {
    if (!selected) return;
    selected = null;
    pinObjs.forEach((p) => p.el.classList.remove('is-active'));
    selGlows.forEach((g) => { g.anchor = null; });
    orbit.autoAim = 0;
    orbit.zoomMul = 1;
    renderCard();
    if (!silent) emit(null);
  }

  /* ---------- Resize ---------- */
  const _size = new THREE.Vector2();
  function resize() {
    const w = container.clientWidth || 320;
    const h = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // narrow/portrait screens: back the camera off so the bubble stays inside the frame
    orbit.fit = Math.max(1, 0.95 / camera.aspect);
    camera.updateProjectionMatrix();
    renderer.getDrawingBufferSize(_size);
    wombMat.uniforms.uRes.value.copy(_size);
    prana.mat.uniforms.uPx.value = renderer.getPixelRatio();
    ojas.mat.uniforms.uPx.value = renderer.getPixelRatio();
    if (selected) orbit.focusDist = (selected.focus || clamp(3.2 + cur.s * 1.7, 3.6, 5.8)) * lerp(1, orbit.fit, 0.45);
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(container);
  window.addEventListener('resize', resize);

  /* ---------- Input: orbit / pinch / wheel / tap ---------- */
  const pointers = new Map();
  let dragging = false, moved = false, downX = 0, downY = 0, lastMoveT = 0, pinchDist = 0;

  function onPointerDown(e) {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbit.autoAim = 0;
    if (pointers.size === 1) {
      dragging = true;
      moved = false;
      downX = e.clientX;
      downY = e.clientY;
      orbit.vTheta = orbit.vPhi = 0;
      lastMoveT = performance.now();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      moved = true;
    }
  }
  function onPointerMove(e) {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 1) {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 10) moved = true;
      if (!moved) return;
      const now = performance.now();
      const dtm = Math.max(0.008, (now - lastMoveT) / 1000);
      lastMoveT = now;
      const rotK = 0.0072;
      orbit.thetaT -= dx * rotK;
      orbit.phiT = clamp(orbit.phiT - dy * rotK * 0.85, 0.3, Math.PI - 0.3);
      orbit.vTheta = lerp(orbit.vTheta, (-dx * rotK) / dtm, 0.45);
      orbit.vPhi = lerp(orbit.vPhi, (-dy * rotK * 0.85) / dtm, 0.45);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0 && d > 0) orbit.zoomMul = clamp(orbit.zoomMul * (pinchDist / d), 0.4, 1.7);
      pinchDist = d;
    }
  }
  function onPointerUp(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    try { canvas.releasePointerCapture?.(e.pointerId); } catch (_) { /* noop */ }
    if (pointers.size === 0) {
      dragging = false;
      if (!moved) {
        if (selected) deselect();
        if (typeof onHotspotSelect === 'function') {
          try { onHotspotSelect({ type: 'fetus-tap', month }); } catch (_) {}
        }
      }
      if (performance.now() - lastMoveT > 90) orbit.vTheta = orbit.vPhi = 0;
    } else if (pointers.size === 1) {
      pinchDist = 0;
    }
  }
  function onWheel(e) {
    e.preventDefault();
    orbit.zoomMul = clamp(orbit.zoomMul * Math.exp(e.deltaY * 0.0011), 0.4, 1.7);
  }
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  /* ================================================================ */
  /*                      Per-frame updates                           */
  /* ================================================================ */
  function updateParams(dt) {
    const k = 1 - Math.exp(-dt * 2.4);
    for (const key in tgt) cur[key] += (tgt[key] - cur[key]) * k;
  }

  function updateBeat(dt) {
    prevBeatPhase = beatPhase;
    beatPhase += (dt * cur.bpm) / 60;
    if (beatPhase >= 1) beatPhase -= Math.floor(beatPhase);
    beat = Math.exp(-(((beatPhase - 0.08) * 10) ** 2)) + 0.55 * Math.exp(-(((beatPhase - 0.3) * 10) ** 2));
    const target = selected && selected.fx === 'heart' ? 2.3 : 1;
    heartAmp += (target - heartAmp) * (1 - Math.exp(-dt * 4));
    kick = Math.max(0, kick - dt * 0.35);
    ojasBoost += ((selected && selected.fx === 'ojas' ? 1.7 : 1) - ojasBoost) * (1 - Math.exp(-dt * 3));
  }

  function updateFloat() {
    floater.position.y = Math.sin(time * 0.6) * 0.07;
    floater.position.x = Math.sin(time * 0.37 + 1) * 0.03;
    floater.rotation.z = Math.sin(time * 0.4) * 0.035;
    floater.rotation.y = Math.sin(time * 0.3) * 0.12;
    const breath = 1 + Math.sin(time * 1.25) * 0.011;
    floater.scale.setScalar(breath);
    sac.scale.setScalar(1 + Math.sin(time * 0.9) * 0.004);
  }

  function computeSpine() {
    const step = 1 / (SP_N - 1);
    const phi0 = -cur.curl * 0.38;
    let x = 0, y = 0, mx = 0, my = 0;
    for (let i = 0; i < SP_N; i++) {
      const phi = phi0 + cur.curl * (i / (SP_N - 1));
      const s = Math.sin(phi), c = Math.cos(phi);
      sp.P[i].set(x, y, 0);
      sp.T[i].set(s, c, 0);
      sp.N[i].set(c, -s, 0);
      mx += x;
      my += y;
      x += s * step;
      y += c * step;
    }
    mx /= SP_N;
    my /= SP_N;
    for (let i = 0; i < SP_N; i++) sp.P[i].x -= mx, sp.P[i].y -= my;
  }
  function spAt(t, oP, oT, oN) {
    const f = clamp(t, 0, 1) * (SP_N - 1);
    const i = Math.min(SP_N - 2, Math.floor(f));
    const k = f - i;
    oP.lerpVectors(sp.P[i], sp.P[i + 1], k);
    oT.lerpVectors(sp.T[i], sp.T[i + 1], k).normalize();
    oN.lerpVectors(sp.N[i], sp.N[i + 1], k).normalize();
  }

  const sP = new V3(), sT = new V3(), sN = new V3();
  const a1 = new V3(), a2 = new V3(), a3 = new V3(), a4 = new V3(), a5 = new V3();
  const _q = new THREE.Quaternion(), _X = new V3(1, 0, 0), _basis = new THREE.Matrix4();

  function placeExtremity(g, dir, roll, scale, digits) {
    g.quaternion.setFromUnitVectors(_X, dir);
    _q.setFromAxisAngle(_X, roll);
    g.quaternion.multiply(_q);
    g.scale.setScalar(Math.max(0.001, scale));
    const f = g.userData.fingers;
    f.visible = digits > 0.05;
    f.scale.setScalar(Math.max(0.001, digits));
  }

  function poseArm(L, s) {
    spAt(0.8, sP, sT, sN);
    const rad = keyInterp(BODY_KEYS, 0.8) * cur.plump;
    const S = a1.copy(sP).addScaledVector(_Z, s * rad * 0.78).addScaledVector(sN, rad * 0.12);
    const S0 = a2.copy(S).addScaledVector(_Z, -s * rad * 0.45);
    const up = cur.limb * 0.3, fo = cur.limb * 0.26;
    const sw = Math.sin(time * 1.3 + s * 1.7) * cur.motion * 0.2;
    const elbow = a3.copy(sN).multiplyScalar(0.5).addScaledVector(sT, -0.8 + sw * 0.4).addScaledVector(_Z, s * 0.35).normalize().multiplyScalar(up).add(S);
    const wrist = a4.copy(sN).multiplyScalar(0.55 + sw * 0.3).addScaledVector(sT, 0.65).addScaledVector(_Z, -s * 0.5).normalize().multiplyScalar(fo).add(elbow);
    const pts = L.curve.points;
    pts[0].copy(S0); pts[1].copy(S); pts[2].copy(elbow); pts[3].copy(wrist);
    const rs = 0.35 + 0.65 * Math.pow(cur.limb, 0.7);
    const paddle = 1 - clamp(cur.digits * 1.25, 0, 1);
    const pl = cur.plump;
    updateTube(L.geo, L.curve, (u) => (keyInterp(ARM_KEYS, u) * rs + paddle * 0.045 * u * u) * (0.9 + 0.1 * pl));
    const hand = s > 0 ? anchors.handR : anchors.handL;
    hand.position.copy(wrist);
    const dir = a5.subVectors(wrist, elbow).normalize();
    placeExtremity(hand, dir, s * 0.6, lerp(0.6, 1, cur.limb) * (1 + paddle * 0.35), cur.digits);
    hand.userData.palm.scale.set(0.07, 0.024 + paddle * 0.01, 0.055);
  }

  function poseLeg(L, s) {
    spAt(0.1, sP, sT, sN);
    const rad = keyInterp(BODY_KEYS, 0.1) * cur.plump;
    const H = a1.copy(sP).addScaledVector(_Z, s * rad * 0.5).addScaledVector(sN, 0.03);
    const H0 = a2.copy(H).addScaledVector(_Z, -s * rad * 0.35);
    const thigh = cur.limb * 0.38, shin = cur.limb * 0.32;
    const knee = a3.copy(sN).multiplyScalar(0.8).addScaledVector(sT, 0.5).addScaledVector(_Z, s * 0.45).normalize().multiplyScalar(thigh).add(H);
    const kickAmt = kick > 0 ? kick * (0.5 + 0.5 * Math.sin(time * 12)) * (s > 0 ? 1 : 0.35) : 0;
    const sw = Math.sin(time * 1.1 + s * 1.4) * cur.motion * 0.3 + kickAmt * 0.9;
    const shinDir = a5.copy(sT).multiplyScalar(-(0.7 - sw * 0.45)).addScaledVector(sN, 0.35 + sw * 0.7).addScaledVector(_Z, -s * 0.1).normalize();
    const ankle = a4.copy(knee).addScaledVector(shinDir, shin);
    const pts = L.curve.points;
    pts[0].copy(H0); pts[1].copy(H); pts[2].copy(knee); pts[3].copy(ankle);
    const rs = 0.35 + 0.65 * Math.pow(cur.limb, 0.7);
    const paddle = 1 - clamp(cur.digits * 1.25, 0, 1);
    const pl = cur.plump;
    updateTube(L.geo, L.curve, (u) => (keyInterp(LEG_KEYS, u) * rs + paddle * 0.05 * u * u) * (0.9 + 0.1 * pl));
    const kneeA = s > 0 ? anchors.kneeR : anchors.kneeL;
    kneeA.position.copy(knee);
    const foot = s > 0 ? anchors.footR : anchors.footL;
    foot.position.copy(ankle);
    const fdir = _tmp.copy(shinDir).multiplyScalar(0.45).addScaledVector(sN, 0.75).normalize();
    placeExtremity(foot, fdir, s * 0.3, lerp(0.6, 1, cur.limb) * (1 + paddle * 0.4), cur.digits);
  }

  function updatePose(dt) {
    const body = smooth(cur.body);
    rig.visible = body > 0.02;
    const k1 = smooth(cur.kal);
    kalalaGroup.visible = k1 > 0.02;
    kalalaGroup.scale.setScalar(Math.max(0.001, k1 * 1.6));
    if (kalalaGroup.visible) {
      kalalaGroup.rotation.y += dt * 0.25;
      kalalaGroup.rotation.x = Math.sin(time * 0.3) * 0.2;
      cells.forEach((c, i) => {
        const p = time * 1.6 + c.userData.p;
        c.scale.setScalar(c.userData.r * (1 + 0.035 * Math.sin(p)));
        cellMats[i].emissiveIntensity = 0.3 + 0.28 * (0.5 + 0.5 * Math.sin(p * 1.3));
      });
    }
    if (!rig.visible) {
      floater.updateMatrixWorld(true);
      return;
    }
    rig.scale.setScalar(Math.max(0.001, cur.s * body * 1.9));
    const fl = smooth(cur.flip);
    rig.rotation.set(Math.PI * fl, 0, -0.25 * fl);

    computeSpine();
    const plump = cur.plump;
    updateTube(bodyGeo, spineCurve, (u, a) => keyInterp(BODY_KEYS, u) * plump * (1 + 0.07 * Math.cos(2 * a)));

    // anchors on the torso
    spAt(0.5, sP, sT, sN);
    anchors.core.position.copy(sP);
    spAt(0.3, sP, sT, sN);
    let rad = keyInterp(BODY_KEYS, 0.3) * plump;
    anchors.navel.position.copy(sP).addScaledVector(sN, rad * 0.95);
    navelNormal.copy(sN);
    spAt(0.42, sP, sT, sN);
    rad = keyInterp(BODY_KEYS, 0.42) * plump;
    anchors.belly.position.copy(sP).addScaledVector(sN, rad * 0.95);
    spAt(0.72, sP, sT, sN);
    rad = keyInterp(BODY_KEYS, 0.72) * plump;
    anchors.lungs.position.copy(sP).addScaledVector(_Z, rad * 0.5).addScaledVector(sN, rad * 0.15);

    // heart
    spAt(0.68, sP, sT, sN);
    rad = keyInterp(BODY_KEYS, 0.68) * plump;
    const hv = cur.heart > 0.02;
    heartSolid.visible = heartGhost.visible = hv;
    const hs = 0.2 * cur.heart * (1 + 0.14 * beat * heartAmp);
    [heartSolid, heartGhost].forEach((g) => {
      g.position.copy(sP).addScaledVector(sN, rad * 0.3);
      g.rotation.set(0, 0, Math.atan2(sT.y, sT.x) - Math.PI / 2);
      g.scale.setScalar(Math.max(0.001, hs));
    });
    anchors.heart.position.copy(sP).addScaledVector(sN, rad * 0.3);
    heartMat.emissiveIntensity = 0.35 + 0.9 * beat * heartAmp;
    ghostMat.uniforms.uOp.value = clamp((0.2 + 0.28 * beat * heartAmp) * (cur.heart > 0.7 ? 1.2 : 0.9), 0, 1) * clamp(cur.heart * 2, 0, 1);

    // head
    spAt(1, sP, sT, sN);
    const headR = 0.255 * cur.head;
    headGroup.position.copy(sP).addScaledVector(sT, headR * 0.5).addScaledVector(sN, headR * 0.35);
    const fd = a1.copy(sN).addScaledVector(sT, -0.45);
    headGroup.rotation.set(0, 0, Math.atan2(fd.y, fd.x));
    headGroup.scale.setScalar(headR);
    faceGroup.visible = cur.face > 0.03;
    faceGroup.scale.setScalar(Math.max(0.001, cur.face));
    earGroup.visible = cur.face > 0.3;
    earGroup.scale.setScalar(Math.max(0.001, clamp((cur.face - 0.3) * 2, 0, 1)));
    lidGroup.visible = cur.eyelid > 0.03;
    lidGroup.scale.setScalar(Math.max(0.001, cur.eyelid));
    eyeSpotGroup.visible = cur.eyeSpot > 0.03;
    eyeSpotGroup.scale.setScalar(Math.max(0.001, cur.eyeSpot));

    // limbs
    poseArm(limbs.armR, 1);
    poseArm(limbs.armL, -1);
    poseLeg(limbs.legR, 1);
    poseLeg(limbs.legL, -1);

    // skeleton silhouette
    const sk = cur.skel;
    skelGroup.visible = sk > 0.02;
    if (skelGroup.visible) {
      skelMat.opacity = clamp(sk * 0.3, 0, 1);
      ribs.forEach((m, i) => {
        spAt(m.userData.t, sP, sT, sN);
        const r = keyInterp(BODY_KEYS, m.userData.t) * plump * 0.84 * (1 - Math.abs(i - 3.5) * 0.015);
        _basis.makeBasis(a1.copy(sN), a2.set(0, 0, -1), a3.copy(sT));
        m.quaternion.setFromRotationMatrix(_basis);
        m.position.copy(sP);
        m.scale.setScalar(r);
        // rotate arc start (0.28π) so the sternal gap sits at the belly
        m.rotateZ(m.userData.arc);
      });
      verts.forEach((m) => {
        spAt(m.userData.t, sP, sT, sN);
        const r = keyInterp(BODY_KEYS, m.userData.t) * plump * 0.72;
        m.position.copy(sP).addScaledVector(sN, -r);
        m.scale.setScalar(0.7 + 0.5 * Math.sin(m.userData.t * 6));
      });
    }

    // skin shading: tone, golden sheen, subsurface warmth & heartbeat blush
    const tone = clamp(cur.tone, 0, 1);
    skin.color.copy(skinColA).lerp(skinColB, tone).lerp(skinGold, clamp(cur.gold, 0, 1) * 0.28);
    skin.sheenColor.copy(sheenA).lerp(sheenB, clamp(cur.gold, 0, 1));
    skin.sheen = 0.5 + cur.gold * 0.2;
    skin.emissiveIntensity = 0.01 + (cur.heart > 0.6 ? 0.05 * beat * heartAmp : 0.015 * beat) + cur.aura * 0.015;
    skinUniforms.uSssAmt.value = 0.3 + 0.25 * (1 - tone) + 0.18 * beat * heartAmp * clamp(cur.heart, 0, 1);
    lidMat.color.copy(skin.color).lerp(lidTint, 0.3);

    floater.updateMatrixWorld(true);
  }

  const navelW = new V3(), navelNW = new V3(), placAttach = new V3();
  function updateCord() {
    const f = smooth(cur.plac);
    placenta.visible = f > 0.02;
    placenta.scale.set(1.0 * f, 0.3 * f, 1.0 * f);
    const R = cur.cordR * smooth(cur.cord);
    const cordOn = R > 0.004 && rig.visible;
    cordMesh.visible = strandA.visible = strandB.visible = cordOn;
    if (!cordOn) return;

    anchors.navel.getWorldPosition(navelW);
    navelNW.copy(navelNormal).transformDirection(rig.matrixWorld);
    placAttach.copy(placenta.position).addScaledVector(placDir, -0.28 * f);

    cordPts[0].copy(navelW).addScaledVector(navelNW, -0.02);
    cordPts[1].copy(navelW).addScaledVector(navelNW, 0.3);
    cordPts[6].copy(placAttach);
    const dirToEnd = _tmp.subVectors(placAttach, cordPts[1]);
    const side = _tmp2.crossVectors(dirToEnd, _tmp3.set(0, 1, 0)).normalize();
    for (let k = 2; k <= 5; k++) {
      const t = (k - 1) / 5;
      cordPts[k]
        .lerpVectors(cordPts[1], placAttach, t)
        .addScaledVector(side, Math.sin(t * TAU * 1.0 + time * 0.45) * 0.26 * Math.sin(Math.PI * t))
        .addScaledVector(_tmp4.set(0, 1, 0), Math.sin(Math.PI * t) * 0.28 + Math.sin(time * 0.6 + k) * 0.04);
    }
    const flare = (u) => 1 + 0.5 * Math.exp(-u * 14) + 0.35 * Math.exp(-(1 - u) * 14);
    const turns = 7;
    updateTube(cordGeo, cordCurve, (u, a) => R * 0.82 * flare(u) * (1 + 0.075 * Math.cos(2 * (a - turns * TAU * u))));
    updateTube(
      strandGeoA, cordCurve,
      (u) => R * 0.34 * flare(u),
      (u, o) => { o.a = turns * TAU * u; o.r = R * 0.62 * flare(u); }
    );
    updateTube(
      strandGeoB, cordCurve,
      (u) => R * 0.34 * flare(u),
      (u, o) => { o.a = turns * TAU * u + Math.PI; o.r = R * 0.62 * flare(u); }
    );
    anchors.cord.position.copy(cordCurve.getPoint(0.55));
  }

  const camDir = new V3();
  function updateFx(dt) {
    wombMat.uniforms.uTime.value = time;
    prana.mat.uniforms.uTime.value = time;
    ojas.mat.uniforms.uTime.value = time;

    // Prana drift
    const lim = SAC_R * 0.93;
    for (let i = 0; i < prana.count; i++) {
      const o = i * 3;
      const sway = Math.sin(time * 0.5 + prana.phase[i] * 20);
      prana.pos[o] += (pranaVel[o] + sway * 0.03) * dt;
      prana.pos[o + 1] += pranaVel[o + 1] * dt;
      prana.pos[o + 2] += (pranaVel[o + 2] + Math.cos(time * 0.4 + prana.phase[i] * 17) * 0.03) * dt;
      const d = Math.hypot(prana.pos[o], prana.pos[o + 1], prana.pos[o + 2]);
      if (d > lim) {
        const k = (lim * 0.96) / d;
        prana.pos[o] *= -k;
        prana.pos[o + 1] *= -k;
        prana.pos[o + 2] *= -k;
      }
    }
    prana.geo.attributes.position.needsUpdate = true;
    prana.mat.uniforms.uOpacity.value = 0.4 + 0.12 * Math.sin(time * 0.7);

    // Ojas stream (placenta ⇄ navel ⇄ heart)
    const oj = clamp(cur.ojas * ojasBoost, 0, 1.4);
    ojas.pts.visible = oj > 0.03 && cordMesh.visible;
    if (ojas.pts.visible) {
      ojasPts[0].copy(cordCurve.getPoint(1));
      ojasPts[1].copy(cordCurve.getPoint(0.7));
      ojasPts[2].copy(cordCurve.getPoint(0.4));
      ojasPts[3].copy(cordCurve.getPoint(0));
      anchors.heart.getWorldPosition(ojasPts[5]);
      ojasPts[4].lerpVectors(ojasPts[3], ojasPts[5], 0.5);
      const sh = 0.3 * Math.sin(time * 0.8);
      for (let i = 0; i < ojas.count; i++) {
        let u = (ojas.phase[i] + sh) % 1;
        if (u < 0) u += 1;
        ojasCurve.getPoint(u, _tmp);
        const o = i * 3;
        const j = 0.035 + 0.02 * Math.sin(time * 2 + i);
        ojas.pos[o] = _tmp.x + ojasOff[o] * j;
        ojas.pos[o + 1] = _tmp.y + ojasOff[o + 1] * j;
        ojas.pos[o + 2] = _tmp.z + ojasOff[o + 2] * j;
      }
      ojas.geo.attributes.position.needsUpdate = true;
      ojas.mat.uniforms.uOpacity.value = clamp(oj, 0, 1.2) * (0.75 + 0.25 * Math.sin(time * 3));
    }

    // heartbeat pulse waves
    if (rig.visible && month >= 4 && cur.heart > 0.6 && prevBeatPhase > beatPhase) {
      anchors.heart.getWorldPosition(_tmp);
      spawnRipple(_tmp, 0xff7a4a, (selected && selected.fx === 'heart' ? 1.0 : 0.55) * cur.s + 0.25, 1.5);
    }
    // acoustic rings near the ear
    if (selected && selected.fx === 'ear') {
      earTimer -= dt;
      if (earTimer <= 0) {
        earTimer = 1.2;
        anchors.ear.getWorldPosition(_tmp);
        for (let i = 0; i < 3; i++) spawnRipple(_tmp, 0xffe2b0, 0.35 + cur.s * 0.25, 1.5, i * 0.22);
      }
    }
    if (selected && selected.fx === 'kick' && kick < 0.2 && Math.random() < dt * 0.4) kick = 0.6;

    // ripples
    ripples.forEach((r) => {
      if (!r.active) return;
      r.t += dt;
      if (r.t < 0) return;
      const k = r.t / r.life;
      if (k >= 1) {
        r.active = false;
        r.mesh.visible = false;
        return;
      }
      r.mesh.visible = true;
      r.mesh.quaternion.copy(camera.quaternion);
      r.mesh.scale.setScalar(r.size * (0.08 + 0.92 * (1 - Math.pow(1 - k, 3))));
      r.mat.opacity = 0.24 * Math.pow(1 - k, 1.6);
    });

    // sprites: heart glow, aura, kalala halo
    camera.getWorldDirection(camDir);
    const hg = cur.heart > 0.02 && rig.visible;
    heartGlow.visible = hg;
    if (hg) {
      anchors.heart.getWorldPosition(heartGlow.position);
      const sc = (0.3 + 0.5 * cur.s) * cur.heart * (1 + beat * 0.35 * heartAmp);
      heartGlow.scale.setScalar(sc);
      heartGlow.material.opacity = clamp((0.14 + 0.32 * beat * heartAmp) * clamp(cur.heart * 1.4, 0, 1), 0, 0.8);
    }
    const au = rig.visible;
    auraSprite.visible = au;
    if (au) {
      auraSprite.position.copy(floater.position).addScaledVector(camDir, 1.8);
      auraSprite.scale.setScalar(2.4 + cur.s * 2.2);
      auraSprite.material.opacity = 0.04 + cur.aura * 0.18 + (cur.aura > 0.8 ? 0.05 * Math.sin(time * 1.6) : 0);
    }
    kalalaHalo.visible = kalalaGroup.visible;
    if (kalalaHalo.visible) {
      kalalaHalo.position.copy(floater.position).addScaledVector(camDir, 0.9);
      kalalaHalo.scale.setScalar(2.2 * smooth(cur.kal) * (1 + 0.06 * Math.sin(time * 1.4)));
      kalalaHalo.material.opacity = 0.55 * smooth(cur.kal);
    }

    // selection glows
    selGlows.forEach((g, i) => {
      const want = g.anchor && selected ? 1 : 0;
      g.level += (want - g.level) * (1 - Math.exp(-dt * 6));
      const on = g.level > 0.02 && g.anchor && anchors[g.anchor];
      g.sprite.visible = !!on;
      if (on) {
        anchors[g.anchor].getWorldPosition(g.sprite.position);
        const pulse = 0.5 + 0.5 * Math.sin(time * 4 + i);
        g.sprite.scale.setScalar((0.4 + 0.12 * cur.s) * (0.85 + 0.25 * pulse) * (selected && selected.fx === 'heart' ? 1.3 * (1 + beat * 0.4) : 1));
        g.sprite.material.opacity = g.level * (0.4 + 0.25 * pulse);
        g.sprite.material.color.setHex(selected && selected.fx === 'heart' ? 0xff7a58 : 0xffd9a0);
      }
    });

    // HUD rings
    hud.quaternion.copy(camera.quaternion);
    ring1.rotation.z += dt * 0.05;
    ring2.rotation.z -= dt * 0.032;
  }

  function updateCamera(dt) {
    if (!dragging) {
      orbit.thetaT += orbit.vTheta * dt;
      orbit.phiT += orbit.vPhi * dt;
      const dec = Math.exp(-dt * 3.4);
      orbit.vTheta *= dec;
      orbit.vPhi *= dec;
    }
    orbit.phiT = clamp(orbit.phiT, 0.3, Math.PI - 0.3);
    if (selected && orbit.autoAim > 0 && !dragging) {
      orbit.autoAim -= dt;
      orbit.thetaT += (orbit.aimTheta - orbit.thetaT) * (1 - Math.exp(-dt * 3));
    }
    const kk = 1 - Math.exp(-dt * 9);
    orbit.theta += (orbit.thetaT - orbit.theta) * kk;
    orbit.phi += (orbit.phiT - orbit.phi) * kk;

    const desired = _tmp;
    if (selected) {
      anchorWorld(selected.anchor, desired);
      desired.multiplyScalar(0.92);
      desired.y -= orbit.dist * 0.1;
    } else {
      desired.set(0, 0, 0);
    }
    orbit.target.lerp(desired, 1 - Math.exp(-dt * 3.2));
    const dTarget = (selected ? orbit.focusDist : tgt.cam * orbit.fit) * orbit.zoomMul;
    orbit.dist += (clamp(dTarget, 3, 17) - orbit.dist) * (1 - Math.exp(-dt * 3));

    const sinPhi = Math.sin(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.dist * sinPhi * Math.sin(orbit.theta),
      orbit.target.y + orbit.dist * Math.cos(orbit.phi),
      orbit.target.z + orbit.dist * sinPhi * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
    camera.updateMatrixWorld();
  }

  function projectToScreen(world3) {
    const v = _tmp4.copy(world3).project(camera);
    const w = root.clientWidth, h = root.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: v.z < 1 };
  }

  const _pw = new V3();
  function updatePins() {
    const w = root.clientWidth, h = root.clientHeight;
    camDir.copy(camera.position).normalize();
    for (const p of pinObjs) {
      anchorWorld(p.h.anchor, _pw);
      const off = _tmp3.copy(_pw);
      const len = off.length();
      const back = len > 0.55 && off.normalize().dot(camDir) < -0.25;
      const s = projectToScreen(_pw);
      const m = 16;
      const vis = s.visible && s.x > -m && s.x < w + m && s.y > -m && s.y < h + m;
      p.el.style.display = vis ? '' : 'none';
      if (!vis) continue;
      const x = clamp(s.x, m, w - m), y = clamp(s.y, m, h - m);
      p.el.style.transform = `translate3d(${(x - 22).toFixed(1)}px, ${(y - 22).toFixed(1)}px, 0)`;
      p.el.style.opacity = back ? '0.38' : '1';
      p.el.classList.toggle('is-left', x > w * 0.58);
    }
  }

  /* ---------- Loop ---------- */
  let raf = 0;
  let last = performance.now();
  let firstFrameSent = false;
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    updateParams(dt);
    updateBeat(dt);
    updateFloat();
    updatePose(dt);
    updateCord();
    updateFx(dt);
    updateCamera(dt);
    updatePins();
    renderer.render(scene, camera);
    if (!firstFrameSent) {
      firstFrameSent = true;
      root.dispatchEvent(new CustomEvent('f3d-ready', { bubbles: true }));
    }
  }

  /* ---------- Public API ---------- */
  const api = {
    setMonth(m) {
      const nm = clamp(Math.round(Number(m)) || 1, 1, 9);
      if (nm === month || disposed) return;
      deselect();
      month = nm;
      tgt = PARAMS[month];
      orbit.zoomMul = 1;
      orbit.autoAim = 0;
      buildPins();
      updateChip();
      // soft shimmer pulse at the centre to mark the morph
      _tmp.set(0, 0, 0);
      spawnRipple(_tmp, 0xffd9a0, 2.4, 1.8);
    },
    setLang(l) {
      language = l === 'hi' ? 'hi' : 'en';
      updateTexts();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      if (ro) ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
      disposables.forEach((d) => d && d.dispose && d.dispose());
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (_) { /* noop */ }
      root.remove();
      styleEl.remove();
      container.style.position = prevPosition;
    },
  };

  /* ---------- Boot ---------- */
  resize();
  buildPins();
  updateTexts();
  raf = requestAnimationFrame(frame);
  return api;
}

export default initFetus3D;

/* ================================================================== */
/*                           Injected CSS                             */
/* ================================================================== */
const VIEWER_CSS = `
.f3d-root{position:relative;width:100%;height:100%;min-height:320px;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;
  font-family:system-ui,-apple-system,'Segoe UI','Noto Sans Devanagari','Mukta','Noto Sans',sans-serif;color:#fff4ea;background:#14040a;border-radius:inherit;isolation:isolate;box-sizing:border-box}
.f3d-root *{box-sizing:border-box}
.f3d-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;outline:none}
.f3d-root canvas:active{cursor:grabbing}
.f3d-pins{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.f3d-pin{position:absolute;left:0;top:0;width:44px;height:44px;margin:0;padding:0;border:0;background:transparent;pointer-events:auto;cursor:pointer;
  will-change:transform;-webkit-tap-highlight-color:transparent;transition:opacity .25s;color:rgba(255,226,180,.9);outline:none}
.f3d-pin-in{position:absolute;inset:0;animation:f3d-in .7s both ease-out}
@keyframes f3d-in{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:scale(1)}}
.f3d-dot{position:absolute;left:50%;top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#fff7d6,#ffc766 60%,#ff9a5a);box-shadow:0 0 0 2px rgba(255,235,200,.35),0 0 12px 3px rgba(255,176,80,.75);transition:transform .2s}
.f3d-ring{position:absolute;left:50%;top:50%;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;border:1.5px solid rgba(255,214,150,.9);animation:f3d-pulse 2.1s ease-out infinite}
@keyframes f3d-pulse{0%{transform:scale(1);opacity:.9}100%{transform:scale(3.3);opacity:0}}
.f3d-reticle{position:absolute;inset:0;width:100%;height:100%;animation:f3d-spin 16s linear infinite;opacity:.8}
@keyframes f3d-spin{to{transform:rotate(360deg)}}
.f3d-label{position:absolute;top:50%;left:34px;transform:translateY(-50%);white-space:nowrap;font-size:11px;line-height:1.2;letter-spacing:.02em;padding:4px 9px;border-radius:999px;
  background:rgba(34,8,14,.66);border:1px solid rgba(255,214,170,.35);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;transition:opacity .2s;pointer-events:none;
  max-width:150px;overflow:hidden;text-overflow:ellipsis;color:#fff4ea}
.f3d-pin.is-left .f3d-label{left:auto;right:34px}
.f3d-pin:hover .f3d-label,.f3d-pin:focus-visible .f3d-label,.f3d-pin.is-active .f3d-label{opacity:1}
.f3d-pin:hover .f3d-dot{transform:scale(1.25)}
.f3d-pin.is-active .f3d-dot{background:radial-gradient(circle at 35% 30%,#fff,#ffb9a2 55%,#ff6f7d);box-shadow:0 0 0 2px rgba(255,255,255,.55),0 0 16px 5px rgba(255,120,120,.85);transform:scale(1.25)}
.f3d-chip{position:absolute;left:12px;top:12px;max-width:calc(100% - 24px);display:flex;flex-direction:column;gap:1px;padding:7px 12px;border-radius:14px;pointer-events:none;
  background:rgba(34,8,14,.5);border:1px solid rgba(255,220,180,.22);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.f3d-chip-t{font-size:12px;font-weight:600;line-height:1.25;color:#ffe9d2;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.f3d-chip-s{font-size:10.5px;color:rgba(255,214,170,.85);letter-spacing:.04em}
.f3d-hint{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);max-width:calc(100% - 24px);padding:7px 14px;border-radius:999px;font-size:12px;line-height:1.3;
  text-align:center;pointer-events:none;background:rgba(34,8,14,.55);border:1px solid rgba(255,220,180,.28);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
  color:#ffeedd;transition:opacity .3s,transform .3s}
.f3d-hint.is-hidden{opacity:0;transform:translateX(-50%) translateY(8px)}
.f3d-card{position:absolute;left:10px;right:10px;bottom:10px;max-width:420px;margin:0 auto;max-height:54%;overflow-y:auto;overflow-x:hidden;padding:14px 14px 12px;border-radius:20px;
  background:linear-gradient(160deg,rgba(46,12,20,.84),rgba(24,6,12,.88));border:1px solid rgba(255,209,179,.26);box-shadow:0 12px 40px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08);
  -webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);opacity:0;transform:translateY(26px);pointer-events:none;transition:opacity .35s,transform .35s;touch-action:pan-y;
  overscroll-behavior:contain;word-wrap:break-word;overflow-wrap:anywhere}
.f3d-card.is-open{opacity:1;transform:none;pointer-events:auto}
.f3d-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
.f3d-card-titles{min-width:0;flex:1}
.f3d-kicker{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#ffc98a}
.f3d-title{margin:2px 0 0;font-size:16px;line-height:1.25;font-weight:700;color:#fff4ea}
.f3d-sub{font-size:12px;color:rgba(255,226,200,.62);margin-top:1px}
.f3d-actions{display:flex;align-items:center;gap:6px;flex-shrink:0}
.f3d-seg{display:flex;border-radius:999px;border:1px solid rgba(255,209,179,.3);overflow:hidden}
.f3d-seg button{border:0;background:transparent;color:rgba(255,230,210,.75);font-size:11px;padding:4px 8px;cursor:pointer;font-family:inherit;min-width:30px}
.f3d-seg button.is-on{background:rgba(255,200,140,.25);color:#fff}
.f3d-x{width:28px;height:28px;border-radius:50%;border:1px solid rgba(255,209,179,.3);background:rgba(255,255,255,.06);color:#fff;font-size:18px;line-height:1;cursor:pointer;padding:0}
.f3d-sec{margin-top:10px;padding:9px 11px;border-radius:14px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.07)}
.f3d-sec h4{margin:0 0 4px;font-size:11px;letter-spacing:.05em;text-transform:uppercase;font-weight:700;color:#ffd7ae}
.f3d-ayur{background:linear-gradient(135deg,rgba(255,196,120,.12),rgba(255,140,120,.06));border-color:rgba(255,200,140,.2)}
.f3d-ref{display:inline-block;margin:1px 0 4px;padding:2px 8px;border-radius:999px;font-size:10.5px;background:rgba(255,200,140,.18);border:1px solid rgba(255,200,140,.35);color:#ffe3bd}
.f3d-sec p{margin:0;font-size:12.5px;line-height:1.55;color:rgba(255,244,234,.92)}
.f3d-note{margin:8px 2px 0;font-size:10.5px;color:rgba(255,226,200,.55);text-align:center}
@media (max-width:360px){.f3d-title{font-size:15px}.f3d-sec p{font-size:12px}.f3d-hint{font-size:11px;padding:6px 11px}}
@media (prefers-reduced-motion:reduce){.f3d-ring,.f3d-reticle{animation:none}}
`;
