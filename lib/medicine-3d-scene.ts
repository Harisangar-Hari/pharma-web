import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gsap, ScrollTrigger } from "@/lib/gsap";

const CAPSULE_RADIUS = 0.92;
const CAPSULE_WALL = 0.07;
const CAPSULE_HALF_LENGTH = 1.05;
const BOTTLE_CENTER_Y = 1.58;

const GRANULE_HOME: [number, number, number][] = [
  [-1.12, 0.2, 0.2],
  [-0.78, -0.22, -0.26],
  [-0.44, 0.28, 0.24],
  [-0.14, -0.16, -0.12],
  [0.16, 0.2, 0.26],
  [0.46, -0.24, -0.22],
  [0.78, 0.12, 0.18],
  [1.06, -0.18, -0.12],
  [-0.58, 0.06, -0.44],
  [0.6, 0.05, 0.44],
  [-0.24, -0.36, 0.36],
  [0.26, 0.38, -0.34],
  [0.02, 0.02, 0.48],
  [0.02, -0.05, -0.48],
];

const GRANULE_SCATTER: [number, number, number][] = [
  [-2.8, 0.9, 0.4],
  [-2.4, -1.1, 0.2],
  [-1.9, 1.5, -0.5],
  [1.9, 1.45, 0.2],
  [2.4, -1.0, 0.5],
  [2.8, 0.8, -0.4],
  [-2.7, -0.4, -0.8],
  [2.2, -1.6, -0.5],
  [-1.5, 1.55, 0.1],
  [1.5, -1.95, 0.1],
  [2.9, 1.45, -0.2],
  [-2.7, 1.4, -0.2],
  [-1.6, 0.9, 1.0],
  [1.7, 0.4, 1.0],
];

// Open bowl shell for one capsule half, with real wall thickness.
// Outer skin and inner skin meet at the cut rim, so the half is hollow.
function createHalfCapsuleGeometry(radius: number, depth: number) {
  const points: THREE.Vector2[] = [
    new THREE.Vector2(radius, depth),
    new THREE.Vector2(radius, CAPSULE_HALF_LENGTH),
  ];
  const steps = 18;
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    points.push(
      new THREE.Vector2(
        Math.cos(a) * radius,
        CAPSULE_HALF_LENGTH + Math.sin(a) * radius
      )
    );
  }
  return new THREE.LatheGeometry(points, 48);
}

// Round tablet: flat disc with soft edges (lathed cross-section).
function createTabletGeometry(radius = 0.155, thickness = 0.075, corner = 0.024) {
  const half = thickness / 2;
  const points: THREE.Vector2[] = [new THREE.Vector2(0, -half)];
  const addArc = (cx: number, cy: number, from: number, to: number) => {
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const a = from + ((to - from) * i) / steps;
      points.push(new THREE.Vector2(cx + Math.cos(a) * corner, cy + Math.sin(a) * corner));
    }
  };
  points.push(new THREE.Vector2(radius - corner, -half));
  addArc(radius - corner, -half + corner, -Math.PI / 2, 0);
  addArc(radius - corner, half - corner, 0, Math.PI / 2);
  points.push(new THREE.Vector2(0, half));
  return new THREE.LatheGeometry(points, 40);
}

function createBottleBodyGeometry() {
  const points: [number, number][] = [
    [0, 0],
    [0.6, 0],
    [0.75, 0.02],
    [0.84, 0.08],
    [0.88, 0.2],
    [0.88, 1.92],
  ];
  const steps = 14;
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    points.push([0.42 + Math.cos(a) * 0.46, 1.92 + Math.sin(a) * 0.46]);
  }
  points.push([0.42, 2.6], [0.46, 2.64], [0.43, 2.69], [0, 2.69]);

  const geo = new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    56
  );
  geo.translate(0, -BOTTLE_CENTER_Y, 0);
  return geo;
}

