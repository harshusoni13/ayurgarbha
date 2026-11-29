/**
 * AyurGarbha — Interactive 3D Mother & Womb Viewer
 *
 * - Sculptural pregnant mother, warm subsurface-style skin & silk saree drape
 * - Procedural morphing across months 1..9 (posture, lumbar curve, arms via 2-bone IK, belly growth)
 * - Asymmetric 4.2s breathing (1.8s inhale / 2.4s exhale)
 * - Biphasic "lub-dub" fetal heartbeat with acoustic ripples
 * - Articulated fetal kicks that bulge the abdominal wall (tap the belly to trigger)
 * - Blinking, head micro-sway, prana particles, lotus mandala at the feet
 * - Drag orbit clamped to ±60° with spring-damped return to centre
 */
import * as THREE from '../vendor/three.module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * Hand descriptors:
 *  { belly: [dx,dy,dz] }  -> rests on the abdomen surface in that direction
 *  { point: [x,y,z], pole: [x,y,z] } -> explicit point in chest space
 */
const MONTH_CONFIGS = {
  1: {
    bellyScale: V(0.72, 0.72, 0.42), bellyOffsetZ: 0.02, bellyOffsetY: -0.02, lumbarTilt: 0.0,
    headPitch: -0.14, headYaw: 0.06, wombOpacity: 0.0, fetusScale: 0.08, fetusRotZ: 0.35,
    heartIntensity: 0.0, kickFrequency: 0.0, crownHaloOpacity: 0.85, pelvicAuraOpacity: 0.15, lotusFootScale: 0.4,
    right: { point: [-0.07, 0.58, 0.34], pole: [-0.6, -1, -0.2] },
    left: { point: [0.31, 0.02, 0.1], pole: [1, -0.2, -0.5] }
  },
  2: {
    bellyScale: V(0.78, 0.78, 0.54), bellyOffsetZ: 0.05, bellyOffsetY: -0.02, lumbarTilt: -0.01,
    headPitch: -0.04, headYaw: 0.03, wombOpacity: 0.12, fetusScale: 0.16, fetusRotZ: 0.25,
    heartIntensity: 0.1, kickFrequency: 0.0, crownHaloOpacity: 0.45, pelvicAuraOpacity: 0.85, lotusFootScale: 0.5,
    right: { point: [-0.07, 0.52, 0.33], pole: [-0.6, -1, -0.2] },
    left: { belly: [0.3, -0.1, 0.9], pole: [1, -0.6, -0.4] }
  },
  3: {
    bellyScale: V(0.86, 0.85, 0.68), bellyOffsetZ: 0.09, bellyOffsetY: -0.01, lumbarTilt: -0.025,
    headPitch: 0.06, headYaw: 0.0, wombOpacity: 0.38, fetusScale: 0.28, fetusRotZ: 0.2,
    heartIntensity: 0.35, kickFrequency: 0.0, crownHaloOpacity: 0.25, pelvicAuraOpacity: 0.6, lotusFootScale: 0.6,
    right: { belly: [-0.5, 0.0, 0.85], pole: [-1, -0.6, -0.4] },
    left: { belly: [0.5, 0.0, 0.85], pole: [1, -0.6, -0.4] }
  },
  4: {
    bellyScale: V(0.95, 0.92, 0.84), bellyOffsetZ: 0.14, bellyOffsetY: 0.0, lumbarTilt: -0.04,
    headPitch: 0.1, headYaw: -0.02, wombOpacity: 0.78, fetusScale: 0.42, fetusRotZ: 0.15,
    heartIntensity: 1.0, kickFrequency: 0.15, crownHaloOpacity: 0.2, pelvicAuraOpacity: 0.45, lotusFootScale: 0.7,
    right: { belly: [-0.85, 0.15, 0.5], pole: [-1, -0.6, -0.3] },
    left: { belly: [0.85, 0.15, 0.5], pole: [1, -0.6, -0.3] }
  },
  5: {
    bellyScale: V(1.04, 1.0, 0.98), bellyOffsetZ: 0.19, bellyOffsetY: 0.01, lumbarTilt: -0.06,
    headPitch: 0.12, headYaw: 0.02, wombOpacity: 0.82, fetusScale: 0.56, fetusRotZ: 0.1,
    heartIntensity: 1.0, kickFrequency: 0.55, crownHaloOpacity: 0.3, pelvicAuraOpacity: 0.5, lotusFootScale: 0.78,
    right: { belly: [-0.9, 0.2, 0.4], pole: [-1, -0.6, -0.3] },
    left: { belly: [0.9, 0.2, 0.4], pole: [1, -0.6, -0.3] }
  },
  6: {
    bellyScale: V(1.13, 1.08, 1.12), bellyOffsetZ: 0.24, bellyOffsetY: 0.015, lumbarTilt: -0.075,
    headPitch: 0.14, headYaw: -0.03, wombOpacity: 0.86, fetusScale: 0.7, fetusRotZ: -0.35,
    heartIntensity: 1.0, kickFrequency: 0.85, crownHaloOpacity: 0.35, pelvicAuraOpacity: 0.55, lotusFootScale: 0.85,
    right: { belly: [-1, 0.12, 0.28], pole: [-1, -0.5, -0.3] },
    left: { belly: [1, 0.12, 0.28], pole: [1, -0.5, -0.3] }
  },
  7: {
    bellyScale: V(1.22, 1.15, 1.25), bellyOffsetZ: 0.29, bellyOffsetY: 0.02, lumbarTilt: -0.09,
    headPitch: 0.11, headYaw: 0.0, wombOpacity: 0.88, fetusScale: 0.82, fetusRotZ: Math.PI * 0.72,
    heartIntensity: 1.0, kickFrequency: 0.95, crownHaloOpacity: 0.75, pelvicAuraOpacity: 0.65, lotusFootScale: 0.92,
    right: { belly: [-0.9, 0.35, 0.35], pole: [-1, -0.5, -0.3] },
    left: { belly: [0.9, 0.35, 0.35], pole: [1, -0.5, -0.3] }
  },
  8: {
    bellyScale: V(1.3, 1.22, 1.36), bellyOffsetZ: 0.33, bellyOffsetY: 0.01, lumbarTilt: -0.11,
    headPitch: 0.15, headYaw: 0.04, wombOpacity: 0.9, fetusScale: 0.92, fetusRotZ: Math.PI * 0.92,
    heartIntensity: 1.0, kickFrequency: 1.0, crownHaloOpacity: 0.65, pelvicAuraOpacity: 0.75, lotusFootScale: 0.96,
    right: { point: [-0.33, 0.0, -0.2], pole: [-1, -0.2, -0.6] },
    left: { belly: [0.35, 0.85, 0.45], pole: [1, -0.4, -0.2] }
  },
  9: {
    bellyScale: V(1.36, 1.28, 1.45), bellyOffsetZ: 0.36, bellyOffsetY: -0.01, lumbarTilt: -0.1,
    headPitch: 0.14, headYaw: 0.0, wombOpacity: 0.94, fetusScale: 1.0, fetusRotZ: Math.PI,
    heartIntensity: 1.0, kickFrequency: 0.8, crownHaloOpacity: 0.95, pelvicAuraOpacity: 0.9, lotusFootScale: 1.15,
    right: { belly: [-0.45, 0.8, 0.45], pole: [-1, -0.5, -0.2] },
    left: { belly: [0.55, -0.5, 0.65], pole: [1, -0.6, -0.2] }
  }
};

