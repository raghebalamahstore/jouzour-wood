import {
  ACESFilmicToneMapping,
  CanvasTexture,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  MirroredRepeatWrapping,
  Scene,
  ShadowMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// The burnt block lamp in 3D. Only Lamp.tsx loads this file, because it brings the whole of three.js.
// It draws only while something moves

type Options = { canvas: HTMLCanvasElement; onTap: () => void; onLost: () => void };
export type LampScene = { light: (on: boolean) => void; turn: () => void; stop: () => void };

const tilt = 0.61;
const floor = -1.06;
const full = Math.PI * 2;

// Always the same wood
function numbers(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function paint(width: number, height: number, draw: (brush: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const brush = canvas.getContext('2d');
  if (brush) draw(brush);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const burntSide = () =>
  paint(512, 512, (brush) => {
    const random = numbers(9);
    brush.fillStyle = '#2b1d13';
    brush.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 520; i++) {
      const x = random() * 512;
      const y = random() * 512;
      const long = 40 + random() * 260;
      brush.strokeStyle = ['rgb(12 7 4 / 0.55)', 'rgb(96 60 33 / 0.4)', 'rgb(150 96 52 / 0.22)'][
        Math.floor(random() * 3)
      ];
      brush.lineWidth = 0.6 + random() * 2.6;
      brush.beginPath();
      brush.moveTo(x, y);
      brush.bezierCurveTo(
        x + random() * 8 - 4,
        y + long / 3,
        x + random() * 8 - 4,
        y + long / 1.5,
        x + random() * 6 - 3,
        y + long,
      );
      brush.stroke();
    }
  });
const burntEnd = () =>
  paint(512, 512, (brush) => {
    const random = numbers(5);
    brush.fillStyle = '#2a1b11';
    brush.fillRect(0, 0, 512, 512);
    for (let r = 6; r < 460; r += 5 + random() * 7) {
      brush.strokeStyle = random() > 0.4 ? 'rgb(10 6 3 / 0.6)' : 'rgb(140 88 46 / 0.35)';
      brush.lineWidth = 1 + random() * 3;
      brush.beginPath();
      for (let a = 0; a <= full + 0.05; a += 0.12) {
        const wave = r * (1 + 0.03 * Math.sin(a * 3 + 1) + 0.012 * Math.sin(a * 9));
        brush.lineTo(290 + wave * Math.cos(a), 330 + wave * 0.86 * Math.sin(a));
      }
      brush.stroke();
    }
    // Cracks from the heart of the wood
    brush.strokeStyle = 'rgb(5 3 1 / 0.9)';
    for (const a of [0.4, 2.3, 3.9, 5.2]) {
      brush.lineWidth = 3;
      brush.beginPath();
      brush.moveTo(290, 330);
      brush.lineTo(290 + 90 * Math.cos(a), 330 + 90 * Math.sin(a));
      brush.lineTo(290 + 200 * Math.cos(a + 0.06), 330 + 200 * Math.sin(a + 0.06));
      brush.stroke();
    }
  });
const glow = (inner: string, outer: string) =>
  paint(256, 256, (brush) => {
    const shade = brush.createRadialGradient(128, 128, 0, 128, 128, 128);
    shade.addColorStop(0, inner);
    shade.addColorStop(0.35, outer);
    shade.addColorStop(1, 'rgb(255 190 90 / 0)');
    brush.fillStyle = shade;
    brush.fillRect(0, 0, 256, 256);
  });

// A square on its corner, with that corner cut flat so it can stand
function outline() {
  const turn = (x: number, y: number) =>
    new Vector2(x * Math.cos(tilt) + y * Math.sin(tilt), y * Math.cos(tilt) - x * Math.sin(tilt));
  const [left, low, right, top] = [turn(-1, -1), turn(1, -1), turn(1, 1), turn(-1, 1)];
  const at = (a: Vector2, b: Vector2) => a.clone().lerp(b, (floor + 0.06 - a.y) / (b.y - a.y));
  return new Shape([left, at(left, low), at(right, low), right, top]);
}

export function startLamp({ canvas, onTap, onLost }: Options): LampScene {
  // Throws when the browser has no WebGL. The picture then stays
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;

  const scene = new Scene();
  const room = new RoomEnvironment();
  const maker = new PMREMGenerator(renderer);
  const surroundings = maker.fromScene(room, 0.03);
  scene.environment = surroundings.texture;
  maker.dispose();
  room.dispose();

  const sun = new DirectionalLight('#ffffff', 2);
  sun.position.set(-3, 6, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 9;
  sun.shadow.blurSamples = 16;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 14 });
  scene.add(sun);

  const camera = new PerspectiveCamera(27, 1, 0.1, 40);
  const lamp = new Group();
  scene.add(lamp);
  const add = (to: Object3D, mesh: Mesh, shadow = true) => {
    mesh.castShadow = mesh.receiveShadow = shadow;
    to.add(mesh);
    return mesh;
  };

  // The block
  const side = burntSide();
  side.wrapS = side.wrapT = MirroredRepeatWrapping;
  side.repeat.set(0.5, 0.5);
  const end = burntEnd();
  end.repeat.set(1 / 2.9, 1 / 2.9);
  end.offset.set(0.5, 0.45);
  const wood = (map: Texture) => new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2.5, roughness: 0.82 });
  const depth = 1.9;
  const block = new ExtrudeGeometry(outline(), {
    depth,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelOffset: -0.05,
    bevelSegments: 3,
  });
  block.translate(0, 0, -depth / 2);
  add(lamp, new Mesh(block, [wood(end), wood(side)]));

  // Everything on the upper face stands straight on it
  const face = new Group();
  face.rotation.z = -tilt;
  lamp.add(face);
  const brass = new MeshStandardMaterial({ color: '#a8803a', metalness: 0.9, roughness: 0.35 });
  const dark = new MeshStandardMaterial({ color: '#17130f', roughness: 0.5 });

  const bulb = new Group();
  bulb.position.set(-0.28, 1, -0.2);
  face.add(bulb);
  add(bulb, new Mesh(new CylinderGeometry(0.27, 0.3, 0.07, 40), brass)).position.y = 0.03;
  add(bulb, new Mesh(new CylinderGeometry(0.17, 0.19, 0.2, 32), brass)).position.y = 0.14;
  const glassShape = [new Vector2(0.17, 0.2), new Vector2(0.19, 0.3)];
  for (let i = 0; i <= 24; i++) {
    const a = -1.15 + (i / 24) * (1.15 + Math.PI / 2);
    glassShape.push(new Vector2(Math.max(0.0001, 0.6 * Math.cos(a)), 0.98 + 0.6 * Math.sin(a)));
  }
  const glass = new MeshPhysicalMaterial({
    color: '#f3c987',
    transparent: true,
    opacity: 0.3,
    roughness: 0.04,
    clearcoat: 1,
    depthWrite: false,
    emissive: '#ffb23e',
    emissiveIntensity: 0,
  });
  const globe = add(bulb, new Mesh(new LatheGeometry(glassShape, 64), glass), false);
  globe.renderOrder = 2;
  const stem = new MeshPhysicalMaterial({ color: '#f5e3c4', transparent: true, opacity: 0.45, roughness: 0.1 });
  add(bulb, new Mesh(new CylinderGeometry(0.03, 0.08, 0.36, 16), stem), false).position.y = 0.42;
  const thread = new MeshBasicMaterial({ color: '#8a5a24', transparent: true, toneMapped: false });
  const threads: [Vector3, Vector3][] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * full + 0.5;
    threads.push([
      new Vector3(0.07 * Math.cos(a), 0.62, 0.07 * Math.sin(a)),
      new Vector3(0.17 * Math.cos(a + 0.3), 1.26, 0.17 * Math.sin(a + 0.3)),
    ]);
  }
  for (const line of threads)
    add(bulb, new Mesh(new TubeGeometry(new CatmullRomCurve3(line), 4, 0.021, 10), thread), false).renderOrder = 3;

  // The switch
  const base = new Group();
  base.position.set(0.52, 1, 0.52);
  face.add(base);
  const plate = new Shape([
    new Vector2(-0.3, -0.11),
    new Vector2(0.3, -0.11),
    new Vector2(0.3, 0.11),
    new Vector2(-0.3, 0.11),
  ]);
  const flat = new ExtrudeGeometry(plate, { depth: 0.03, bevelEnabled: false });
  flat.rotateX(-Math.PI / 2);
  add(base, new Mesh(flat, brass));
  add(base, new Mesh(new CylinderGeometry(0.09, 0.09, 0.08, 6), brass)).position.y = 0.06;
  const ring = add(base, new Mesh(new TorusGeometry(0.065, 0.022, 10, 24), brass));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.11;
  const stick = new Group();
  stick.position.y = 0.1;
  base.add(stick);
  add(stick, new Mesh(new CylinderGeometry(0.042, 0.026, 0.24, 16), brass)).position.y = 0.12;
  add(stick, new Mesh(new SphereGeometry(0.045, 16, 12), brass)).position.y = 0.24;

  // The cable
  const cable = new CatmullRomCurve3(
    [
      [-1.05, -0.62, -0.5],
      [-1.5, -0.86, -0.7],
      [-1.75, floor + 0.04, -0.3],
      [-1.3, floor + 0.04, 0.9],
      [-1.9, floor + 0.04, 1.5],
    ].map(([x, y, z]) => new Vector3(x, y, z)),
  );
  add(lamp, new Mesh(new TubeGeometry(cable, 60, 0.035, 10), dark));

  // The light
  const shine = new PointLight('#ffb050', 0, 9, 1.4);
  shine.position.set(0, 1, 0);
  bulb.add(shine);
  const haloPaint = new SpriteMaterial({
    map: glow('rgb(255 158 36 / 0.95)', 'rgb(255 172 62 / 0.6)'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const halo = new Sprite(haloPaint);
  halo.position.y = 0.98;
  halo.renderOrder = 1;
  bulb.add(halo);
  const pool = new MeshBasicMaterial({
    map: glow('rgb(255 188 92 / 0.8)', 'rgb(255 200 120 / 0.35)'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const puddle = new Mesh(new CircleGeometry(2.9, 48), pool);
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0.7, floor - 0.004, 0.2);
  scene.add(puddle);
  const shade = new ShadowMaterial({ opacity: 0.2, color: '#2b1e14' });
  const table = new Mesh(new PlaneGeometry(14, 14), shade);
  table.rotation.x = -Math.PI / 2;
  table.position.y = floor;
  table.receiveShadow = true;
  table.renderOrder = -1;
  scene.add(table);

  const cold = new Color('#8a5a24');
  const hot = new Color('#fff0c4');
  const rest = -0.52;
  // The same view as the picture, so nobody sees the change
  let angle = rest;
  let target = rest;
  let on = 0;
  let goal = 0;
  let frame = 0;
  let before = 0;
  let held = false;
  let home = 0;

  function draw(now: number) {
    frame = 0;
    const step = Math.min((now - before) / 1000 || 0, 0.05);
    before = now;
    angle += (target - angle) * (1 - Math.exp((held ? -22 : -2.6) * step));
    on += (goal - on) * (1 - Math.exp(-7 * step));
    const still = Math.abs(target - angle) < 0.0008 && Math.abs(goal - on) < 0.002 && !held;
    if (still) {
      angle = target;
      on = goal;
    }
    lamp.rotation.y = angle;
    stick.rotation.z = 0.42 - on * 0.84;
    shine.intensity = 26 * on;
    thread.color.lerpColors(cold, hot, on);
    glass.emissiveIntensity = 0.5 * on;
    glass.opacity = 0.3 - 0.08 * on;
    haloPaint.opacity = on;
    halo.scale.setScalar(1.4 + 0.9 * on);
    pool.opacity = on * 0.85;
    scene.environmentIntensity = 0.95 - 0.3 * on;
    sun.intensity = 2 - 0.9 * on;
    renderer.render(scene, camera);
    if (!still) wake();
  }
  function wake() {
    frame ||= requestAnimationFrame(draw);
  }
  function start() {
    if (!frame) before = performance.now();
    wake();
  }
  function fit() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    const back = Math.max(1, 1.02 / camera.aspect);
    camera.position.set(0, 3.3 * back, 9.2 * back);
    camera.lookAt(0.1, 0.5, 0);
    camera.updateProjectionMatrix();
    start();
  }
  const watch = new ResizeObserver(fit);
  watch.observe(canvas);

  let last = 0;
  let moved = 0;
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button) return;
    held = true;
    moved = 0;
    last = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    clearTimeout(home);
    start();
  };
  const move = (e: PointerEvent) => {
    if (!held || !e.isPrimary) return;
    target += ((e.clientX - last) / canvas.clientWidth) * 4;
    moved += Math.abs(e.clientX - last);
    last = e.clientX;
  };
  const release = (tap: boolean) => {
    if (!held) return;
    held = false;
    if (tap && moved < 6) onTap();
    // Turns back to its best side
    home = window.setTimeout(() => {
      target = rest + Math.round((target - rest) / full) * full;
      start();
    }, 3500);
    start();
  };
  const up = () => release(true);
  const cancel = () => release(false);
  const lost = (e: Event) => {
    e.preventDefault();
    onLost();
  };
  const events = [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', up],
    ['pointercancel', cancel],
    ['webglcontextlost', lost],
  ] as [string, EventListener][];
  for (const [name, what] of events) canvas.addEventListener(name, what);

  return {
    turn() {
      target += full;
      start();
    },
    light(state) {
      goal = state ? 1 : 0;
      start();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = -1;
      clearTimeout(home);
      watch.disconnect();
      for (const [name, what] of events) canvas.removeEventListener(name, what);
      scene.traverse((thing) => {
        if (!(thing instanceof Mesh || thing instanceof Sprite)) return;
        thing.geometry.dispose();
        for (const material of [thing.material].flat() as (Material & { map?: Texture | null })[]) {
          material.map?.dispose();
          material.dispose();
        }
      });
      surroundings.dispose();
      renderer.dispose();
    },
  };
}