function createCapGeometry() {
  const points: [number, number][] = [
    [0, 0],
    [0.46, 0],
    [0.52, 0.04],
    [0.52, 0.46],
    [0.47, 0.52],
    [0, 0.52],
  ];
  const geo = new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    48
  );
  geo.translate(0, -0.26, 0);
  return geo;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createLabelTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const bg = ctx.createLinearGradient(0, 0, 1024, 640);
  bg.addColorStop(0, "#ffffff");
  bg.addColorStop(0.55, "#f3f8ff");
  bg.addColorStop(1, "#d9e8fa");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 640);

  ctx.strokeStyle = "rgba(29,78,158,0.25)";
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, 980, 596);

  const band = ctx.createLinearGradient(0, 0, 1024, 0);
  band.addColorStop(0, "#0b2b5c");
  band.addColorStop(0.45, "#1d4e9e");
  band.addColorStop(0.55, "#9cc4f0");
  band.addColorStop(0.68, "#1d4e9e");
  band.addColorStop(1, "#0b2b5c");
  ctx.fillStyle = band;
  ctx.fillRect(28, 28, 968, 56);

  const cx = 512;
  const cy = 205;
  const arm = 98;
  const th = 46;
  const cross = ctx.createLinearGradient(cx - 60, cy - 100, cx + 60, cy + 100);
  cross.addColorStop(0, "#2f6cc4");
  cross.addColorStop(1, "#0b2b5c");
  ctx.fillStyle = cross;
  ctx.shadowColor = "rgba(5,22,50,0.35)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  roundedRect(ctx, cx - th / 2, cy - arm, th, arm * 2, 12);
  ctx.fill();
  roundedRect(ctx, cx - arm, cy - th / 2, arm * 2, th, 12);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0b2b5c";
  ctx.font = "700 60px Georgia, 'Times New Roman', serif";
  ctx.fillText("MEDI WORLD PHARMACY", 512, 386);

  ctx.font = "700 34px Arial, Helvetica, sans-serif";
  ctx.fillStyle = "#47658f";
  ctx.fillText("D A I L Y   C A R E", 512, 464);

  ctx.fillStyle = "rgba(29,78,158,0.3)";
  ctx.fillRect(392, 504, 240, 4);

  ctx.font = "700 34px Arial, Helvetica, sans-serif";
  ctx.fillStyle = "#1d4e9e";
  ctx.fillText("24 TABLETS", 512, 552);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function initMedicineScene(
  wrap: HTMLElement,
  mount: HTMLElement,
  reduced: boolean
): () => void {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x071e40, 11, 26);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0.4, 9.4);
  camera.lookAt(0, -0.05, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true");
  mount.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;

  // ── Lights ────────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x071e40, 0.55);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
  keyLight.position.set(4.5, 8, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -6;
  keyLight.shadow.camera.right = 6;
  keyLight.shadow.camera.top = 6;
  keyLight.shadow.camera.bottom = -6;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 24;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  keyLight.shadow.radius = 4;
  keyLight.target.position.set(0, -0.5, 0);
  scene.add(keyLight, keyLight.target);

  const rimLight = new THREE.DirectionalLight(0x8fc0ff, 2.0);
  rimLight.position.set(-5.5, 3, -4);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0x3d7bd0, 1.0);
  fillLight.position.set(5, -2, 4);
  scene.add(fillLight);

  // ── Shadow catcher floor ──────────────────────────────────────────
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.ShadowMaterial({ color: 0x020a1a, opacity: 0.52 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.5;
  floor.receiveShadow = true;
  scene.add(floor);

  // ── Materials ─────────────────────────────────────────────────────
  const capsuleBlue = new THREE.MeshPhysicalMaterial({
    color: 0x184785,
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.15,
    sheen: 0.4,
    sheenColor: new THREE.Color(0x9cc4f0),
  });
  const capsuleSilver = new THREE.MeshPhysicalMaterial({
    color: 0xc9dbef,
    metalness: 0.82,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.05,
  });
  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xdbe8f8,
    metalness: 1,
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.2,
  });
  const bottlePearl = new THREE.MeshPhysicalMaterial({
    color: 0xbfd4ec,
    metalness: 0.64,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.0,
  });
  const capBlue = new THREE.MeshPhysicalMaterial({
    color: 0x184785,
    metalness: 0.9,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.2,
  });
  const granulePearl = new THREE.MeshPhysicalMaterial({
    color: 0xe6f0fc,
    metalness: 0.5,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.0,
  });
  const granuleBlue = new THREE.MeshPhysicalMaterial({
    color: 0x2a5faf,
    metalness: 0.8,
    roughness: 0.22,
    clearcoat: 0.8,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.05,
  });
  const propBlue = new THREE.MeshPhysicalMaterial({
    color: 0x1b4b8d,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.1,
  });
  const propSilver = new THREE.MeshPhysicalMaterial({
    color: 0xc9dbef,
    metalness: 0.8,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.0,
  });

  // ── World ─────────────────────────────────────────────────────────
  const worldGroup = new THREE.Group();
  worldGroup.position.y = -0.78;
  scene.add(worldGroup);

  const capsuleInsideBlue = new THREE.MeshPhysicalMaterial({
    color: 0x0d2a57,
    metalness: 0.55,
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.7,
    side: THREE.BackSide,
  });
  const capsuleInsideSilver = new THREE.MeshPhysicalMaterial({
    color: 0x9db5d1,
    metalness: 0.55,
    roughness: 0.4,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.75,
    side: THREE.BackSide,
  });

  // Capsule
  const capsuleGroup = new THREE.Group();
  worldGroup.add(capsuleGroup);

  const innerRadius = CAPSULE_RADIUS - CAPSULE_WALL;
  const outerGeo = createHalfCapsuleGeometry(CAPSULE_RADIUS, 0);
  const innerGeo = createHalfCapsuleGeometry(innerRadius, 0);
  const rimGeo = new THREE.TorusGeometry(
    CAPSULE_RADIUS - CAPSULE_WALL / 2,
    CAPSULE_WALL / 2,
    16,
    64
  );
  rimGeo.rotateY(Math.PI / 2);

  const buildHalf = (
    outerMat: THREE.Material,
    innerMat: THREE.Material,
    rotZ: number
  ) => {
    const half = new THREE.Group();
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.z = rotZ;
    outer.castShadow = true;
    outer.receiveShadow = true;
    half.add(outer);
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.z = rotZ;
    inner.receiveShadow = true;
    half.add(inner);
    const rim = new THREE.Mesh(rimGeo, chrome);
    rim.castShadow = true;
    half.add(rim);
    return half;
  };

  const leftHalf = buildHalf(capsuleBlue, capsuleInsideBlue, Math.PI / 2);
  const rightHalf = buildHalf(capsuleSilver, capsuleInsideSilver, -Math.PI / 2);
  capsuleGroup.add(leftHalf, rightHalf);

  const seamMesh = new THREE.Mesh(
    new THREE.TorusGeometry(CAPSULE_RADIUS * 1.005, 0.04, 20, 64),
    chrome
  );
  seamMesh.rotation.y = Math.PI / 2;
  seamMesh.castShadow = true;
  capsuleGroup.add(seamMesh);

  // Granules
  const granulesGroup = new THREE.Group();
  worldGroup.add(granulesGroup);
  const tabletGeo = createTabletGeometry();
  const scoreGeo = new THREE.BoxGeometry(0.155 * 2 * 0.82, 0.005, 0.016);
  const scoreMat = new THREE.MeshStandardMaterial({
    color: 0x0e2a55,
    metalness: 0.35,
    roughness: 0.55,
  });
  const granuleMats = [granulePearl, granuleBlue, granulePearl];
  const granuleMeshes = GRANULE_HOME.map((p, i) => {
    const group = new THREE.Group();
    const tablet = new THREE.Mesh(tabletGeo, granuleMats[i % granuleMats.length]);
    tablet.castShadow = true;
    tablet.receiveShadow = true;
    // Split score line on both faces of the tablet.
    const scoreTop = new THREE.Mesh(scoreGeo, scoreMat);
    scoreTop.position.y = 0.036;
    const scoreBottom = new THREE.Mesh(scoreGeo, scoreMat);
    scoreBottom.position.y = -0.036;
    tablet.add(scoreTop, scoreBottom);
    // Tilt each tablet so the round face and the score line show.
    tablet.rotation.set(
      0.35 + ((i * 5) % 4) * 0.32,
      ((i * 3) % 5) * 0.7,
      ((i * 7) % 3 - 1) * 0.45
    );
    group.add(tablet);
    group.position.set(p[0], p[1], p[2]);
    granulesGroup.add(group);
    return group;
  });

  // Bottle
  const bottleGroup = new THREE.Group();
  worldGroup.add(bottleGroup);

  const bodyMesh = new THREE.Mesh(createBottleBodyGeometry(), bottlePearl);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bottleGroup.add(bodyMesh);

  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 14, 48), chrome);
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.y = 2.66 - BOTTLE_CENTER_Y;
  bodyMesh.add(neckRing);

  const capMesh = new THREE.Mesh(createCapGeometry(), capBlue);
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  capMesh.position.y = 2.92 - BOTTLE_CENTER_Y;
  bottleGroup.add(capMesh);

  const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.022, 12, 48), chrome);
  capBand.rotation.x = Math.PI / 2;
  capBand.position.y = -0.245;
  capMesh.add(capBand);

  const labelTexture = createLabelTexture();
  const labelMaterial = new THREE.MeshPhysicalMaterial({
    map: labelTexture,
    roughness: 0.42,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.45,
  });
  const labelGeo = new THREE.CylinderGeometry(
    0.895,
    0.895,
    1.28,
    64,
    1,
    true,
    -Math.PI * 0.34,
    Math.PI * 0.68
  );
  const labelMesh = new THREE.Mesh(labelGeo, labelMaterial);
  labelMesh.position.y = 1.12 - BOTTLE_CENTER_Y;
  bottleGroup.add(labelMesh);
  bottleGroup.scale.setScalar(1.04);

  // Floating background props
  const props: {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    baseRot: THREE.Euler;
    spin: number;
  }[] = [];
  const pillGeo = new THREE.CapsuleGeometry(0.15, 0.42, 8, 24);
  const beadGeo = new THREE.SphereGeometry(0.13, 20, 16);
  const propSpecs: {
    kind: "pill" | "bead";
    pos: [number, number, number];
    rot: [number, number, number];
    scale: number;
    blue: boolean;
    spin: number;
  }[] = [
    { kind: "pill", pos: [-3.6, 1.45, -1.8], rot: [0.5, 0.4, 0.9], scale: 0.95, blue: true, spin: 0.35 },
    { kind: "pill", pos: [3.55, -1.15, -1.2], rot: [-0.5, 1.0, 0.3], scale: 0.8, blue: false, spin: -0.3 },
    { kind: "pill", pos: [-3.25, -1.75, -0.9], rot: [0.2, -0.6, -1.1], scale: 0.62, blue: false, spin: 0.45 },
    { kind: "pill", pos: [3.3, 1.8, -2.3], rot: [1.1, 0.2, 0.4], scale: 0.58, blue: true, spin: -0.4 },
    { kind: "bead", pos: [-2.5, 1.95, 0.7], rot: [0, 0, 0], scale: 1, blue: false, spin: 0.2 },
    { kind: "bead", pos: [2.65, 1.35, 1.1], rot: [0, 0, 0], scale: 0.85, blue: true, spin: -0.25 },
    { kind: "bead", pos: [2.2, -1.7, 0.6], rot: [0, 0, 0], scale: 0.7, blue: false, spin: 0.3 },
    { kind: "bead", pos: [-2.3, -0.6, 1.4], rot: [0, 0, 0], scale: 0.8, blue: true, spin: -0.2 },
  ];
  const propsGroup = new THREE.Group();
  worldGroup.add(propsGroup);
  for (const spec of propSpecs) {
    const mat = spec.blue ? propBlue : propSilver;
    const mesh = new THREE.Mesh(spec.kind === "pill" ? pillGeo : beadGeo, mat);
    mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    mesh.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
    mesh.scale.setScalar(spec.scale);
    mesh.castShadow = true;
    propsGroup.add(mesh);
    props.push({
      mesh,
      basePos: mesh.position.clone(),
      baseRot: mesh.rotation.clone(),
      spin: spec.spin,
    });
  }

  // ── Resize ────────────────────────────────────────────────────────
  let rafId = 0;
  const resize = () => {
    const w = mount.clientWidth || 1;
    const h = mount.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const vFov = (camera.fov * Math.PI) / 180;
    const visH = 2 * Math.tan(vFov / 2) * camera.position.z;
    const visW = visH * camera.aspect;
    const scale = Math.min(0.92, (visW * 0.78) / 5.0, (visH * 0.56) / 3.5);
    worldGroup.scale.setScalar(scale);

    if (reduced) renderer.render(scene, camera);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(mount);
  resize();

  const pointer = { x: 0, y: 0 };
  const onPointerMove = (ev: PointerEvent) => {
    if (ev.pointerType !== "mouse") return;
    const rect = wrap.getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    pointer.y = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;
  };
  const onPointerLeave = () => {
    pointer.x = 0;
    pointer.y = 0;
  };

  const cleanupFns: (() => void)[] = [];
  let timelineContext: gsap.Context | null = null;

  if (reduced) {
    capsuleGroup.rotation.set(0.18, -0.55, -0.05);
    granulesGroup.visible = false;
    bodyMesh.visible = false;
    capMesh.visible = false;
    labelMesh.visible = false;
    renderer.render(scene, camera);
  } else {
    wrap.addEventListener("pointermove", onPointerMove);
    wrap.addEventListener("pointerleave", onPointerLeave);

    const q = (sel: string) => wrap.querySelector(sel);

    timelineContext = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: wrap,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.65,
          invalidateOnRefresh: true,
        },
      });

      // Initial assembled state.
      gsap.set(capsuleGroup.position, { x: 0, y: 0.12, z: 0 });
      gsap.set(capsuleGroup.rotation, { x: 0.2, y: -0.55, z: -0.06 });
      gsap.set(capsuleGroup.scale, { x: 1, y: 1, z: 1 });
      gsap.set(leftHalf.position, { x: 0, y: 0, z: 0 });
      gsap.set(leftHalf.rotation, { x: 0, y: 0, z: 0 });
      gsap.set(leftHalf.scale, { x: 1, y: 1, z: 1 });
      gsap.set(rightHalf.position, { x: 0, y: 0, z: 0 });
      gsap.set(rightHalf.rotation, { x: 0, y: 0, z: 0 });
      gsap.set(rightHalf.scale, { x: 1, y: 1, z: 1 });
      gsap.set(seamMesh.scale, { x: 1, y: 1, z: 1 });

      gsap.set(granulesGroup.position, { x: 0, y: 0.12, z: 0 });
      gsap.set(granulesGroup.rotation, { x: 0.2, y: -0.55, z: -0.06 });
      granuleMeshes.forEach((mesh, i) => {
        const p = GRANULE_HOME[i];
        mesh.position.set(p[0], p[1], p[2]);
        mesh.scale.setScalar(1);
      });

      gsap.set(bottleGroup.position, { x: 0, y: 0, z: 0 });
      gsap.set(bottleGroup.rotation, { x: 0.1, y: -0.72, z: 0.03 });
      gsap.set(bodyMesh.position, { x: 0, y: -1.85, z: 0 });
      gsap.set(bodyMesh.rotation, { x: 0.85, y: -0.6, z: 0 });
      gsap.set(bodyMesh.scale, { x: 0.001, y: 0.001, z: 0.001 });
      gsap.set(capMesh.position, { x: 0, y: 1.34 + 1.95, z: 0 });
      gsap.set(capMesh.rotation, { x: 0.7, y: 1.5, z: 0.6 });
      gsap.set(capMesh.scale, { x: 0.001, y: 0.001, z: 0.001 });
      gsap.set(labelMesh.position, { x: 0, y: 1.12 - BOTTLE_CENTER_Y, z: 0 });
      gsap.set(labelMesh.rotation, { x: 0, y: -1.1, z: 0 });
      gsap.set(labelMesh.scale, { x: 0.001, y: 0.001, z: 0.001 });

      gsap.set(q(".med3d-phase-1"), { opacity: 1, y: 0 });
      gsap.set(q(".med3d-phase-2"), { opacity: 0, y: 16 });
      gsap.set(q(".med3d-phase-3"), { opacity: 0, y: 16 });
      gsap.set(q(".med3d-scroll-hint"), { opacity: 1, y: 0 });

      // ── Phase 1: capsule turns in 3D ───────────────────────────────
      tl.to(
        capsuleGroup.rotation,
        { x: 0.1, y: 0.35, z: 0.02, duration: 0.18, ease: "power1.inOut" },
        0
      )
        .to(
          capsuleGroup.position,
          { y: 0.24, duration: 0.18, ease: "power1.inOut" },
          0
        )
        .to(
          granulesGroup.rotation,
          { x: 0.1, y: 0.35, z: 0.02, duration: 0.18, ease: "power1.inOut" },
          0
        )
        .to(
          granulesGroup.position,
          { y: 0.24, duration: 0.18, ease: "power1.inOut" },
          0
        )
        .to(q(".med3d-phase-1"), { opacity: 0, y: -14, duration: 0.06 }, 0.13)
        .to(q(".med3d-scroll-hint"), { opacity: 0, y: 10, duration: 0.06 }, 0.1);

      // ── Phase 2: capsule shell splits, granules spill ──────────────
      tl.to(
        capsuleGroup.rotation,
        { x: -0.12, y: 0.55, z: -0.05, duration: 0.3 },
        0.16
      )
        .to(capsuleGroup.position, { y: 0.3, z: 0.15, duration: 0.3 }, 0.16)
        .to(
          granulesGroup.rotation,
          { x: -0.12, y: 0.55, z: -0.05, duration: 0.3 },
          0.16
        )
        .to(granulesGroup.position, { y: 0.3, z: 0.15, duration: 0.3 }, 0.16)
        .to(
          leftHalf.position,
          { x: -1.38, y: 0.2, z: 0.5, duration: 0.26, ease: "power2.inOut" },
          0.17
        )
        .to(
          leftHalf.rotation,
          { x: 0.25, y: -0.5, z: 0.4, duration: 0.26, ease: "power2.inOut" },
          0.17
        )
        .to(
          rightHalf.position,
          { x: 1.38, y: -0.12, z: -0.32, duration: 0.26, ease: "power2.inOut" },
          0.17
        )
        .to(
          rightHalf.rotation,
          { x: -0.2, y: 0.55, z: -0.35, duration: 0.26, ease: "power2.inOut" },
          0.17
        )
        .to(
          seamMesh.scale,
          { x: 0.001, y: 0.001, z: 0.001, duration: 0.08 },
          0.17
        )
        .to(q(".med3d-phase-2"), { opacity: 1, y: 0, duration: 0.07 }, 0.24)
        .to(q(".med3d-phase-2"), { opacity: 0, y: -14, duration: 0.06 }, 0.38);

      granuleMeshes.forEach((mesh, i) => {
        const target = GRANULE_SCATTER[i];
        tl.to(
          mesh.position,
          {
            x: target[0],
            y: target[1],
            z: target[2],
            duration: 0.28,
            ease: "power2.out",
          },
          0.18 + (i % 3) * 0.008
        );
      });

      // ── Phase 3: parts drift away, bottle assembles ────────────────
      tl        .to(
          leftHalf.position,
          { x: -3.2, y: 0.7, z: 1.7, duration: 0.2, ease: "power2.in" },
          0.42
        )
        .to(
          leftHalf.rotation,
          { x: 0.6, y: -1.2, z: 0.9, duration: 0.2, ease: "power2.in" },
          0.42
        )
        .to(
          leftHalf.scale,
          { x: 0.001, y: 0.001, z: 0.001, duration: 0.2, ease: "power2.in" },
          0.42
        )
        .to(
          rightHalf.position,
          { x: 3.2, y: -0.45, z: -1.4, duration: 0.2, ease: "power2.in" },
          0.42
        )
        .to(
          rightHalf.rotation,
          { x: -0.5, y: 1.3, z: -0.8, duration: 0.2, ease: "power2.in" },
          0.42
        )
        .to(
          rightHalf.scale,
          { x: 0.001, y: 0.001, z: 0.001, duration: 0.2, ease: "power2.in" },
          0.42
        )
        .to(
          granulesGroup.rotation,
          { x: 0.05, y: 0.22, z: 0.02, duration: 0.42, ease: "power1.inOut" },
          0.44
        )
        .to(
          granulesGroup.position,
          { x: 0, y: 0.1, z: 0, duration: 0.4, ease: "power1.inOut" },
          0.44
        )
        .to(
          bodyMesh.position,
          { y: 0, duration: 0.28, ease: "back.out(1.3)" },
          0.46
        )
        .to(
          bodyMesh.rotation,
          { x: 0, y: 0, duration: 0.28, ease: "back.out(1.3)" },
          0.46
        )
        .to(
          bodyMesh.scale,
          { x: 1, y: 1, z: 1, duration: 0.28, ease: "back.out(1.3)" },
          0.46
        )
        .to(
          capMesh.position,
          { y: 1.34, duration: 0.22, ease: "back.out(1.5)" },
          0.54
        )
        .to(
          capMesh.rotation,
          { x: 0, y: 0, z: 0, duration: 0.22, ease: "back.out(1.5)" },
          0.54
        )
        .to(
          capMesh.scale,
          { x: 1, y: 1, z: 1, duration: 0.22, ease: "back.out(1.5)" },
          0.54
        )
        .to(q(".med3d-phase-3"), { opacity: 1, y: 0, duration: 0.07 }, 0.6)
        .to(
          labelMesh.scale,
          { x: 1, y: 1, z: 1, duration: 0.18, ease: "back.out(1.8)" },
          0.64
        )
        .to(
          labelMesh.rotation,
          { y: 0, duration: 0.18, ease: "back.out(1.5)" },
          0.64
        )
        .to(
          bottleGroup.rotation,
          { x: -0.06, y: 0.55, z: 0.02, duration: 0.25, ease: "power2.inOut" },
          0.62
        )
        .to(
          bottleGroup.position,
          { y: 0.06, duration: 0.25, ease: "power2.inOut" },
          0.62
        )
        .to(
          bottleGroup.rotation,
          { x: 0.02, y: 0.14, z: 0, duration: 0.15, ease: "power1.inOut" },
          0.86
        );

      tl.to({}, { duration: 0.005 }, 0.995);
    }, wrap);

    // ── Render loop ────────────────────────────────────────────────
    const startTime = performance.now();
    let inView = true;
    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    );
    io.observe(wrap);

    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      if (document.hidden || !inView) return;
      const t = (performance.now() - startTime) / 1000;

      // Smooth mouse tilt for the whole object world.
      const targetRotX = pointer.y * 0.12;
      const targetRotY = pointer.x * 0.18;
      worldGroup.rotation.x += (targetRotX - worldGroup.rotation.x) * 0.06;
      worldGroup.rotation.y += (targetRotY - worldGroup.rotation.y) * 0.06;

      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        p.mesh.position.y = p.basePos.y + Math.sin(t * 0.8 + i * 1.7) * 0.14;
        p.mesh.rotation.x = p.baseRot.x + Math.sin(t * 0.5 + i) * 0.22;
        p.mesh.rotation.y = p.baseRot.y + t * p.spin;
      }

      renderer.render(scene, camera);
    };
    renderLoop();

    const refresh = () => ScrollTrigger.refresh();
    const timer = window.setTimeout(refresh, 500);
    window.addEventListener("load", refresh);

    const prevCleanup = () => {
      io.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("load", refresh);
    };
    cleanupFns.push(prevCleanup);
  }

  const cleanup = () => {
    cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    wrap.removeEventListener("pointermove", onPointerMove);
    wrap.removeEventListener("pointerleave", onPointerLeave);
    for (const fn of cleanupFns) fn();
    timelineContext?.revert();
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        const map = (mat as THREE.Material & { map?: THREE.Texture | null }).map;
        if (map) map.dispose();
        mat.dispose();
      }
    });
    envTexture.dispose();
    pmrem.dispose();
    renderer.dispose();
    if (renderer.domElement.parentElement === mount) {
      mount.removeChild(renderer.domElement);
    }
  };

  return cleanup;
}