const NUMERIC_KEYS = [
  'bellyOffsetZ', 'bellyOffsetY', 'lumbarTilt', 'headPitch', 'headYaw', 'wombOpacity', 'fetusScale',
  'fetusRotZ', 'heartIntensity', 'kickFrequency', 'crownHaloOpacity', 'pelvicAuraOpacity', 'lotusFootScale'
];

function createRadialGlowTexture(inner, mid, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  g.addColorStop(0, inner); g.addColorStop(0.45, mid); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createRingRippleTexture(ringColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 70, 128, 128, 124);
  g.addColorStop(0, 'rgba(255, 220, 160, 0)');
  g.addColorStop(0.45, ringColor);
  g.addColorStop(0.7, 'rgba(255, 140, 120, 0.85)');
  g.addColorStop(1, 'rgba(255, 220, 160, 0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Biphasic cardiac waveform: systolic "lub" + smaller diastolic "dub". phase in [0..1] */
function computeLubDubPulse(phase) {
  const p = phase % 1.0;
  const lub = Math.exp(-Math.pow((p - 0.16) / 0.048, 2));
  const dub = 0.68 * Math.exp(-Math.pow((p - 0.34) / 0.058, 2));
  return Math.min(1.0, lub + dub);
}

/** Asymmetric breathing: 1.8s inhale, 2.4s exhale (4.2s cycle). Returns [0..1] */
function computeRealisticBreath(timeSec) {
  const cycle = 4.2;
  const phase = (timeSec % cycle) / cycle;
  if (phase < 0.43) {
    const t = phase / 0.43;
    return 0.5 - 0.5 * Math.cos(t * Math.PI);
  }
  const t = (phase - 0.43) / 0.57;
  return 0.5 + 0.5 * Math.cos(Math.pow(t, 0.88) * Math.PI);
}

/**
 * @param {HTMLElement} containerElement
 * @param {number} [initialMonth=1]
 * @returns {{ setMonth: (m:number)=>void, triggerKick: ()=>void, dispose: ()=>void }}
 */
export function initMother3D(containerElement, initialMonth = 1) {
  if (!containerElement) throw new Error('initMother3D requires a valid DOM containerElement.');

  if (window.getComputedStyle(containerElement).position === 'static') {
    containerElement.style.position = 'relative';
  }
  containerElement.style.overflow = 'hidden';
  containerElement.style.touchAction = 'pan-y';

  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const trackGeo = (g) => { geometries.add(g); return g; };
  const trackMat = (m) => { materials.add(m); return m; };
  const trackTex = (t) => { textures.add(t); return t; };

  // ===== 1. Scene / camera / renderer =====
  const scene = new THREE.Scene();
  const width = Math.max(containerElement.clientWidth || 260, 1);
  const height = Math.max(containerElement.clientHeight || 280, 1);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
  camera.position.set(0, 0.14, 3.85);
  camera.lookAt(0, 0.14, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const domElem = renderer.domElement;
  Object.assign(domElem.style, { display: 'block', width: '100%', height: '100%', outline: 'none', cursor: 'grab' });
  containerElement.appendChild(domElem);

  // ===== 2. Lighting =====
  scene.add(new THREE.HemisphereLight(0xfff6ec, 0xe8bfa8, 1.35));

  const keyLight = new THREE.DirectionalLight(0xfff2e2, 1.95);
  keyLight.position.set(2.4, 3.8, 3.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.bias = -0.0008;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xffdfd4, 0.95);
  fillLight.position.set(-2.8, 1.6, 2.2);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffcf86, 1.55);
  rimLight.position.set(0.2, 2.8, -3.0);
  scene.add(rimLight);

  const wombLight = new THREE.PointLight(0xff7b54, 0.0, 1.6, 1.8);
  scene.add(wombLight);

  // ===== 3. Materials =====
  const skinMaterial = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xe8b496, roughness: 0.42, metalness: 0.02,
    transmission: 0.06, thickness: 0.65,
    attenuationColor: new THREE.Color(0xd96b43), attenuationDistance: 0.85,
    sheen: 0.38, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffdfc8),
    clearcoat: 0.08, clearcoatRoughness: 0.45
  }));

  // Belly: translucent (no transmission, so the fetus inside can be seen through it)
  const bellySkinMaterial = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xe8b496, roughness: 0.36, metalness: 0.01,
    transparent: true, opacity: 1.0, depthWrite: false,
    sheen: 0.4, sheenColor: new THREE.Color(0xffe2cc),
    emissive: 0xc2543a, emissiveIntensity: 0.0
  }));

  const sareeMaterial = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xf49778, roughness: 0.32, metalness: 0.06,
    sheen: 0.85, sheenRoughness: 0.28, sheenColor: new THREE.Color(0xffd88a),
    clearcoat: 0.12, clearcoatRoughness: 0.35, side: THREE.DoubleSide
  }));

  const palluMaterial = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xf6a488, roughness: 0.3, metalness: 0.08,
    transparent: true, opacity: 0.22,
    sheen: 0.9, sheenRoughness: 0.25, sheenColor: new THREE.Color(0xffe094),
    side: THREE.DoubleSide, depthWrite: false
  }));

  const goldMaterial = trackMat(new THREE.MeshStandardMaterial({
    color: 0xf3c266, roughness: 0.24, metalness: 0.78, emissive: 0x5c3a08, emissiveIntensity: 0.25
  }));

  const hairMaterial = trackMat(new THREE.MeshStandardMaterial({ color: 0x2a1b17, roughness: 0.52, metalness: 0.08 }));

  const lotusPetalMaterial = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xffb3c1, roughness: 0.3, sheen: 0.6, sheenColor: new THREE.Color(0xfff0f3),
    emissive: 0xff758f, emissiveIntensity: 0.22, side: THREE.DoubleSide
  }));

  // ===== 4. Hierarchy: root, lower body, spine, chest =====
  const rootGroup = new THREE.Group();
  rootGroup.position.set(0, -0.15, 0);
  scene.add(rootGroup);

  const lowerBodyGroup = new THREE.Group();
  rootGroup.add(lowerBodyGroup);

  const skirtGeo = trackGeo(new THREE.LatheGeometry([
    V(0.01, -1.25, 0).setZ(0), V(0.46, -1.25, 0), V(0.43, -0.95, 0), V(0.41, -0.55, 0),
    V(0.39, -0.22, 0), V(0.33, 0.02, 0), V(0.27, 0.14, 0)
  ].map((p) => new THREE.Vector2(p.x, p.y)), 48));
  skirtGeo.scale(1.0, 1.0, 0.82);
  const skirtMesh = new THREE.Mesh(skirtGeo, sareeMaterial);
  skirtMesh.castShadow = true; skirtMesh.receiveShadow = true;
  lowerBodyGroup.add(skirtMesh);

  const waistBeltGeo = trackGeo(new THREE.TorusGeometry(0.325, 0.014, 16, 48));
  waistBeltGeo.scale(1.0, 0.82, 1.0);
  const waistBelt = new THREE.Mesh(waistBeltGeo, goldMaterial);
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.position.y = 0.02;
  lowerBodyGroup.add(waistBelt);

  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.05, 0);
  rootGroup.add(spinePivot);

  const chestGroup = new THREE.Group();
  spinePivot.add(chestGroup);

  const torsoGeo = trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.26, -0.02), new THREE.Vector2(0.25, 0.14), new THREE.Vector2(0.29, 0.34),
    new THREE.Vector2(0.31, 0.5), new THREE.Vector2(0.26, 0.62), new THREE.Vector2(0.11, 0.68)
  ], 40));
  torsoGeo.scale(1.0, 1.0, 0.72);
  const torsoMesh = new THREE.Mesh(torsoGeo, skinMaterial);
  torsoMesh.castShadow = true; torsoMesh.receiveShadow = true;
  chestGroup.add(torsoMesh);

  const blouseGeo = trackGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.262, 0.18), new THREE.Vector2(0.296, 0.34),
    new THREE.Vector2(0.316, 0.5), new THREE.Vector2(0.268, 0.61)
  ], 40));
  blouseGeo.scale(1.01, 1.0, 0.73);
  chestGroup.add(new THREE.Mesh(blouseGeo, sareeMaterial));

  const bustGeo = trackGeo(new THREE.SphereGeometry(0.135, 32, 24));
  bustGeo.scale(1.05, 0.92, 0.88);
  const leftBust = new THREE.Mesh(bustGeo, sareeMaterial);
  leftBust.position.set(0.115, 0.42, 0.145);
  const rightBust = new THREE.Mesh(bustGeo, sareeMaterial);
  rightBust.position.set(-0.115, 0.42, 0.145);
  chestGroup.add(leftBust, rightBust);

  const palluCurve = new THREE.CatmullRomCurve3([
    V(-0.22, 0.08, 0.21), V(-0.04, 0.28, 0.255), V(0.15, 0.48, 0.22), V(0.24, 0.62, 0.04), V(0.22, 0.42, -0.2)
  ]);
  const palluSashGeo = trackGeo(new THREE.TubeGeometry(palluCurve, 36, 0.075, 16, false));
  palluSashGeo.scale(1.0, 0.35, 1.0);
  chestGroup.add(new THREE.Mesh(palluSashGeo, sareeMaterial));

  const necklaceGeo = trackGeo(new THREE.TorusGeometry(0.145, 0.009, 12, 36));
  const necklace = new THREE.Mesh(necklaceGeo, goldMaterial);
  necklace.position.set(0, 0.61, 0.05);
  necklace.rotation.x = Math.PI * 0.38;
  chestGroup.add(necklace);

  // ===== 5. Neck, head, eyes, halo =====
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.66, 0.01);
  chestGroup.add(neckGroup);

  const neckMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.098, 0.18, 28)), skinMaterial);
  neckMesh.position.y = 0.06;
  neckGroup.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.22, 0.02);
  neckGroup.add(headGroup);

  const headGeo = trackGeo(new THREE.SphereGeometry(0.205, 40, 40));
  headGeo.scale(0.88, 1.08, 0.94);
  const headMesh = new THREE.Mesh(headGeo, skinMaterial);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const noseMesh = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.024, 0.085, 16)), skinMaterial);
  noseMesh.position.set(0, -0.01, 0.192);
  noseMesh.rotation.x = Math.PI * 0.14;
  headGroup.add(noseMesh);

  const lipMaterial = trackMat(new THREE.MeshStandardMaterial({ color: 0xc96a63, roughness: 0.38 }));
  const smileCurve = new THREE.CatmullRomCurve3([
    V(-0.042, -0.072, 0.174), V(-0.02, -0.082, 0.185), V(0, -0.084, 0.188), V(0.02, -0.082, 0.185), V(0.042, -0.072, 0.174)
  ]);
  headGroup.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(smileCurve, 20, 0.009, 12, false)), lipMaterial));

  const eyeWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfffaf5, roughness: 0.2 }));
  const irisMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.15 }));
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.026, 20, 16));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.014, 16, 12));
  const eyelidGeo = trackGeo(new THREE.SphereGeometry(0.0285, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55));

  const eyelids = [];
  const irises = [];
  [-1, 1].forEach((side) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.068, 0.032, 0.165);
    eyeSocket.rotation.y = side * 0.18;
    headGroup.add(eyeSocket);

    const eyeball = new THREE.Mesh(eyeGeo, eyeWhiteMat);
    eyeball.scale.set(1.15, 0.85, 0.7);
    eyeSocket.add(eyeball);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, -0.002, 0.014);
    iris.scale.set(1.0, 1.0, 0.5);
    eyeSocket.add(iris);
    irises.push(iris);

    const eyelid = new THREE.Mesh(eyelidGeo, skinMaterial);
    eyelid.scale.set(1.18, 0.9, 0.78);
    eyelid.rotation.x = -0.25;
    eyeSocket.add(eyelid);
    eyelids.push(eyelid);

    const browCurve = new THREE.CatmullRomCurve3([V(-side * 0.028, 0.032, 0.012), V(0, 0.042, 0.018), V(side * 0.032, 0.028, 0.008)]);
    eyeSocket.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(browCurve, 12, 0.0045, 8, false)), hairMaterial));
  });

  const bindiMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb8292f, roughness: 0.3, emissive: 0x6e1116, emissiveIntensity: 0.3 }));
  const bindiGeo = trackGeo(new THREE.SphereGeometry(0.011, 16, 16));
  bindiGeo.scale(1.0, 1.25, 0.4);
  const bindi = new THREE.Mesh(bindiGeo, bindiMat);
  bindi.position.set(0, 0.082, 0.182);
  headGroup.add(bindi);

  const scalpGeo = trackGeo(new THREE.SphereGeometry(0.212, 36, 32));
  scalpGeo.scale(0.9, 1.08, 0.96);
  const scalpMesh = new THREE.Mesh(scalpGeo, hairMaterial);
  scalpMesh.position.set(0, 0.025, -0.03);
  headGroup.add(scalpMesh);

  const hairBunGeo = trackGeo(new THREE.SphereGeometry(0.105, 28, 24));
  hairBunGeo.scale(1.1, 0.95, 0.9);
  const hairBun = new THREE.Mesh(hairBunGeo, hairMaterial);
  hairBun.position.set(0, -0.04, -0.21);
  headGroup.add(hairBun);

  const jhumkaGeo = trackGeo(new THREE.ConeGeometry(0.022, 0.045, 16));
  [-1, 1].forEach((side) => {
    const earring = new THREE.Mesh(jhumkaGeo, goldMaterial);
    earring.position.set(side * 0.185, -0.045, -0.01);
    earring.rotation.x = Math.PI;
    headGroup.add(earring);
  });

  const glowTex = trackTex(createRadialGlowTexture('rgba(255, 242, 195, 0.95)', 'rgba(255, 205, 110, 0.45)', 'rgba(255, 180, 90, 0.0)'));
  const crownHaloMat = trackMat(new THREE.MeshBasicMaterial({
    map: glowTex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  }));
  const crownHaloMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.0, 1.0)), crownHaloMat);
  crownHaloMesh.position.set(0, 0.04, -0.28);
  crownHaloMesh.renderOrder = 0;
  headGroup.add(crownHaloMesh);

  // ===== 6. Abdomen =====
  const BELLY_R = 0.3;
  const abdomenGroup = new THREE.Group();
  spinePivot.add(abdomenGroup);

  const bellyGeo = trackGeo(new THREE.SphereGeometry(BELLY_R, 48, 48));
  const bellyPosAttr = bellyGeo.attributes.position;
  const baseBellyVertices = new Float32Array(bellyPosAttr.array.length);
  baseBellyVertices.set(bellyPosAttr.array);

  const bellyMesh = new THREE.Mesh(bellyGeo, bellySkinMaterial);
  bellyMesh.renderOrder = 5;
  abdomenGroup.add(bellyMesh);

  const bellyDrapeGeo = trackGeo(new THREE.SphereGeometry(BELLY_R * 1.025, 40, 32, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6));
  const bellyDrapeMesh = new THREE.Mesh(bellyDrapeGeo, palluMaterial);
  bellyDrapeMesh.renderOrder = 6;
  abdomenGroup.add(bellyDrapeMesh);

  const pelvicGlowTex = trackTex(createRadialGlowTexture('rgba(255, 195, 175, 0.85)', 'rgba(255, 150, 135, 0.4)', 'rgba(255, 130, 120, 0.0)'));
  const pelvicAuraMat = trackMat(new THREE.SpriteMaterial({
    map: pelvicGlowTex, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  const pelvicAuraSprite = new THREE.Sprite(pelvicAuraMat);
  pelvicAuraSprite.position.set(0, -0.05, 0.3);
  pelvicAuraSprite.renderOrder = 7;
  abdomenGroup.add(pelvicAuraSprite);

  // ===== 7. Womb, fetus, heart =====
  const wombGroup = new THREE.Group();
  wombGroup.position.set(0, 0.0, 0.02);
  abdomenGroup.add(wombGroup);

  const amnioticMat = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xffb38a, emissive: 0xff6b4a, emissiveIntensity: 0.45, roughness: 0.2,
    transparent: true, opacity: 0.0, side: THREE.BackSide, depthWrite: false
  }));
  const amnioticGeo = trackGeo(new THREE.SphereGeometry(0.24, 36, 36));
  amnioticGeo.scale(0.92, 1.08, 0.88);
  const amnioticMesh = new THREE.Mesh(amnioticGeo, amnioticMat);
  amnioticMesh.renderOrder = 1;
  wombGroup.add(amnioticMesh);

  const fetusGroup = new THREE.Group();
  wombGroup.add(fetusGroup);

  const fetusMaterial = trackMat(new THREE.MeshPhysicalMaterial({
    color: 0xffcfb3, emissive: 0xe86f52, emissiveIntensity: 0.32, roughness: 0.35,
    transparent: true, opacity: 0.0
  }));

  const fetalHeadGeo = trackGeo(new THREE.SphereGeometry(0.068, 28, 28));
  fetalHeadGeo.scale(0.95, 1.08, 1.05);
  const fetalHead = new THREE.Mesh(fetalHeadGeo, fetusMaterial);
  fetalHead.position.set(0.015, 0.078, 0.01);
  fetusGroup.add(fetalHead);

  const fetalSpineCurve = new THREE.CatmullRomCurve3([V(0.01, 0.035, 0), V(-0.035, -0.015, -0.01), V(-0.025, -0.072, 0.005), V(0.015, -0.095, 0.018)]);
  const fetalTorso = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(fetalSpineCurve, 24, 0.044, 18, false)), fetusMaterial);
  fetusGroup.add(fetalTorso);

  const fetalArmGeo = trackGeo(new THREE.CapsuleGeometry(0.015, 0.055, 8, 12));
  const fetalLeftArm = new THREE.Mesh(fetalArmGeo, fetusMaterial);
  fetalLeftArm.position.set(0.032, 0.018, 0.032);
  fetalLeftArm.rotation.set(0.6, 0.4, -0.7);
  const fetalRightArm = new THREE.Mesh(fetalArmGeo, fetusMaterial);
  fetalRightArm.position.set(0.032, 0.018, -0.025);
  fetalRightArm.rotation.set(-0.6, -0.4, -0.7);
  fetusGroup.add(fetalLeftArm, fetalRightArm);

  const fetalThighGeo = trackGeo(new THREE.CapsuleGeometry(0.018, 0.055, 8, 12));
  const fetalShinGeo = trackGeo(new THREE.CapsuleGeometry(0.015, 0.052, 8, 12));

  const fetalLegPivotLeft = new THREE.Group();
  fetalLegPivotLeft.position.set(0.01, -0.082, 0.025);
  fetusGroup.add(fetalLegPivotLeft);
  const leftThigh = new THREE.Mesh(fetalThighGeo, fetusMaterial);
  leftThigh.position.set(0.032, 0.015, 0.01);
  leftThigh.rotation.z = -1.1;
  fetalLegPivotLeft.add(leftThigh);
  const fetalKneeLeft = new THREE.Group();
  fetalKneeLeft.position.set(0.06, 0.03, 0.015);
  fetalLegPivotLeft.add(fetalKneeLeft);
  const leftShin = new THREE.Mesh(fetalShinGeo, fetusMaterial);
  leftShin.position.set(0.01, -0.025, 0.015);
  leftShin.rotation.z = 0.45;
  fetalKneeLeft.add(leftShin);

  const fetalLegPivotRight = new THREE.Group();
  fetalLegPivotRight.position.set(0.01, -0.082, -0.015);
  fetusGroup.add(fetalLegPivotRight);
  const rightThigh = new THREE.Mesh(fetalThighGeo, fetusMaterial);
  rightThigh.position.set(0.028, 0.012, -0.01);
  rightThigh.rotation.z = -1.2;
  fetalLegPivotRight.add(rightThigh);

  const cordCurve = new THREE.CatmullRomCurve3([V(0.015, -0.035, 0.02), V(0.065, -0.01, 0.055), V(0.045, 0.035, 0.085), V(-0.04, 0.055, 0.11)]);
  const cordMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xff9e80, emissive: 0xffaa44, emissiveIntensity: 0.45, roughness: 0.3, transparent: true, opacity: 0.0
  }));
  fetusGroup.add(new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cordCurve, 28, 0.0085, 10, false)), cordMat));

  const heartGroup = new THREE.Group();
  heartGroup.position.set(0.005, 0.012, 0.04);
  fetusGroup.add(heartGroup);

  const heartMat = trackMat(new THREE.MeshStandardMaterial({
    color: 0xff2a4b, emissive: 0xff5533, emissiveIntensity: 1.8, roughness: 0.2, transparent: true, opacity: 0.0
  }));
  const ventricleGeo = trackGeo(new THREE.SphereGeometry(0.022, 20, 20));
  ventricleGeo.scale(0.95, 1.25, 0.85);
  const leftVentricle = new THREE.Mesh(ventricleGeo, heartMat);
  leftVentricle.position.set(0.005, 0, 0);
  leftVentricle.rotation.z = -0.25;
  const rightVentricle = new THREE.Mesh(ventricleGeo, heartMat);
  rightVentricle.position.set(-0.006, 0.003, 0);
  rightVentricle.rotation.z = 0.25;
  heartGroup.add(leftVentricle, rightVentricle);

  const rippleTex = trackTex(createRingRippleTexture('rgba(255, 210, 120, 0.95)'));
  const heartRipples = [];
  for (let i = 0; i < 2; i++) {
    const rMat = trackMat(new THREE.SpriteMaterial({
      map: rippleTex, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    const rSprite = new THREE.Sprite(rMat);
    rSprite.renderOrder = 3;
    heartGroup.add(rSprite);
    heartRipples.push({ sprite: rSprite, mat: rMat, offset: i * 0.5 });
  }

  const kickRippleMat = trackMat(new THREE.MeshBasicMaterial({
    map: rippleTex, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  }));
  const kickRippleMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 0.24)), kickRippleMat);
  kickRippleMesh.renderOrder = 8;
  abdomenGroup.add(kickRippleMesh);

  // ===== 8. Arms (driven by 2-bone IK so hands always rest on the belly) =====
  const ARM_SCALE = 1.12;
  const ARM_LEN = 0.28 * ARM_SCALE;
  const DOWN = V(0, -1, 0);

  function createArticulatedArm(sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(sideSign * 0.275, 0.53, 0.0);
    shoulderPivot.scale.setScalar(ARM_SCALE);
    chestGroup.add(shoulderPivot);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.056, 0.26, 12, 20)), skinMaterial);
    upperArm.position.set(0, -0.14, 0);
    upperArm.castShadow = true;
    shoulderPivot.add(upperArm);

    const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.06, 0.14, 24)), sareeMaterial);
    sleeve.position.set(0, -0.07, 0);
    shoulderPivot.add(sleeve);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.28, 0);
    shoulderPivot.add(elbowPivot);

    const forearm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.046, 0.25, 12, 20)), skinMaterial);
    forearm.position.set(0, -0.13, 0);
    forearm.castShadow = true;
    elbowPivot.add(forearm);

    for (let b = 0; b < 3; b++) {
      const bangle = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.048, 0.0055, 10, 24)), goldMaterial);
      bangle.rotation.x = Math.PI / 2;
      bangle.position.y = -0.21 - b * 0.014;
      elbowPivot.add(bangle);
    }

    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.28, 0.01);
    elbowPivot.add(handGroup);

    const palmGeo = trackGeo(new THREE.SphereGeometry(0.048, 20, 16));
    palmGeo.scale(0.85, 1.25, 0.42);
    handGroup.add(new THREE.Mesh(palmGeo, skinMaterial));

    const fingerGeo = trackGeo(new THREE.CapsuleGeometry(0.0085, 0.042, 6, 10));
    for (let f = -1.5; f <= 1.5; f += 1.0) {
      const finger = new THREE.Mesh(fingerGeo, skinMaterial);
      finger.position.set(f * 0.016, -0.055, 0.008);
      finger.rotation.x = 0.25;
      handGroup.add(finger);
    }
    const thumb = new THREE.Mesh(fingerGeo, skinMaterial);
    thumb.position.set(-sideSign * 0.038, -0.018, 0.015);
    thumb.rotation.z = sideSign * 0.55;
    handGroup.add(thumb);

    return {
      side: sideSign, shoulderPivot, elbowPivot, handGroup,
      baseY: 0.53,
      handTarget: new THREE.Vector3(), handPole: new THREE.Vector3(), initialised: false
    };
  }

  const rightArm = createArticulatedArm(-1);
  const leftArm = createArticulatedArm(1);

  const _d = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _perp = new THREE.Vector3();
  const _elbow = new THREE.Vector3();
  const _fore = new THREE.Vector3();
  const _q1 = new THREE.Quaternion();
  const _q1inv = new THREE.Quaternion();

  function solveArmIK(arm, target, pole) {
    const S = arm.shoulderPivot.position;
    _d.copy(target).sub(S);
    const dist = THREE.MathUtils.clamp(_d.length(), 0.1, ARM_LEN * 2 * 0.985);
    _dir.copy(_d).normalize();
    const a = dist / 2;
    const h = Math.sqrt(Math.max(ARM_LEN * ARM_LEN - a * a, 0));
    _perp.copy(pole).addScaledVector(_dir, -pole.dot(_dir));
    if (_perp.lengthSq() < 1e-6) _perp.set(0, 0, -1);
    _perp.normalize();
    _elbow.copy(S).addScaledVector(_dir, a).addScaledVector(_perp, h);

    _d.copy(_elbow).sub(S).normalize();
    _q1.setFromUnitVectors(DOWN, _d);
    arm.shoulderPivot.quaternion.copy(_q1);

    _fore.copy(S).addScaledVector(_dir, dist).sub(_elbow).normalize();
    _q1inv.copy(_q1).invert();
    _fore.applyQuaternion(_q1inv);
    arm.elbowPivot.quaternion.setFromUnitVectors(DOWN, _fore);
  }

  // ===== 9. Lotus aura + prana particles =====
  const footLotusGroup = new THREE.Group();
  footLotusGroup.position.set(0, -1.24, 0);
  rootGroup.add(footLotusGroup);

  const petalGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.34, 16));
  petalGeo.scale(1.0, 1.0, 0.32);
  petalGeo.translate(0, 0.17, 0);

  const petals = [];
  const petalCount = 16;
  for (let i = 0; i < petalCount; i++) {
    const angle = (i / petalCount) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, lotusPetalMaterial);
    petal.rotation.order = 'YXZ';
    petal.rotation.y = angle;
    petal.position.set(Math.sin(angle) * 0.36, 0.02, Math.cos(angle) * 0.32);
    footLotusGroup.add(petal);
    petals.push(petal);
  }

  const floorGlowMat = trackMat(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.45, depthWrite: false }));
  const floorGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.65, 1.65)), floorGlowMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = -0.01;
  footLotusGroup.add(floorGlow);

  const particleCount = 36;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleBase = new Float32Array(particleCount * 3);
  const particleSeeds = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 0.5 + Math.random() * 0.6;
    particleBase[i * 3] = Math.cos(angle) * radius;
    particleBase[i * 3 + 1] = -1.1 + Math.random() * 2.3;
    particleBase[i * 3 + 2] = Math.sin(angle) * radius * 0.7;
    particleSeeds[i] = Math.random() * Math.PI * 2;
  }
  particlePositions.set(particleBase);
  const particleGeo = trackGeo(new THREE.BufferGeometry());
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = trackMat(new THREE.PointsMaterial({
    map: glowTex, color: 0xffdf8e, size: 0.085, transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  const pranaParticles = new THREE.Points(particleGeo, particleMat);
  pranaParticles.frustumCulled = false;
  rootGroup.add(pranaParticles);

  // ===== 10. State =====
  let currentMonth = Math.min(9, Math.max(1, Math.round(initialMonth || 1)));
  let targetConfig = MONTH_CONFIGS[currentMonth];

  const animState = { bellyScale: targetConfig.bellyScale.clone() };
  NUMERIC_KEYS.forEach((k) => { animState[k] = targetConfig[k]; });

  const kickState = {
    active: false, progress: 0, duration: 0.85, cooldown: 3.2,
    impactDir: V(0.32, 0.22, 0.92).normalize(), maternalSmileBoost: 0
  };

  function triggerKick(customLocalDir) {
    if (currentMonth < 4 || animState.fetusScale < 0.35) return;
    kickState.active = true;
    kickState.progress = 0;
    kickState.maternalSmileBoost = 1.0;
    if (customLocalDir) {
      kickState.impactDir.copy(customLocalDir).normalize();
    } else {
      const ax = (Math.random() - 0.5) * 0.75;
      const ay = (currentMonth >= 7 ? 0.28 : -0.12) + (Math.random() - 0.5) * 0.35;
      kickState.impactDir.set(ax, ay, 0.88).normalize();
    }
  }

  const blinkState = { timer: 2.4, progress: 0, isBlinking: false, doubleBlink: false };

  // ===== 11. Orbit + tap =====
  const MAX_ORBIT_ANGLE = Math.PI / 3;
  let isDragging = false;
  let lastX = 0;
  let pointerMovedDist = 0;
  let targetOrbitY = 0;
  let currentOrbitY = 0;

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();

  function onPointerDown(e) {
    isDragging = true;
    pointerMovedDist = 0;
    lastX = e.clientX;
    domElem.style.cursor = 'grabbing';
  }
  function onPointerMove(e) {
    if (!isDragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    pointerMovedDist += Math.abs(dx) + Math.abs(e.movementY || 0);
    targetOrbitY = THREE.MathUtils.clamp(targetOrbitY + dx * 0.0075, -MAX_ORBIT_ANGLE, MAX_ORBIT_ANGLE);
  }
  function onPointerUp(e) {
    if (!isDragging) return;
    isDragging = false;
    domElem.style.cursor = 'grab';
    if (pointerMovedDist < 10 && currentMonth >= 4) {
      const rect = domElem.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      bellyMesh.updateMatrixWorld(true);
      bellyGeo.computeBoundingSphere();
      const hits = raycaster.intersectObject(bellyMesh, false);
      if (hits.length > 0) {
        const lp = bellyMesh.worldToLocal(hits[0].point.clone());
        if (lp.z < 0) lp.z = Math.abs(lp.z);
        triggerKick(lp);
      }
    }
  }
  domElem.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });

  // ===== 12. Resize =====
  function handleResize() {
    const w = Math.max(containerElement.clientWidth || 260, 1);
    const h = Math.max(containerElement.clientHeight || 280, 1);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.position.set(0, 0.14, aspect < 0.78 ? 4.05 : 3.85);
    camera.lookAt(0, 0.14, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(containerElement);
  handleResize();
  requestAnimationFrame(() => { if (!isDisposed) handleResize(); });

  // ===== 13. Animation loop =====
  const clock = new THREE.Clock();
  let animationFrameId = null;
  let isDisposed = false;
  const wombWorldPos = new THREE.Vector3();
  const surfacePos = new THREE.Vector3();
  const handGoal = new THREE.Vector3();
  const poleGoal = new THREE.Vector3();
  let bellyDirty = false;

  function computeHandGoal(desc, side, out, poleOut, time) {
    if (desc.belly) {
      _dir.set(desc.belly[0], desc.belly[1], desc.belly[2]).normalize();
      const s = bellyMesh.scale;
      out.set(
        abdomenGroup.position.x + _dir.x * BELLY_R * s.x * 0.97,
        abdomenGroup.position.y + _dir.y * BELLY_R * s.y * 0.97,
        abdomenGroup.position.z + _dir.z * BELLY_R * s.z * 0.97
      );
    } else {
      out.set(desc.point[0], desc.point[1], desc.point[2]);
    }
    // Warm caress when the baby kicks
    const c = kickState.maternalSmileBoost;
    if (c > 0.01) {
      out.y += Math.sin(time * 5.5 + side) * 0.018 * c;
      out.x += Math.cos(time * 5.5 + side) * 0.01 * c;
    }
    out.sub(chestGroup.position);
    poleOut.set(desc.pole[0], desc.pole[1], desc.pole[2]);
  }

  let isVisible = true;
  let io = null;
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver((entries) => {
      isVisible = Boolean(entries[0] && entries[0].isIntersecting);
      if (isVisible && !document.hidden && !isDisposed && !animationFrameId) {
        clock.getDelta();
        animationFrameId = requestAnimationFrame(animate);
      }
    }, { threshold: 0.05 });
    io.observe(containerElement);
  }
  const onVisChange = () => {
    if (!document.hidden && isVisible && !isDisposed && !animationFrameId) {
      clock.getDelta();
      animationFrameId = requestAnimationFrame(animate);
    }
  };
  document.addEventListener('visibilitychange', onVisChange);

  function animate() {
    if (isDisposed) return;
    if (document.hidden || !isVisible) {
      animationFrameId = 0;
      return;
    }
    animationFrameId = requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();
    const smooth = 1.0 - Math.exp(-4.5 * delta);

    // A. Monthly morphing
    animState.bellyScale.lerp(targetConfig.bellyScale, smooth);
    NUMERIC_KEYS.forEach((k) => {
      animState[k] = THREE.MathUtils.lerp(animState[k], targetConfig[k], smooth);
    });

    // B. Orbit & spring return
    if (!isDragging) targetOrbitY = THREE.MathUtils.lerp(targetOrbitY, 0, 1 - Math.exp(-2.2 * delta));
    currentOrbitY = THREE.MathUtils.lerp(currentOrbitY, targetOrbitY, 1 - Math.exp(-8 * delta));
    rootGroup.rotation.y = currentOrbitY + Math.sin(elapsed * 0.45) * 0.025;

    // C. Asymmetric breathing
    const breath = computeRealisticBreath(elapsed);
    spinePivot.rotation.x = animState.lumbarTilt - breath * 0.018;
    chestGroup.scale.set(1 + breath * 0.018, 1 + breath * 0.022, 1 + breath * 0.032);
    chestGroup.position.y = breath * 0.012;

    abdomenGroup.position.set(
      0,
      -0.02 + animState.bellyOffsetY + breath * 0.008,
      0.11 + animState.bellyOffsetZ * 0.3 + breath * 0.014
    );
    bellyMesh.scale.set(
      animState.bellyScale.x * (1 + breath * 0.024),
      animState.bellyScale.y * (1 + breath * 0.02),
      animState.bellyScale.z * (1 + breath * 0.036)
    );
    bellyDrapeMesh.scale.copy(bellyMesh.scale);

    // womb follows belly size
    const avg = (animState.bellyScale.x + animState.bellyScale.y + animState.bellyScale.z) / 3;
    wombGroup.scale.setScalar(avg * 0.95);
    pelvicAuraSprite.scale.setScalar(0.5 + avg * 0.5);

    // clavicular / shoulder lift
    leftArm.shoulderPivot.position.y = leftArm.baseY + breath * 0.008;
    rightArm.shoulderPivot.position.y = rightArm.baseY + breath * 0.008;

    // D. Lub-dub heartbeat (~138 BPM)
    const lubDub = computeLubDubPulse((elapsed * 2.3) % 1.0);
    const activeHeart = animState.heartIntensity;
    heartGroup.scale.setScalar(1.0 + lubDub * 0.34 * activeHeart);
    heartMat.opacity = THREE.MathUtils.clamp(animState.wombOpacity * 1.15, 0, 0.98) * Math.min(1, activeHeart * 3);
    heartMat.emissiveIntensity = (1.1 + lubDub * 2.4) * activeHeart;
    cordMat.opacity = animState.wombOpacity * 0.85;
    cordMat.emissiveIntensity = 0.35 + lubDub * 0.95 * activeHeart;

    heartRipples.forEach((r) => {
      const rp = (elapsed * 1.08 + r.offset) % 1.0;
      const rs = 0.05 + rp * 0.36;
      r.sprite.scale.set(rs, rs, 1);
      r.mat.opacity = Math.sin(rp * Math.PI) * (1 - rp) * 0.78 * activeHeart;
    });

    // E. Fetal kicks
    if (animState.kickFrequency > 0.1 && !kickState.active) {
      kickState.cooldown -= delta * (0.6 + animState.kickFrequency * 0.7);
      if (kickState.cooldown <= 0) {
        triggerKick();
        kickState.cooldown = 3.2 + Math.random() * 2.8;
      }
    }

    let kickAmp = 0;
    if (kickState.active) {
      kickState.progress += delta / kickState.duration;
      if (kickState.progress >= 1) {
        kickState.active = false;
        kickState.progress = 0;
        kickRippleMat.opacity = 0;
      } else {
        const kp = kickState.progress;
        kickAmp = Math.sin(kp * Math.PI) * Math.exp(-Math.pow((kp - 0.28) / 0.26, 2));
        surfacePos.copy(kickState.impactDir).multiplyScalar(BELLY_R * 1.03);
        kickRippleMesh.position.set(
          surfacePos.x * bellyMesh.scale.x,
          surfacePos.y * bellyMesh.scale.y,
          surfacePos.z * bellyMesh.scale.z
        );
        kickRippleMesh.lookAt(abdomenGroup.localToWorld(kickRippleMesh.position.clone().multiplyScalar(2.0)));
        kickRippleMesh.scale.setScalar((0.35 + kp * 1.35) * (0.6 + avg * 0.5));
        kickRippleMat.opacity = (1 - kp) * Math.sin(kp * Math.PI) * 0.85;
      }
    } else {
      kickRippleMat.opacity = 0;
    }

    // Gaussian belly-wall bulge
    if (kickAmp > 0.001 || bellyDirty) {
      const pos = bellyPosAttr.array;
      const ix = kickState.impactDir.x, iy = kickState.impactDir.y, iz = kickState.impactDir.z;
      for (let i = 0; i < pos.length; i += 3) {
        const bx = baseBellyVertices[i], by = baseBellyVertices[i + 1], bz = baseBellyVertices[i + 2];
        let push = 1.0;
        if (kickAmp > 0.001 && bz > 0) {
          const len = Math.hypot(bx, by, bz) || 1;
          const dot = (bx * ix + by * iy + bz * iz) / len;
          if (dot > 0.72) push = 1.0 + Math.pow((dot - 0.72) / 0.28, 2) * kickAmp * 0.14;
        }
        pos[i] = bx * push; pos[i + 1] = by * push; pos[i + 2] = bz * push;
      }
      bellyPosAttr.needsUpdate = true;
      bellyGeo.computeVertexNormals();
      bellyDirty = kickAmp > 0.001;
    }

    // Fetal articulation
    fetusGroup.scale.setScalar(animState.fetusScale);
    fetusGroup.rotation.z = animState.fetusRotZ + Math.sin(elapsed * 1.1) * 0.06;
    fetusGroup.rotation.y = Math.cos(elapsed * 0.8) * 0.08;
    fetusGroup.position.y = Math.sin(elapsed * 1.35) * 0.012;

    fetalLegPivotLeft.rotation.z = kickAmp * 0.85 + Math.sin(elapsed * 2.1) * 0.08;
    fetalKneeLeft.rotation.z = -kickAmp * 0.95;
    fetalLegPivotRight.rotation.z = Math.cos(elapsed * 1.8) * 0.1;
    fetalLeftArm.rotation.x = 0.6 + Math.sin(elapsed * 1.7) * 0.12 + kickAmp * 0.35;

    // Translucent womb window
    const wo = animState.wombOpacity;
    bellySkinMaterial.opacity = 1.0 - wo * 0.5;
    bellySkinMaterial.emissiveIntensity = wo * (0.1 + lubDub * 0.08 + kickAmp * 0.2);
    palluMaterial.opacity = 0.55 - wo * 0.2;
    amnioticMat.opacity = wo * 0.55;
    fetusMaterial.opacity = THREE.MathUtils.clamp(wo * 1.12, 0, 0.96);

    abdomenGroup.updateWorldMatrix(true, false);
    wombGroup.getWorldPosition(wombWorldPos);
    wombLight.position.copy(wombWorldPos);
    wombLight.position.z += 0.18;
    wombLight.intensity = wo * (1.2 + lubDub * 0.95 + kickAmp * 1.1);

    // F. Head, gaze, blinking
    kickState.maternalSmileBoost = THREE.MathUtils.lerp(kickState.maternalSmileBoost, 0, 1 - Math.exp(-1.8 * delta));
    const smile = kickState.maternalSmileBoost;

    headGroup.rotation.x = animState.headPitch + smile * 0.11 - breath * 0.012 + Math.sin(elapsed * 0.7) * 0.012;
    headGroup.rotation.y = animState.headYaw + Math.sin(elapsed * 0.52) * 0.04;
    headGroup.rotation.z = Math.sin(elapsed * 0.38) * 0.02;
    irises.forEach((iris) => { iris.position.y = -0.002 - smile * 0.004; });

    if (!blinkState.isBlinking) {
      blinkState.timer -= delta;
      if (blinkState.timer <= 0) {
        blinkState.isBlinking = true;
        blinkState.progress = 0;
        blinkState.doubleBlink = Math.random() < 0.22;
      }
    } else {
      blinkState.progress += delta / 0.2;
      if (blinkState.progress >= 1) {
        if (blinkState.doubleBlink) {
          blinkState.doubleBlink = false;
          blinkState.progress = 0;
        } else {
          blinkState.isBlinking = false;
          blinkState.timer = 3.5 + Math.random() * 2.0;
        }
      }
    }
    const blink = blinkState.isBlinking ? Math.sin(Math.min(blinkState.progress, 1) * Math.PI) : 0;
    eyelids.forEach((lid) => { lid.rotation.x = -0.25 + blink * 1.2; });

    // G. Arms via IK (smoothly chase hand goals)
    [[rightArm, animState, targetConfig.right], [leftArm, animState, targetConfig.left]].forEach(([arm, , desc]) => {
      computeHandGoal(desc, arm.side, handGoal, poleGoal, elapsed);
      if (!arm.initialised) {
        arm.handTarget.copy(handGoal);
        arm.handPole.copy(poleGoal);
        arm.initialised = true;
      } else {
        arm.handTarget.lerp(handGoal, smooth);
        arm.handPole.lerp(poleGoal, smooth);
      }
      solveArmIK(arm, arm.handTarget, arm.handPole);
    });

    // H. Ambient: halo, aura, lotus, particles
    crownHaloMat.opacity = animState.crownHaloOpacity * (0.85 + 0.15 * Math.sin(elapsed * 1.4));
    crownHaloMesh.scale.setScalar(1.0 + animState.crownHaloOpacity * 0.25 + Math.sin(elapsed * 1.4) * 0.03);
    pelvicAuraMat.opacity = animState.pelvicAuraOpacity * (0.4 + 0.25 * Math.sin(elapsed * 1.7) + lubDub * 0.12);

    footLotusGroup.scale.setScalar(0.6 + animState.lotusFootScale * 0.5);
    footLotusGroup.rotation.y = elapsed * 0.12;
    const bloom = THREE.MathUtils.clamp(animState.lotusFootScale, 0.3, 1.15);
    petals.forEach((p, i) => {
      p.rotation.x = Math.PI * (0.62 - bloom * 0.28) + Math.sin(elapsed * 1.2 + i) * 0.02;
    });
    floorGlowMat.opacity = 0.3 + bloom * 0.25;

    const pa = particleGeo.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      const sd = particleSeeds[i];
      pa[i * 3] = particleBase[i * 3] + Math.sin(elapsed * 0.5 + sd) * 0.06;
      pa[i * 3 + 1] = -1.1 + ((particleBase[i * 3 + 1] + 1.1 + elapsed * (0.05 + (sd % 1) * 0.05)) % 2.3);
      pa[i * 3 + 2] = particleBase[i * 3 + 2] + Math.cos(elapsed * 0.4 + sd) * 0.06;
    }
    particleGeo.attributes.position.needsUpdate = true;
    particleMat.opacity = 0.55 + 0.2 * Math.sin(elapsed * 1.1);

    renderer.render(scene, camera);
  }
  animate();

  // ===== API =====
  function setMonth(month) {
    const m = Math.min(9, Math.max(1, Math.round(Number(month) || 1)));
    currentMonth = m;
    targetConfig = MONTH_CONFIGS[m];
    kickState.cooldown = 1.2;
    if (m < 4) kickState.active = false;
  }

  function dispose() {
    if (isDisposed) return;
    isDisposed = true;
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    resizeObserver.disconnect();
    if (io) io.disconnect();
    document.removeEventListener('visibilitychange', onVisChange);
    domElem.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch (_) {}
    if (domElem.parentNode === containerElement) containerElement.removeChild(domElem);
  }

  return { setMonth, triggerKick: () => triggerKick(), dispose };
}
