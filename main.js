/**
 * Experiência 3D (WebGL) + cursor-olho (Canvas 2D).
 * Totalmente separada da interface comercial (js/app.js): se este módulo
 * falhar, o site continua navegável e a arte estática (.arte-fallback) aparece.
 */
import * as THREE from "./vendor/three.module.min.js";

const root = document.documentElement;
const mqReduce = matchMedia("(prefers-reduced-motion: reduce)");
let reduceMotion = mqReduce.matches;
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const lowPower =
  (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || (coarse && Math.min(screen.width, screen.height) < 500);

/* ======================================================================
   WebGL
   ====================================================================== */
const canvas = document.getElementById("cake");
let renderer = null;
function suportaWebGL() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext(); // libera o contexto de teste
    return !!gl;
  } catch {
    return false;
  }
}
function montar() {
  if (!suportaWebGL()) {
    console.info("WebGL indisponível — usando arte estática.");
    return;
  }
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, alpha: true, powerPreference: "high-performance" });
    iniciar3D(renderer);
  } catch (e) {
    console.warn("Falha ao montar a cena 3D — usando arte estática.", e?.message || e);
    root.classList.remove("webgl-ok");
  }
}

// O 3D começa depois do primeiro paint: texto e botões aparecem antes.
function quandoOcioso(fn) {
  const go = () => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 1200 }) : setTimeout(fn, 200));
  if (document.readyState === "complete") go();
  else addEventListener("load", go, { once: true });
}
quandoOcioso(montar);
iniciarCursor();

