import * as THREE from "./vendor/three.module.min.js";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.getElementById("y").textContent = new Date().getFullYear();

/* ---------- renderer / scene ---------- */
const canvas = document.getElementById("cake");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2a0f24, 0.055);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 1.2, 10);

scene.add(new THREE.HemisphereLight(0xffe6f0, 0x3a0d2c, 1.1));
const key = new THREE.DirectionalLight(0xfff4e8, 2.2);
key.position.set(4, 6, 5);
scene.add(key);
const rim = new THREE.PointLight(0xff3d7f, 30, 20);
rim.position.set(-4, 2, -3);
scene.add(rim);
const under = new THREE.PointLight(0x9ff0d4, 12, 12);
under.position.set(0, -3, 3);
scene.add(under);

/* ---------- shader trick: frosting that breathes ---------- */
const uTime = { value: 0 };
const uBreath = { value: 0 };
function wobbly(material, amp = 0.05) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uBreath = uBreath;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uTime; uniform float uBreath;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float w = sin(position.y * 6.0 + uTime * 1.7) * sin(atan(position.z, position.x) * 5.0 + uTime * 1.1);
        float b = 1.0 + uBreath * 0.04 * sin(uTime * 2.2);
        transformed.xz *= b + w * ${amp.toFixed(3)};`);
  };
  return material;
}

/* ---------- the cake ---------- */
const cake = new THREE.Group();
scene.add(cake);

const tiers = [
  { r: 1.9, h: 1.1, color: 0xffd3e2, frost: 0xff8fb8 },
  { r: 1.4, h: 0.95, color: 0xfff1e6, frost: 0xe8264f },
  { r: 0.95, h: 0.8, color: 0xffd3e2, frost: 0xfff1e6 },
];
const tierGroups = [];
const drips = [];
let y = -1.6;

tiers.forEach((t, i) => {
  const g = new THREE.Group();
  g.userData.baseY = y + t.h / 2;
  g.position.y = g.userData.baseY;

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(t.r, t.r * 1.02, t.h, 96, 24),
    wobbly(new THREE.MeshPhysicalMaterial({ color: t.color, roughness: 0.55, clearcoat: 0.3, sheen: 1, sheenColor: new THREE.Color(0xffffff) }), 0.025)
  );
  g.add(body);

  // frosting cap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(t.r * 1.04, t.r * 1.04, 0.16, 96, 4),
    wobbly(new THREE.MeshPhysicalMaterial({ color: t.frost, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }), 0.04)
  );
  cap.position.y = t.h / 2;
  g.add(cap);

  // drips
  const dripMat = new THREE.MeshPhysicalMaterial({ color: t.frost, roughness: 0.15, clearcoat: 1 });
  const n = 14 + i * -3;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + i;
    const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.045 + Math.random() * 0.04, 1, 6, 12), dripMat);
    d.position.set(Math.cos(a) * t.r * 1.03, t.h / 2, Math.sin(a) * t.r * 1.03);
    d.userData = { top: t.h / 2, speed: 0.4 + Math.random() * 0.9, phase: Math.random() * 6, max: 0.25 + Math.random() * t.h * 0.7 };
    g.add(d);
    drips.push(d);
  }

  // pearl ring at the base
  const pearlGeo = new THREE.SphereGeometry(0.075, 16, 12);
  const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xfff7f0, roughness: 0.1, iridescence: 1, clearcoat: 1 });
  const pearls = new THREE.InstancedMesh(pearlGeo, pearlMat, 60);
  const m = new THREE.Matrix4();
  for (let k = 0; k < 60; k++) {
    const a = (k / 60) * Math.PI * 2;
    m.makeTranslation(Math.cos(a) * t.r * 1.04, -t.h / 2 + 0.06, Math.sin(a) * t.r * 1.04);
    pearls.setMatrixAt(k, m);
  }
  g.add(pearls);

  cake.add(g);
  tierGroups.push(g);
  y += t.h + 0.08;
});

/* ---------- eyes ---------- */
function makeEye(size) {
  const eye = new THREE.Group();
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(size, 48, 32),
    new THREE.MeshPhysicalMaterial({ color: 0xfffaf5, roughness: 0.08, clearcoat: 1 })
  );
  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(size * 0.52, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.35),
    new THREE.MeshPhysicalMaterial({ color: 0x1d8f6e, roughness: 0.3, clearcoat: 1, emissive: 0x0a3328 })
  );
  iris.rotation.x = Math.PI / 2;
  iris.position.z = size * 0.55;
  iris.scale.set(1, 1, 0.9);
  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(size * 0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.4),
    new THREE.MeshBasicMaterial({ color: 0x050102 })
  );
  pupil.rotation.x = Math.PI / 2;
  pupil.position.z = size * 0.72;
  const glint = new THREE.Mesh(new THREE.SphereGeometry(size * 0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  glint.position.set(size * 0.18, size * 0.2, size * 0.98);
  // eyelid: a frosting shell that closes over the eye
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(size * 1.04, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0xff8fb8, roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide })
  );
  const look = new THREE.Group();
  look.add(ball, iris, pupil, glint);
  eye.add(look, lid);
  eye.userData = { look, lid, pupil, open: 1, target: 1, nextBlink: 1 + Math.random() * 4 };
  return eye;
}
function setLid(eye, open) {
  // open=1 -> lid rolled back; open=0 -> lid covers the eye
  // the lid is a hemisphere: +PI/2 covers the front (+z), -1.1 tucks it up and back
  eye.userData.lid.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -1.1, open);
}

const bigEye = makeEye(0.62);
const topTier = tierGroups[2];
bigEye.position.set(0, tiers[2].h / 2 + 0.62, 0);
topTier.add(bigEye);

// small eyes buried in the tiers, they open as you scroll
const smallEyes = [];
[[0, 0.15, 1.6], [1, -0.05, 0.4], [0, -0.1, -0.9], [1, 0.1, -2.4], [0, 0.0, 3.4]].forEach(([ti, yy, ang]) => {
  const t = tiers[ti];
  const e = makeEye(0.17 + Math.random() * 0.06);
  e.position.set(Math.cos(ang) * t.r * 0.98, yy, Math.sin(ang) * t.r * 0.98);
  e.lookAt(e.position.clone().multiplyScalar(3).setY(yy));
  e.userData.open = 0;
  e.userData.target = 0;
  tierGroups[ti].add(e);
  smallEyes.push(e);
});

/* ---------- zero-gravity sprinkles ---------- */
const SPR = reduceMotion ? 120 : 420;
const sprinkles = new THREE.InstancedMesh(
  new THREE.CapsuleGeometry(0.025, 0.12, 4, 6),
  new THREE.MeshStandardMaterial({ roughness: 0.4 }),
  SPR
);
const palette = [0xff8fb8, 0xe8264f, 0x9ff0d4, 0xfff1e6, 0xffd166, 0xb48cff].map((c) => new THREE.Color(c));
const sprData = [];
for (let i = 0; i < SPR; i++) {
  sprData.push({
    r: 2.4 + Math.random() * 4.5,
    a: Math.random() * Math.PI * 2,
    y: (Math.random() - 0.5) * 7,
    s: (0.05 + Math.random() * 0.2) * (Math.random() < 0.5 ? 1 : -1),
    rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
    spin: Math.random() * 2,
  });
  sprinkles.setColorAt(i, palette[i % palette.length]);
}
scene.add(sprinkles);
const dummy = new THREE.Object3D();

/* ---------- input ---------- */
const mouse = new THREE.Vector2(0, 0);
const mouseSmooth = new THREE.Vector2(0, 0);
addEventListener("pointermove", (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
});

let scroll = 0;
let scrollSmooth = 0;
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  scroll = max > 0 ? scrollY / max : 0;
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();

addEventListener("resize", () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  layout();
  sizeDrips();
});
function layout() {
  // on narrow screens, pull the camera back so the cake fits
  camera.userData.baseZ = innerWidth < 640 ? 13.5 : 10;
  cake.userData.baseX = innerWidth > 900 ? 2.2 : 0;
}
layout();

/* ---------- reveal cards ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach((en) => en.isIntersecting && en.target.classList.add("in"));
}, { threshold: 0.25 });
document.querySelectorAll(".card").forEach((c) => io.observe(c));

/* ---------- animate ---------- */
const clock = new THREE.Clock();
const lookTarget = new THREE.Vector3();
const tmpV = new THREE.Vector3();

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  uTime.value = t;
  uBreath.value = 1;

  mouseSmooth.lerp(mouse, 0.08);
  scrollSmooth += (scroll - scrollSmooth) * 0.07;
  const p = scrollSmooth;

  // camera: slow orbit + dive
  camera.position.z = camera.userData.baseZ - p * 3.2;
  camera.position.y = 1.2 + mouseSmooth.y * 0.4 - p * 1.2;
  camera.position.x = mouseSmooth.x * 0.8;
  camera.lookAt(0, 0.4 - p * 0.6, 0);

  // cake: floats, rotates, and comes apart with scroll
  cake.position.y = Math.sin(t * 0.8) * 0.12;
  cake.position.x = cake.userData.baseX * (1 - Math.min(p * 5, 1));
  cake.rotation.y = t * 0.12 + p * Math.PI * 2.2;
  cake.rotation.z = Math.sin(t * 0.5) * 0.03 + mouseSmooth.x * 0.05;
  const split = Math.max(0, Math.min(1, (p - 0.12) / 0.4)) * (1 - Math.max(0, (p - 0.82) / 0.18));
  tierGroups.forEach((g, i) => {
    g.position.y = g.userData.baseY + split * i * 0.9;
    g.rotation.y = split * (i - 1) * 0.9 + Math.sin(t * 0.7 + i) * split * 0.15;
  });

  // drips grow, stretch, and reset
  drips.forEach((d) => {
    const u = d.userData;
    const k = ((t * u.speed + u.phase) % 4) / 4; // 0..1 loop
    const len = u.max * Math.sin(Math.min(k * 1.3, 1) * Math.PI * 0.5);
    d.scale.set(1, Math.max(0.05, len), 1);
    d.position.y = u.top - len * 0.5;
  });

  // big eye tracks the pointer (in world space)
  lookTarget.set(mouseSmooth.x * 6, mouseSmooth.y * 4 + 1, camera.position.z);
  [bigEye, ...smallEyes].forEach((e, idx) => {
    const ud = e.userData;
    // blink
    ud.nextBlink -= dt;
    if (ud.nextBlink < 0) {
      ud.blinkT = 0.18;
      ud.nextBlink = 2 + Math.random() * 5;
    }
    let closed = 0;
    if (ud.blinkT > 0) { ud.blinkT -= dt; closed = 1; }
    if (idx > 0) ud.target = p > 0.35 + idx * 0.06 ? 1 : 0;
    ud.open += ((closed ? 0 : ud.target) - ud.open) * (closed ? 0.6 : 0.12);
    setLid(e, ud.open);

    // aim the inner eyeball at the viewer/pointer
    e.updateWorldMatrix(true, false);
    tmpV.copy(lookTarget);
    e.worldToLocal(tmpV);
    const yaw = Math.atan2(tmpV.x, tmpV.z);
    const pitch = Math.atan2(-tmpV.y, Math.hypot(tmpV.x, tmpV.z));
    const lim = idx === 0 ? 0.9 : 0.6;
    ud.look.rotation.y += (THREE.MathUtils.clamp(yaw, -lim, lim) - ud.look.rotation.y) * 0.15;
    ud.look.rotation.x += (THREE.MathUtils.clamp(pitch, -lim, lim) - ud.look.rotation.x) * 0.15;
    // pupil dilates as you dive in
    const s = 1 + p * 0.6 + Math.sin(t * 3 + idx) * 0.04;
    ud.pupil.scale.set(s, s, 1);
  });

  // sprinkles orbit like a slow galaxy, pulled in as you scroll
  for (let i = 0; i < SPR; i++) {
    const s = sprData[i];
    s.a += s.s * dt * (1 + p * 2);
    const r = s.r * (1 - p * 0.35);
    dummy.position.set(Math.cos(s.a) * r, s.y + Math.sin(t * 0.6 + i) * 0.25, Math.sin(s.a) * r);
    dummy.rotation.set(s.rot.x + t * s.spin, s.rot.y + t * s.spin * 0.7, s.rot.z);
    dummy.updateMatrix();
    sprinkles.setMatrixAt(i, dummy.matrix);
  }
  sprinkles.instanceMatrix.needsUpdate = true;

  // the light gets more ominous near the end
  rim.intensity = 30 + p * 60 + Math.sin(t * 2) * 6;
  scene.fog.density = 0.055 + p * 0.03;

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

/* ---------- 2D layer: cursor that leaks frosting ---------- */
const dc = document.getElementById("drips");
const ctx = dc.getContext("2d");
const finePointer = matchMedia("(hover: hover)").matches;
function sizeDrips() {
  dc.width = innerWidth * Math.min(devicePixelRatio, 2);
  dc.height = innerHeight * Math.min(devicePixelRatio, 2);
  ctx.setTransform(Math.min(devicePixelRatio, 2), 0, 0, Math.min(devicePixelRatio, 2), 0, 0);
}
sizeDrips();

const cur = { x: innerWidth / 2, y: innerHeight / 2, sx: innerWidth / 2, sy: innerHeight / 2, hover: 0 };
const blobs = [];
addEventListener("pointermove", (e) => {
  cur.x = e.clientX; cur.y = e.clientY;
  if (!reduceMotion && Math.random() < 0.35) {
    blobs.push({ x: e.clientX + (Math.random() - 0.5) * 10, y: e.clientY, r: 3 + Math.random() * 5, vy: 0, len: 0, life: 1,
      c: ["#ff8fb8", "#e8264f", "#fff1e6"][Math.floor(Math.random() * 3)] });
  }
});
document.querySelectorAll("a").forEach((a) => {
  a.addEventListener("pointerenter", () => (cur.hover = 1));
  a.addEventListener("pointerleave", () => (cur.hover = 0));
});

let hoverS = 0;
function drawDrips() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = blobs.length - 1; i >= 0; i--) {
    const b = blobs[i];
    b.vy += 0.08;
    b.len = Math.min(b.len + b.vy * 0.6, 60);
    b.y += b.vy * 0.25;
    b.life -= 0.012;
    if (b.life <= 0) { blobs.splice(i, 1); continue; }
    ctx.globalAlpha = b.life;
    ctx.fillStyle = b.c;
    ctx.beginPath();
    ctx.moveTo(b.x - b.r, b.y);
    ctx.quadraticCurveTo(b.x - b.r * 0.6, b.y + b.len, b.x, b.y + b.len + b.r);
    ctx.quadraticCurveTo(b.x + b.r * 0.6, b.y + b.len, b.x + b.r, b.y);
    ctx.arc(b.x, b.y, b.r, 0, Math.PI, true);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (finePointer) {
    cur.sx += (cur.x - cur.sx) * 0.25;
    cur.sy += (cur.y - cur.sy) * 0.25;
    hoverS += (cur.hover - hoverS) * 0.15;
    // cursor = a tiny eye of its own
    const R = 14 + hoverS * 16;
    ctx.fillStyle = "#fff1e6";
    ctx.beginPath(); ctx.ellipse(cur.sx, cur.sy, R, R * (0.65 + hoverS * 0.35), 0, 0, Math.PI * 2); ctx.fill();
    const dx = (cur.x - cur.sx) * 0.4, dy = (cur.y - cur.sy) * 0.4;
    ctx.fillStyle = "#1d8f6e";
    ctx.beginPath(); ctx.arc(cur.sx + dx, cur.sy + dy, R * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#050102";
    ctx.beginPath(); ctx.arc(cur.sx + dx, cur.sy + dy, R * (0.2 + hoverS * 0.12), 0, Math.PI * 2); ctx.fill();
  }
  requestAnimationFrame(drawDrips);
}
drawDrips();
