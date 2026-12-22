/* 3D 털 시뮬레이션 — 셸 텍스처링(Shell texturing) GPU 털 엔진
 * 같은 메시를 N겹(셸)으로 인스턴싱하고, 버텍스 셰이더가 각 셸을 법선 방향으로 밀어내며 중력·바람·관성·쓰다듬기 힘으로 휘게 합니다.
 * 프래그먼트 셰이더는 UV 격자마다 가닥 하나를 해시로 만들고, 셸 높이에 따라 가늘어지게 잘라(discard) 털 한 올을 표현합니다. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const MAX_SHELLS = 128;

const VERT = /* glsl */ `
uniform float uShells, uLen, uLenMul, uTime, uStiff, uCurl;
uniform vec3 uForce, uWind, uRootPos;
uniform vec4 uPet;
varying vec2 vUv; varying float vH; varying vec3 vN; varying vec3 vW; varying vec3 vObj;
void main() {
  float h = (float(gl_InstanceID) + 1.0) / uShells;
  vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 wn = normalize(mat3(modelMatrix) * normal);
  float L = uLen * uLenMul;
  float gust = 0.6 + 0.4 * sin(uTime * 2.1 + wp.x * 2.3 + wp.z * 1.7) * sin(uTime * 1.3 + wp.y * 3.1);
  vec3 f = (uForce + uWind * gust) / uStiff;
  f -= wn * min(0.0, dot(f, wn)) * 0.85;                       // 피부 안쪽으로 파고들지 않게
  vec3 side = normalize(cross(wn, abs(wn.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 up2 = cross(wn, side);
  float ph = fract(sin(dot(floor(uv * 90.0), vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  vec3 curl = (side * sin(h * 9.0 + ph) + up2 * cos(h * 9.0 + ph)) * uCurl * L * 0.4 * h;
  vec3 p = wp + wn * L * h + f * L * h * h + curl;
  float k = uPet.w > 0.0 ? 1.0 - smoothstep(0.0, uPet.w, distance(wp, uPet.xyz)) : 0.0;  // 쓰다듬기
  p -= wn * L * h * k * 0.7;
  p += normalize(wp - uPet.xyz + 1e-4) * L * h * k * 0.7;
  vUv = uv; vH = h; vN = wn; vW = p; vObj = wp - uRootPos;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uDensity, uThick;
uniform vec2 uAspect;
uniform vec3 uColRoot, uColTip, uColAccent, uLightDir, uLightCol, uAmb, uRimCol;
uniform int uPattern;
varying vec2 vUv; varying float vH; varying vec3 vN; varying vec3 vW; varying vec3 vObj;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec2 st = vUv * uAspect * uDensity;
  vec2 cell = floor(st), f = fract(st) - 0.5;
  float len = mix(0.5, 1.0, hash(cell));
  if (vH > len) discard;
  vec2 j = vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5;
  float t = vH / len;
  if (length(f - j * 0.5) > uThick * (1.0 - t * 0.7)) discard;
  vec3 col = mix(uColRoot, uColTip, smoothstep(0.0, 1.0, t));
  float m = 0.0;
  if (uPattern == 1) m = smoothstep(0.6, 0.66, noise(vObj * 3.4));
  else if (uPattern == 2) m = step(0.55, fract(vObj.x * 1.8 + vObj.y * 0.5 + noise(vObj * 2.0) * 0.7));
  else if (uPattern == 3) m = smoothstep(0.1, 0.5, vN.z * 0.7 - vN.y * 0.5);
  else if (uPattern == 4) m = smoothstep(0.5, 1.0, t);
  col = mix(col, uColAccent * mix(0.55, 1.0, t), m);
  col *= mix(0.82, 1.12, hash(cell + 11.3));                  // 가닥마다 살짝 다른 색
  vec3 V = normalize(cameraPosition - vW), L = normalize(uLightDir), H = normalize(L + V);
  float diff = clamp(dot(vN, L) * 0.5 + 0.5, 0.0, 1.0);
  float ao = mix(0.22, 1.0, pow(vH, 0.7));
  float spec = pow(max(dot(vN, H), 0.0), 18.0) * 0.22 * t;
  float rim = pow(1.0 - max(dot(V, vN), 0.0), 2.5) * t;
  gl_FragColor = vec4(col * (uAmb + uLightCol * diff) * ao + uLightCol * spec + uRimCol * rim * 0.55, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* 체형: 타원체 파트 목록 (g: 애니메이션 그룹, lm: 털 길이 배율) */
const SPECIES = {
  puff: { parts: [
    { g: "body", r: [1.05, 0.95, 1.0], p: [0, 1.0, 0], rot: [0, 0, Math.PI / 2], swap: true },
    { g: "head", r: [0.2, 0.3, 0.14], p: [-0.45, 1.85, 0.1], rot: [0, 0, 0.45], lm: 0.8 },
    { g: "head", r: [0.2, 0.3, 0.14], p: [0.45, 1.85, 0.1], rot: [0, 0, -0.45], lm: 0.8 },
    { g: "body", r: [0.26, 0.15, 0.32], p: [-0.42, 0.1, 0.4], lm: 0.6 }, { g: "body", r: [0.26, 0.15, 0.32], p: [0.42, 0.1, 0.4], lm: 0.6 },
  ], head: 0, eyes: [[-0.36, 0.22, 0.9], [0.36, 0.22, 0.9]], eye: 0.12, nose: null, headPivot: [0, 1.4, 0] },
  fox: { parts: [
    { g: "body", r: [0.62, 0.6, 1.0], p: [0, 0.95, -0.1] },
    { g: "head", r: [0.5, 0.46, 0.52], p: [0, 1.62, 0.85] },
    { g: "head", r: [0.2, 0.17, 0.34], p: [0, 1.5, 1.3], lm: 0.45 },
    { g: "head", r: [0.17, 0.36, 0.08], p: [-0.27, 2.08, 0.78], rot: [0, 0, 0.3], lm: 0.6 },
    { g: "head", r: [0.17, 0.36, 0.08], p: [0.27, 2.08, 0.78], rot: [0, 0, -0.3], lm: 0.6 },
    { g: "body", r: [0.14, 0.42, 0.14], p: [-0.32, 0.38, 0.45], lm: 0.5 }, { g: "body", r: [0.14, 0.42, 0.14], p: [0.32, 0.38, 0.45], lm: 0.5 },
    { g: "body", r: [0.14, 0.42, 0.14], p: [-0.32, 0.38, -0.62], lm: 0.5 }, { g: "body", r: [0.14, 0.42, 0.14], p: [0.32, 0.38, -0.62], lm: 0.5 },
    { g: "tail", r: [0.3, 0.3, 0.85], p: [0, 1.2, -1.65], rot: [0.5, 0, 0], lm: 1.8 },
  ], head: 1, eyes: [[-0.45, 0.3, 0.84], [0.45, 0.3, 0.84]], eye: 0.075, nose: [2, [0, 0.1, 1]], headPivot: [0, 1.4, 0.5], tailPivot: [0, 1.0, -0.95] },
  bear: { parts: [
    { g: "body", r: [0.95, 0.9, 0.85], p: [0, 0.95, 0] },
    { g: "head", r: [0.62, 0.58, 0.58], p: [0, 2.05, 0.2] },
    { g: "head", r: [0.28, 0.22, 0.24], p: [0, 1.9, 0.72], lm: 0.45 },
    { g: "head", r: [0.2, 0.2, 0.12], p: [-0.46, 2.55, 0.12] }, { g: "head", r: [0.2, 0.2, 0.12], p: [0.46, 2.55, 0.12] },
    { g: "body", r: [0.22, 0.42, 0.22], p: [-0.85, 1.0, 0.3], rot: [0, 0, 0.5], lm: 0.8 }, { g: "body", r: [0.22, 0.42, 0.22], p: [0.85, 1.0, 0.3], rot: [0, 0, -0.5], lm: 0.8 },
    { g: "body", r: [0.27, 0.22, 0.36], p: [-0.45, 0.2, 0.45], lm: 0.7 }, { g: "body", r: [0.27, 0.22, 0.36], p: [0.45, 0.2, 0.45], lm: 0.7 },
  ], head: 1, eyes: [[-0.4, 0.28, 0.87], [0.4, 0.28, 0.87]], eye: 0.08, nose: [2, [0, 0.25, 1]], headPivot: [0, 1.7, 0.1] },
  bunny: { parts: [
    { g: "body", r: [0.8, 0.78, 0.85], p: [0, 0.85, -0.1] },
    { g: "head", r: [0.5, 0.48, 0.48], p: [0, 1.72, 0.45] },
    { g: "head", r: [0.14, 0.55, 0.08], p: [-0.2, 2.5, 0.3], rot: [-0.2, 0, 0.15], lm: 0.6 },
    { g: "head", r: [0.14, 0.55, 0.08], p: [0.2, 2.5, 0.3], rot: [-0.2, 0, -0.15], lm: 0.6 },
    { g: "tail", r: [0.22, 0.22, 0.22], p: [0, 0.85, -0.98], lm: 1.6 },
    { g: "body", r: [0.2, 0.14, 0.4], p: [-0.36, 0.12, 0.38], lm: 0.6 }, { g: "body", r: [0.2, 0.14, 0.4], p: [0.36, 0.12, 0.38], lm: 0.6 },
  ], head: 1, eyes: [[-0.5, 0.25, 0.83], [0.5, 0.25, 0.83]], eye: 0.075, nose: [1, [0, -0.05, 1]], headPivot: [0, 1.4, 0.3], tailPivot: [0, 0.85, -0.8] },
};
const PATTERNS = ["solid", "spots", "stripes", "belly", "tips"];

function gradTex(stops) {
  const c = document.createElement("canvas"); c.width = 4; c.height = 256; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 256); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const rEll = (r, d) => 1 / Math.sqrt((d.x / r[0]) ** 2 + (d.y / r[1]) ** 2 + (d.z / r[2]) ** 2);

export class FurLab {
  constructor(el, hooks = {}) {
    this.el = el; this.hooks = hooks;
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true });
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.domElement.className = "gl";
    el.prepend(R.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200); this.camera.position.set(3.6, 2.6, 5.2);
    this.controls = new OrbitControls(this.camera, R.domElement);
    Object.assign(this.controls, { enableDamping: true, minDistance: 2.4, maxDistance: 12, maxPolarAngle: Math.PI * 0.52, autoRotateSpeed: 1.2 });
    this.controls.target.set(0, 1.15, 0);
    // 공유 유니폼 (모든 털 재질이 같은 객체를 참조 → 한 번 바꾸면 전체 반영)
    this.U = {
      uShells: { value: 48 }, uLen: { value: 0.2 }, uTime: { value: 0 }, uStiff: { value: 1 }, uCurl: { value: 0 },
      uForce: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() }, uRootPos: { value: new THREE.Vector3() }, uPet: { value: new THREE.Vector4(0, 0, 0, 0) },
      uDensity: { value: 140 }, uThick: { value: 0.4 }, uAspect: { value: new THREE.Vector2(2, 1) },
      uColRoot: { value: new THREE.Color() }, uColTip: { value: new THREE.Color() }, uColAccent: { value: new THREE.Color() }, uPattern: { value: 0 },
      uLightDir: { value: new THREE.Vector3(3, 5, 4) }, uLightCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.25, 0.25, 0.28) }, uRimCol: { value: new THREE.Color(0.6, 0.7, 1) },
    };
    this.hemi = new THREE.HemisphereLight("#ffffff", "#333333", 0.8); this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight("#ffffff", 2.2); this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 30 }); this.scene.add(this.key);
    this.envGroup = new THREE.Group(); this.scene.add(this.envGroup);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.style = {}; this.phys = { y: 0, vy: 0, sx: 0, shakeT: 0, prev: new THREE.Vector3(), prevV: new THREE.Vector3(), disp: new THREE.Vector3(), dv: new THREE.Vector3(), gustT: 0 };
    this.ray = new THREE.Raycaster(); this.mouse = new THREE.Vector2(); this.petOn = false;
    R.domElement.addEventListener("pointermove", (e) => { const b = R.domElement.getBoundingClientRect(); this.mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); this.petOn = true; });
    R.domElement.addEventListener("pointerleave", () => (this.petOn = false));
    this.resize(); new ResizeObserver(() => this.resize()).observe(el);
    this.clock = new THREE.Clock(); this.fpsN = 0; this.fpsT = 0;
    R.setAnimationLoop(() => this.frame());
  }
  resize() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w / h < 1 ? 55 : 40; this.camera.updateProjectionMatrix(); }

  furMaterial(extra = {}) {
    return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...this.U, uLenMul: { value: 1 }, ...extra } });
  }
  furMesh(geo, lm, extra) {
    const m = new THREE.InstancedMesh(geo, this.furMaterial({ ...extra, uLenMul: { value: lm } }), MAX_SHELLS);
    m.count = this.U.uShells.value; m.frustumCulled = false; this.furMeshes.push(m); return m;
  }

  /* 스타일 적용: 체형이 바뀌면 다시 만들고, 나머지는 유니폼만 갱신 */
  apply(s) {
    const prev = this.style; this.style = { ...s };
    if (prev.species !== s.species) this.buildCreature(s.species);
    if (prev.env !== s.env) this.buildEnv(s.env);
    const U = this.U;
    U.uLen.value = s.length; U.uDensity.value = s.density; U.uStiff.value = s.stiffness; U.uCurl.value = s.curl; U.uThick.value = s.thick;
    U.uShells.value = s.shells; this.furMeshes.forEach((m) => (m.count = m.userData.shells ?? s.shells));
    U.uColRoot.value.set(s.root); U.uColTip.value.set(s.tip); U.uColAccent.value.set(s.accent); U.uPattern.value = Math.max(0, PATTERNS.indexOf(s.pattern));
    this.skinMat.color.set(s.root).lerp(new THREE.Color(s.tip), 0.3).multiplyScalar(0.7);
    this.placeEyes();
    this.hooks.stats?.(this.stats());
  }
  stats() {
    const d = this.style.density || 0; let cells = 0;
    for (const p of SPECIES[this.style.species]?.parts || []) cells += 2 * d * d * Math.min(1, (p.r[0] + p.r[1] + p.r[2]) / 3);
    return { shells: this.style.shells, strands: Math.round(cells * 0.75), draws: this.furMeshes.length + (this.grass ? 1 : 0) };
  }

  buildCreature(sp) {
    this.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== this.skinMat) o.material.dispose?.(); } });
    this.root.clear(); this.furMeshes = (this.furMeshes || []).filter((m) => m.userData.grass);
    const S = this.spec = SPECIES[sp] || SPECIES.puff;
    this.skinMat = this.skinMat || new THREE.MeshStandardMaterial({ roughness: 0.9 });
    const mkPivot = (pv) => { const outer = new THREE.Group(), inner = new THREE.Group(); outer.position.fromArray(pv || [0, 0, 0]); inner.position.fromArray(pv || [0, 0, 0]).negate(); outer.add(inner); this.root.add(outer); return { outer, inner }; };
    this.groups = { body: mkPivot([0, 0, 0]), head: mkPivot(S.headPivot), tail: mkPivot(S.tailPivot) };
    this.partInfo = [];
    S.parts.forEach((p, i) => {
      const geo = new THREE.SphereGeometry(1, 64, 40); geo.scale(...(p.swap ? [p.r[1], p.r[0], p.r[2]] : p.r)); // swap: 극점을 옆으로 돌릴 때 축 보정
      if (p.rot) geo.rotateX(p.rot[0]).rotateY(p.rot[1]).rotateZ(p.rot[2]);
      geo.translate(...p.p);
      const skin = new THREE.Mesh(geo, this.skinMat); skin.castShadow = true; skin.userData.skin = true;
      const g = this.groups[p.g].inner; g.add(skin); g.add(this.furMesh(geo, p.lm ?? 1));
      this.partInfo[i] = p;
    });
    const eyeM = new THREE.MeshStandardMaterial({ color: "#0b0b0f", roughness: 0.08, metalness: 0.1 }), hiM = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    this.eyes = S.eyes.map(() => { const e = new THREE.Mesh(new THREE.SphereGeometry(S.eye, 24, 16), eyeM); const hi = new THREE.Mesh(new THREE.SphereGeometry(S.eye * 0.3, 10, 8), hiM); hi.position.set(S.eye * 0.35, S.eye * 0.4, S.eye * 0.75); e.add(hi); this.groups.head.inner.add(e); return e; });
    if (S.nose) { this.nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: sp === "bunny" ? "#f472b6" : "#111", roughness: 0.25 })); this.groups.head.inner.add(this.nose); } else this.nose = null;
  }
  placeEyes() {
    const S = this.spec, L = this.style.length || 0.2;
    const at = (partIdx, dir, lmF, extra = 0) => { const p = S.parts[partIdx], d = new THREE.Vector3(...dir).normalize(); return new THREE.Vector3(...p.p).addScaledVector(d, rEll(p.r, d) + L * (p.lm ?? 1) * lmF + extra); };
    S.eyes.forEach((dir, i) => this.eyes[i].position.copy(at(S.head, dir, 0.55, S.eye * 0.3)));
    if (this.nose) this.nose.position.copy(at(S.nose[0], S.nose[1], 0.7, 0.02));
  }

  buildEnv(env) {
    this.envGroup.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } });
    this.envGroup.clear(); this.furMeshes = (this.furMeshes || []).filter((m) => !m.userData.grass); this.grass = null;
    const U = this.U, s = this.scene;
    if (env === "nature") {
      s.background = gradTex([[0, "#5aa7f0"], [0.55, "#bfe0ff"], [1, "#fde9b8"]]); s.fog = new THREE.Fog("#cfe6ff", 12, 34);
      this.hemi.color.set("#dbeeff"); this.hemi.groundColor.set("#4d6b2a"); this.hemi.intensity = 1.0;
      this.key.color.set("#fff1d6"); this.key.intensity = 2.6; this.key.position.set(-4, 7, 3);
      U.uLightDir.value.set(-4, 7, 3); U.uLightCol.value.set("#fff1d6"); U.uAmb.value.setRGB(0.3, 0.34, 0.4); U.uRimCol.value.set("#ffe3a3");
      const gm = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: "#3f5f1f", roughness: 1 })); gm.rotation.x = -Math.PI / 2; gm.receiveShadow = true; this.envGroup.add(gm);
      // 잔디도 같은 셸 셰이더로 (가닥 길이·색만 다름)
      const geo = new THREE.CircleGeometry(16, 64);
      const grass = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U,
        uShells: { value: 20 }, uLen: { value: 0.32 }, uLenMul: { value: 1 }, uStiff: { value: 1.4 }, uCurl: { value: 0 }, uForce: { value: new THREE.Vector3(0, -0.05, 0) }, uPet: { value: new THREE.Vector4() },
        uDensity: { value: 520 }, uThick: { value: 0.3 }, uAspect: { value: new THREE.Vector2(1, 1) }, uPattern: { value: 1 },
        uColRoot: { value: new THREE.Color("#2f4a12") }, uColTip: { value: new THREE.Color("#a3d65c") }, uColAccent: { value: new THREE.Color("#e8d27a") } } }), 20);
      grass.rotation.x = -Math.PI / 2; grass.frustumCulled = false; grass.userData = { grass: true, shells: 20 }; this.envGroup.add(grass); this.furMeshes.push(grass); this.grass = grass;
      const fl = new THREE.MeshStandardMaterial({ color: "#f9fafb", emissive: "#333" }), fc = new THREE.MeshStandardMaterial({ color: "#facc15" });
      for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = 2.6 + Math.random() * 7; const f = new THREE.Group(); for (let k = 0; k < 5; k++) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), fl); pt.scale.set(1, 0.4, 1.6); pt.position.set(Math.cos(k * 1.256) * 0.08, 0, Math.sin(k * 1.256) * 0.08); pt.rotation.y = -k * 1.256; f.add(pt); } f.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), fc)); f.position.set(Math.cos(a) * r, 0.36, Math.sin(a) * r); this.envGroup.add(f); }
    } else {
      s.background = gradTex([[0, "#2b2d38"], [0.6, "#17181f"], [1, "#0e0f14"]]); s.fog = null;
      this.hemi.color.set("#ffffff"); this.hemi.groundColor.set("#2a2a33"); this.hemi.intensity = 1.0;
      this.key.color.set("#ffffff"); this.key.intensity = 2.4; this.key.position.set(3, 6, 4);
      U.uLightDir.value.set(3, 6, 4); U.uLightCol.value.set("#fffaf2"); U.uAmb.value.setRGB(0.2, 0.2, 0.24); U.uRimCol.value.set("#8fb4ff");
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, 0.3, 64), new THREE.MeshStandardMaterial({ color: "#3a3d4c", roughness: 0.45, metalness: 0.2 })); ped.position.y = -0.15; ped.receiveShadow = true; this.envGroup.add(ped);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.015, 8, 96), new THREE.MeshBasicMaterial({ color: "#8fb4ff" })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.005; this.envGroup.add(ring);
      const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: "#121318", roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.3; floor.receiveShadow = true; this.envGroup.add(floor);
    }
  }

  hop() { if (this.phys.y <= 0.001) this.phys.vy = 4.2; }
  shake() { this.phys.shakeT = 1.1; }
  gust() { this.phys.gustT = 2.2; }
  setSpin(on) { this.controls.autoRotate = on; }

  frame() {
    const dt = Math.min(0.05, this.clock.getDelta()), t = this.clock.elapsedTime, P = this.phys, U = this.U, s = this.style;
    if (!this.spec) return;
    U.uTime.value = t;
    // 몸 움직임 (점프 · 흔들기 · 숨쉬기)
    P.vy -= 14 * dt; P.y += P.vy * dt; if (P.y < 0) { P.y = 0; P.vy = 0; }
    P.shakeT = Math.max(0, P.shakeT - dt); P.sx = Math.sin(t * 22) * 0.18 * Math.min(1, P.shakeT * 1.5);
    this.root.position.set(P.sx, P.y, 0);
    this.groups.body.outer.scale.set(1, 1 + Math.sin(t * 2.2) * 0.012, 1);
    this.groups.head.outer.rotation.set(Math.sin(t * 0.7) * 0.06, Math.sin(t * 0.45) * 0.25, Math.sin(t * 0.9) * 0.05);
    this.groups.tail.outer.rotation.set(Math.sin(t * 1.7) * 0.12, Math.sin(t * 2.3) * 0.35, 0);
    // 관성: 몸의 가속도 반대 방향으로 털이 밀리는 스프링-댐퍼
    const pos = this.root.position, vel = pos.clone().sub(P.prev).divideScalar(dt || 1 / 60), acc = vel.clone().sub(P.prevV).divideScalar(dt || 1 / 60);
    P.prev.copy(pos); P.prevV.copy(vel);
    const k = 70, c = 9;
    P.dv.addScaledVector(P.disp, -k * dt).addScaledVector(P.dv, -c * dt).addScaledVector(acc.clampLength(0, 400), -1.2 * dt);
    P.disp.addScaledVector(P.dv, dt).clampLength(0, 2.5);
    U.uForce.value.set(0, -(s.gravity ?? 0.5) * 0.9, 0).add(P.disp);
    P.gustT = Math.max(0, P.gustT - dt);
    const w = (s.wind ?? 0.2) * (1 + Math.min(1, P.gustT) * 3.5);
    U.uWind.value.set(Math.cos(t * 0.21) * w, 0, Math.sin(t * 0.17) * 0.4 * w + w * 0.5);
    U.uRootPos.value.copy(pos);
    // 쓰다듬기: 커서가 닿은 피부 위치
    const pet = U.uPet.value;
    if (this.petOn) {
      this.ray.setFromCamera(this.mouse, this.camera);
      const hit = this.ray.intersectObjects(this.root.children, true).find((h) => h.object.userData.skin);
      if (hit) { pet.x = hit.point.x; pet.y = hit.point.y; pet.z = hit.point.z; pet.w += (0.5 - pet.w) * Math.min(1, dt * 10); } else pet.w *= 1 - Math.min(1, dt * 6);
    } else pet.w *= 1 - Math.min(1, dt * 6);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    const now = performance.now(); this.fpsN++; if (!this.fpsT) this.fpsT = now; if (now - this.fpsT > 500) { this.hooks.fps?.(Math.round(this.fpsN * 1000 / (now - this.fpsT))); this.fpsN = 0; this.fpsT = now; }
  }
}
export { PATTERNS };