function iniciar3D(renderer) {
  const DPR_MAX = coarse ? 1.5 : 2;
  let dpr = Math.min(devicePixelRatio || 1, DPR_MAX);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0d0a07, 0.055);
  const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 1.2, 10);

  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1a0c, 1.1));
  const key = new THREE.DirectionalLight(0xfff4e8, 2.2);
  key.position.set(4, 6, 5);
  scene.add(key);
  const rim = new THREE.PointLight(0xffb347, 30, 20);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  const under = new THREE.PointLight(0xf1d9a0, 10, 12);
  under.position.set(0, -3, 3);
  scene.add(under);

  /* ---------- shader: cobertura que respira ---------- */
  const uTime = { value: 0 };
  const uBreath = { value: 1 };
  function wobbly(material, amp = 0.05) {
    const uAmp = { value: amp }; // uniform (não template) -> um único programa por tipo de material
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime;
      shader.uniforms.uBreath = uBreath;
      shader.uniforms.uAmp = uAmp;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
          uniform float uTime; uniform float uBreath; uniform float uAmp;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float w = sin(position.y * 6.0 + uTime * 1.7) * sin(atan(position.z, position.x) * 5.0 + uTime * 1.1);
          float b = 1.0 + uBreath * 0.04 * sin(uTime * 2.2);
          transformed.xz *= b + w * uAmp;`);
    };
    return material;
  }

  /* ---------- o bolo ---------- */
  const cake = new THREE.Group();
  scene.add(cake);

  const tiers = [
    { r: 1.9, h: 1.1, color: 0xf3e6cf, frost: 0x4a2c1a },
    { r: 1.4, h: 0.95, color: 0xf8eedc, frost: 0xc9a050 },
    { r: 0.95, h: 0.8, color: 0xf3e6cf, frost: 0x4a2c1a },
  ];
  const tierGroups = [];
  const dripSets = []; // um InstancedMesh por andar (antes: 1 malha por gota)
  const seg = lowPower ? 64 : 96;

  // recursos compartilhados entre andares
  const DRIP_R = 0.065;
  const dripGeo = new THREE.CapsuleGeometry(DRIP_R, 1, 6, 12);
  const pearlGeo = new THREE.SphereGeometry(0.075, 16, 12);
  const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xe2c07a, roughness: 0.22, metalness: 0.85, clearcoat: 1 });
  const bodyMats = new Map();
  const tmpM = new THREE.Matrix4();
  const dummy = new THREE.Object3D();

  let y = -1.6;
  tiers.forEach((t, i) => {
    const g = new THREE.Group();
    g.userData.baseY = y + t.h / 2;
    g.position.y = g.userData.baseY;

    if (!bodyMats.has(t.color)) {
      bodyMats.set(
        t.color,
        wobbly(new THREE.MeshPhysicalMaterial({ color: t.color, roughness: 0.55, clearcoat: 0.3, sheen: 1, sheenColor: new THREE.Color(0xffffff) }), 0.025)
      );
    }
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r * 1.02, t.h, seg, 24), bodyMats.get(t.color)));

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(t.r * 1.04, t.r * 1.04, 0.16, seg, 4),
      wobbly(new THREE.MeshPhysicalMaterial({ color: t.frost, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }), 0.04)
    );
    cap.position.y = t.h / 2;
    g.add(cap);

    // gotas escorrendo (instanciadas)
    const n = 14 - i * 3;
    const dripMat = new THREE.MeshPhysicalMaterial({ color: t.frost, roughness: 0.15, clearcoat: 1 });
    const mesh = new THREE.InstancedMesh(dripGeo, dripMat, n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    const data = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i;
      data.push({
        x: Math.cos(a) * t.r * 1.03,
        z: Math.sin(a) * t.r * 1.03,
        w: (0.045 + Math.random() * 0.04) / DRIP_R,
        top: t.h / 2,
        speed: 0.4 + Math.random() * 0.9,
        phase: Math.random() * 6,
        max: 0.25 + Math.random() * t.h * 0.7,
      });
    }
    g.add(mesh);
    dripSets.push({ mesh, data });

    // anel de pérolas na base
    const pearls = new THREE.InstancedMesh(pearlGeo, pearlMat, 60);
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      tmpM.makeTranslation(Math.cos(a) * t.r * 1.04, -t.h / 2 + 0.06, Math.sin(a) * t.r * 1.04);
      pearls.setMatrixAt(k, tmpM);
    }
    g.add(pearls);

    cake.add(g);
    tierGroups.push(g);
    y += t.h + 0.08;
  });

  /* ---------- olhos (geometria/material compartilhados; tamanho via escala) ---------- */
  const eyeRes = lowPower ? 0.6 : 1;
  const eyeGeo = {
    ball: new THREE.SphereGeometry(1, Math.round(48 * eyeRes), Math.round(32 * eyeRes)),
    iris: new THREE.SphereGeometry(0.52, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.35),
    pupil: new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.4),
    glint: new THREE.SphereGeometry(0.07, 12, 8),
    lid: new THREE.SphereGeometry(1.04, Math.round(48 * eyeRes), 24, 0, Math.PI * 2, 0, Math.PI / 2),
  };
  const eyeMat = {
    ball: new THREE.MeshPhysicalMaterial({ color: 0xfffaf5, roughness: 0.08, clearcoat: 1 }),
    iris: new THREE.MeshPhysicalMaterial({ color: 0xb07a2a, roughness: 0.3, clearcoat: 1, emissive: 0x3a2208 }),
    pupil: new THREE.MeshBasicMaterial({ color: 0x050102 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    lid: new THREE.MeshPhysicalMaterial({ color: 0xd4af6a, roughness: 0.25, metalness: 0.7, clearcoat: 1, side: THREE.DoubleSide }),
  };

  function makeEye(size) {
    const eye = new THREE.Group();
    eye.scale.setScalar(size);
    const ball = new THREE.Mesh(eyeGeo.ball, eyeMat.ball);
    const iris = new THREE.Mesh(eyeGeo.iris, eyeMat.iris);
    iris.rotation.x = Math.PI / 2;
    iris.position.z = 0.55;
    iris.scale.set(1, 1, 0.9);
    const pupil = new THREE.Mesh(eyeGeo.pupil, eyeMat.pupil);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.z = 0.72;
    const glint = new THREE.Mesh(eyeGeo.glint, eyeMat.glint);
    glint.position.set(0.18, 0.2, 0.98);
    const lid = new THREE.Mesh(eyeGeo.lid, eyeMat.lid); // pálpebra de cobertura
    const look = new THREE.Group();
    look.add(ball, iris, pupil, glint);
    eye.add(look, lid);
    eye.userData = { look, lid, pupil, open: 1, target: 1, nextBlink: 1 + Math.random() * 4, blinkT: 0 };
    return eye;
  }
  function setLid(eye, open) {
    // open=1 -> pálpebra recolhida; open=0 -> cobre o olho
    eye.userData.lid.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -1.1, open);
  }

  const bigEye = makeEye(0.62);
  bigEye.position.set(0, tiers[2].h / 2 + 0.62, 0);
  tierGroups[2].add(bigEye);

  // olhos pequenos nos andares: abrem com o scroll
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
  const allEyes = [bigEye, ...smallEyes];

  /* ---------- granulados em gravidade zero ---------- */
  const SPR = reduceMotion ? 120 : lowPower ? 220 : 420;
  const sprinkles = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.025, 0.12, 4, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.4 }),
    SPR
  );
  sprinkles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sprinkles.frustumCulled = false;
  const palette = [0xd4af6a, 0xf1d9a0, 0x9c7434, 0xf6ecd9, 0x4a2c1a, 0xe8c987].map((c) => new THREE.Color(c));
  const sprData = [];
  for (let i = 0; i < SPR; i++) {
    sprData.push({
      r: 2.4 + Math.random() * 4.5,
      a: Math.random() * Math.PI * 2,
      y: (Math.random() - 0.5) * 7,
      s: (0.05 + Math.random() * 0.2) * (Math.random() < 0.5 ? 1 : -1),
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      rz: Math.random() * 6,
      spin: Math.random() * 2,
    });
    sprinkles.setColorAt(i, palette[i % palette.length]);
  }
  scene.add(sprinkles);

  /* estado do loop (declarado antes do primeiro onScroll, que pode pausar) */
  const clock = new THREE.Clock();
  const lookTarget = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  let rafId = 0;
  let rodando = false;
  let perdido = false;

  /* ---------- entrada ---------- */
  const mouse = new THREE.Vector2(0, 0);
  const mouseSmooth = new THREE.Vector2(0, 0);
  addEventListener(
    "pointermove",
    (e) => mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1),
    { passive: true }
  );

  /*
   * Progresso da história (0..1):
   *   topo -> início da zona comercial : 0 .. 0.8  (camadas se separam, olhos abrem)
   *   zona comercial                   : 0.8 fixo  (renderização pausada)
   *   seção final                      : 0.8 .. 1  (bolo se recompõe, luz sinistra)
   */
  const loja = document.getElementById("loja");
  const finale = document.getElementById("contato");
  const marcos = { fimHistoria: 1, inicioFinal: 1, max: 1 };
  function medir() {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const topo = (n) => (n ? n.getBoundingClientRect().top + scrollY : max);
    marcos.max = max;
    marcos.fimHistoria = Math.max(1, topo(loja) - innerHeight);
    marcos.inicioFinal = Math.min(max - 1, Math.max(marcos.fimHistoria, topo(finale) - innerHeight));
  }
  let scroll = 0;
  let scrollSmooth = 0;
  let coberto = false;
  function onScroll() {
    const s = scrollY;
    const { fimHistoria, inicioFinal, max } = marcos;
    if (s <= fimHistoria) scroll = 0.8 * (s / fimHistoria);
    else if (s < inicioFinal) scroll = 0.8;
    else scroll = 0.8 + 0.2 * Math.min(1, (s - inicioFinal) / Math.max(1, max - inicioFinal));
    if (loja) {
      const r = loja.getBoundingClientRect();
      const agora = r.top <= 0 && r.bottom >= innerHeight;
      if (agora !== coberto) {
        coberto = agora;
        if (coberto) scrollSmooth = scroll; // retoma sem "pulo"
        atualizarLoop();
      }
    }
  }
  addEventListener("scroll", onScroll, { passive: true });
  medir();
  onScroll();
  scrollSmooth = scroll;
  if ("ResizeObserver" in window) new ResizeObserver(() => (medir(), onScroll())).observe(document.body);

  function layout() {
    const estreito = innerWidth < 640;
    camera.userData.baseZ = estreito ? 14.5 : 10;
    // no celular o bolo sobe para não ficar atrás do texto do hero
    camera.userData.lookY = estreito ? -1.7 : 0;
    cake.userData.baseX = innerWidth > 1200 ? 2.6 : innerWidth > 900 ? 2.2 : 0;
  }
  layout();

  let resizeRaf = 0;
  addEventListener("resize", () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      renderer.setSize(innerWidth, innerHeight);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      layout();
      medir();
      onScroll();
      if (!rodando) renderer.render(scene, camera);
    });
  });

  /* ---------- loop único com pausa ---------- */
  // amostragem para reduzir o pixel ratio se o aparelho não acompanhar
  let amostras = 0;
  let somaMs = 0;

  function atualizarLoop() {
    const deve = !document.hidden && !coberto && !perdido;
    if (deve && !rodando) {
      rodando = true;
      clock.getDelta(); // descarta o tempo parado
      amostras = 0;
      somaMs = 0;
      rafId = requestAnimationFrame(tick);
    } else if (!deve && rodando) {
      rodando = false;
      cancelAnimationFrame(rafId);
    }
  }
  document.addEventListener("visibilitychange", atualizarLoop);
  mqReduce.addEventListener?.("change", (e) => (reduceMotion = e.matches));

  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    perdido = true;
    root.classList.remove("webgl-ok");
    atualizarLoop();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    perdido = false;
    root.classList.add("webgl-ok");
    atualizarLoop();
  });

  function adaptarQualidade(dtReal) {
    if (dpr <= 1 || amostras < 0) return;
    somaMs += dtReal * 1000;
    if (++amostras < 90) return;
    const media = somaMs / amostras;
    amostras = 0;
    somaMs = 0;
    if (media > 24) {
      dpr = Math.max(1, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      renderer.setSize(innerWidth, innerHeight);
    } else {
      amostras = -1; // estável: para de medir
    }
  }

  const QUADRO_MIN = lowPower ? 1 / 31 : 0; // ~30 fps em aparelhos fracos
  let acumulado = 0;

  function tick() {
    if (!rodando) return;
    if (QUADRO_MIN) {
      acumulado += clock.getDelta();
      if (acumulado < QUADRO_MIN) {
        rafId = requestAnimationFrame(tick);
        return;
      }
    }
    const dtReal = QUADRO_MIN ? acumulado : clock.getDelta();
    acumulado = 0;
    const dt = Math.min(dtReal, 0.05);
    const t = clock.elapsedTime;
    adaptarQualidade(dtReal);
    uTime.value = t;

    mouseSmooth.lerp(mouse, 0.08);
    scrollSmooth += (scroll - scrollSmooth) * 0.07;
    const p = scrollSmooth;

    // câmera: órbita lenta + mergulho
    camera.position.z = camera.userData.baseZ - p * 3.2;
    camera.position.y = 1.2 + mouseSmooth.y * 0.4 - p * 1.2;
    camera.position.x = mouseSmooth.x * 0.8;
    camera.lookAt(0, 0.4 - p * 0.6 + camera.userData.lookY * (1 - Math.min(1, p * 3)), 0);

    // bolo: flutua, gira e se separa com o scroll
    cake.position.y = Math.sin(t * 0.8) * 0.12;
    cake.position.x = cake.userData.baseX * (1 - Math.min(p * 5, 1));
    cake.rotation.y = t * 0.12 + p * Math.PI * 2.2;
    cake.rotation.z = Math.sin(t * 0.5) * 0.03 + mouseSmooth.x * 0.05;
    const split = Math.max(0, Math.min(1, (p - 0.12) / 0.4)) * (1 - Math.max(0, (p - 0.82) / 0.18));
    tierGroups.forEach((g, i) => {
      g.position.y = g.userData.baseY + split * i * 0.9;
      g.rotation.y = split * (i - 1) * 0.9 + Math.sin(t * 0.7 + i) * split * 0.15;
    });

    // gotas crescem, esticam e reiniciam
    for (const { mesh, data } of dripSets) {
      for (let k = 0; k < data.length; k++) {
        const u = data[k];
        const f = ((t * u.speed + u.phase) % 4) / 4;
        const len = u.max * Math.sin(Math.min(f * 1.3, 1) * Math.PI * 0.5);
        dummy.position.set(u.x, u.top - len * 0.5, u.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(u.w, Math.max(0.05, len), u.w);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // olhos seguem o ponteiro
    lookTarget.set(mouseSmooth.x * 6, mouseSmooth.y * 4 + 1, camera.position.z);
    allEyes.forEach((e, idx) => {
      const ud = e.userData;
      ud.nextBlink -= dt;
      if (ud.nextBlink < 0) {
        ud.blinkT = 0.18;
        ud.nextBlink = 2 + Math.random() * 5;
      }
      let closed = 0;
      if (ud.blinkT > 0) {
        ud.blinkT -= dt;
        closed = 1;
      }
      if (idx > 0) ud.target = p > 0.35 + idx * 0.06 ? 1 : 0;
      ud.open += ((closed ? 0 : ud.target) - ud.open) * (closed ? 0.6 : 0.12);
      setLid(e, ud.open);

      e.updateWorldMatrix(true, false);
      tmpV.copy(lookTarget);
      e.worldToLocal(tmpV);
      const yaw = Math.atan2(tmpV.x, tmpV.z);
      const pitch = Math.atan2(-tmpV.y, Math.hypot(tmpV.x, tmpV.z));
      const lim = idx === 0 ? 0.9 : 0.6;
      ud.look.rotation.y += (THREE.MathUtils.clamp(yaw, -lim, lim) - ud.look.rotation.y) * 0.15;
      ud.look.rotation.x += (THREE.MathUtils.clamp(pitch, -lim, lim) - ud.look.rotation.x) * 0.15;
      const s = 1 + p * 0.6 + Math.sin(t * 3 + idx) * 0.04; // pupila dilata no mergulho
      ud.pupil.scale.set(s, s, 1);
    });

    // granulados orbitam como uma galáxia lenta
    for (let i = 0; i < SPR; i++) {
      const s = sprData[i];
      s.a += s.s * dt * (1 + p * 2);
      const r = s.r * (1 - p * 0.35);
      dummy.position.set(Math.cos(s.a) * r, s.y + Math.sin(t * 0.6 + i) * 0.25, Math.sin(s.a) * r);
      dummy.rotation.set(s.rx + t * s.spin, s.ry + t * s.spin * 0.7, s.rz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sprinkles.setMatrixAt(i, dummy.matrix);
    }
    sprinkles.instanceMatrix.needsUpdate = true;

    // a luz fica mais sinistra no final
    rim.intensity = 30 + p * 60 + Math.sin(t * 2) * 6;
    scene.fog.density = 0.055 + p * 0.03;

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  }

  root.classList.add("webgl-ok");
  atualizarLoop();
  if (coberto) renderer.render(scene, camera);
}

/* ======================================================================
   Camada 2D: cursor-olho que vaza cobertura
   ====================================================================== */
function iniciarCursor() {
  const dc = document.getElementById("drips");
  const ctx = dc?.getContext("2d");
  if (!ctx) return;
  if (finePointer) root.classList.add("cursor-olho");

  const escala = () => Math.min(devicePixelRatio || 1, 2);
  function sizeDrips() {
    const k = escala();
    dc.width = innerWidth * k;
    dc.height = innerHeight * k;
    ctx.setTransform(k, 0, 0, k, 0, 0);
  }
  sizeDrips();
  addEventListener("resize", sizeDrips);

  const cur = { x: -100, y: -100, sx: -100, sy: -100, hover: 0, visivel: false };
  const blobs = [];
  let hoverS = 0;
  let raf = 0;

  const ALVOS = "a, button, select, input, label, [role=button]";
  addEventListener(
    "pointermove",
    (e) => {
      cur.x = e.clientX;
      cur.y = e.clientY;
      if (!cur.visivel) {
        cur.sx = cur.x;
        cur.sy = cur.y;
        cur.visivel = true;
      }
      cur.hover = e.target instanceof Element && e.target.closest(ALVOS) ? 1 : 0;
      if (!reduceMotion && Math.random() < 0.35 && blobs.length < 80) {
        blobs.push({
          x: e.clientX + (Math.random() - 0.5) * 10, y: e.clientY, r: 3 + Math.random() * 5, vy: 0, len: 0, life: 1,
          c: ["#d4af6a", "#9c7434", "#f6ecd9"][Math.floor(Math.random() * 3)],
        });
      }
      acordar();
    },
    { passive: true }
  );
  document.addEventListener("pointerleave", () => {
    cur.visivel = false;
    acordar();
  });
  document.addEventListener("visibilitychange", () => (document.hidden ? (cancelAnimationFrame(raf), (raf = 0)) : acordar()));

  function acordar() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function draw() {
    raf = 0;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i];
      b.vy += 0.08;
      b.len = Math.min(b.len + b.vy * 0.6, 60);
      b.y += b.vy * 0.25;
      b.life -= 0.012;
      if (b.life <= 0) {
        blobs.splice(i, 1);
        continue;
      }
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

    let emMovimento = false;
    if (finePointer && cur.visivel) {
      const k = reduceMotion ? 1 : 0.25;
      cur.sx += (cur.x - cur.sx) * k;
      cur.sy += (cur.y - cur.sy) * k;
      hoverS += (cur.hover - hoverS) * (reduceMotion ? 1 : 0.15);
      emMovimento = Math.abs(cur.x - cur.sx) + Math.abs(cur.y - cur.sy) > 0.2 || Math.abs(cur.hover - hoverS) > 0.01;
      // o cursor é um olhinho
      const R = 14 + hoverS * 16;
      ctx.fillStyle = "#f6ecd9";
      ctx.beginPath();
      ctx.ellipse(cur.sx, cur.sy, R, R * (0.65 + hoverS * 0.35), 0, 0, Math.PI * 2);
      ctx.fill();
      const dx = (cur.x - cur.sx) * 0.4;
      const dy = (cur.y - cur.sy) * 0.4;
      ctx.fillStyle = "#b07a2a";
      ctx.beginPath();
      ctx.arc(cur.sx + dx, cur.sy + dy, R * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#050102";
      ctx.beginPath();
      ctx.arc(cur.sx + dx, cur.sy + dy, R * (0.2 + hoverS * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
    // só continua o loop enquanto houver algo se mexendo
    if (blobs.length || emMovimento) acordar();
  }
}
